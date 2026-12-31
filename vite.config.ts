import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The scenes that the rules for every scene look at. See `scripts/scope.ts`.
const { ONLY_SCENES } = process.env;

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ["react", "react-dom", "three"],
  },
  build: {
    sourcemap: true,
    // The chunk with three.js and React Three Fiber is larger than the default
    // limit of 500 kB. It loads when a scene opens, not for the scene list.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    env: ONLY_SCENES === undefined ? {} : { VITE_ONLY_SCENES: ONLY_SCENES },
    setupFiles: ["./vitest.setup.ts"],
    // A test reads a condition in the style sheet of the page. Without this, the sheet is empty.
    css: { include: /base\.css/ },
    // The unit tests are for pure code and share no state, so the files do not
    // need separate workers. This makes the run several times faster.
    isolate: false,
    // A property runs many random cases in one test. Give it time, so that a
    // slow machine reports a counterexample and not a timeout.
    testTimeout: 60_000,
  },
});
