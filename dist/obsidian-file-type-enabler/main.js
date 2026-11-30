"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => FileTypeEnablerPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");

// src/fileExplorer.ts
var import_obsidian = require("obsidian");

// src/settings.ts
var FILE_FORMATS = [
  { id: "html", name: "HTML", extensions: ["html", "htm"] },
  { id: "epub", name: "EPUB", extensions: ["epub"] },
  { id: "xmind", name: "XMind", extensions: ["xmind"] }
];
var DEFAULT_SETTINGS = { html: true, epub: true, xmind: true };
var formatByExtension = /* @__PURE__ */ new Map();
for (const { id, extensions } of FILE_FORMATS) {
  for (const extension of extensions) {
    formatByExtension.set(extension, id);
  }
}
function getFormat(extension) {
  return formatByExtension.get(extension.toLowerCase());
}
function getPathFormat(path) {
  const dot = path.lastIndexOf(".");
  return dot < 0 ? void 0 : getFormat(path.slice(dot + 1));
}
function readSettings(data) {
  const settings = { ...DEFAULT_SETTINGS };
  if (!data || typeof data !== "object") return settings;
  const saved = data;
  for (const { id } of FILE_FORMATS) {
    const value = saved[id];
    if (typeof value === "boolean") settings[id] = value;
  }
  return settings;
}

// src/viewFilter.ts
function replaceMethod(target, key, replacement) {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  target[key] = replacement;
  return () => {
    if (target[key] !== replacement) return;
    if (descriptor) Object.defineProperty(target, key, descriptor);
    else Reflect.deleteProperty(target, key);
  };
}

// src/fileExplorer.ts
var EXPLORER_VIEW_TYPE = "file-explorer";
function isExplorerView(view) {
  const candidate = view;
  return !!candidate.fileItems && typeof candidate.fileItems === "object" && typeof candidate.getSortedFolderItems === "function" && typeof candidate.requestSort === "function";
}
function deselectHiddenItem(tree, item) {
  if (!tree) return;
  tree.deselectItem?.(item);
  if (tree.focusedItem === item) tree.setFocusedItem?.(null, false);
  if (tree.activeDom === item) tree.activeDom = null;
}
function getFileFormat(file) {
  return file instanceof import_obsidian.TFile ? getFormat(file.extension) : void 0;
}
function attachExplorerFilter(view, isEnabled, reportError) {
  if (!isExplorerView(view)) return null;
  let active = true;
  const restoreItems = /* @__PURE__ */ new WeakMap();
  const getSortedFolderItems = view.getSortedFolderItems;
  const markSupported = (item) => {
    if (restoreItems.has(item)) return;
    const isSupported = item.isSupported;
    if (typeof isSupported !== "function" || typeof item.updateTitle !== "function") {
      reportError(new Error("File explorer item API unavailable"));
      return;
    }
    let restore;
    try {
      restore = replaceMethod(item, "isSupported", function() {
        return active && getFileFormat(this.file) !== void 0 || isSupported.call(this);
      });
      item.updateTitle();
      view.tree?.infinityScroll?.invalidate?.(item);
      restoreItems.set(item, restore);
    } catch (error) {
      restore?.();
      reportError(error);
    }
  };
  const restoreSort = replaceMethod(view, "getSortedFolderItems", function(folder) {
    const items = getSortedFolderItems.call(this, folder);
    if (!active) return items;
    if (!Array.isArray(items)) {
      reportError(new Error("Unexpected file explorer folder listing"));
      return items;
    }
    return items.filter((item) => {
      const format = getFileFormat(item?.file);
      if (!format) return true;
      if (!isEnabled(format)) {
        deselectHiddenItem(this.tree, item);
        return false;
      }
      markSupported(item);
      return true;
    });
  });
  let restoreReveal;
  const revealInFolder = view.revealInFolder;
  if (typeof revealInFolder === "function") {
    try {
      restoreReveal = replaceMethod(view, "revealInFolder", function(file) {
        const format = getFileFormat(file);
        if (active && format && !isEnabled(format)) return;
        revealInFolder.call(this, file);
      });
    } catch (error) {
      reportError(error);
    }
  }
  return {
    refresh: () => view.requestSort(),
    dispose(redraw) {
      active = false;
      restoreSort();
      restoreReveal?.();
      for (const item of Object.values(view.fileItems)) {
        const restore = restoreItems.get(item);
        if (!restore) continue;
        try {
          restore();
          item.updateTitle?.();
          view.tree?.infinityScroll?.invalidate?.(item);
          if (item.isSupported?.() === false) deselectHiddenItem(view.tree, item);
        } catch (error) {
          reportError(error);
        }
      }
      if (redraw) view.requestSort();
    }
  };
}

// src/graph.ts
var GRAPH_VIEW_TYPES = ["graph", "localgraph"];
function attachGraphFilter(view, isEnabled, reportError) {
  const engine = view.getViewType() === "graph" ? view.dataEngine : view.engine;
  const cache = view.app.metadataCache;
  const isIgnored = cache.isUserIgnored?.bind(cache);
  if (!engine || typeof engine.render !== "function" || !isIgnored || typeof engine.options?.showAttachments !== "boolean" || !(engine.searchQueries === null || Array.isArray(engine.searchQueries))) return null;
  const render = engine.render;
  let active = true;
  const restore = replaceMethod(engine, "render", function() {
    if (!active) return render.call(this);
    const { options, searchQueries } = this;
    const includeAttachment = (path) => {
      const format = getPathFormat(path);
      return format ? isEnabled(format) && !isIgnored(path) : options.showAttachments;
    };
    const query = {
      matchFilepath: includeAttachment,
      matchFilename: includeAttachment,
      matchTag: () => true
    };
    try {
      const center = options.localFile;
      const hideCenter = center && getPathFormat(center) && !includeAttachment(center);
      this.options = { ...options, showAttachments: true, localFile: hideCenter ? null : center };
      this.searchQueries = [{ query, color: null }, ...searchQueries ?? []];
      return render.call(this);
    } catch (error) {
      active = false;
      reportError(error);
    } finally {
      this.options = options;
      this.searchQueries = searchQueries;
    }
    return render.call(this);
  });
  return {
    refresh: () => engine.render(),
    dispose(redraw) {
      active = false;
      restore();
      if (redraw) engine.render();
    }
  };
}

