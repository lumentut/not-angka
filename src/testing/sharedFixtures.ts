/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * The parity fixtures the backend and this library both run (`docs/fixtures/*.json` in the
 * Nodelyra repository). They are found next to this repository (`../docs/fixtures`, or the folder
 * named by NODELYRA_FIXTURES); a clone of this repository alone has none, and the tests that
 * need them are skipped, not failed.
 */
const FIXTURES_DIR = process.env.NODELYRA_FIXTURES ?? path.resolve(import.meta.dirname, "../../../docs/fixtures");

export function sharedFixture<T>(name: string): T | null {
  const file = path.join(FIXTURES_DIR, name);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
}
