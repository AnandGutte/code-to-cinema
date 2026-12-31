---
name: code-to-cinema
description: Turns a story idea into a short cinematic film with block characters, made entirely in code (Three.js, FFmpeg). Use when the user asks for an animation, a short film, a reel, an aura or power scene, a Roblox-inspired or block-character video, or says "make a film about …". Covers story, script approval, characters, camera, light, combat, effects, optional ElevenLabs voices, sound, rendering, repair of single shots and quality checks. No Blender, no game engine and no video generator needed.
---

# Code to Cinema

You write one file, `films/<name>/film.mjs`. The engine draws it. Every command is `node c2c.mjs <command> <name>` from the repository root.

## Work in this order

1. **Check the computer once:** `node c2c.mjs doctor`. If something is missing, run `node c2c.mjs setup` and tell the user what it says.
2. **Story first.** `node c2c.mjs new <name>`, then fill in `films/<name>/story.md`: rule, hero, trouble, turn, payoff, last line. Show the user the script as a short table (shot, seconds, picture, words). **Wait for a yes** unless they told you to go ahead. Changing a line now costs nothing.
3. **Film file.** Write `film.mjs`. Start from the template that `new` copied. The full language is in [docs/film-file.md](../../../docs/film-file.md); read it before the first film.
4. **Validate, then look:** `validate`, then `sheet`. Open `out/sheet.jpg` and judge every picture (list below). Lines that start with `LOOK` are staging mistakes the engine found itself: fix all of them.
5. **Repair in small rounds.** Change the shots that are wrong and run `sheet <name> --shots a,b`. Three to six rounds are normal.
6. **Draft in motion:** `render <name> --quality draft`. Take a strip of the action shots and check movement, timing and slow motion: `ffmpeg -ss <from> -t 3 -i <draft> -vf "fps=6,scale=200:-2,tile=9x2" -frames:v 1 strip.jpg`
7. **Voices only if the user wants them.** They cost money. Run `voice <name> plan`, tell the user the number of credits, and wait for a yes before `voice <name> make --max <credits>`. Then `place <name>`. Never ask for a key, never read or print one.
8. **Final:** `render <name>` draws picture and sound. Usually one to five minutes: run it in the foreground with a timeout of ten minutes, and do not end your turn before it has finished. It keeps finished shots, so after a change it draws only what changed. If it stops for any reason, run it again and it continues.
9. **Check:** `check <name>`. Report what it says, also the bad news. Then ask the user to watch the film once with sound: measurements do not see a wrong hand.
10. `package <name>` makes a folder ready for an upload. It never uploads. Do not publish anything yourself.

## How to work without friction

- Write `film.mjs` and `story.md` with the file tools, not with shell redirection. Run one `node c2c.mjs …` command per call.
- Everything you may use is listed in `docs/film-file.md`, `docs/characters.md`, `docs/animation.md`, `docs/combat-and-effects.md` and `docs/camera-and-lighting.md`. Read these five once. The engine's source is only needed for new poses, effects or props.
- Repairs go straight into `film.mjs`. No helper scripts.

## Story that holds

- One strange rule in the first three seconds, said or shown. The viewer must know who is in trouble by second eight.
- The hero is underestimated, stays calm, and does very little. The world reacts for them.
- Show the threat before it speaks. Show the hero's power late, once, and big.
- One idea per shot, 1.5 to 3.5 seconds each. 30 seconds need about 11 to 14 shots.
- Before the biggest hit: near silence (`music: 0.08`) and a calm face. After it: slow motion, then a dry last line. Best if the last line leads back to the first one.
- Write your own characters and names. Do not copy characters, logos or music that belong to somebody else, and do not use a real person's voice or face.

## Pictures that read

- Vary the size: wide to show the place, close for a decision, low (`pitch` below 0) for power. Never the same size and angle twice in a row.
- A giant looks big only next to something small: keep the hero in the frame.
- Two people who face each other: turn each about 30 degrees towards the camera, otherwise we see only sides.
- Know the set. In `village` the street runs front to back, so stage left to right and film from the front. In `gate` the wall is behind you at z = -7.
- Action needs a side view, a longer lens (28 to 35) and room around it.
- Every shot has something in the air (`air`) and a rim light. Faces that should be read need `light: { front: 0.6 }` or more.
- One big effect at a time. If the picture turns white or one colour, lower the effect, not the exposure.
- Slow motion starts one or two frames after the hit, not before it.

## Judge the sheet

For every picture: Is it clear who the subject is? Is the face visible and not under a caption? Does a hand, wall, torch or tree cover something? Does everybody stand on the ground? Is the head cut off? Do both sides of a hit touch? Does the look differ from the neighbour shots? Name the faults you see before you fix them.

## Honest limits

Block characters with simple hands, no lip shapes (the mouth opens with the voice), no cloth simulation, no water, eight or fewer characters per shot. Say so when a story needs more, and offer a version that works.

## More

[storytelling](../../../docs/storytelling.md) · [characters](../../../docs/characters.md) · [animation](../../../docs/animation.md) · [camera and lighting](../../../docs/camera-and-lighting.md) · [combat and effects](../../../docs/combat-and-effects.md) · [voice and audio](../../../docs/voice-and-audio.md) · [rendering](../../../docs/rendering.md) · [quality](../../../docs/quality-assurance.md) · [troubleshooting](../../../docs/troubleshooting.md)
