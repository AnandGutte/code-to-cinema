# Code to Cinema

**A Claude Code skill that turns a story idea into a short animated film with block characters.** No Blender, no game engine, no video generator: Claude writes the film as code, and the included engine draws it with camera work, effects, captions, sound and music.

![Six pictures from the example film: a small guard, a lava giant, and the shadow that stands up behind the guard](assets/smallest-guard.jpg)

## 1. Install the skill

You need:

- [Claude Code](https://claude.com/claude-code) (paid Claude plan or API account)
- [Node.js](https://nodejs.org) 22.12 or newer
- FFmpeg: Windows `winget install Gyan.FFmpeg`, macOS `brew install ffmpeg`, Linux `sudo apt install ffmpeg`
- Chrome, Edge or Chromium

Then run:

```
git clone https://github.com/AnandGutte/code-to-cinema.git
cd code-to-cinema
node c2c.mjs setup
```

`setup` ends with `Ready.` or tells you what is missing. No Git? Use **Code → Download ZIP** on this page, unpack it and run `setup` in that folder.

## 2. Give Claude an animation prompt

Open the `code-to-cinema` folder in Claude Code. The skill is found on its own. Describe your film:

> Create a 30-second cinematic Roblox-inspired animation about an underestimated warrior who discovers an unexpected power.

More ideas:

> A lighthouse keeper switches off the light, and the sea stops moving. 20 seconds, no words.

> Two rival cooks fight with nothing but spoons. Dawn, village, funny.

> Make the example film in wide format and set it in a storm.

## 3. Generate the animation

Claude shows you the script first. Change what you don't like, then say yes. It draws a contact sheet with small pictures of every shot, repairs mistakes and renders the film with sound to `films/<name>/out/`.

Want a change? Name the second and the wish: *"0:12, the giant covers his face. Move the camera to the other side."* Only the changed shots are drawn again.

The prompt about the warrior became *The Hungry Blade*:

![Thirty pictures from The Hungry Blade: an arena of burning swords, a furnace giant, and a small fighter whose dark blade swallows its fire](assets/the-hungry-blade.jpg)

## Try the example

[The Smallest Guard](examples/smallest-guard/film.mjs), 32 seconds, is included:

```
node c2c.mjs sheet smallest-guard
node c2c.mjs render smallest-guard --quality draft
```

![Contact sheet of The Smallest Guard: twelve shots with three small pictures each](assets/contact-sheet.jpg)

Leave out `--quality draft` for the full 1080x1920 film. `node c2c.mjs help` lists all commands.

## Voices (optional)

Films work with captions, effects and music made by code, free of charge. For spoken voices, sign in to your own ElevenLabs CLI. Claude shows the cost and waits for your yes. See [voice and audio](docs/voice-and-audio.md).

## Good to know

- Simple block hands, no lip shapes, no cloth simulation, no water. The first version of a film usually needs a few repairs
- Rendering is tested on Windows 11. Linux and macOS are not yet fully verified
- Without a graphics card it works, but slowly

**Reference for Claude and for you:** [film file](docs/film-file.md) · [characters](docs/characters.md) · [animation](docs/animation.md) · [camera and lighting](docs/camera-and-lighting.md) · [combat and effects](docs/combat-and-effects.md) · [voice and audio](docs/voice-and-audio.md) · [rendering](docs/rendering.md) · [troubleshooting](docs/troubleshooting.md)

## Credits

Inspired by **aura-reel** by **Rev AI** ([video](https://www.youtube.com/watch?v=dGNWj5YkXU4)). Code to Cinema was written independently and contains nothing from it. The two short films in the tutorial, *The Sky Is Green* and *The Last Straw*, were made with aura-reel, not with this toolkit. More in [ATTRIBUTION.md](ATTRIBUTION.md).

Not connected to, or endorsed by, Roblox Corporation, Anthropic, ElevenLabs or Rev AI.

## License

[Apache License 2.0](LICENSE), Copyright 2026 Anand Gutte. You may use, change and share it, also commercially, under its terms. Keep `LICENSE` and `NOTICE` when you redistribute it. Packages it uses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

**Your films are yours.** No watermark, no required credit.

## Recommended attribution

Never required, always welcome:

> Made with Code to Cinema by Anand Gutte, https://github.com/AnandGutte/code-to-cinema
