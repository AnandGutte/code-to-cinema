# Combat and effects

```js
fx: [
  { type: "burst", on: [1.8, 5, 2.8], at: 0.5, size: 2.2, color: "#9aa6ff" },
  { type: "shatter", on: "brute", at: 0.7, push: [-2, 2, 10] },
]
```

`on` is an actor, a body point or a place. `at` is the second inside the shot.

| Effect | What | Options |
|---|---|---|
| `aura` | energy around an actor | `color`, `power` (keys) |
| `burst` | hit with flash, ring, dust, sparks, shake | `size`, `color`, `dust`, `shake`, `flash` |
| `slash` | flying blade of light | `to`, `size`, `travel`, `tilt`, `color` |
| `lightning` | arcs to a target or around | `to` or `reach`, `count`, `dur`, `width` |
| `shatter` | the actor breaks into glowing blocks | `push`, `per`, `color` |
| `debris` | stones | `mode`: `throw`, `lift`, `hop`; `count`, `spread`, `size` |
| `cracks` | glowing cracks in the ground | `size`, `color` |
| `dust` | cloud at the feet | `size`, `shake` |
| `air` | what floats around | `kind`: `embers`, `fireflies`, `snow`, `rain`, `leaves`, `mist`; `amount`, `radius` |
| `ink` | black and white for 3 pictures | `dur` |
| `speedlines` | lines towards the edge | `dur`, `power` |
| `flash`, `shake` | on their own | `power` |

## A big hit, step by step

```js
speed: [[0, 1], [0.5, 1], [0.52, 0.05], [0.72, 0.05], [0.78, 0.5], [1.6, 0.9]],
fx: [
  { type: "speedlines", at: 0.2, dur: 0.4 },     // the rush
  { type: "ink", at: 0.5 },                      // 3 pictures of ink on contact
  { type: "burst", on: [1.8, 5, 2.8], at: 0.5 }, // light and pressure
  { type: "shatter", on: "brute", at: 0.7 },     // break after the freeze, not with it
]
```

And in the shot before: quiet music, a still camera and a calm face.

**Too bright?** Lower `size` or `power`. Big actors make big light. **Faces washed out?** Move the aura later or the camera closer. **A flashing sequence** can hurt people with photosensitive epilepsy: keep full-screen flashes below three per second.

An own effect is a function in `engine/effects.js` that returns `{ object, update(age) }`. It must depend on `age` only.
