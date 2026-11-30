import type { MetadataCache, View } from "obsidian";
import { getPathFormat, type FormatId } from "./settings";
import { replaceMethod, type ViewFilter } from "./viewFilter";

export const GRAPH_VIEW_TYPES = ["graph", "localgraph"] as const;

interface GraphOptions {
  showAttachments: boolean;
  localFile: string | null;
}

interface GraphEngine {
  options: GraphOptions;
  searchQueries: readonly { query: unknown; color: unknown }[] | null;
  render(): number | void;
}

interface GraphView extends View {
  dataEngine?: GraphEngine;
  engine?: GraphEngine;
}

export function attachGraphFilter(
  view: GraphView,
  isEnabled: (format: FormatId) => boolean,
  reportError: (error: unknown) => void,
): ViewFilter | null {
  // The global graph and local graph expose the same engine under different names.
  const engine = view.getViewType() === "graph" ? view.dataEngine : view.engine;
  const cache = view.app.metadataCache as MetadataCache & { isUserIgnored?(path: string): boolean };
  const isIgnored = cache.isUserIgnored?.bind(cache);
  if (!engine || typeof engine.render !== "function" || !isIgnored
    || typeof engine.options?.showAttachments !== "boolean"
    || !(engine.searchQueries === null || Array.isArray(engine.searchQueries))) return null;

  const render = engine.render;
  let active = true;
  const restore = replaceMethod(engine, "render", function (this: GraphEngine) {
    if (!active) return render.call(this);
    const { options, searchQueries } = this;
    const includeAttachment = (path: string): boolean => {
      const format = getPathFormat(path);
      return format ? isEnabled(format) && !isIgnored(path) : options.showAttachments;
    };

    // The native engine filters attachment paths before expanding local links
    // and pruning orphans. 1.10.6 uses matchFilepath and 1.15.1 uses matchFilename.
    const query = {
      matchFilepath: includeAttachment,
      matchFilename: includeAttachment,
      matchTag: () => true,
    };
    try {
      const center = options.localFile;
      const hideCenter = center && getPathFormat(center) && !includeAttachment(center);
      this.options = { ...options, showAttachments: true, localFile: hideCenter ? null : center };
      this.searchQueries = [{ query, color: null }, ...(searchQueries ?? [])];
      return render.call(this);
    } catch (error) {
      active = false;
      reportError(error);
    } finally {
      // The native render is synchronous. The UI and saved graph options keep
      // the user's attachment toggle and search, including on failure.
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
    },
  };
}
