// Generates the master icon + splash images for Capacitor's @capacitor/assets
// to consume. Outputs to /assets where @capacitor/assets expects them.
//
// Design: Inside Weather logo — a rounded frame holding a sun, soft cloud,
// and a drop of rain. Brand colors: deep plum surface, neon mint sun, soft
// magenta cloud. Same visual language as the in-app SVG logo.

import sharp from "sharp";
import { mkdir, writeFile } from "fs/promises";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const assetsDir = resolve(root, "assets");

await mkdir(assetsDir, { recursive: true });

// ---------------------------------------------------------------------------
// Colors — match index.css brand tokens
// ---------------------------------------------------------------------------
const PLUM_DEEP = "#252336"; // background
const PLUM = "#2D2B3A";       // frame fill
const MINT = "#4AEEA0";       // sun (brand-green)
const MINT_GLOW = "#7DFFC0";  // sun rim
const MAGENTA = "#FF6B9D";    // cloud
const MAGENTA_SOFT = "#FFB3CC"; // cloud highlight
const CREAM = "#FFF7ED";      // raindrop highlight

// ---------------------------------------------------------------------------
// Foreground SVG — the logo glyph, centered, with comfortable padding for
// adaptive icon safe area (66% inner). Used for the icon's foreground layer.
// ---------------------------------------------------------------------------
const fgSvg = (size) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${MINT_GLOW}" stop-opacity="1"/>
      <stop offset="60%" stop-color="${MINT}" stop-opacity="1"/>
      <stop offset="100%" stop-color="${MINT}" stop-opacity="0.85"/>
    </radialGradient>
    <linearGradient id="cloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${MAGENTA_SOFT}"/>
      <stop offset="100%" stop-color="${MAGENTA}"/>
    </linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4"/>
    </filter>
  </defs>

  <!-- Centered glyph at safe area. The viewbox is 1024 so the safe inner
       region is about 696x696 starting at (164,164). Logo lives in 600x600. -->
  <g transform="translate(212, 212)">
    <!-- Frame — rounded square, the "inside" -->
    <rect x="20" y="20" width="560" height="560" rx="120"
          fill="${PLUM}" stroke="${MINT}" stroke-width="14"/>

    <!-- Sun glow (soft) -->
    <circle cx="220" cy="225" r="120" fill="url(#sunGlow)" opacity="0.35" filter="url(#soft)"/>
    <!-- Sun -->
    <circle cx="220" cy="225" r="80" fill="url(#sunGlow)"/>
    <circle cx="220" cy="225" r="80" fill="none" stroke="${MINT_GLOW}" stroke-width="3" opacity="0.6"/>

    <!-- Cloud — three soft scallops -->
    <g transform="translate(0, 40)">
      <ellipse cx="280" cy="370" rx="60" ry="48" fill="url(#cloudGrad)"/>
      <ellipse cx="370" cy="350" rx="80" ry="60" fill="url(#cloudGrad)"/>
      <ellipse cx="450" cy="380" rx="55" ry="44" fill="url(#cloudGrad)"/>
      <rect x="220" y="370" width="280" height="50" rx="25" fill="url(#cloudGrad)"/>
      <!-- highlight -->
      <ellipse cx="320" cy="345" rx="45" ry="14" fill="${MAGENTA_SOFT}" opacity="0.6"/>
    </g>

    <!-- Raindrop -->
    <g transform="translate(330, 480)">
      <path d="M 30 0 Q 50 30 50 50 Q 50 75 30 75 Q 10 75 10 50 Q 10 30 30 0 Z"
            fill="${MAGENTA}"/>
      <ellipse cx="22" cy="40" rx="6" ry="14" fill="${CREAM}" opacity="0.7"/>
    </g>
  </g>
</svg>`;

// ---------------------------------------------------------------------------
// Background SVG — the deep plum gradient that fills behind the foreground
// in adaptive icons. Subtle radial glow so it's not flat.
// ---------------------------------------------------------------------------
const bgSvg = (size) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="bg" cx="35%" cy="30%" r="80%">
      <stop offset="0%" stop-color="#3A3550"/>
      <stop offset="60%" stop-color="${PLUM_DEEP}"/>
      <stop offset="100%" stop-color="#1A1825"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- Tiny constellation of dots, just for warmth -->
  <circle cx="180" cy="160" r="3" fill="${MINT}" opacity="0.4"/>
  <circle cx="860" cy="220" r="4" fill="${MAGENTA}" opacity="0.35"/>
  <circle cx="780" cy="820" r="3" fill="${MINT_GLOW}" opacity="0.3"/>
  <circle cx="200" cy="880" r="4" fill="${MAGENTA_SOFT}" opacity="0.4"/>
</svg>`;

