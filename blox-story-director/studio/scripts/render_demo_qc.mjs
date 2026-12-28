import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "out", "demo_qc");
fs.mkdirSync(OUT_DIR, { recursive: true });

const FRAMES = [10, 45, 80, 115, 145, 185, 220, 265];

async function main() {
  const serveUrl = await bundle({
    entryPoint: path.join(ROOT, "src", "index.ts"),
    publicDir: path.join(ROOT, "public"),
  });
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
  try {
    const composition = await selectComposition({ serveUrl, id: "DemoV2", puppeteerInstance: browser });
    for (const f of FRAMES) {
      const outPath = path.join(OUT_DIR, `demo_${String(f).padStart(4, "0")}.jpg`);
      console.log("Rendering", f);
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
    console.log("DEMO_QC_OK");
  } finally {
    await browser.close({ silent: false });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
