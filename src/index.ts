/**
 * @nodelyra/not-angka: render numbered music notation (Not Angka, Jianpu) from JSON, and play it.
 *
 *     import { createScorePlayer } from "@nodelyra/not-angka";
 *     createScorePlayer(document.getElementById("score")!, scoreJson);
 *
 * This is both halves together (the script and CommonJS builds are made from it). A bundler user
 * who only draws scores imports "@nodelyra/not-angka/render" and loads no sound code; the
 * playback side is "@nodelyra/not-angka/play". Each name is exported by exactly one of the two.
 */
export * from "./render";
export * from "./play";
