#!/usr/bin/env node
// Code to Cinema: one command for every step. `node c2c.mjs help` lists them.
import { UserError } from "./scripts/lib/env.mjs";

const COMMANDS = {
  setup: ["setup.mjs", "setup", "install packages and check this computer"],
  doctor: ["setup.mjs", "doctor", "check programs, graphics and speed"],
  new: ["new.mjs", "create", "start a film from the template"],
  validate: ["validate.mjs", "validate", "find mistakes in a film file before drawing"],
  sheet: ["frame.mjs", "sheet", "contact sheet: small pictures of every shot"],
  frame: ["frame.mjs", "frame", "single pictures at given seconds"],
  preview: ["preview.mjs", "preview", "live preview that keeps the browser warm"],
  voice: ["voice.mjs", "voice", "make voices with your signed-in ElevenLabs CLI (optional, paid)"],
  place: ["place.mjs", "place", "put voices on their seconds, mouth curves, word times"],
  sound: ["sound.mjs", "sound", "effects, ambience, music and voices in one mix"],
  render: ["render.mjs", "render", "draw the film; finished shots are kept and reused"],
  captions: ["captions.mjs", "captions", "subtitle file (.srt)"],
  hear: ["hear.mjs", "hear", "check with speech recognition that words survive the mix (optional, paid)"],
  check: ["check.mjs", "check", "test a finished film file"],
  package: ["package.mjs", "pack", "folder with everything for an upload; never uploads"],
  compare: ["compare.mjs", "compare", "compare two analytics exports you saved yourself"],
};

const [name, ...rest] = process.argv.slice(2);
if (!name || name === "help" || name === "--help") {
  console.log("Code to Cinema\n\n  node c2c.mjs <command> <film> [options]\n");
  for (const [k, [, , text]] of Object.entries(COMMANDS)) console.log(`  ${k.padEnd(10)} ${text}`);
  console.log("\nA film is a folder with a film.mjs, or its name inside films/ or examples/. See docs/quick-start.md.");
} else {
  try {
    if (!COMMANDS[name]) throw new UserError(`Unknown command "${name}". See: node c2c.mjs help`);
    const [file, fn] = COMMANDS[name];
    let mod;
    try { mod = await import(`./scripts/${file}`); } catch (e) { if (e.code === "ERR_MODULE_NOT_FOUND" && /puppeteer|three/.test(e.message)) throw new UserError("Packages are missing. Run:  node c2c.mjs setup"); throw e; }
    await mod[fn](rest);
  } catch (e) { console.error(e instanceof UserError ? `\n${e.message}` : e); process.exitCode = 1; }
}
