#!/usr/bin/env node
/**
 * Lightweight release checks that do not need a browser:
 * metadata sanity, bundle shape, forbidden patterns, and a rough secret scan.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (file) => readFile(path.join(root, file), "utf8");
const problems = [];

const meta = JSON.parse(await read("userscript.meta.json"));
const bundle = await read("seentao-helper.user.js");

for (const key of ["name", "namespace", "version", "description", "license", "match", "grant", "connect"]) {
  if (!meta[key] || (Array.isArray(meta[key]) && meta[key].length === 0)) problems.push(`meta.${key} missing`);
}
if (!/^\d+\.\d+\.\d+$/.test(meta.version)) problems.push(`meta.version not semver: ${meta.version}`);
if (!bundle.startsWith("// ==UserScript==")) problems.push("bundle has no userscript header");
if (!bundle.includes(`// @version      ${meta.version}`)) problems.push("bundle version differs from meta");
if (Buffer.byteLength(bundle, "utf8") > 2 * 1024 * 1024) problems.push("bundle exceeds Greasy Fork 2 MB limit");

const forbidden = [
  /eval\s*\(/,
  /new Function\s*\(/,
  /document\.write\s*\(/,
  /@require\s+http:\/\//,
  /innerHTML\s*=/,
  /sendBeacon\s*\(/,
  /new WebSocket\s*\(/,
  /@connect\s+http:\/\//,
  /userToken\s*[:=]\s*["'][0-9a-f]{20,}/i,
];
for (const pattern of forbidden) {
  if (pattern.test(bundle)) problems.push(`forbidden pattern in bundle: ${pattern}`);
}

const secretPatterns = [
  /userToken=[0-9a-f]{32}/i,
  /1[3-9]\d{9}/,
  /AKID[A-Za-z0-9]{10,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];
for (const pattern of secretPatterns) {
  if (pattern.test(bundle)) problems.push(`possible secret in bundle: ${pattern}`);
}

if (problems.length) {
  console.error("check failed:");
  for (const problem of problems) console.error(" - " + problem);
  process.exit(1);
}
console.log(`checks passed · ${Buffer.byteLength(bundle, "utf8")} bytes · v${meta.version}`);
