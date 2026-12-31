# Characters

```js
cast: {
  nib: {
    height: 1.15, build: "small",
    skin: "#d9a066", hair: "short", hairColor: "#5b3420",
    top: "#2f6f73", trim: "#e0b45c", legs: "#3a3f4b", boots: "#4b2f1f",
    scarf: "#e8c15a", hat: "kettle", prop: { type: "lantern", color: "#ffc36b" },
    caption: "#8fe9ff",
  },
}
```

| Field | Values |
|---|---|
| `kind` | `hero` (default), `golem` (living rock with glowing cracks), `shade` (dark spirit with a bright edge and burning eyes) |
| `build` | `small` (big head), `standard`, `broad`, `giant` |
| `hair` | `short`, `spiky`, `bun`, `long`, `none` |
| `hat` | `kettle`, `helm`, `hood`, `crown` |
| `prop` | `spear`, `lantern`, `sword`, `shield`, with `hand: "L"` or `"R"` |
| `cape`, `scarf`, `tabard`, `gloves` | a colour |
| `pads` | `true`: metal shoulders |
| `sleeves` | `"short"` |
| `heat` | golem: colour of the cracks |
| `color`, `glow` | shade: edge and eyes |

**Make them different in the dark.** Squint at the sheet: hat, shoulders and size must tell you who it is. Then give each one a colour that nobody else has.

**Faces:** `calm`, `soft_smile`, `worried`, `shock`, `angry`, `smug`, `laugh`, `bored`, `focus`, `closed`. They blink on their own.

**Your own parts.** Bodies are built in `engine/actor.js` with `this.add(joint, geometry, material, x, y, z)`. Add a hat in `headwear`, a prop in `hold`, or a new `kind` next to `rocks`.

Invent your own characters. Do not rebuild existing ones from games, shows or brands.
