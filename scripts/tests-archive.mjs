// v338: AI Studio imports at most 1,000 files from GitHub, so the 187 test files travel packed in ONE file,
// dev/tests.tgz (same paths inside). Before testing: `npm run tests:unpack`. After adding / changing tests:
// `npm run tests:pack` (writes dev/tests.tgz again and removes the loose test files so the repo stays small).
// Loose *.test.* files are in .gitignore, so they never get pushed by accident.
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// v464: fileURLToPath — the URL form kept "%20" for spaces, so folders like "YBEX UNIQUE/…" failed on a Mac
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVE = path.join(ROOT, "dev", "tests.tgz");
const mode = process.argv[2];
// v582: things the website / server never read (phone app projects, SQL, how-to docs) travel in ONE file too, dev/extras.tgz.
// AI Studio drops every file after the 1,000th (alphabetical) without stopping — on 23 Dec that cut off src/ugcv2 and src/utils.
const EXTRAS = path.join(ROOT, "dev", "extras.tgz");
const EXTRA_PATHS = ["android-app", "android-overrides", "ios-app", "twa-manifest.json", "scripts/sql", "scripts/brand", "scripts/landing", "scripts/mac-local.sh", "scripts/ios-local.sh", "scripts/generate-pwa-icons.mjs", "docs/setup", "docs/database", "docs/sessions", "cloudflare"];
const MAX_FILES = 985;
function countFiles(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", "dev-dist", ".git"].includes(e.name)) continue;
    n += e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1;
  }
  return n;
}

function listTests(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", ".git", "dev"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listTests(p, out);
    else if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(e.name)) out.push(path.relative(ROOT, p));
  }
  return out;
}

// v588: `protect:check` and `verify` use --if-missing: unpacking again put old copies over test / Android files just edited
if (mode === "unpack" && process.argv[3] === "--if-missing" && fs.existsSync(path.join(ROOT, "backend", "protectedFlows.test.ts"))) {
  console.log("Test files are already unpacked.");
} else if (mode === "unpack") {
  if (fs.existsSync(EXTRAS)) execFileSync("tar", ["-xzf", EXTRAS, "-C", ROOT], { stdio: "inherit" });
  if (!fs.existsSync(ARCHIVE)) { console.log("No dev/tests.tgz — nothing to unpack."); process.exit(0); }
  execFileSync("tar", ["-xzf", ARCHIVE, "-C", ROOT], { stdio: "inherit" });
  console.log(`Unpacked ${listTests(ROOT).length} test files.`);
} else if (mode === "pack") {
  const extras = EXTRA_PATHS.filter((p) => fs.existsSync(path.join(ROOT, p)));
  if (extras.length) {
    fs.mkdirSync(path.dirname(EXTRAS), { recursive: true });
    execFileSync("tar", ["-czf", EXTRAS, "-C", ROOT, "--exclude=node_modules", "--exclude=android-app/android", "--exclude=ios-app/ios", "--exclude=*.keystore", "--exclude=*.jks", ...extras], { stdio: "inherit" });
    const inside = execFileSync("tar", ["-tzf", EXTRAS], { encoding: "utf8" });
    for (const p of extras) if (!inside.includes(p)) throw new Error(`${p} did not get into dev/extras.tgz`);
    for (const p of extras) if (!fs.existsSync(path.join(ROOT, p, "node_modules"))) fs.rmSync(path.join(ROOT, p), { recursive: true, force: true });
  }
  process.on("exit", () => {
    const n = countFiles(ROOT); console.log(`Repo now has ${n} files (AI Studio takes at most 1,000).`);
    if (n > MAX_FILES) { console.error(`✗ Too many files: keep it at ${MAX_FILES} or less, or AI Studio silently drops the rest.`); process.exitCode = 1; }
  });
  const files = listTests(ROOT).sort();
  if (!files.length) { console.log("No loose test files — dev/tests.tgz left as it is."); process.exit(0); }
  fs.mkdirSync(path.dirname(ARCHIVE), { recursive: true });
  const listFile = path.join(ROOT, "dev", ".tests-list.txt");
  fs.writeFileSync(listFile, files.join("\n") + "\n");
  execFileSync("tar", ["-czf", ARCHIVE, "-C", ROOT, "-T", listFile], { stdio: "inherit" });
  fs.unlinkSync(listFile);
  for (const f of files) fs.unlinkSync(path.join(ROOT, f));
  console.log(`Packed ${files.length} test files into dev/tests.tgz and removed the loose copies.`);
} else {
  console.log("Usage: node scripts/tests-archive.mjs unpack|pack");
  process.exit(1);
}
