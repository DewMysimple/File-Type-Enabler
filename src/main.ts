import { debounce, Notice, Plugin, TFolder, type TAbstractFile, type View } from "obsidian";
import { attachExplorerFilter, EXPLORER_VIEW_TYPE } from "./fileExplorer";
import { attachGraphFilter, GRAPH_VIEW_TYPES } from "./graph";
import { getPathFormat, readSettings, type FormatId } from "./settings";
import { FileTypeEnablerSettingTab } from "./settingsTab";
import type { ViewFilter } from "./viewFilter";

export default class FileTypeEnablerPlugin extends Plugin {
  private settings = readSettings(null);
  private saveQueue = Promise.resolve();
  private readonly filters = new Map<View, ViewFilter>();
  private stopped = false;
  private readonly reportedIssues = new Set<string>();
  private readonly refreshGraphs = debounce(() => {
    for (const [view, filter] of this.filters) {
      if (view.getViewType() !== EXPLORER_VIEW_TYPE) this.refreshView(view, filter);
    }
  }, 50);

  async onload(): Promise<void> {
    try {
      this.settings = readSettings(await this.loadData());
    } catch (error) {
      console.warn("[File Type Enabler] Could not load settings", error);
      new Notice("File Type Enabler 无法读取设置，已使用默认值。");
    }
    if (this.stopped) return;

    this.addSettingTab(new FileTypeEnablerSettingTab(this.app, this));
    const { workspace, vault } = this.app;
    this.registerEvent(workspace.on("layout-change", () => this.syncViews()));
    workspace.onLayoutReady(() => {
      if (this.stopped) return;
      this.syncViews();
      // An unlinked attachment can change without triggering link resolution.
      const onFileChange = (file: TAbstractFile, oldPath?: string) => {
        if (file instanceof TFolder || getPathFormat(file.path) || (oldPath && getPathFormat(oldPath))) {
          this.refreshGraphs();
        }
      };
      this.registerEvent(vault.on("create", onFileChange));
      this.registerEvent(vault.on("delete", onFileChange));
      this.registerEvent(vault.on("rename", onFileChange));
    });
  }

  onunload(): void {
    this.stopped = true;
    this.refreshGraphs.cancel();
    for (const [view, filter] of this.filters) this.disposeView(view, filter, true);
    this.filters.clear();
  }

  isEnabled(format: FormatId): boolean {
    return this.settings[format];
  }

  setEnabled(format: FormatId, enabled: boolean): void {
    if (this.stopped || this.settings[format] === enabled) return;

    const settings = { ...this.settings, [format]: enabled };
    this.settings = settings;
    this.syncViews();
    for (const [view, filter] of this.filters) this.refreshView(view, filter);

    this.saveQueue = this.saveQueue.then(async () => {
      try {
        await this.saveData(settings);
      } catch (error) {
        console.error("[File Type Enabler] Could not save settings", error);
        if (!this.stopped && this.settings === settings) {
          new Notice("File Type Enabler 无法保存设置，重载后可能恢复到上次保存的状态。");
        }
      }
    });
  }

  private syncViews(): void {
    if (this.stopped) return;
    const views = new Set<View>();
    for (const type of [EXPLORER_VIEW_TYPE, ...GRAPH_VIEW_TYPES]) {
      for (const leaf of this.app.workspace.getLeavesOfType(type)) {
        if (!leaf.isDeferred) views.add(leaf.view);
      }
    }

    for (const [view, filter] of this.filters) {
      if (views.has(view)) continue;
      this.disposeView(view, filter, false);
      this.filters.delete(view);
    }

    for (const view of views) {
      if (this.filters.has(view)) continue;
      const attach = view.getViewType() === EXPLORER_VIEW_TYPE ? attachExplorerFilter : attachGraphFilter;
      try {
        const filter = attach(view, (format) => this.isEnabled(format), (error) => this.reportIssue(view, error));
        if (filter) {
          this.filters.set(view, filter);
          this.refreshView(view, filter);
        } else {
          this.reportIssue(view, new Error("View filter API unavailable"));
        }
      } catch (error) {
        this.reportIssue(view, error);
      }
    }
  }

  private refreshView(view: View, filter: ViewFilter): void {
    try {
      filter.refresh();
    } catch (error) {
      this.reportIssue(view, error);
    }
  }

  private disposeView(view: View, filter: ViewFilter, redraw: boolean): void {
    try {
      filter.dispose(redraw);
    } catch (error) {
      console.warn("[File Type Enabler] Could not restore " + view.getViewType(), error);
    }
  }

  private reportIssue(view: View, error: unknown): void {
    const type = view.getViewType();
    if (this.reportedIssues.has(type) || this.stopped) return;
    this.reportedIssues.add(type);
    console.warn("[File Type Enabler] Compatibility issue in " + type, error);
    const name = type === EXPLORER_VIEW_TYPE ? "文件浏览器" : "关系图谱";
    new Notice("File Type Enabler 无法为当前" + name + "应用部分格式设置。");
  }
}
