// tsc writes relative imports without an extension (the source is written for bundlers). Native
// ES-module resolution (Node, a browser, TypeScript's node16/nodenext) needs them, so add ".js" (or
// "/index.js" for a folder) to each relative import in the built .js and .d.ts files.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const ROOT = "dist/esm";

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.(js|d\.ts)$/.test(path) ? [path] : [];
  });

// from "./x"   export ... from "./x"   import("./x")
const RELATIVE = /((?:from\s+|import\()\s*["'])(\.{1,2}\/[^"']*)(["'])/g;

function withExtension(file, specifier) {
  if (/\.(js|json)$/.test(specifier)) return specifier;
  const target = resolve(dirname(file), specifier);
  if (existsSync(`${target}.js`) || existsSync(`${target}.d.ts`)) return `${specifier}.js`;
  if (existsSync(join(target, "index.js")) || existsSync(join(target, "index.d.ts"))) return `${specifier}/index.js`;
  throw new Error(`${file}: cannot resolve "${specifier}"`);
}

for (const file of walk(ROOT)) {
  const text = readFileSync(file, "utf8");
  const fixed = text.replace(RELATIVE, (_all, before, specifier, after) => before + withExtension(file, specifier) + after);
  if (fixed !== text) writeFileSync(file, fixed);
}
