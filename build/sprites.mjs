// Sprite sheets for the Haust basemaps: highway shields, the place dot and point-feature icons.
//   node build/sprites.mjs        (after `node styles/build.mjs`; reads colors from the style files)
// Icons are drawn here as SVG on a 15-unit grid and rasterized with headless Chrome at 1x and 2x.
import { chromium } from 'playwright';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEMES = ['topographic', 'canvas', 'atlas', 'dark', 'cosmos'];
const FILE = { cosmos: 'cosmos' };   // every other theme is haust-<slug>.json

// Glyphs: white-on-badge pictographs, 15x15 grid. `g` = glyph color, `b` = badge color (for knock-outs).
const GLYPHS = {
  // train, seen head-on: body, windscreen, lamps, rails
  train: (g, b) => `<rect x="4" y="2.2" width="7" height="8.3" rx="1.6" fill="${g}"/>
    <rect x="5.2" y="3.7" width="4.6" height="2.7" rx=".5" fill="${b}"/>
    <circle cx="5.8" cy="8.5" r=".75" fill="${b}"/><circle cx="9.2" cy="8.5" r=".75" fill="${b}"/>
    <path d="M5.3 11.2 4.2 13M9.7 11.2 10.8 13" stroke="${g}" stroke-width="1.1" stroke-linecap="round"/>`,
  airport: g => `<path fill="${g}" d="M7.5 1.6c.6 0 1 .8 1 1.8V6l4.9 3v1.3L8.5 8.8v2.7l1.5 1.1v1l-2.5-.7-2.5.7v-1l1.5-1.1V8.8L1.6 10.3V9l4.9-3V3.4c0-1 .4-1.8 1-1.8z"/>`,
  // boat: funnel, cabin, hull
  ferry: g => `<path fill="${g}" d="M6.8 2.6h1.4v2h2V7.2H4.8V4.6h2zM2.3 8.3h10.4l-1.6 3.9H3.9z"/>`,
  stadium: g => `<ellipse cx="7.5" cy="7.5" rx="5" ry="3.7" fill="none" stroke="${g}" stroke-width="1.5"/>
    <ellipse cx="7.5" cy="7.5" rx="2" ry="1.1" fill="${g}"/>`,
  hospital: g => `<path fill="${g}" d="M6 3h3v3h3v3H9v3H6V9H3V6h3z"/>`,
  school: g => `<path fill="${g}" d="M7.5 3 13.6 5.8 7.5 8.6 1.4 5.8z"/>
    <path fill="${g}" d="M4 7.9v2.3c1 1 2.2 1.5 3.5 1.5s2.5-.5 3.5-1.5V7.9L7.5 9.6z"/>`,
  museum: g => `<path fill="${g}" d="M7.5 2.4l5.2 3.1v1H2.3v-1zM3.4 7.4H5V11H3.4zM6.7 7.4h1.6V11H6.7zM10 7.4h1.6V11H10zM2.3 11.6h10.4v1.3H2.3z"/>`,
};
// name -> [glyph, badge shape, which theme token colors the badge]
const ICONS = {
  rail: ['train', 'square', 'iconTransit'], metro: ['train', 'round', 'iconTransit'],
  ferry: ['ferry', 'round', 'iconTransit'], airport: ['airport', 'round', 'iconPlace'],
  stadium: ['stadium', 'square', 'iconPlace'], hospital: ['hospital', 'square', 'iconPlace'],
  school: ['school', 'square', 'iconPlace'], museum: ['museum', 'square', 'iconPlace'],
};
const CELL = 20, ICON = 19;   // sheet row is 20px; icons are a 17px badge inside a 1px ring
const SH = 16;                // route markers are 16px tall; 16px wide for 1-2 characters, 21px for 3

// Route markers, drawn like the signs: Interstate shield with its crown band, US-route shield,
// state-route circle, and a plain plate for everything else. w = width, on a 16px-tall cell.
const MARKERS = {
  i: (w, t) => { const m = w / 2, d = `M1.6 .5H${w - 1.6}Q${w - .5} .5 ${w - .5} 1.6V7C${w - .5} 11 ${m + 2.6} 14 ${m} 15.6C${m - 2.6} 14 .5 11 .5 7V1.6Q.5 .5 1.6 .5Z`;
    return `<clipPath id="ci${w}"><path d="${d}"/></clipPath><path d="${d}" fill="${t.shieldI}"/>
      <rect width="${w}" height="3.4" fill="${t.shieldIBand}" clip-path="url(#ci${w})"/>`; },
  us: (w, t) => { const m = w / 2;
    return `<path d="M1 2.6Q${w * .2} 3 ${w * .27} .8Q${m} 2.3 ${w * .73} .8Q${w * .8} 3 ${w - 1} 2.6C${w + .3} 7.5 ${w - 2} 12 ${m} 15.4C2 12 -.3 7.5 1 2.6Z"
      fill="${t.shieldFill}" stroke="${t.shieldStroke}" stroke-linejoin="round"/>`; },
  s: (w, t) => `<ellipse cx="${w / 2}" cy="8" rx="${w / 2 - .5}" ry="7.5" fill="${t.shieldFill}" stroke="${t.shieldStroke}"/>`,
  plate: (w, t) => `<rect x=".5" y="1.5" width="${w - 1}" height="13" rx="2.5" fill="${t.shieldFill}" stroke="${t.shieldStroke}"/>`,
};

