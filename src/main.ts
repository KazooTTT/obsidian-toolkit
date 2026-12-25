import { Plugin } from "obsidian";
import { registerCopyNoteCommands } from "./copy-note/registerCopyNoteCommands";
import { registerOutlineCommands } from "./outline/registerOutlineCommands";
import { registerThinoLinterGuard } from "./patches/registerThinoLinterGuard";

export default class ObsidianToolkitPlugin extends Plugin {
  async onload() {
    registerOutlineCommands(this);
    registerCopyNoteCommands(this);
    registerThinoLinterGuard(this);
  }
}
