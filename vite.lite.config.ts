import { defineConfig } from "vite";

import base from "./vite.config";

/**
 * The lite script build: the same library with the embedded fonts left out (about a quarter of the
 * size), for a page that sets the notation in its own fonts or accepts system ones. Only the global
 * script is made; npm users choose with the `fonts` option instead.
 */
const withoutFonts = {
  name: "not-angka-without-fonts",
  enforce: "pre" as const,
  resolveId: (id: string) => (/\/embeddedFonts$/.test(id) ? "\0no-fonts" : null),
  load: (id: string) => (id === "\0no-fonts" ? 'export const EMBEDDED_FONT_FACES = "";' : null),
};

export default defineConfig({
  ...base,
  plugins: [withoutFonts],
  build: {
    ...base.build,
    lib: { entry: "src/index.ts", name: "NodelyraPlayer", formats: ["iife"], fileName: () => "nodelyra-player.lite.global.js" },
  },
});
