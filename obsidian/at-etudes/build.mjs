/* build.mjs — src/ and the engine files it imports → main.js, the one script Obsidian loads. Prints its size and fails over budget. */
import { build } from "esbuild";
import { statSync } from "node:fs";

const BUDGET_KB = 200;
await build({ entryPoints: ["src/main.js"], outfile: "main.js", bundle: true, minify: true, format: "cjs", platform: "browser",
  target: "es2022", charset: "utf8", external: ["obsidian"], logLevel: "warning",
  banner: { js: "/* At-Etudes for Obsidian. Built from https://github.com/danieladamek/atetudes.com (obsidian/at-etudes and engine/), where the source is. */" } });
const kb = statSync("main.js").size / 1024;
console.log(`main.js ${kb.toFixed(0)} KB (budget ${BUDGET_KB})`);
if (kb > BUDGET_KB) process.exit(1);
