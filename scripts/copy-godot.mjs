import { readdirSync, copyFileSync, readFileSync, writeFileSync, statSync, mkdirSync } from "fs";
import { join, extname, basename } from "path";
import { fileURLToPath } from "url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const root = join(__dirname, "..");
const src = join(root, "export");
const dest = join(root, "public", "godot");

// Files/extensions to skip when copying
const SKIP = new Set(["viewer.html", "example_code.md"]);
const SKIP_EXT = new Set([".import"]);

mkdirSync(dest, { recursive: true });

const files = readdirSync(src).filter(
  (f) => !SKIP.has(f) && !SKIP_EXT.has(extname(f)) && statSync(join(src, f)).isFile()
);

// Copy files and collect sizes for GODOT_CONFIG.fileSizes
const fileSizes = {};
for (const f of files) {
  const srcPath = join(src, f);
  const destPath = join(dest, f);
  copyFileSync(srcPath, destPath);
  const size = statSync(destPath).size;
  fileSizes[f] = size;
  console.log(`  ${f} (${size} bytes)`);
}

// Patch viewer.js: fix locateFile to resolve relative paths against the
// script directory (prefix) instead of the page URL.  The original Godot
// export assumes all files live next to the HTML page, but our Vite setup
// serves the page from "/" while Godot assets are under "/godot/".
const viewerJsPath = join(dest, "viewer.js");
let viewerJs = readFileSync(viewerJsPath, "utf8");

const OLD_LOCATE = "'locateFile': function (path) {\n\t\t\t\tif (!path.startsWith('godot.')) {\n\t\t\t\t\treturn path;\n\t\t\t\t}";
const NEW_LOCATE = "'locateFile': function (path, prefix) {\n\t\t\t\tif (!path.startsWith('godot.')) {\n\t\t\t\t\tif (path.startsWith('/') || path.startsWith('http')) return path;\n\t\t\t\t\treturn (prefix || '') + path;\n\t\t\t\t}";

if (viewerJs.includes(OLD_LOCATE)) {
  viewerJs = viewerJs.replace(OLD_LOCATE, NEW_LOCATE);
  writeFileSync(viewerJsPath, viewerJs);
  console.log("\nPatched viewer.js locateFile to resolve relative paths via script directory.");
} else if (viewerJs.includes("if (path.startsWith('/') || path.startsWith('http')) return path;")) {
  console.log("\nviewer.js locateFile already patched.");
} else {
  console.warn("\nWARNING: Could not find locateFile pattern in viewer.js — manual patch may be needed.");
}

// Print a summary that can be pasted into GODOT_CONFIG
const pck = fileSizes["viewer.pck"] ?? 0;
const wasm = fileSizes["viewer.wasm"] ?? 0;
console.log(`\nCopied ${files.length} files to public/godot/`);
console.log(`\nUpdate GODOT_CONFIG fileSizes to:`);
console.log(`  fileSizes: { "/godot/viewer.pck": ${pck}, "/godot/viewer.wasm": ${wasm} },`);

// Detect gdextension libs
const gdextLibs = files.filter(
  (f) => f !== "viewer.wasm" && f !== "viewer.side.wasm" && f.endsWith(".wasm")
);
if (gdextLibs.length) {
  console.log(`  gdextensionLibs: [${gdextLibs.map((f) => `"${f}"`).join(", ")}],`);
}
