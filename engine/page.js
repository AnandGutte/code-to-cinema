// Runs in the browser. The tools talk to window.c2c; opened by hand, the page plays the film in a loop.
import { Film } from "./film.js";

let film;
const blob = (canvas, type, q) => new Promise((ok) => canvas.toBlob(ok, type, q));

window.c2c = {
  async open(o) {
    await document.fonts.load("800 40px Lexend");
    const def = (await import(`/film/film.mjs?v=${o.version ?? Date.now()}`)).default;
    const voices = o.voices ? await fetch("/film/voices/mouths.json").then((r) => (r.ok ? r.json() : null)) : null;
    if (voices) for (const [shotIndex, s] of def.shots.entries()) for (const [i, l] of (s.say ?? []).entries()) l.words = voices.words?.[`${s.id ?? shotIndex}/${i}`] ?? l.words;
    if (voices) for (const v of Object.values(voices.mouths)) v.level = Uint8Array.from(atob(v.data), (c) => c.charCodeAt(0)).map ? Array.from(atob(v.data), (c) => c.charCodeAt(0) / 255) : [];
    film?.renderer.dispose();
    film = new Film(def, { ...o, voices: voices?.mouths });
    return { duration: film.duration, starts: film.starts };
  },
  /** Draws pictures first … last and posts each one to the local tool server. */
  async run({ job, first, last, quality = 0.96 }) {
    for (let n = first; n <= last; n++) {
      const canvas = film.seek(n / film.fps + 1e-5);
      const r = await fetch(`/frame/${job}/${n}`, { method: "POST", body: await blob(canvas, "image/jpeg", quality) });
      if (!r.ok) throw Error("the tool server stopped");
    }
  },
  async still({ t, type = "image/jpeg", quality = 0.93 }) {
    const b = await blob(film.seek(t), type, quality);
    return new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(",")[1]); f.readAsDataURL(b); });
  },
  async inspect({ t }) { return film.inspect(t); },
  gpu() { const g = document.createElement("canvas").getContext("webgl2"), e = g?.getExtension("WEBGL_debug_renderer_info"); return g ? g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) : "none"; },
};

if (new URLSearchParams(location.search).has("play")) {
  const { duration } = await window.c2c.open({ width: 540, height: 960 });
  document.body.append(film.canvas); const t0 = performance.now();
  (function loop() { film.seek(((performance.now() - t0) / 1000) % duration); requestAnimationFrame(loop); })();
}
