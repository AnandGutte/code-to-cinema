// A local server for engine and film files, and headless browsers that draw pictures.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { ROOT, browser, settings } from "./env.mjs";

const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };

/** Serves only engine/, node_modules/ and the film folder, only to this computer. */
export async function serve(dir, onFrame) {
  const roots = { engine: path.join(ROOT, "engine"), node_modules: path.join(ROOT, "node_modules"), film: dir };
  const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname), [, top, ...rest] = url.split("/");
    if (req.method === "POST" && top === "frame" && onFrame) {
      const parts = []; for await (const c of req) parts.push(c);
      try { await onFrame(rest[0], Number(rest[1]), Buffer.concat(parts)); res.end(); } catch { res.writeHead(500).end(); }
      return;
    }
    const base = roots[top], file = base && path.resolve(base, rest.join("/"));
    if (!base || !(file + path.sep).startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(url === "/favicon.ico" ? 204 : 404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

export const ANGLE = { win32: ["gl", "d3d11"], darwin: ["metal", "gl"], linux: ["gl-egl", "vulkan", "swiftshader"] }[process.platform] ?? ["default"];

export async function openPage(url, o, angle = process.env.C2C_ANGLE ?? settings().angle ?? ANGLE[0]) {
  const exe = browser(), shell = /headless-shell/.test(exe);
  const b = await puppeteer.launch({
    executablePath: exe, headless: shell ? "shell" : true, protocolTimeout: 0,
    args: [`--use-angle=${angle}`, "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--mute-audio", "--hide-scrollbars", ...(process.env.CI ? ["--no-sandbox"] : [])],
  });
  const page = await b.newPage(), problems = [];
  page.on("pageerror", (e) => problems.push(e.stack ?? e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text())) problems.push(m.text()); });
  await page.goto(`${url}/engine/page.html`);
  const fail = (e) => Error([e.message, ...problems].join("\n"));
  await page.waitForFunction("window.c2c", { timeout: 30000 }).catch((e) => { throw fail(e); });
  const call = (name, arg) => page.evaluate((n, a) => window.c2c[n](a), name, arg).catch((e) => { throw fail(e); });
  const info = o ? await call("open", o) : null;
  return { browser: b, page, call, info, problems, close: () => b.close().catch(() => {}) };
}
