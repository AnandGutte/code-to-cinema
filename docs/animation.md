# Animation

A pose is a small function in `engine/poses.js` that returns joint angles for a moment. The engine blends from one pose to the next, a little too far and back, so the body has weight. After every pose the lowest foot is put on the ground.

```js
pose: [[0, "wind_up"], [0.6, "punch", 0.1], [1.4, "ready", 0.4]]
```

| For | Poses |
|---|---|
| Standing | `idle`, `attention`, `guard`, `proud`, `crossed`, `shrug`, `look_up`, `look_back`, `point` |
| Moving | `walk`, `run`, `panic`, `stomp` (giants). Give `place` keys with ease `"linear"`, otherwise the feet slide |
| Fighting | `ready`, `wind_up`, `punch`, `slash`, `block`, `overhead`, `slam`, `smash`, `stagger` |
| Power | `one_finger`, `open_hand`, `float`, `loom`, `roar` |
| Feeling | `kneel`, `cower`, `cheer`, `reach_down` |

**A hit in four steps:** wind-up (0.3 to 0.5 s), hit (blend 0.1), slow motion right after contact, reaction of the other one 0.02 s later.

**Speed that fits the feet:** `walk` about 1.4 m/s, `run` about 4 m/s for a 1.8 m person. Taller people cover more.

**Mouths** follow the loudness of the voice if there is one, otherwise the caption words.

**A new pose:**

```js
salute: (t) => P({ lean: -2, R: [118, 34, 128], L: [0, 4, 4] }),   // arm: forward, outward, elbow   leg: forward, outward, knee
```

Look at it with `node c2c.mjs frame <film> 1.0`. The validator knows it at once.
