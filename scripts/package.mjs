// c2c package <film>     puts film, captions, cover, texts and checksums into one folder. This tool cannot upload anything.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { UserError, filmDir, loadFilm, options, ffmpeg, run, clock } from "./lib/env.mjs";
import { measure } from "./check.mjs";
import { srt } from "./captions.mjs";

export async function pack(argv) {
  const o = options(argv), dir = filmDir(o._[0]), name = path.basename(dir), film = await loadFilm(dir), out = path.join(dir, "out"), p = film.publish ?? {}, dest = path.join(out, "package");
  const src = o.file ?? fs.readdirSync(out).filter((f) => f.startsWith(name + "_") && /_(1080x1920|1920x1080|1080x1080)\.mp4$/.test(f)).map((f) => path.join(out, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; if (!src) throw new UserError(`No full-size film yet. Run:  node c2c.mjs render ${o._[0]}`);
  const title = p.title ?? film.title ?? name, text = p.description ?? "", warn = []; if (!text) warn.push("no description: add publish: { description: … } to the film file"); if (title.length > 100) warn.push(`the title has ${title.length} characters, YouTube allows 100`); if (/[A-Z]:\\|\/Users\/|\/home\/|sk_[a-z0-9]{8}|@\w+\.\w{2,}/i.test(title + text)) warn.push("title or description looks like it holds a private path, key or address");
  fs.mkdirSync(dest, { recursive: true }); fs.copyFileSync(src, path.join(dest, name + ".mp4")); const mf = path.join(dir, "voices/mouths.json"); fs.writeFileSync(path.join(dest, name + ".srt"), srt(film, fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, "utf8")).words : {}));
  const at = Number(p.cover ?? film.shots[0].dur / 2); run(ffmpeg(), ["-v", "error", "-y", "-ss", String(at), "-i", src, "-frames:v", "1", "-q:v", "2", path.join(dest, "cover.jpg")]);
  const m = measure(src), files = [name + ".mp4", name + ".srt", "cover.jpg"], sums = files.map((f) => `${createHash("sha256").update(fs.readFileSync(path.join(dest, f))).digest("hex")}  ${f}`);
  fs.writeFileSync(path.join(dest, "SHA256SUMS.txt"), sums.join("\n") + "\n");
  fs.writeFileSync(path.join(dest, "UPLOAD.md"), `# ${title}\n\n${text}\n\n${(p.tags ?? []).map((t) => "#" + t.replace(/\s+/g, "")).join(" ")}\n\n- ${m.width}x${m.height}, ${clock(m.duration)}, ${(m.size / 1e6).toFixed(1)} MB, ${m.loudness ?? "no"} LUFS\n- cover from second ${at}\n\n## Before you publish\n\n- [ ] watched once from start to end, with sound\n- [ ] music, voices and names may be used publicly\n- [ ] the platform's own questions (audience, AI content, copyright check) answered by you\n- [ ] uploaded as private first\n`);
  for (const w of warn) console.log("  LOOK  " + w); console.log(`${path.relative(process.cwd(), dest)}  ready. Nothing was uploaded.`);
}
