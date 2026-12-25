import { MarkdownView, Notice, Plugin, TFile } from "obsidian";
import { formatNoteTitleAndBody } from "./formatNoteTitleAndBody";

export function registerCopyNoteCommands(plugin: Plugin): void {
  plugin.addCommand({
    id: "copy-note-title-and-body",
    name: "复制当前笔记标题和正文 / Copy note title and body",
    callback: async () => {
      await copyNoteTitleAndBody(plugin);
    },
  });
}

async function copyNoteTitleAndBody(plugin: Plugin): Promise<void> {
  const view = plugin.app.workspace.getActiveViewOfType(MarkdownView);
  const file = view?.file;
  if (!view || !file || file.extension !== "md") {
    new Notice("当前标签页不是 Markdown 笔记");
    return;
  }

  const rawContent = await readActiveMarkdownContent(plugin, view, file);
  const text = formatNoteTitleAndBody(file.basename, rawContent);

  await navigator.clipboard.writeText(text);
  new Notice("已复制标题和正文");
}

async function readActiveMarkdownContent(
  plugin: Plugin,
  view: MarkdownView,
  file: TFile,
): Promise<string> {
  // Prefer live editor text so unsaved edits are copied without forcing a save.
  if (view.getMode() === "source" && view.editor) {
    return view.editor.getValue();
  }

  return plugin.app.vault.read(file);
}
