// Copies what the live demo loads (the built browser bundle and the example score) into docs/public.
// Run after `npm run build`; the copies are generated, not committed.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("docs/public", { recursive: true });
copyFileSync("dist/nodelyra-player.global.js", "docs/public/nodelyra-player.global.js");
copyFileSync("examples/twinkle.json", "docs/public/twinkle.json");
