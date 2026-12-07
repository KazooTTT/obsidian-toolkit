/**
 * 防止 obsidian-linter 在保存时污染 Thino（obsidian-memos）的虚拟编辑器文件。
 *
 * Thino 打开时激活视图是 `thino_view`，但暴露给 linter 的文件可能是 vault
 * 根目录的 `index.md`。这里通过两个补丁跳过 lint：
 *
 * - 包住 linter 实例的 `shouldIgnoreFile`，Thino 视图下直接返回 true。
 * - 包住 `editor:save-file` 命令的 `checkCallback`，从 Thino 视图执行保存时
 *   临时把 `linter.isEnabled` 置为 false，保存结束后恢复。
 *
 * 全部使用 duck-typed 接口，不依赖 obsidian-linter 的内部类型；插件或命令
 * 不存在时安静地返回未打补丁的结果。
 */

type AnyFunction = (this: unknown, ...args: unknown[]) => unknown;
type UnknownRecord = Record<string, unknown>;

interface HookPatch {
  target: UnknownRecord;
  key: string;
  original: AnyFunction;
  wrapper: AnyFunction;
}

interface PatchOutcome {
  patched: boolean;
  patch: HookPatch | null;
}

export interface ThinoLinterGuardResult {
  linterPatched: boolean;
  saveCommandPatched: boolean;
  uninstall: () => void;
}

const PATCH_MARK = "__thinoLinterGuardPatched";

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function isFunction(value: unknown): value is AnyFunction {
  return typeof value === "function";
}

function hasPatchMark(value: AnyFunction): boolean {
  return (value as unknown as UnknownRecord)[PATCH_MARK] === true;
}

function markPatched(value: AnyFunction): void {
  (value as unknown as UnknownRecord)[PATCH_MARK] = true;
}

function getPluginRegistry(appLike: unknown): UnknownRecord | null {
  if (!isRecord(appLike)) return null;
  const plugins = appLike.plugins;
  if (!isRecord(plugins)) return null;
  const registry = plugins.plugins;
  return isRecord(registry) ? registry : null;
}

function getLinter(appLike: unknown): UnknownRecord | null {
  const registry = getPluginRegistry(appLike);
  if (!registry) return null;
  const linter = registry["obsidian-linter"];
  return isRecord(linter) ? linter : null;
}

function getSaveCommand(appLike: unknown): UnknownRecord | null {
  if (!isRecord(appLike)) return null;
  const commands = appLike.commands;
  if (!isRecord(commands)) return null;
  const registry = commands.commands;
  if (!isRecord(registry)) return null;
  const command = registry["editor:save-file"];
  return isRecord(command) ? command : null;
}

function isThinoViewActive(appLike: unknown): boolean {
  if (!isRecord(appLike)) return false;
  const workspace = appLike.workspace;
  if (!isRecord(workspace)) return false;
  const leaf = workspace.activeLeaf;
  if (!isRecord(leaf)) return false;
  const view = leaf.view;
  if (!isRecord(view)) return false;
  const getViewType = view.getViewType;
  if (!isFunction(getViewType)) return false;
  return getViewType.call(view) === "thino_view";
}

/** obsidian-linter 是否已加载。用于决定是否值得发出「补丁未生效」警告。 */
export function isObsidianLinterLoaded(appLike: unknown): boolean {
  return getLinter(appLike) !== null;
}

function patchHook(
  target: UnknownRecord | null,
  key: string,
  createWrapper: (original: AnyFunction) => AnyFunction,
): PatchOutcome {
  if (!target) return { patched: false, patch: null };

  const current = target[key];
  if (!isFunction(current)) return { patched: false, patch: null };

  // 同一个 app 上已经包过（或别人包过同样带标记的 wrapper），不要再套一层。
  if (hasPatchMark(current)) return { patched: true, patch: null };

  const wrapper = createWrapper(current);
  markPatched(wrapper);
  target[key] = wrapper;

  return {
    patched: true,
    patch: { target, key, original: current, wrapper },
  };
}

export function installThinoLinterGuard(appLike: unknown): ThinoLinterGuardResult {
  const patches: HookPatch[] = [];
  let uninstalled = false;

  const linterOutcome = patchHook(
    getLinter(appLike),
    "shouldIgnoreFile",
    (original) =>
      function (this: unknown, ...args: unknown[]) {
        if (isThinoViewActive(appLike)) return true;
        return original.apply(this, args);
      },
  );
  if (linterOutcome.patch) patches.push(linterOutcome.patch);

  const saveOutcome = patchHook(
    getSaveCommand(appLike),
    "checkCallback",
    (original) =>
      function (this: unknown, checking: unknown, ...args: unknown[]) {
        // 只有真正执行保存（checking === false）时才动 isEnabled；
        // checking === true 是命令可用性探测，不能改变 linter 状态。
        const shouldMute = checking === false && isThinoViewActive(appLike);
        const linter = getLinter(appLike);
        const previousEnabled = linter ? linter.isEnabled : undefined;

        if (shouldMute && linter) {
          linter.isEnabled = false;
        }

        try {
          return original.apply(this, [checking, ...args]);
        } finally {
          if (shouldMute && linter) {
            linter.isEnabled = previousEnabled;
          }
        }
      },
  );
  if (saveOutcome.patch) patches.push(saveOutcome.patch);

  const uninstall = (): void => {
    if (uninstalled) return;
    uninstalled = true;

    for (const patch of patches) {
      // 只还原仍指向自己 wrapper 的钩子，避免覆盖别人的包装。
      if (patch.target[patch.key] === patch.wrapper) {
        patch.target[patch.key] = patch.original;
      }
    }
    patches.length = 0;
  };

  return {
    linterPatched: linterOutcome.patched,
    saveCommandPatched: saveOutcome.patched,
    uninstall,
  };
}