// src/settingsTab.ts
var import_obsidian2 = require("obsidian");
var FileTypeEnablerSettingTab = class extends import_obsidian2.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian2.Setting(containerEl).setName("\u6587\u4EF6\u683C\u5F0F\u652F\u6301").setHeading();
    for (const { id, name, extensions } of FILE_FORMATS) {
      new import_obsidian2.Setting(containerEl).setName(name).setDesc(extensions.map((extension) => "." + extension).join("\u3001")).addToggle((toggle) => toggle.setValue(this.plugin.isEnabled(id)).onChange((enabled) => this.plugin.setEnabled(id, enabled)));
    }
    new import_obsidian2.Setting(containerEl).setName("\u5173\u4E8E").setHeading();
    new import_obsidian2.Setting(containerEl).setName(this.plugin.manifest.name).setDesc("\u7248\u672C " + this.plugin.manifest.version + " \xB7 \u683C\u5F0F\u5F00\u5173\u540C\u65F6\u63A7\u5236\u6587\u4EF6\u6D4F\u89C8\u5668\u548C\u5173\u7CFB\u56FE\u8C31\u4E2D\u7684\u663E\u793A\u3002");
  }
};

// src/main.ts
var FileTypeEnablerPlugin = class extends import_obsidian3.Plugin {
  constructor() {
    super(...arguments);
    this.settings = readSettings(null);
    this.saveQueue = Promise.resolve();
    this.filters = /* @__PURE__ */ new Map();
    this.stopped = false;
    this.reportedIssues = /* @__PURE__ */ new Set();
    this.refreshGraphs = (0, import_obsidian3.debounce)(() => {
      for (const [view, filter] of this.filters) {
        if (view.getViewType() !== EXPLORER_VIEW_TYPE) this.refreshView(view, filter);
      }
    }, 50);
  }
  async onload() {
    try {
      this.settings = readSettings(await this.loadData());
    } catch (error) {
      console.warn("[File Type Enabler] Could not load settings", error);
      new import_obsidian3.Notice("File Type Enabler \u65E0\u6CD5\u8BFB\u53D6\u8BBE\u7F6E\uFF0C\u5DF2\u4F7F\u7528\u9ED8\u8BA4\u503C\u3002");
    }
    if (this.stopped) return;
    this.addSettingTab(new FileTypeEnablerSettingTab(this.app, this));
    const { workspace, vault } = this.app;
    this.registerEvent(workspace.on("layout-change", () => this.syncViews()));
    workspace.onLayoutReady(() => {
      if (this.stopped) return;
      this.syncViews();
      const onFileChange = (file, oldPath) => {
        if (file instanceof import_obsidian3.TFolder || getPathFormat(file.path) || oldPath && getPathFormat(oldPath)) {
          this.refreshGraphs();
        }
      };
      this.registerEvent(vault.on("create", onFileChange));
      this.registerEvent(vault.on("delete", onFileChange));
      this.registerEvent(vault.on("rename", onFileChange));
    });
  }
  onunload() {
    this.stopped = true;
    this.refreshGraphs.cancel();
    for (const [view, filter] of this.filters) this.disposeView(view, filter, true);
    this.filters.clear();
  }
  isEnabled(format) {
    return this.settings[format];
  }
  setEnabled(format, enabled) {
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
          new import_obsidian3.Notice("File Type Enabler \u65E0\u6CD5\u4FDD\u5B58\u8BBE\u7F6E\uFF0C\u91CD\u8F7D\u540E\u53EF\u80FD\u6062\u590D\u5230\u4E0A\u6B21\u4FDD\u5B58\u7684\u72B6\u6001\u3002");
        }
      }
    });
  }
  syncViews() {
    if (this.stopped) return;
    const views = /* @__PURE__ */ new Set();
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
  refreshView(view, filter) {
    try {
      filter.refresh();
    } catch (error) {
      this.reportIssue(view, error);
    }
  }
  disposeView(view, filter, redraw) {
    try {
      filter.dispose(redraw);
    } catch (error) {
      console.warn("[File Type Enabler] Could not restore " + view.getViewType(), error);
    }
  }
  reportIssue(view, error) {
    const type = view.getViewType();
    if (this.reportedIssues.has(type) || this.stopped) return;
    this.reportedIssues.add(type);
    console.warn("[File Type Enabler] Compatibility issue in " + type, error);
    const name = type === EXPLORER_VIEW_TYPE ? "\u6587\u4EF6\u6D4F\u89C8\u5668" : "\u5173\u7CFB\u56FE\u8C31";
    new import_obsidian3.Notice("File Type Enabler \u65E0\u6CD5\u4E3A\u5F53\u524D" + name + "\u5E94\u7528\u90E8\u5206\u683C\u5F0F\u8BBE\u7F6E\u3002");
  }
};
