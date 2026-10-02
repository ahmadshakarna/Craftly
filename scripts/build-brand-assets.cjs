const fs = require("node:fs");
const sharp = require("sharp");
const path = require("node:path");

/** Render a maintained vector mark into native launcher sizes, without editing vendor assets. */
async function run() {
  const dir = path.resolve("assets/branding"); fs.mkdirSync(dir, { recursive: true });
  const mark = '<path d="M710 330 A280 280 0 1 0 710 694" fill="none" stroke="white" stroke-width="110" stroke-linecap="round"/><path d="M724 465 L794 512 L724 559 L654 512Z" fill="#93C5FD"/>';
  const svg = (background = true, mono = false) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${background ? '<rect width="1024" height="1024" rx="0" fill="#2563EB"/>' : ""}<g transform="translate(102 102) scale(.8)">${mono ? mark.replaceAll('#93C5FD','white') : mark}</g></svg>`;
  fs.writeFileSync(path.join(dir, "craftly.svg"), svg());
  await sharp(Buffer.from(svg())).png().toFile(path.join(dir, "icon.png"));
  await sharp(Buffer.from(svg())).resize(160).png().toFile(path.join(dir, "mark.png"));
  await sharp(Buffer.from(svg())).resize(64).png().toFile(path.join(dir, "favicon.png"));
  await sharp(Buffer.from(svg(false))).png().toFile(path.join(dir, "foreground.png"));
  await sharp(Buffer.from(svg(false,true))).png().toFile(path.join(dir, "monochrome.png"));
  // Only compression/resizing for delivery: the generated compositions remain unchanged.
  for (const slug of ["cleaning","plumbing","electrical","carpentry","ac-repair","painting","home-salon","automotive"])
    await sharp(`assets/services/${slug}.png`).resize(720,720,{fit:"inside"}).jpeg({ quality: 82, mozjpeg: true }).toFile(`assets/services/${slug}.jpg`);
}
run().catch(() => { console.error("Brand asset rendering failed"); process.exitCode = 1; });
