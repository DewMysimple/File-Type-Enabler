import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

// Use the production bundler so these adapter tests also run on Node 18.
const { outputFiles } = await build({
  entryPoints: ["src/graph.ts"], bundle: true, format: "esm", write: false,
});
const moduleUrl = "data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64");
const { attachGraphFilter } = await import(moduleUrl);

function graphView(type, engine) {
  return {
    getViewType: () => type,
    app: { metadataCache: { isUserIgnored: (path) => path.startsWith("private/") } },
    [type === "graph" ? "dataEngine" : "engine"]: engine,
  };
}

for (const [type, matcher] of [["graph", "matchFilepath"], ["localgraph", "matchFilename"]]) {
  test(type + " composes the format rules with the current pane's options and search", () => {
    const savedOptions = { showAttachments: false, localFile: type === "localgraph" ? "off.epub" : null };
    const savedSearch = [{ color: null, query: { [matcher]: (path) => !path.startsWith("skip/") } }];
    const paths = ["read.XMIND", "dir/book.htm", "off.epub", "private/map.xmind", "skip/web.html", "image.png"];
    let visible;
    const engine = {
      options: savedOptions,
      searchQueries: savedSearch,
      render() {
        assert.equal(this.options.localFile, null);
        visible = paths.filter((path) => this.options.showAttachments
          && this.searchQueries.every(({ query }) => query[matcher](path)));
        return visible.length;
      },
    };
    const filter = attachGraphFilter(graphView(type, engine), (format) => format !== "epub", assert.fail);
    assert.equal(engine.render(), 2);
    assert.deepEqual(visible, paths.slice(0, 2));
    savedOptions.showAttachments = true;
    assert.equal(engine.render(), 3);
    assert.deepEqual(visible, [...paths.slice(0, 2), "image.png"]);
    assert.equal(engine.options, savedOptions);
    assert.equal(engine.searchQueries, savedSearch);
    filter.dispose(false);
  });
}

test("a failed render restores the native options and leaves a later wrapper in place", () => {
  const options = { showAttachments: false, localFile: null };
  const incompatible = new Error("Unsupported graph matcher");
  const errors = [];
  const engine = {
    options,
    searchQueries: null,
    render() {
      if (this.searchQueries !== null) throw incompatible;
      assert.equal(this.options, options);
      return 7;
    },
  };
  const filter = attachGraphFilter(graphView("graph", engine), () => true, (error) => errors.push(error));
  const wrapped = engine.render;
  const later = function () { return wrapped.call(this); };
  engine.render = later;
  assert.equal(engine.render(), 7);
  filter.dispose(true);
  assert.equal(engine.render, later);
  assert.equal(engine.render(), 7);
  assert.deepEqual(errors, [incompatible]);
});
