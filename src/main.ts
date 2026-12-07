import { Plugin } from "obsidian";
import { registerOutlineCommands } from "./outline/registerOutlineCommands";
import { registerThinoLinterGuard } from "./patches/registerThinoLinterGuard";

export default class ObsidianToolkitPlugin extends Plugin {
  async onload() {
    registerOutlineCommands(this);
    registerThinoLinterGuard(this);
  }
}
