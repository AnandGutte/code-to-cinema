# Code to Cinema

**Describe a story. Get a short cinematic film with block characters, made entirely in code.**

Code to Cinema is a skill for [Claude Code](https://claude.com/claude-code) and an animation engine of its own. Claude writes one readable film file; the engine turns it into a finished video with camera work, light, slow motion, effects, captions, sound and music. No Blender, no game engine, no video generator.

![Six pictures from the example film: a small guard, a lava giant, and the shadow that stands up behind the guard](assets/smallest-guard.jpg)

*Pictures from [The Smallest Guard](examples/smallest-guard/film.mjs), the 32-second example in this repository. Every picture and every sound in it is calculated by the code you see here.*

## Installation

About ten minutes and 200 MB. You need:

| Program | Get it |
|---|---|
| [Node.js](https://nodejs.org) 22.12 or newer | nodejs.org. Node.js 20 also works, npm then prints warnings |
| FFmpeg | Windows `winget install Gyan.FFmpeg`, macOS `brew install ffmpeg`, Linux `sudo apt install ffmpeg` |
| Chrome, Edge or Chromium | probably installed already, or `node c2c.mjs setup --browser` |
| [Claude Code](https://claude.com/claude-code) | needs a paid Claude plan or an API account. The tools also work without it, you then write the film file yourself |

```
git clone https://github.com/AnandGutte/code-to-cinema.git
cd code-to-cinema
node c2c.mjs setup
```

`setup` ends with `Ready.` or tells you what is missing. More: [docs/installation.md](docs/installation.md).

## Quick start

Draw the example as a small draft with sound (about half a minute on the laptop [below](#measured)):

```
node c2c.mjs render smallest-guard --quality draft
```

Then open the folder in Claude Code and type:

> Create a 30-second cinematic Roblox-inspired animation about an underestimated warrior who discovers an unexpected power.

Claude writes the script and shows it to you first, draws a contact sheet, repairs what is wrong, and renders the film. Step by step: [docs/quick-start.md](docs/quick-start.md).

## Examples

**The Smallest Guard**, 32 seconds, is in this repository: [examples/smallest-guard/film.mjs](examples/smallest-guard/film.mjs). `node c2c.mjs sheet smallest-guard` draws its contact sheet, three pictures for every shot. This is where mistakes are found before anything is rendered:

![Contact sheet of The Smallest Guard: twelve shots with three small pictures each](assets/contact-sheet.jpg)

The same film file in wide format:

![Three shots of the example in 16:9: the lava giant, the giant over the small guard, and the shadow behind the guard](assets/wide-format.jpg)

**The Hungry Blade**, 30 seconds, came from the one prompt above, with Claude Code and this toolkit. One picture per second:

![Thirty pictures from The Hungry Blade: an arena of burning swords, a furnace giant, and a small fighter whose dark blade swallows its fire](assets/the-hungry-blade.jpg)

## What it does

- **Story to shots.** The skill holds a tested order of work: story, your approval, shots, pictures, repair, sound, checks
- **Camera by meaning.** You say "close on Nib, slightly from below"; the engine finds the distance for vertical, wide or square
- **Performers.** Block heroes, lava golems and shadow spirits with 34 poses, 10 faces, hats, capes and props
- **Combat.** Aura, bursts, blades of light, lightning, shattering, debris, ink frames, real slow motion
- **Finds staging mistakes.** Tells you when a wall hides the hero or a speaker is outside the picture
- **Never starts over.** A stopped render continues. After a change it draws only the shots that changed
- **Sound without samples.** Effects, ambience and music are calculated and follow the film. Nothing to license
- **Voices, if you want.** ElevenLabs through your own signed-in CLI, with a cost limit, moving mouths and word-accurate captions
- **Checks the result.** Picture count, black or frozen parts, jumps, loudness, peaks

```mermaid
flowchart LR
  A[Idea] --> B[Script<br/>you approve] --> C[film.mjs] --> D[Contact sheet]
  D -->|repair| C
  D --> E[Render in pieces] --> F[Sound] --> G[Check] --> H[Upload folder]
```

## Commands

| `node c2c.mjs …` | |
|---|---|
| `setup`, `doctor` | install and test |
| `new <film>` | start from the template |
| `validate <film>` | find mistakes before drawing |
| `sheet <film>`, `frame <film> <s>`, `preview <film>` | look at it |
| `voice`, `place`, `hear` | optional voices |
| `sound <film>`, `render <film>` | make it |
| `check`, `captions`, `package` | finish it. Nothing is ever uploaded |
| `compare <old> <new>` | two analytics exports side by side |

A film is plain data:

```js
{ id: "look-behind", dur: 3.2, music: 0.08,
  camera: [{ t: 0, on: "nib.head", size: "close", yaw: 14 }, { t: 3.2, on: "nib.head", size: "extreme", yaw: 6 }],
  actors: { nib: { place: [2.2, 0, 0], pose: "guard", face: "calm" } },
  say: [{ who: "nib", at: 0.4, text: "You should look behind me." }] }
```

The whole language: [docs/film-file.md](docs/film-file.md).

`check` measures the finished file:

```
  ok    768 pictures, 768 expected
  ok    no black gaps
  ok    picture never freezes
  ok    hard jumps only at cuts and big effects
  ok    loudness -14.7 LUFS (about -14 is usual)
  ok    highest peak -1.4 dB
```

## Measured

One laptop (Windows 11, 22 threads, RTX 4070 Laptop GPU), the 32-second example in 1080x1920 at 24 pictures per second: contact sheet about 21 s, small draft about 31 s, final film with sound about 72 s. Details: [docs/rendering.md](docs/rendering.md).

Cost: the engine and its sound are free. Claude Code needs a paid plan or API use. Voices are optional and paid. See [docs/costs.md](docs/costs.md).

## Honest limits

- A block style with simple hands. No lip shapes, cloth simulation or water
- Claude's first version of a film needs a few rounds of repair. Checks measure files, they do not judge a story
- Rendering is tested on Windows 11. **Rendering on Linux and macOS is not yet fully verified**, on Linux only the unit tests have run, see [docs/platforms.md](docs/platforms.md)
- Without a graphics card it works, but slowly

## Documentation

**Start:** [installation](docs/installation.md) · [quick start](docs/quick-start.md) · [film file](docs/film-file.md) · [troubleshooting](docs/troubleshooting.md)
**Craft:** [storytelling](docs/storytelling.md) · [characters](docs/characters.md) · [animation](docs/animation.md) · [camera and lighting](docs/camera-and-lighting.md) · [combat and effects](docs/combat-and-effects.md) · [voice and audio](docs/voice-and-audio.md)
**Finish:** [rendering](docs/rendering.md) · [quality](docs/quality-assurance.md) · [publishing](docs/publishing.md) · [costs](docs/costs.md)
**Inside:** [architecture](docs/architecture.md) · [platforms](docs/platforms.md) · [contributing](CONTRIBUTING.md) · [security](SECURITY.md) · [changelog](CHANGELOG.md)

## Two films that show the workflow

Script first, then pictures, a small draft, repair of single shots, voices and sound, final render, file check: two published short films show this way of working from start to finish.

**Neither film was made with Code to Cinema.** They are older than this toolkit. They were drawn with the engine of the aura-reel skill by Rev AI, together with production code written for the films: characters, sets, effects, voice placement, sound and checks. This repository contains no picture, character or asset of the films.

- **The Sky Is Green**: [YouTube](https://www.youtube.com/shorts/rDoUXG0z-II) · [TikTok](https://www.tiktok.com/@spieler.stories/video/7725410807193799949)
- **The Last Straw**: [YouTube](https://www.youtube.com/shorts/W9M1u954B50) · [TikTok](https://www.tiktok.com/@spieler.stories/video/7725419448345152782)

## Inspiration

**aura-reel** by **Rev AI** ([video](https://www.youtube.com/watch?v=dGNWj5YkXU4)) showed that a complete reel can be made in code with Claude. Code to Cinema was written independently and contains nothing from it. More in [ATTRIBUTION.md](ATTRIBUTION.md).

Not connected to, or endorsed by, Roblox Corporation, Anthropic, ElevenLabs or Rev AI. Names are used only to describe.

## License

[Apache License 2.0](LICENSE), Copyright 2026 Anand Gutte. You may use, change and share it, also commercially, under its terms. Keep `LICENSE` and `NOTICE` when you redistribute it. Packages it uses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

**Your films are yours.** No watermark, no required credit.

## Recommended attribution

Never required, always welcome:

> Made with Code to Cinema by Anand Gutte, https://github.com/AnandGutte/code-to-cinema
