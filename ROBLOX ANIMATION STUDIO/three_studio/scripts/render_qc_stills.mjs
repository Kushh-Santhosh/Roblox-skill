import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "out", "qc");
fs.mkdirSync(OUT_DIR, { recursive: true });

const FRAMES = [
  115,  // 3.83s: Rain pouring visibly + lowered bottom caption
  142,  // 4.73s: Rain frozen dead still in mid-air
  875,  // 29.17s: Winter bench Grandpa + chips beside him + sparrow plucking fry
  1015, // 33.83s: Sparrow flying away into snowy sky with golden fry in beak
  1135, // 37.83s: Wide sunset street with lane-separated NPCs walking & Milo running cleanly
  1280, // 42.67s: Fast cut visiting corner shop_dyas (`search montage`)
  1310, // 43.67s: Milo climbing up onto yellow school bus steps
  1368, // 45.60s: Top wide whole-city angle checking every frozen face across road
  1505, // 50.17s: Dual view (`sick Lucy upstairs + Milo running across town road`)
  2525, // 84.17s: "world never stopped again" -> frozen crowd suddenly moving past Milo
  2630, // 87.67s: Beach bench Milo stunned sad regret (no cartoon crying mouth/tears)
];

async function main() {
  console.log("Bundling Remotion project...");
  const serveUrl = await bundle({
    entryPoint: path.join(ROOT, "src", "index.ts"),
    publicDir: path.join(ROOT, "public"),
  });

  const browser = await openBrowser("chrome", {
    chromiumOptions: { gl: "angle" },
  });

  try {
    const composition = await selectComposition({
      serveUrl,
      id: "Final",
      puppeteerInstance: browser,
    });

    for (const f of FRAMES) {
      const outPath = path.join(OUT_DIR, `qc_${String(f).padStart(4, "0")}.jpg`);
      console.log(`Rendering frame ${f} -> ${outPath}`);
      await renderStill({
        composition,
        serveUrl,
        puppeteerInstance: browser,
        frame: f,
        output: outPath,
        imageFormat: "jpeg",
        jpegQuality: 88,
        timeoutInMilliseconds: 180000,
        chromiumOptions: { gl: "angle" },
      });
    }
    console.log("All QC stills rendered successfully.");
  } finally {
    await browser.close({ silent: false });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
