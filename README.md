# Code to Cinema

**Describe a story. Get a short cinematic film with block characters, made entirely in code.**

Code to Cinema is a skill for [Claude Code](https://claude.com/claude-code) and an animation engine of its own. Claude writes one readable film file; the engine turns it into a finished video with camera work, light, slow motion, effects, captions, sound and music. No Blender, no game engine, no video generator.

![Six pictures from the example film: a small guard, a lava giant, and the shadow that stands up behind the guard](assets/smallest-guard.jpg)

*Pictures from [The Smallest Guard](examples/smallest-guard/film.mjs), the 32-second example in this repository. Every picture and every sound in it is calculated by the code you see here.*

## Quick start

You need [Node.js](https://nodejs.org) 20+, FFmpeg and Chrome, Edge or Chromium.

```
git clone https://github.com/AnandGutte/code-to-cinema.git
cd code-to-cinema
node c2c.mjs setup
node c2c.mjs render smallest-guard --quality draft
```

Then open the folder in Claude Code and type:

> Create a 30-second cinematic Roblox-inspired animation about an underestimated warrior who discovers an unexpected power.

Claude writes the script and shows it to you first, draws a contact sheet, repairs what is wrong, and renders the film. Step by step: [docs/quick-start.md](docs/quick-start.md).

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

## Measured

One laptop (Windows 11, 22 threads, RTX 4070 Laptop GPU), the 32-second example in 1080x1920 at 24 pictures per second: contact sheet about 21 s, small draft about 31 s, final film with sound about 72 s. Details: [docs/rendering.md](docs/rendering.md).

Cost: the engine and its sound are free. Claude Code needs a paid plan or API use. Voices are optional and paid. See [docs/costs.md](docs/costs.md).

## Honest limits

- A block style with simple hands. No lip shapes, cloth simulation or water
- Claude's first version of a film needs a few rounds of repair. Checks measure files, they do not judge a story
- Tested on Windows 11. macOS and Linux are prepared but not tested yet, see [docs/platforms.md](docs/platforms.md)
- Without a graphics card it works, but slowly

## Documentation

**Start:** [installation](docs/installation.md) · [quick start](docs/quick-start.md) · [film file](docs/film-file.md) · [troubleshooting](docs/troubleshooting.md)
**Craft:** [storytelling](docs/storytelling.md) · [characters](docs/characters.md) · [animation](docs/animation.md) · [camera and lighting](docs/camera-and-lighting.md) · [combat and effects](docs/combat-and-effects.md) · [voice and audio](docs/voice-and-audio.md)
**Finish:** [rendering](docs/rendering.md) · [quality](docs/quality-assurance.md) · [publishing](docs/publishing.md) · [costs](docs/costs.md)
**Inside:** [architecture](docs/architecture.md) · [platforms](docs/platforms.md) · [contributing](CONTRIBUTING.md) · [security](SECURITY.md) · [changelog](CHANGELOG.md)

## Films featured in the video tutorial

The tutorial that demonstrates this toolkit also shows two short films. They were **not** made with Code to Cinema. They were made with the original aura-reel skill by Rev AI. Code to Cinema was developed independently and afterwards, and nothing of the films is included here.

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
