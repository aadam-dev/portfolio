// Draw every app icon and favicon from src/lib/mark.json: node scripts/icons.mjs
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const at = (p) => new URL(`../${p}`, import.meta.url).pathname;
const { large, small } = JSON.parse(readFileSync(at("src/lib/mark.json"), "utf8"));
const INK = "#121110";
const CREAM = "#f2eee6";
const ORANGE = "#ff5b1f";
const draw = (m, legs, bars) => `<path d="${m.legs}" fill="none" stroke="${legs}" stroke-width="${m.weight}" stroke-miterlimit="10"/>${m.bars.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bars}"/>`).join("")}`;
const svg = (inner, { bg, k = 1, r = 0 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${bg ? `<rect width="64" height="64" rx="${r}" fill="${bg}"/>` : ""}<g transform="translate(32 32) scale(${k}) translate(-32 -32)">${inner}</g></svg>`;
const png = (s, size) => sharp(Buffer.from(s), { density: Math.max(72, (72 * size) / 64) }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

const tile = (k) => svg(draw(large, CREAM, ORANGE), { bg: INK, k });
for (const [file, size, k] of [["icon-192", 192, 0.86], ["icon-512", 512, 0.86], ["maskable-512", 512, 0.68], ["apple-180", 180, 0.82]]) writeFileSync(at(`public/office-app/${file}.png`), await png(tile(k), size));
writeFileSync(at("public/office-app/badge-96.png"), await png(svg(draw(small, "#fff", "#fff")), 96));
writeFileSync(at("public/office-app/mark-64.png"), await png(svg(draw(large, INK, "#e2480f")), 64));
writeFileSync(at("src/app/apple-icon.png"), await png(tile(0.82), 180));

// the tab icon follows the browser's light or dark look
const tab = draw(small, INK, "#e2480f").replace(`stroke="${INK}"`, 'class="l"');
writeFileSync(at("src/app/icon.svg"), svg(`<style>.l{stroke:${INK}}@media(prefers-color-scheme:dark){.l{stroke:${CREAM}}}</style>${tab}`) + "\n");
// favicon.ico for everything older: a dark tile, readable on any tab. PNGs inside an ICO wrapper.
const sizes = [16, 32, 48];
const parts = await Promise.all(sizes.map((s) => png(svg(draw(small, CREAM, ORANGE), { bg: INK, k: s === 16 ? 1 : 0.8, r: 10 }), s)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
parts.forEach((p, i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(sizes[i], o);
  head.writeUInt8(sizes[i], o + 1);
  head.writeUInt16LE(1, o + 4);
  head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(p.length, o + 8);
  head.writeUInt32LE(offset, o + 12);
  offset += p.length;
});
writeFileSync(at("src/app/favicon.ico"), Buffer.concat([head, ...parts]));
