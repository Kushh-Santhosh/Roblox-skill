import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const CHROME = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/three_studio/node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const OUT_PROPS = "/Users/saitejas/Downloads/roblex reels/ROBLOX ANIMATION STUDIO/three_studio/public/v2/props";
fs.mkdirSync(OUT_PROPS, { recursive: true });

const PAPER_BG = `
  background-color: #f3e7ce;
  background-image:
    radial-gradient(ellipse at center, rgba(255,248,232,0.5) 45%, rgba(188,162,126,0.42) 100%),
    repeating-linear-gradient(to bottom, transparent 0px, transparent 86px, rgba(132,160,196,0.52) 86px, rgba(132,160,196,0.52) 90px);
  background-position: 0 0, 0 180px;
`;

const ENTRIES_HTML = `<!doctype html><html><body style="margin:0;width:1400px;height:1800px;${PAPER_BG};font-family:'Bradley Hand','Snell Roundhand','Chalkboard SE',cursive;position:relative;overflow:hidden;">
  <div style="position:absolute;left:165px;top:0;bottom:0;width:4px;background:rgba(205,120,120,0.52);"></div>
  <div style="padding:180px 95px 80px 210px;color:#1b2b54;font-size:48px;line-height:90px;">
    <div style="color:#364a78;font-weight:700;">Oct 12 —</div>
    <div>Today, I forgot my Noah again.</div>
    <div>But I hope he never forgets</div>
    <div>how much his grandma loves him.</div>
    <div style="height:45px;"></div>
    <div style="color:#364a78;font-weight:700;">Oct 14 —</div>
    <div>I hope my little Noah visited me today.</div>
    <div>I don't want him to think Grandma doesn't love him.</div>
    <div style="height:45px;"></div>
    <div style="color:#364a78;font-weight:700;">Oct 16 —</div>
    <div>Today, I forgot my Noah again.</div>
    <div>I wish I could remember every moment with him.</div>
    <div>But loving my Noah stays in my heart.</div>
  </div>
</body></html>`;

const FINAL_HTML = `<!doctype html><html><body style="margin:0;width:1400px;height:1800px;${PAPER_BG};background-image:
  radial-gradient(ellipse at center, rgba(255,248,232,0.55) 45%, rgba(188,162,126,0.45) 100%),
  repeating-linear-gradient(to bottom, transparent 0px, transparent 106px, rgba(132,160,196,0.52) 106px, rgba(132,160,196,0.52) 110px);
  background-position: 0 0, 0 210px;font-family:'Bradley Hand','Snell Roundhand','Chalkboard SE',cursive;position:relative;overflow:hidden;">
  <div style="position:absolute;left:165px;top:0;bottom:0;width:4px;background:rgba(205,120,120,0.52);"></div>
  <div style="padding:210px 95px 80px 210px;color:#17254a;font-size:62px;line-height:110px;">
    <div>If you're reading this,</div>
    <div>my little boy,</div>
    <div style="height:45px;"></div>
    <div>I'm sorry I couldn't</div>
    <div>remember your face.</div>
    <div style="height:45px;"></div>
    <div>But loving you was</div>
    <div style="font-weight:700;color:#101c3b;">the one thing I never forgot.</div>
    <div style="height:75px;"></div>
    <div style="text-align:right;padding-right:60px;color:#3d2b3b;">— Love, Grandma Rose ♡</div>
  </div>
</body></html>`;

const ALBUM_SIDE_HTML = `<!doctype html><html><body style="margin:0;width:1024px;height:1024px;background:#f3e7cf;display:flex;flex-direction:column;justify-content:space-around;align-items:center;padding:36px;box-sizing:border-box;font-family:'Bradley Hand',cursive;">
  <div style="width:820px;height:410px;background:#fcfaf5;border:5px solid #bfa98e;box-shadow:0 8px 20px rgba(0,0,0,0.16);padding:26px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;">
    <div style="width:100%;height:300px;background:linear-gradient(180deg,#ffdca8,#f6b89e);border-radius:6px;display:flex;justify-content:center;align-items:center;gap:34px;">
      <div style="width:90px;height:80px;background:#fff4d8;border-radius:10px;border:5px solid #e08294;position:relative;"><div style="width:12px;height:28px;background:#ff8c42;margin:-28px auto 0;border-radius:4px;"></div></div>
      <div style="width:68px;height:86px;background:#ff7a90;border-radius:50%;"></div>
      <div style="width:68px;height:86px;background:#68b8f0;border-radius:50%;margin-top:-24px;"></div>
    </div>
    <div style="margin-top:14px;font-size:38px;color:#523a2a;">Noah's 6th Birthday!</div>
  </div>
  <div style="width:820px;height:410px;background:#fcfaf5;border:5px solid #bfa98e;box-shadow:0 8px 20px rgba(0,0,0,0.16);padding:26px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;">
    <div style="width:100%;height:300px;background:linear-gradient(180deg,#7ec4f2 0%,#9fe0fa 62%,#e8cf9b 64%,#dfc082 100%);border-radius:6px;position:relative;overflow:hidden;">
      <div style="width:76px;height:76px;background:#ffd95a;border-radius:50%;position:absolute;right:58px;top:30px;box-shadow:0 0 28px #ffe480;"></div>
      <div style="width:0;height:0;border-left:52px solid transparent;border-right:52px solid transparent;border-bottom:44px solid #e05e6a;position:absolute;left:130px;bottom:82px;"></div>
      <div style="width:6px;height:66px;background:#fff;position:absolute;left:179px;bottom:22px;"></div>
    </div>
    <div style="margin-top:14px;font-size:38px;color:#523a2a;">Summer Beach Day</div>
  </div>
</body></html>`;

for (const [html, file, w, h] of [
  [ENTRIES_HTML, "nb_entries_page.png", 1400, 1800],
  [FINAL_HTML, "nb_final_page.png", 1400, 1800],
  [ALBUM_SIDE_HTML, "album_memories_side.png", 1024, 1024],
]) {
  const tmpHtml = `/tmp/reel005_${file}.html`;
  fs.writeFileSync(tmpHtml, html);
  execFileSync(CHROME, [
    "--headless",
    "--disable-gpu",
    "--hide-scrollbars",
    `--window-size=${w},${h}`,
    `--screenshot=${path.join(OUT_PROPS, file)}`,
    `file://${tmpHtml}`,
  ]);
  console.log("SAVED", file);
}
