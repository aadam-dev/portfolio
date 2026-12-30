// Build the press kit into public/press: logo (SVG and PNG), colours, bios, a one-page PDF and a zip.
//   1. run the site (npm run dev), 2. node scripts/press-kit.mjs [http://localhost:3100]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "public", "press");
const base = process.argv[2] ?? "http://localhost:3100";
const press = JSON.parse(fs.readFileSync(path.join(root, "src/lib/press.json"), "utf8"));
fs.mkdirSync(out, { recursive: true });

// outlined, so it looks the same without the font
const { large, word } = JSON.parse(fs.readFileSync(path.join(root, "src/lib/mark.json"), "utf8"));
const mark = `<path d="${large.legs}" fill="none" stroke="#121110" stroke-width="${large.weight}" stroke-miterlimit="10"/>${large.bars.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#e2480f"/>`).join("")}`;
fs.writeFileSync(path.join(out, "aadam-mark.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 64 64">${mark}</svg>\n`);
fs.writeFileSync(
  path.join(out, "aadam-logo.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="180" viewBox="0 0 ${word.width * 1.28 + 168} 180"><g transform="translate(8 20) scale(2.1)">${mark}</g><path transform="translate(158 138) scale(1.28)" fill="#121110" d="${word.path}"/></svg>\n`,
);
fs.writeFileSync(path.join(out, "bio-short.txt"), press.short + "\n");
fs.writeFileSync(path.join(out, "bio-long.txt"), press.long + "\n");
fs.writeFileSync(path.join(out, "colours.txt"), press.colours.map(([n, c]) => `${c}  ${n}`).join("\n") + "\n");

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require(path.join(execFileSync("npm", ["root", "-g"]).toString().trim(), "playwright")));
}
// Playwright's own browser, or the Chrome already on this computer
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
await sharp(path.join(out, "aadam-logo.svg"), { density: 288 }).png().toFile(path.join(out, "aadam-logo.png"));
const doc = await browser.newPage();
await doc.goto(`${base}/press/one-pager`, { waitUntil: "networkidle" });
await doc.pdf({ path: path.join(out, "aadam-one-pager.pdf"), format: "A4", printBackground: true, margin: { top: "0", bottom: "0", left: "0", right: "0" } });
await browser.close();

const zip = path.join(out, "aadam-press-kit.zip");
fs.rmSync(zip, { force: true });
execFileSync("zip", ["-j", "-q", zip, ...["aadam-logo.svg", "aadam-mark.svg", "aadam-logo.png", "aadam-one-pager.pdf", "bio-short.txt", "bio-long.txt", "colours.txt"].map((f) => path.join(out, f))]);
for (const f of fs.readdirSync(out)) console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(0), "KB");
