// c2c new <name>     copies templates/film to films/<name>, with an empty story sheet
import fs from "node:fs";
import path from "node:path";
import { ROOT, UserError, options } from "./lib/env.mjs";

export async function create(argv) {
  const name = options(argv)._[0]; if (!name || !/^[\w-]+$/.test(name)) throw new UserError("Give the film a short name with letters, digits, - or _. Example:  node c2c.mjs new paper-crown");
  const dir = path.join(ROOT, "films", name); if (fs.existsSync(dir)) throw new UserError(`films/${name} already exists. Nothing was changed.`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "film.mjs"), fs.readFileSync(path.join(ROOT, "templates/film/film.mjs"), "utf8").replaceAll("NAME", name).replace("My first film", name.replaceAll(/[-_]/g, " ")));
  fs.copyFileSync(path.join(ROOT, "templates/story.md"), path.join(dir, "story.md"));
  console.log(`films/${name}\n  story.md   plan the story here first\n  film.mjs   the film itself\n\nNext:  node c2c.mjs sheet ${name}`);
}
