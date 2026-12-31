# Quick start

## 1. See the example (about 2 minutes)

```
node c2c.mjs sheet smallest-guard
node c2c.mjs render smallest-guard --quality draft
```

`sheet` writes small pictures of all shots to `examples/smallest-guard/out/sheet.jpg`. The draft is a small film with sound. Leave out `--quality draft` for the full 1080x1920 version.

## 2. Make your own with Claude Code

Open the folder in Claude Code and type:

> Create a 30-second cinematic Roblox-inspired animation about an underestimated warrior who discovers an unexpected power.

Claude then

1. writes the story and shows you the script: **change it now, that is free**
2. writes `films/<name>/film.mjs` and draws a contact sheet
3. fixes what is wrong and shows you a small draft
4. renders the film with sound, checks the file and tells you what it found

Good things to say while you watch: *"0:12 to 0:14: the giant covers his face. Move the camera to the other side."* A second and a wish are enough.

More prompts to try:

- *A lighthouse keeper switches off the light, and the sea stops moving. 20 seconds, no words.*
- *Two rival cooks fight with nothing but spoons. Dawn, village, funny.*
- *Make the example film in wide format and set it in a storm.*

## 3. Or write it yourself

```
node c2c.mjs new paper-crown
node c2c.mjs preview paper-crown
```

`preview` keeps a browser warm and redraws only the shots you changed each time you save `film.mjs`. The language is explained in [film-file](film-file.md).

## 4. Finish

```
node c2c.mjs render paper-crown
node c2c.mjs check paper-crown
node c2c.mjs captions paper-crown
node c2c.mjs package paper-crown
```
