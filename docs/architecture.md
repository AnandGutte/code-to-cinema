# Architecture

```mermaid
flowchart LR
  P[Your idea] --> C[Claude Code + skill]
  C --> F[film.mjs]
  F --> V[validate]
  V --> S[sheet / preview]
  S -->|repair| F
  F --> R[render: pieces per shot]
  F --> A[sound: effects, music]
  E[ElevenLabs, optional] --> L[place: timing, mouths, word times]
  L --> R
  L --> A
  R --> M[film.mp4]
  A --> M
  M --> K[check] --> X[package]
```

## Any moment can be drawn alone

`Film.seek(t)` draws second `t` without knowing the pictures before it. Poses, particles, broken blocks and camera shake are calculated from the time, never added up from picture to picture, and random numbers come from a seed. That single rule makes the rest simple:

- several browsers draw different parts at the same time
- a crash loses only the piece in work
- one shot can be drawn again and fits exactly
- slow motion is just a different clock (`actionTime`)

## Pieces

`render` cuts each shot into pieces of up to 36 pictures. The file name of a piece holds a checksum of everything that shapes its pictures: engine, cast, set, shot, voices, size, quality. A piece that exists is right, a piece that is missing gets drawn. That is the whole recovery and repair system: no state file, nothing to clean up. A piece is renamed to its final name only when it is complete.

Every shot has its own clock, taken from its name, for wind, blinking and grain. So a shot that moves to another second is still the same picture.

## Files

| Path | What |
|---|---|
| `engine/film.js` | plays a film file: performers, camera, light, effects, picture finish |
| `engine/actor.js`, `poses.js`, `face.js` | bodies from boxes, 30 poses, drawn faces. Feet are placed on the ground after every pose |
| `engine/world.js` | sets built from thousands of blocks, one draw call per kind; six moods |
| `engine/camera.js`, `lights.js` | framing by subject; a rim light that stays behind the subject |
| `engine/effects.js` | 14 effects as functions of their age |
| `engine/post.js` | focus blur, motion blur from in-between moments, glow, colour, grain |
| `scripts/lib/studio.mjs` | server on 127.0.0.1 that serves only engine, packages and the film, and the headless browsers |
| `scripts/lib/synth.mjs` | synthesizer for effects, ambience and music |
| `c2c.mjs` | one command line for everything |

## Packages

Three.js (drawing), puppeteer-core (browser control), Lexend (caption font). FFmpeg, the browser and the ElevenLabs CLI are separate programs that you install yourself.
