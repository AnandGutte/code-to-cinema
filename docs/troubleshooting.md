# Troubleshooting

Start with `node c2c.mjs doctor`.

| Message or symptom | What to do |
|---|---|
| `ffmpeg was not found` | Install it, then open a **new** terminal. Or set `FFMPEG_PATH` |
| `No browser was found` | Install Chrome, or `node c2c.mjs setup --browser` |
| `Packages are missing` | `node c2c.mjs setup` in the repository folder |
| npm warns about the engine version | Node.js 22.12 or newer removes the warning. The tools were tested and work with 20.17 |
| `no graphics card in use` | Update the graphics driver. In a virtual machine or over remote desktop this is normal: it works, but slowly |
| first picture takes a minute | Run `setup` again, it measures the graphics paths and keeps the fastest. By hand: set `C2C_ANGLE` to `gl` or `d3d11` (Windows), `metal` (macOS), `vulkan` or `gl-egl` (Linux) |
| `a browser stopped in shot …` | Usually graphics memory. The piece is tried again on its own. If it keeps happening: `--workers 1` |
| black picture | A camera inside something, or `exposure` and `light` at 0. Look at one picture: `frame <film> 3.5` |
| everything white | An effect too big for the actor. Lower `size` or `power` |
| caption font looks different | The page waits for Lexend. If it is missing, run `setup` |
| ElevenLabs error | `elevenlabs auth login`, then `voice <film> status` |
| nothing made with `voice` | That is on purpose without `--max` |
| Claude does not know the skill | Open the repository folder itself in Claude Code, not the folder above it |

## Faults in the picture

| You see | Reason | Repair |
|---|---|---|
| grey or brown picture | camera inside a wall | other `yaw`, shorter distance, or `lens: 20` |
| subject behind a torch | set | move the camera to the other side |
| nobody touches at the hit | distance | move one `place` by 0.3 m, look at `frame <film> <second of the hit>` |
| face orange or blue | effect light too strong | smaller `power`, `light: { front: 1 }` |
| sliding feet | speed does not fit the pose | `"linear"`, see [animation](animation.md) |
| caption over a mouth | subject too low | `up: -0.1` in the camera key |

Still stuck? Open an issue with the output of `doctor`, your system, and the smallest film file that shows the problem. Remove private names and paths first.
