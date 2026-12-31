# Voice and audio

## Without voices

This is the default and costs nothing. `render` mixes effects, ambience and music that are calculated by `scripts/lib/synth.mjs`. Nothing is sampled, so there is no music licence to clear. Effects follow the film file: a burst has its boom, a run its steps, a roar its throat.

`music: 0.08` on a shot makes room for silence, `music: 1` is the full orchestra. Use your own track with a `music.wav` next to `film.mjs`; check that you may publish it.

## With ElevenLabs voices (optional, paid)

1. Install the CLI and sign in yourself: `npm install -g @elevenlabs/cli`, then `elevenlabs auth login`. Code to Cinema never asks for, reads or stores a key.
2. Add voices to the film:

```js
voices: {
  model: "eleven_v4",
  nib: { id: "VOICE_ID", settings: { stability: 0.5 } },
  brute: { id: "VOICE_ID" },
},
```

3. Write directions in brackets if you like: `spoken: "[dry, unhurried] You should look behind me."` The caption keeps `text`.

```
node c2c.mjs voice my-film plan             free: lines and cost
node c2c.mjs voice my-film make --max 400   makes only what is missing, never above the limit
node c2c.mjs place my-film                  timing, mouth movement, word times for captions
node c2c.mjs render my-film
node c2c.mjs hear my-film --yes             optional check: does speech recognition still understand every word?
```

A line is stored under a checksum of text, voice and settings. The same line is never paid for twice; a changed word costs only that line.

- `hear` uploads the mix to ElevenLabs and costs a few credits, so it runs only with `--yes`
- Rights to publish depend on your ElevenLabs plan. Read their terms. Do not clone a voice without the person's permission
- If a word is not understood, the reason is nearly always an effect on top of it. Move the effect by 0.2 s

## Levels

`levels: { effects: 0.8, air: 0.55, music: 0.6, voices: 1.15 }` in the film file. Everything dips while somebody speaks. The mix is set to about -14 LUFS with one fixed gain, so quiet scenes stay quiet. `sound --stems` writes the four tracks separately for a video editor.
