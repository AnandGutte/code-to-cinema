// npm run audit [-- --against <folder>]
// Looks at every file that would be published: secrets, private paths, large or binary files, licences of packages.
// --against compares with another project on this computer, to prove that nothing was copied from it.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT } from "../scripts/lib/env.mjs";

const git = spawnSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" });
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (["node_modules", ".git", ".c2c", "out", "voices"].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.relative(ROOT, path.join(d, e.name))]));
const files = (git.status === 0 && fs.existsSync(path.join(ROOT, ".git")) ? git.stdout.split("\n").filter(Boolean) : walk(ROOT)).filter((f) => fs.existsSync(path.join(ROOT, f))); let bad = 0; const fail = (t) => { bad++; console.log("  FAIL  " + t); };
const SECRET = { "private key": /-----BEGIN [A-Z ]*PRIVATE KEY/, "GitHub token": /\bgh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}/, "API key": /\bsk[-_][A-Za-z0-9_-]{20,}|\bAIza[\w-]{30,}|\bAKIA[A-Z0-9]{16}\b|\bxox[bap]-[\w-]{10,}/, "signed token": /\beyJ[\w-]{15,}\.[\w-]{15,}\./, "assigned secret": /(?:api[_-]?key|secret|passw(?:or)?d|token)["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i, "private path": /[A-Z]:[\\/]+(?:Users|Dev)[\\/]|\/(?:home|Users)\/[a-z][\w.-]+\//, "e-mail address": /\b[\w.+-]+@(?!users\.noreply)[\w-]+\.(?:com|net|org|io|dev|de|in)\b/, "voice id": /["'](?=[A-Za-z0-9]{20}["'])(?=[^"']*\d)(?=[^"']*[a-z])(?=[^"']*[A-Z])[A-Za-z0-9]{20}["']/ };
const BINARY = /\.(jpg|jpeg|png|webp|gif|woff2?)$/i; let size = 0;
for (const f of files) {
  const full = path.join(ROOT, f), n = fs.statSync(full).size; size += n; if (n > 3e6) fail(`${f} is ${(n / 1e6).toFixed(1)} MB`); if (/\.(mp4|mov|wav|mp3|zip|exe|dll|env)$/i.test(f)) fail(`${f} should not be published`); if (BINARY.test(f)) { const s = fs.readFileSync(full).toString("latin1"); for (const k of ["private path", "e-mail address"]) if (SECRET[k].test(s.slice(0, 4000))) fail(`${f}: ${k} in the picture data`); continue; }
  const text = fs.readFileSync(full, "utf8"); if (f === "LICENSE" || f === "package-lock.json" || f === path.join("tests", "audit.mjs") || f === "tests/audit.mjs") continue; for (const [k, re] of Object.entries(SECRET)) { const m = re.exec(text); if (m) fail(`${f}: ${k}, line ${text.slice(0, m.index).split("\n").length}`); }
}
console.log(`  ${files.length} files, ${(size / 1e6).toFixed(2)} MB`);
const OK = /^(MIT|ISC|0BSD|BSD-[23]-Clause|Apache-2\.0|OFL-1\.1|BlueOak-1\.0\.0|Python-2\.0)$/, lock = path.join(ROOT, "package-lock.json"), list = [];
if (fs.existsSync(lock) && fs.existsSync(path.join(ROOT, "node_modules"))) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(lock, "utf8")).packages)) { const pj = path.join(ROOT, k, "package.json"); if (!k || !fs.existsSync(pj)) continue; const p = JSON.parse(fs.readFileSync(pj, "utf8")), lic = typeof p.license === "string" ? p.license : p.license?.type ?? v.license ?? "none"; list.push([p.name, p.version, lic]); if (!OK.test(lic)) fail(`package ${p.name}: licence "${lic}"`); }
console.log(`  ${list.length} packages: ${Object.entries(list.reduce((a, [, , l]) => ({ ...a, [l]: (a[l] ?? 0) + 1 }), {})).map(([l, n]) => `${n} ${l}`).join(", ")}`);
const notices = fs.readFileSync(path.join(ROOT, "THIRD_PARTY_NOTICES.md"), "utf8"); for (const [n] of list) if (!notices.includes("`" + n + "`")) fail(`package ${n} is missing in THIRD_PARTY_NOTICES.md`);
if (!fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8").includes("Apache License")) fail("LICENSE");

const i = process.argv.indexOf("--against");
if (i > 0) {
  // share of eight-word runs that also occur in the other project
  const tokens = (t) => t.replace(/\s+/g, " ").match(/[A-Za-z_$][\w$]*|\d+\.?\d*|[^\s\w]/g) ?? [], grams = (t) => { const a = tokens(t), s = new Set(); for (let k = 0; k + 12 <= a.length; k++) s.add(a.slice(k, k + 12).join(" ")); return s; };
  const src = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (/^(node_modules|out|\.git)$/.test(e.name) ? [] : e.isDirectory() ? src(path.join(d, e.name)) : /\.(m?js|md|sh|py|html)$/.test(e.name) ? [path.join(d, e.name)] : [])), theirs = new Map(); for (const f of src(path.resolve(process.argv[i + 1]))) for (const g of grams(fs.readFileSync(f, "utf8"))) if (!theirs.has(g)) theirs.set(g, path.basename(f));
  let worst = 0; for (const f of files.filter((x) => /\.(m?js|md|html)$/.test(x))) { const g = [...grams(fs.readFileSync(path.join(ROOT, f), "utf8"))], hit = g.filter((x) => theirs.has(x)), p = g.length ? (hit.length / g.length) * 100 : 0; worst = Math.max(worst, p); if (hit.length) console.log(`  ${p.toFixed(2).padStart(6)} %  ${f}: ${hit.length} of ${g.length} runs, for example  ${hit[0]}   (${theirs.get(hit[0])})`); }
  console.log(`  compared with ${theirs.size} runs of 12 symbols; highest share in one file ${worst.toFixed(2)} %`);
}
console.log(bad ? `\n${bad} problem(s)` : "\nNothing to complain about."); process.exitCode = bad ? 1 : 0;
