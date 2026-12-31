# Quality

Four nets, from cheap to expensive:

1. **`validate`** before drawing: unknown names (with a suggestion), times outside the shot, missing actors, wrong order of keys. Also tips on reading speed and shot length.
2. **`sheet`** as pictures: `LOOK` lines for hidden subjects and speakers outside the picture. The rest is for your eyes.
3. **`check`** on the finished file: number of pictures, frame rate, size, black or frozen parts, jumps that are not planned, length of picture and sound, loudness, peaks.
4. **You**, once from start to end with sound, once without sound on a phone.

`check` cannot see a hand on the wrong side or a joke that does not work. A clean report means that the file is technically fine, nothing more.

## Typical faults

| You see | Reason | Repair |
|---|---|---|
| grey or brown picture | camera inside a wall | other `yaw`, shorter distance, or `lens: 20` |
| subject behind a torch | set | move the camera to the other side |
| nobody touches at the hit | distance | move one `place` by 0.3 m, look at `frame <film> <second of the hit>` |
| face orange or blue | effect light too strong | smaller `power`, `light: { front: 1 }` |
| sliding feet | speed does not fit the pose | `"linear"`, see [animation](animation.md) |
| caption over a mouth | subject too low | `up: -0.1` in the camera key |

Give feedback with a time and a wish: *"0:21, the fist must touch the hand."*

## Tests of this repository

`npm test` checks the rules (no browser). `npm run test:render` draws a small film, stops it in the middle, continues, and repairs one shot. `npm run audit` looks for secrets, private paths, large files and unclear licences.
