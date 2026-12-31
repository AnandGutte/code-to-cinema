// c2c compare <old.csv|json> <new.csv|json>
// Puts two analytics exports side by side that you saved yourself. No account is opened and nothing is sent anywhere.
import fs from "node:fs";
import path from "node:path";
import { UserError, options } from "./lib/env.mjs";

const num = (v) => { if (typeof v === "number") return v; const s = String(v ?? "").trim(); const c = /^(?:(\d+):)?(\d+):(\d\d(?:\.\d+)?)$/.exec(s); if (c) return Number(c[1] ?? 0) * 3600 + Number(c[2]) * 60 + Number(c[3]); const n = s.replace(/[%\s]/g, "").replace(/,(?=\d{3}\b)/g, ""); return n !== "" && !Number.isNaN(Number(n)) ? Number(n) : null; };
export function read(text) {
  if (/^\s*[{[]/.test(text)) { const j = JSON.parse(text), row = Array.isArray(j) ? j[0] : j; return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, num(v)]).filter(([, v]) => v !== null)); }
  const rows = text.trim().split(/\r?\n/).map((l) => [...l.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g)].slice(0, -1).map((m) => m[1].replace(/^"|"$/g, "").replace(/""/g, '"'))), [head, ...body] = rows, row = body.find((r) => /^total/i.test(r[0])) ?? body.at(-1) ?? []; return Object.fromEntries(head.map((h, i) => [h.trim(), num(row[i])]).filter(([, v]) => v !== null));
}
export async function compare(argv) {
  const [a, b] = options(argv)._; if (!a || !b) throw new UserError("Give two files:  node c2c.mjs compare old.csv new.csv"); for (const f of [a, b]) if (!fs.existsSync(f)) throw new UserError(`"${f}" does not exist.`);
  const A = read(fs.readFileSync(a, "utf8")), B = read(fs.readFileSync(b, "utf8")), keys = Object.keys(A).filter((k) => k in B); if (!keys.length) throw new UserError("The two files have no column in common.");
  const w = Math.max(...keys.map((k) => k.length), 8); console.log(`${"".padEnd(w)}  ${path.basename(a).slice(0, 14).padStart(14)}  ${path.basename(b).slice(0, 14).padStart(14)}   change`);
  for (const k of keys) console.log(`${k.padEnd(w)}  ${String(A[k]).padStart(14)}  ${String(B[k]).padStart(14)}   ${A[k] ? ((B[k] / A[k] - 1) * 100).toFixed(1) + " %" : "-"}`);
  console.log("\nOnly compare films of the same age. A higher number has many possible reasons; one film is not proof.");
}
