import { clamp, ease } from "./math.js";

/** Splits a line into caption cards of a few words and gives every word a time. Word times from a voice file win. */
export function cards(line, dur) {
  const words = line.words ?? (() => {
    const list = line.text.replace(/\[[^\]]*\]/g, "").trim().split(/\s+/), weight = list.map((w) => w.replace(/[^a-z0-9]/gi, "").length + 2 + (/[.,!?…]$/.test(w) ? 3 : 0)), sum = weight.reduce((a, b) => a + b, 0);
    const span = line.dur ?? Math.min(dur - line.at - 0.05, Math.max(0.5, sum * 0.058)); let t = line.at;
    return list.map((w, i) => { const o = { w, from: t, to: t + (weight[i] / sum) * span }; t = o.to; return o; });
  })();
  const out = []; let card = [];
  for (const w of words) { card.push(w); const n = card.reduce((a, x) => a + x.w.length + 1, 0); if (n > 15 || card.length === 4 || /[.!?…]["']?$/.test(w.w)) { out.push(card); card = []; } }
  if (card.length) out.push(card);
  return out.map((c, i) => ({ words: c, from: c[0].from, to: out[i + 1] ? out[i + 1][0].from : c.at(-1).to + (line.hold ?? 0.35) }));
}

/** Draws the caption for shot time t. Everything stays inside the area that phone apps keep free. */
export function drawCaption(g, W, H, lines, t, colors, dur) {
  for (const line of lines) for (const c of (line.cards ??= cards(line, dur))) {
    if (t < c.from || t >= Math.min(c.to, dur)) continue;
    const tall = H > W, size = Math.round(tall ? W * 0.082 : H * 0.064), y = H * (tall ? 0.735 : 0.86), max = W * (tall ? 0.8 : 0.7);
    g.save(); g.font = `800 ${size}px Lexend`; g.textBaseline = "alphabetic"; g.lineJoin = "round"; g.textAlign = "left";
    const space = size * 0.27, rows = [[]]; let x = 0;
    for (const w of c.words) { const text = line.upper === false ? w.w : w.w.toUpperCase(), tw = g.measureText(text).width; if (x + tw > max && x) { rows.push([]); x = 0; } rows.at(-1).push({ ...w, text, tw }); x += tw + space; }
    const pop = 0.86 + 0.14 * ease.back(clamp((t - c.from) / 0.14));
    rows.forEach((row, i) => {
      const width = row.reduce((a, w) => a + w.tw + space, -space); g.save(); g.translate(W / 2, y + i * size * 1.14); g.scale(pop, pop); let px = -width / 2;
      for (const w of row) {
        const live = t >= w.from; g.globalAlpha = live ? 1 : 0.42;
        g.lineWidth = size * 0.24; g.strokeStyle = "rgba(8,8,16,.9)"; g.strokeText(w.text, px, 0);
        g.fillStyle = live && t < w.to + 0.04 ? colors[line.who] ?? "#ffffff" : "#ffffff"; g.fillText(w.text, px, 0); px += w.tw + space;
      }
      g.restore();
    });
    g.restore(); return;
  }
}