function sheet(t) {
  const items = {}; let x = 0; const parts = [];
  const put = (name, w, svg, extra = {}) => {
    parts.push(`<g transform="translate(${x},0)">${svg}</g>`);
    items[name] = { x, y: 0, width: w, height: SH, ...extra }; x += w;
  };
  // long refs (4-6 characters): the plate, stretched to the text
  put('shield', SH, MARKERS.plate(SH, t), { stretchX: [[5, 11]], stretchY: [[6, 10]], content: [3, 3, 13, 13] });
  for (const [k, id] of [['plate', 'shield'], ['i', 'shield-i'], ['us', 'shield-us'], ['s', 'shield-s']])
    for (const [n, w] of [[2, 16], [3, 21]]) put(`${id}-${n}`, w, MARKERS[k](w, t));
  parts.push(`<circle cx="${x + 6}" cy="6" r="4.25" fill="${t.label}" stroke="${t.halo}" stroke-width="1.5"/>`);
  items.dot = { x, y: 0, width: 12, height: 12 }; x += 12;
  for (const [name, [glyph, shape, token]] of Object.entries(ICONS)) {
    const b = t[token], g = t.iconGlyph;
    parts.push(`<g transform="translate(${x},0)">
      <rect x="0.5" y="0.5" width="18" height="18" rx="${shape === 'round' ? 9 : 4}" fill="${b}" stroke="${t.halo}"/>
      <g transform="translate(2,2)">${GLYPHS[glyph](g, b)}</g></g>`);
    items[name] = { x, y: 0, width: ICON, height: ICON }; x += ICON;
  }
  // Star-field grain (Cosmos): a seamless 256px tile of drawn dots, used as a fill pattern on water.
  // Procedural, seeded, and ours: no telescope imagery is embedded.
  let h = CELL;
  if (t.starfield) {
    const N = 256, sf = t.starfield; let seed = 20261207;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const stars = [];
    for (let i = 0; i < 150; i++) {
      const u = rnd(), big = u > 0.965, mid = u > 0.8;
      const tint = [sf.warm, sf.cool, sf.rose || sf.warm, sf.ember || sf.warm, sf.cool, sf.warm];
      const c = big ? tint[Math.floor(rnd() * tint.length)] : mid ? (rnd() > 0.7 ? tint[Math.floor(rnd() * tint.length)] : sf.bright) : sf.faint;
      const r = big ? 0.75 : mid ? 0.5 : 0.36, o = big ? 0.6 : mid ? 0.4 : 0.26 + rnd() * 0.14;
      // keep every dot whole inside the tile so the pattern has no seam
      stars.push(`<circle cx="${(2 + rnd() * (N - 4)).toFixed(1)}" cy="${(2 + rnd() * (N - 4)).toFixed(1)}" r="${r}" fill="${c}" fill-opacity="${o.toFixed(2)}"/>`);
    }
    parts.push(`<g transform="translate(0,${CELL})">${stars.join('')}</g>`);
    items.starfield = { x: 0, y: CELL, width: N, height: N }; h = CELL + N; x = Math.max(x, N);
  }
  return { w: x, h, items,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${x}" height="${h}" viewBox="0 0 ${x} ${h}">${parts.join('')}</svg>` };
}

fs.mkdirSync(path.join(ROOT, 'sprites'), { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
for (const slug of THEMES) {
  const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles', `${FILE[slug] || 'haust-' + slug}.json`), 'utf8')).metadata['haust:tokens'];
  const s = sheet(t);
  for (const k of [1, 2]) {
    const pg = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: k });
    await pg.setContent(`<body style="margin:0;background:transparent">${s.svg}</body>`);
    const base = path.join(ROOT, 'sprites', slug + (k === 2 ? '@2x' : ''));
    await pg.screenshot({ path: base + '.png', omitBackground: true, clip: { x: 0, y: 0, width: s.w, height: s.h } });
    await pg.close();
    const json = Object.fromEntries(Object.entries(s.items).map(([n, i]) => [n, {
      x: i.x * k, y: i.y * k, width: i.width * k, height: i.height * k, pixelRatio: k,
      ...(i.stretchX ? { stretchX: i.stretchX.map(r => r.map(v => v * k)), stretchY: i.stretchY.map(r => r.map(v => v * k)),
        content: i.content.map(v => v * k) } : {}) }]));
    fs.writeFileSync(base + '.json', JSON.stringify(json));
  }
  console.log('sprites', slug, Object.keys(s.items).length, 'images');
}
await browser.close();
