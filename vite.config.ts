import { defineConfig } from "vite";

/**
 * The bundled builds: CommonJS for `require`, and a global script (`NodelyraPlayer`) for a plain
 * <script> tag. Nothing is left external, so both are self-contained. The ES module build is not
 * made here: `tsc` writes it module by module to `dist/esm` (see tsconfig.build.json), so a
 * bundler can drop what it does not use and a host can import a single module.
 */
const FILES = { cjs: "index.cjs", iife: "nodelyra-player.global.js" } as const;

// One file per build: the fonts are a lazy `import()` in the source, which a script or CommonJS file cannot split.

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: false,
    sourcemap: true,
    target: "es2020",
    lib: {
      entry: "src/index.ts",
      name: "NodelyraPlayer",
      formats: ["cjs", "iife"],
      fileName: (format) => FILES[format as keyof typeof FILES],
    },
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
