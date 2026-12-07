import { describe, expect, it, vi } from "vitest";
import {
  installThinoLinterGuard,
  isObsidianLinterLoaded,
} from "../src/patches/thinoLinterGuard";

interface LinterFake {
  isEnabled: boolean;
  shouldIgnoreFile: (this: unknown, ...args: unknown[]) => unknown;
}

interface CommandFake {
  checkCallback: (checking: unknown, ...args: unknown[]) => unknown;
}

function createApp(withLinter = true) {
  let viewType = "markdown";

  const app = {
    workspace: {
      activeLeaf: {
        view: { getViewType: () => viewType },
      },
    },
    plugins: { plugins: {} as Record<string, unknown> },
    commands: { commands: {} as Record<string, unknown> },
    setViewType(next: string): void {
      viewType = next;
    },
  };

  if (withLinter) {
    app.plugins.plugins["obsidian-linter"] = {
      isEnabled: true,
      shouldIgnoreFile: () => false,
    };
  }

  return app;
}

function getLinter(app: ReturnType<typeof createApp>): LinterFake {
  return app.plugins.plugins["obsidian-linter"] as LinterFake;
}

describe("installThinoLinterGuard", () => {
  it("thino_view 下 shouldIgnoreFile 返回 true，普通视图透传参数与返回值", () => {
    const app = createApp();
    const linter = getLinter(app);
    const original = vi.fn(function (this: unknown, ...args: unknown[]) {
      return args.length;
    });
    linter.shouldIgnoreFile = original;

    const result = installThinoLinterGuard(app);
    expect(result.linterPatched).toBe(true);

    app.setViewType("thino_view");
    expect(linter.shouldIgnoreFile("index.md")).toBe(true);
    expect(original).not.toHaveBeenCalled();

    app.setViewType("markdown");
    const customThis = { id: "ctx" };
    expect(linter.shouldIgnoreFile.call(customThis, "note.md", "second")).toBe(2);
    expect(original).toHaveBeenCalledTimes(1);
    expect(original.mock.calls[0]).toEqual(["note.md", "second"]);
    expect(original.mock.instances[0]).toBe(customThis);
  });

  it("从 thino_view 执行保存时临时禁用 linter，结束后恢复原值", () => {
    const app = createApp();
    const linter = getLinter(app);
    let observedDuringSave: unknown;

    const command: CommandFake = {
      checkCallback(checking) {
        if (checking === false) observedDuringSave = linter.isEnabled;
        return "executed";
      },
    };
    app.commands.commands["editor:save-file"] = command;
    app.setViewType("thino_view");

    const result = installThinoLinterGuard(app);
    expect(result.saveCommandPatched).toBe(true);

    expect(command.checkCallback(false)).toBe("executed");
    expect(observedDuringSave).toBe(false);
    expect(linter.isEnabled).toBe(true);
  });

  it("checkCallback(true) 的探测调用不会改动 linter.isEnabled", () => {
    const app = createApp();
    const linter = getLinter(app);
    let observedDuringCheck: unknown;

    const command: CommandFake = {
      checkCallback(checking) {
        observedDuringCheck = linter.isEnabled;
        return checking;
      },
    };
    app.commands.commands["editor:save-file"] = command;
    app.setViewType("thino_view");

    installThinoLinterGuard(app);

    expect(command.checkCallback(true)).toBe(true);
    expect(observedDuringCheck).toBe(true);
    expect(linter.isEnabled).toBe(true);
  });

  it("uninstall 还原两个钩子，且可以重复调用", () => {
    const app = createApp();
    const linter = getLinter(app);
    const originalIgnore = vi.fn(() => false);
    linter.shouldIgnoreFile = originalIgnore;

    const originalCheck = vi.fn(() => "ok");
    const command: CommandFake = { checkCallback: originalCheck };
    app.commands.commands["editor:save-file"] = command;

    const result = installThinoLinterGuard(app);
    expect(linter.shouldIgnoreFile).not.toBe(originalIgnore);
    expect(command.checkCallback).not.toBe(originalCheck);

    result.uninstall();
    expect(linter.shouldIgnoreFile).toBe(originalIgnore);
    expect(command.checkCallback).toBe(originalCheck);

    expect(() => result.uninstall()).not.toThrow();
    expect(linter.shouldIgnoreFile).toBe(originalIgnore);
    expect(command.checkCallback).toBe(originalCheck);
  });

  it("没有 obsidian-linter 时安静返回 linterPatched: false", () => {
    const app = createApp(false);

    const result = installThinoLinterGuard(app);

    expect(result.linterPatched).toBe(false);
    expect(isObsidianLinterLoaded(app)).toBe(false);
  });

  it("连续 install 两次不会套两层 wrapper", () => {
    const app = createApp();
    const linter = getLinter(app);
    const original = vi.fn(() => false);
    linter.shouldIgnoreFile = original;

    const first = installThinoLinterGuard(app);
    const firstWrapper = linter.shouldIgnoreFile;

    const second = installThinoLinterGuard(app);
    expect(linter.shouldIgnoreFile).toBe(firstWrapper);
    expect(second.linterPatched).toBe(true);

    linter.shouldIgnoreFile("note.md");
    expect(original).toHaveBeenCalledTimes(1);

    first.uninstall();
    expect(linter.shouldIgnoreFile).toBe(original);
  });
});
