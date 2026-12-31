# The film file

`film.mjs` exports one object. Everything is plain data, so it is easy to read, compare and repair. Metres, seconds, degrees.

```js
export default {
  title: "The Smallest Guard",
  format: "vertical",            // vertical 1080x1920, wide 1920x1080, square 1080x1080
  fps: 24,
  fade: [0.25, 0],               // seconds from black, to black
  world: { set: "gate", mood: "moonlit" },
  music: { key: "D", bpm: 96, seed: 3 },
  cast: { nib: { height: 1.15, build: "small", hat: "kettle" } },
  shots: [ /* … */ ],
};
```

## Shot

| Field | Meaning |
|---|---|
| `id`, `dur` | name (used once) and length |
| `camera` | one key or a list of keys, see below |
| `actors` | who is there and what they do |
| `fx` | effects, see [combat-and-effects](combat-and-effects.md) |
| `say` | `{ who, at, text }`. `who: "narrator"` needs no actor. Optional: `dur`, `hold`, `spoken` (different text for the voice), `speed`, `pitch` |
| `speed` | slow motion: `[[time, rate], …]`, for example `[[0, 1], [0.8, 1], [0.86, 0.06], [1.5, 1]]` |
| `shake` | `[[time, strength], …]`. Bursts shake on their own |
| `light` | `key`, `rim`, `fill`, `front`, `torches` (1 = as the mood sets it), `side`, `sun` |
| `music` | 0 … 1, how full the music is |
| `sfx` | extra sounds: `{ type, at, gain, pan }` |
| `world` | another set or mood for this shot |
| `blur`, `bloom`, `exposure`, `saturation`, `handheld` | fine tuning of the picture |
| `custom` | `({ THREE, scene, group, actors, camera, t, action }) => {}` for anything the engine does not know. Add objects to `group` and set them from `t` only |

**Time.** All times are film seconds inside the shot. Slow motion stretches movement and effects, not camera and captions.

**Keys.** Anything written as a number can also be a list `[[time, value, ease], …]`. Eases: `linear`, `smooth` (default), `in`, `out`, `snap`, `back`.

## Camera key

```js
{ t: 0, on: "nib", size: "close", yaw: 20, pitch: -6, lens: 50, side: 0, up: 0, roll: 0, ease: "smooth" }
```

- `on`: an actor (`"nib"`), a body point (`"nib.head"`, `chest`, `feet`, `top`, `handL`, `handR`), two actors (`"nib+brute"`) or a place `[x, y, z]` (then give `height`)
- `size`: `extreme`, `close`, `medium`, `cowboy`, `full`, `wide`, `vast`, or a number: picture height in subject heights
- `yaw`: 0 in front of the subject, 90 its left side, 180 behind. `world: true` counts from the set instead
- `pitch`: below 0 the camera stands low and looks up
- `side`, `up`: move the subject out of the centre, in parts of the picture

The distance follows from size, lens and format, so the same film works upright and wide. Where the wide picture needs another framing, add `wide: { size: 1.2 }` to the key: it replaces single values in wide and square films only.

## Actor in a shot

```js
nib: {
  place: [[0, [2, -2, 0]], [1.5, [2, 1, 30]]],          // x, z, turn (0 = towards +z), optional height above ground
  pose: [[0, "idle"], [1.2, "one_finger", 0.3]],        // time, pose, blend seconds
  face: [[0, "calm"], [1.2, "focus"]],
  look: [[0, [0, 0]], [1, [25, -10]]],                  // turn and nod of the head
}
```

Also: `scale`, `phase` (shifts cycles so that two people do not move alike), `from` / `until` (visible only in between), `wind`, and for shades `power`, `alpha`, `flat` (a shadow on a wall).

`node c2c.mjs validate <film>` checks every name and time and suggests the right spelling.