// ---------------------------------------------------------------------------
// Splash SVG — full plum background, logo centered smaller, wordmark below.
// ---------------------------------------------------------------------------
const splashSvg = (w, h) => {
  const cx = w / 2;
  const cy = h / 2;
  const logoSize = Math.min(w, h) * 0.32;
  const logoX = cx - logoSize / 2;
  const logoY = cy - logoSize / 2 - h * 0.05;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#3A3550"/>
      <stop offset="60%" stop-color="${PLUM_DEEP}"/>
      <stop offset="100%" stop-color="#16141F"/>
    </radialGradient>
    <radialGradient id="sunGlow2" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${MINT_GLOW}"/>
      <stop offset="100%" stop-color="${MINT}"/>
    </radialGradient>
    <linearGradient id="cloudGrad2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${MAGENTA_SOFT}"/>
      <stop offset="100%" stop-color="${MAGENTA}"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>

  <g transform="translate(${logoX}, ${logoY}) scale(${logoSize / 600})">
    <rect x="20" y="20" width="560" height="560" rx="120"
          fill="${PLUM}" stroke="${MINT}" stroke-width="14"/>
    <circle cx="220" cy="225" r="80" fill="url(#sunGlow2)"/>
    <g transform="translate(0, 40)">
      <ellipse cx="280" cy="370" rx="60" ry="48" fill="url(#cloudGrad2)"/>
      <ellipse cx="370" cy="350" rx="80" ry="60" fill="url(#cloudGrad2)"/>
      <ellipse cx="450" cy="380" rx="55" ry="44" fill="url(#cloudGrad2)"/>
      <rect x="220" y="370" width="280" height="50" rx="25" fill="url(#cloudGrad2)"/>
    </g>
    <g transform="translate(330, 480)">
      <path d="M 30 0 Q 50 30 50 50 Q 50 75 30 75 Q 10 75 10 50 Q 10 30 30 0 Z"
            fill="${MAGENTA}"/>
    </g>
  </g>

  <text x="${cx}" y="${cy + h * 0.22}"
        font-family="Inter, system-ui, sans-serif"
        font-weight="700"
        font-size="${Math.min(w, h) * 0.045}"
        letter-spacing="${Math.min(w, h) * 0.004}"
        text-anchor="middle"
        fill="${MINT}"
        opacity="0.95">
    INSIDE WEATHER
  </text>
  <text x="${cx}" y="${cy + h * 0.27}"
        font-family="ui-monospace, Menlo, monospace"
        font-size="${Math.min(w, h) * 0.018}"
        letter-spacing="${Math.min(w, h) * 0.003}"
        text-anchor="middle"
        fill="#9B96B0">
    // what's the forecast in there today?
  </text>
</svg>`;
};

async function svgToPng(svg, outPath, width, height) {
  await sharp(Buffer.from(svg))
    .resize(width, height)
    .png()
    .toFile(outPath);
  console.log("wrote", outPath);
}

// Master assets — @capacitor/assets reads these.
await svgToPng(fgSvg(1024), resolve(assetsDir, "icon-only.png"), 1024, 1024);
await svgToPng(fgSvg(1024), resolve(assetsDir, "icon-foreground.png"), 1024, 1024);
await svgToPng(bgSvg(1024), resolve(assetsDir, "icon-background.png"), 1024, 1024);
await svgToPng(splashSvg(2732, 2732), resolve(assetsDir, "splash.png"), 2732, 2732);
await svgToPng(splashSvg(2732, 2732), resolve(assetsDir, "splash-dark.png"), 2732, 2732);

// Also save the SVG sources so they're easy to tweak.
await writeFile(resolve(assetsDir, "_source-foreground.svg"), fgSvg(1024));
await writeFile(resolve(assetsDir, "_source-background.svg"), bgSvg(1024));
await writeFile(resolve(assetsDir, "_source-splash.svg"), splashSvg(2732, 2732));

console.log("done");
