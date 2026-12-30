import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Words for a search among many pages. A place that has no such search ignores them. */
const SEARCH =
  "Short moving scenes that explain ideas from textbooks: databases, operating systems, and types. " +
  "Choose a scene by book and chapter, watch it step by step, and then change the picture yourself. " +
  "Dark wine ground, coral and celadon. Also known as an explorable explanation or a visual textbook.";

/**
 * Builds the app as one HTML file, `dist-page/index.html`, for a place that has no
 * server for more files. The links in the app are `#<scene id>`, so they work there. All
 * scenes, styles and fonts are in the file, and it loads nothing from outside.
 */
export default defineConfig({
  plugins: [onlySmallFonts(), react(), oneFile()],
  resolve: { dedupe: ["react", "react-dom", "three"] },
  publicDir: false,
  build: {
    outDir: "dist-page",
    sourcemap: false,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: Number.POSITIVE_INFINITY,
    chunkSizeWarningLimit: Number.POSITIVE_INFINITY,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});

/** KaTeX names each font in three formats. Every browser that runs the app reads the smallest one. */
function onlySmallFonts(): Plugin {
  return {
    name: "only-small-fonts",
    enforce: "pre",
    transform(code, id) {
      return id.includes("katex") && id.endsWith(".css")
        ? code.replace(/,\s*url\([^)]*\.(woff|ttf)\)\s*format\("[^"]*"\)/g, "")
        : null;
    },
  };
}

/** Puts the script and the style into the HTML file, in place of the links to them. */
function oneFile(): Plugin {
  return {
    name: "one-file",
    enforce: "post",
    // After the work of Vite: before it, the script has marks that Vite replaces.
    generateBundle: {
      order: "post",
      handler: (_, bundle) => {
        const page = bundle["index.html"];
        if (page?.type !== "asset") {
          throw new Error("The build has no index.html.");
        }
        let html = String(page.source);
        let script = "";
        for (const file of Object.values(bundle)) {
          const name = file.fileName.replaceAll(".", "\\.");
          if (file.type === "chunk") {
            html = html.replace(new RegExp(`<script[^>]*${name}[^>]*></script>`), "");
            // In a script, these two words would end it or hide a part of it.
            script += file.code.replaceAll("</script", "<\\/script").replaceAll("<!--", "<\\!--");
          } else if (file.fileName.endsWith(".css")) {
            // A replacement as a function, because "$&" in the text would have a meaning.
            html = html.replace(
              new RegExp(`<link[^>]*${name}[^>]*>`),
              () => `<style>${file.source}</style>`,
            );
          } else if (file !== page) {
            throw new Error(`"${file.fileName}" is not in the page.`);
          }
          if (file !== page) {
            delete bundle[file.fileName];
          }
        }
        html = html.replace(
          "</title>",
          `</title>\n    <meta name="claude:search" content="${SEARCH}" />`,
        );
        page.source = html.replace(
          "</body>",
          () => `<script type="module">${script}</script></body>`,
        );
      },
    },
  };
}
