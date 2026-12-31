# Camera and lighting

## Which size, which angle

| You want | Use |
|---|---|
| Where are we? | `wide`, `lens: 28`, slow push in |
| What does she think? | `close`, `lens: 50` to `65`, `yaw` 10 to 25 |
| Power | `pitch` -10 to -25, `lens: 20` to `24` |
| Small against big | behind the small one: `yaw` 160 to 200, `size` 2 to 3, `up: 0.35` |
| A hit | from the side, `lens: 30`, both in the frame, a short push with ease `"in"` that ends on the hit |
| Unease | slow roll of 2 to 4 degrees |

Change size **and** angle at a cut. A cut between two similar pictures looks like a mistake.

`sheet` and `preview` print `LOOK` when scenery stands between camera and subject or when somebody speaks outside the picture.

## Light

Each mood brings a key light, a coloured rim, soft fill, fog and sky: `moonlit`, `dawn`, `dusk`, `day`, `storm`, `ember`. The rim light always stands behind the subject as the camera sees it, so silhouettes stay readable in the dark.

```js
light: { front: 0.8, frontColor: "#ffc79a", rim: 1.5, torches: [[0, 1], [1.6, 0.25]] }
```

- `front` lights faces. Close shots at night need 0.6 to 1
- `rim` 1.3 to 1.6 for monsters
- let `torches` and `key` fall just before something appears: darkness announces it

`blur` is the focus blur (0 = everything sharp, 0.55 default). `bloom` is the glow (0.4 default).

## Sets

`gate` (town wall at z = -7, open field in front), `village` (street from front to back, houses at x = ±7), `arena` (round, radius 13), `summit` (ruins and snow), `empty`. Add things:

```js
world: { set: "empty", mood: "storm", props: [["tower", { x: -6, z: -8, h: 10 }], ["torch", { x: 2, z: -3 }]] }
```

Props: `wall`, `tower`, `gate`, `house`, `tree`, `rock`, `pillar`, `torch`, `banner`, `fence`, `steps`, `crate`.
