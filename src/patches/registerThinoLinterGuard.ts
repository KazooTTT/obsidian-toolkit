import type { Plugin } from "obsidian";
import { installThinoLinterGuard, isObsidianLinterLoaded } from "./thinoLinterGuard";

const LOG_PREFIX = "[obsidian-toolkit]";

/**
 * 在 layout ready（所有插件 load 完毕）后安装 Thino 保存保护。
 *
 * 不在 onload 里直接装，是因为 obsidian-linter 可能比本插件晚加载；等 layout
 * ready 可以确保它的实例和 `editor:save-file` 命令都已就绪。
 */
export function registerThinoLinterGuard(plugin: Plugin): void {
  let disposed = false;
  let uninstall: (() => void) | null = null;

  plugin.register(() => {
    disposed = true;
    uninstall?.();
    uninstall = null;
  });

  plugin.app.workspace.onLayoutReady(() => {
    if (disposed) return;

    try {
      const result = installThinoLinterGuard(plugin.app);
      uninstall = result.uninstall;

      if (
        isObsidianLinterLoaded(plugin.app) &&
        !result.linterPatched &&
        !result.saveCommandPatched
      ) {
        console.warn(
          `${LOG_PREFIX} obsidian-linter 已加载，但 Thino 保存保护未能安装：` +
            "找不到可包装的 shouldIgnoreFile 或 editor:save-file 命令。",
        );
      }
    } catch (error) {
      // 补丁失败不能影响插件 onload，大纲复制等其余功能必须照常可用。
      console.warn(`${LOG_PREFIX} 安装 Thino 保存保护失败，已跳过。`, error);
    }
  });
}
