#!/usr/bin/env node
/**
 * Concatenate src/lib.js + src/app.js into one readable userscript.
 *
 * The output is intentionally NOT minified (Greasy Fork rejects minified code).
 * Metadata lives in userscript.meta.json so tests and CI can read it without
 * parsing the bundle.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (file) => readFile(path.join(root, file), "utf8");

const meta = JSON.parse(await read("userscript.meta.json"));
const lib = await read("src/lib.js");
const app = await read("src/app.js");

const header = [
  "// ==UserScript==",
  `// @name         ${meta.name}`,
  `// @name:zh-CN   ${meta.nameZh}`,
  `// @namespace    ${meta.namespace}`,
  `// @version      ${meta.version}`,
  `// @description  ${meta.description}`,
  `// @description:zh-CN ${meta.descriptionZh}`,
  `// @author       ${meta.author}`,
  `// @license      ${meta.license}`,
  ...meta.match.map((value) => `// @match        ${value}`),
  ...meta.grant.map((value) => `// @grant        ${value}`),
  ...meta.connect.map((value) => `// @connect      ${value}`),
  `// @run-at       ${meta.runAt}`,
  meta.homepageURL ? `// @homepageURL  ${meta.homepageURL}` : "",
  meta.updateURL ? `// @updateURL    ${meta.updateURL}` : "",
  meta.downloadURL ? `// @downloadURL  ${meta.downloadURL}` : "",
  `// @supportURL   ${meta.namespace}/issues`,
  "// ==/UserScript==",
  "",
  "/* Generated from src/lib.js + src/app.js by scripts/build.mjs; do not edit here. */",
  "",
].join("\n");

const appWithVersion = app.replaceAll("__SEENTAO_VERSION__", meta.version);
const bundle = `${header}\n${lib}\n\n${appWithVersion}`;
const target = path.join(root, "seentao-helper.user.js");
await writeFile(target, bundle, "utf8");

const bytes = Buffer.byteLength(bundle, "utf8");
if (bytes > 2 * 1024 * 1024) {
  console.error(`bundle too large for Greasy Fork: ${bytes} bytes`);
  process.exit(1);
}
console.log(`built ${path.relative(root, target)} (${bytes} bytes, ${bundle.split("\n").length} lines)`);
