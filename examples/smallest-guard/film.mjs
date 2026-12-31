// The Smallest Guard: nobody looks at the small one, and nobody looks at his shadow. 30 seconds, no voices needed.
const giant = { mist: { type: "air", kind: "mist", amount: 1 }, embers: { type: "air", kind: "embers", amount: 1.2, radius: 12 } };
const mist = { type: "air", kind: "mist", amount: 0.8, radius: 12 };

export default {
  title: "The Smallest Guard",
  format: "vertical",
  fps: 24,
  fade: [0.25, 0],
  music: { key: "D", bpm: 96, seed: 3 },
  world: { set: "gate", mood: "moonlit", seed: 4 },

  cast: {
    nib: { height: 1.15, build: "small", skin: "#d9a066", hair: "short", hairColor: "#5b3420", top: "#2f6f73", trim: "#e0b45c", legs: "#3a3f4b", boots: "#4b2f1f", scarf: "#e8c15a", hat: "kettle", prop: { type: "lantern", color: "#ffc36b" }, caption: "#8fe9ff", voice: "small, dry, unhurried" },
    bram: { height: 2.05, build: "broad", skin: "#c98a5e", hair: "none", top: "#6b2f38", tabard: "#a8434a", legs: "#2e2a2c", hat: "helm", pads: true, cape: "#5a2630", prop: { type: "spear" }, caption: "#ffb0a0", voice: "loud, proud" },
    oda: { height: 1.95, build: "standard", skin: "#8a5a3c", hair: "bun", hairColor: "#1d1412", top: "#6b2f38", tabard: "#a8434a", legs: "#2e2a2c", pads: true, prop: { type: "spear" }, caption: "#ffb0a0" },
    finn: { height: 2.0, build: "standard", skin: "#edc39a", hair: "none", top: "#6b2f38", tabard: "#a8434a", legs: "#2e2a2c", hat: "helm", pads: true, prop: { type: "spear" }, caption: "#ffb0a0" },
    brute: { kind: "golem", height: 8.4, color: "#4b4442", heat: "#ff5a1c", caption: "#ff8a4a", voice: "very deep, slow" },
    shade: { kind: "shade", height: 9.6, build: "small", color: "#6f7dff", glow: "#e6ecff", hair: "short", hat: "kettle", scarf: "#000000" },
  },

  shots: [
    { id: "gate", dur: 2.7, music: 0.3,
      camera: [{ t: 0, on: [0.4, 1.5, -2.6], height: 2, size: 2.0, yaw: 16, pitch: 4, lens: 32 }, { t: 2.7, on: [1.1, 1.2, -2.4], height: 2, size: 1.55, yaw: 8, pitch: 2, lens: 32 }],
      actors: { bram: { place: [-2.3, -2.6, 0], pose: "guard" }, oda: { place: [-0.8, -2.6, 0], pose: "guard" }, finn: { place: [0.7, -2.6, 0], pose: "guard" }, nib: { place: [2.0, -2.3, 0], pose: "attention", face: "calm" } },
      fx: [mist, { type: "air", kind: "fireflies", amount: 0.5 }], light: { front: 0.7 },
      say: [{ who: "narrator", at: 0.15, text: "Four guards protect the north gate." }] },

    { id: "small-one", dur: 2.5, music: 0.25,
      camera: [{ t: 0, on: "nib", size: "medium", yaw: 24, pitch: -3, lens: 50, wide: { size: 1.35 } }, { t: 2.5, on: "nib", size: "close", yaw: 14, pitch: -2, lens: 50, wide: { size: 0.7 } }],
      actors: { finn: { place: [0.7, -2.6, 0], pose: "guard" }, nib: { place: [2.0, -2.3, 0], pose: [[0, "attention"], [1.3, "shrug", 0.35]], face: [[0, "calm"], [1.3, "bored"]], look: [[0, [0, 0]], [1.2, [0, 0]], [1.6, [26, -8]]] } },
      fx: [mist], light: { front: 1.0 },
      say: [{ who: "narrator", at: 0.1, text: "Nobody counts the small one." }] },

    { id: "tremble", dur: 1.9, music: 0.4,
      camera: [{ t: 0, on: [0, 0.2, 3], height: 1, size: 1.7, yaw: 183, pitch: 9, lens: 28 }, { t: 1.9, on: [0, 0.9, 3], height: 1, size: 2.2, yaw: 181, pitch: 5, lens: 28 }],
      actors: { brute: { place: [[0, [0.5, 27, 180]], [1.9, [0.3, 23, 180]]], pose: "stomp" } },
      shake: [[0, 0.1], [0.5, 0.9], [0.8, 0.2], [1.35, 1.2], [1.9, 0.3]],
      fx: [{ type: "debris", mode: "hop", on: [0, 0, 3], spread: 3, count: 110, size: 0.55 }, giant.embers, { ...mist, amount: 1.4 }], light: { rim: 1.4 },
      say: [{ who: "bram", at: 0.75, text: "What... is that?" }] },

    { id: "giant", dur: 2.6, music: 0.6,
      camera: [{ t: 0, on: "brute.feet", size: 0.5, yaw: 16, pitch: 2, up: 0.3, lens: 20 }, { t: 1.4, on: "brute.chest", size: 0.95, yaw: 12, pitch: -24, lens: 20, wide: { size: 1.3 } }, { t: 2.6, on: "brute.head", size: 0.6, yaw: 8, pitch: -26, lens: 20, wide: { size: 0.95, pitch: -18 } }],
      actors: { brute: { place: [0, 14, 180], pose: [[0, "stomp"], [0.9, "roar", 0.45]] } },
      shake: [[0, 0.2], [1.0, 0.1], [1.2, 0.9], [2.6, 0.5]],
      fx: [giant.embers, mist, { type: "dust", on: [0, 0, 12.6], at: 0.2, size: 2.4, shake: 1 }], light: { rim: 1.6, key: 0.8, front: 0.5, frontColor: "#ff9a5a" },
      say: [{ who: "brute", at: 0.95, text: "WHO GUARDS THIS GATE?" }] },

    { id: "run-away", dur: 1.9, music: 0.55,
      camera: [{ t: 0, on: [0.6, 1.1, 0.5], height: 2, size: 1.75, yaw: 6, pitch: -4, lens: 28 }, { t: 1.9, on: [1.9, 0.8, -1.8], height: 2, size: 1.0, yaw: 10, pitch: -2, lens: 32 }],
      actors: { bram: { place: [[0, [-1.2, -2.2, 10]], [1.5, [-3.6, 6.5, -20], "linear"]], pose: "panic", face: "shock" }, oda: { place: [[0, [0.2, -2.6, 20]], [1.7, [4.6, 6, 38], "linear"]], pose: "run", face: "shock" }, finn: { place: [[0, [0.9, -3.2, -6]], [1.8, [-0.2, 4.6, -12], "linear"]], pose: "panic", face: "shock", phase: 0.4 }, nib: { place: [2.0, -2.3, 0], pose: "attention", face: "bored", look: [[0, [0, 0]], [0.6, [-24, -6]], [1.3, [10, -10]]] } },
      fx: [mist, { type: "dust", on: [0, 0, 0], size: 0.9, spread: 0.9 }], light: { front: 0.9 },
      say: [{ who: "finn", at: 0.08, dur: 0.45, hold: 0.25, text: "Not us!" }] },

    { id: "snack", dur: 2.7, music: 0.35,
      camera: [{ t: 0, on: "nib", size: 2.7, yaw: 206, pitch: -3, up: 0.36, side: -0.12, lens: 22, wide: { size: 4.0, lens: 15, side: -0.12, up: 0.3 } }, { t: 2.7, on: "nib", size: 2.5, yaw: 200, pitch: -5, up: 0.4, side: -0.1, lens: 22, wide: { size: 3.7, lens: 15, side: -0.1, up: 0.33 } }],
      actors: { nib: { place: [2.0, -2.3, 0], pose: "look_up" }, brute: { place: [1.6, 4.9, 184], pose: [[0, "stomp"], [0.7, "reach_down", 0.6]], look: [0, 16] } },
      shake: [[0, 0.7], [0.5, 0.1]], fx: [giant.embers, mist], light: { rim: 1.5, front: 0.35, frontColor: "#ff9a5a", torches: 0.5 },
      say: [{ who: "brute", at: 0.5, text: "They left me... a snack." }] },

    { id: "look-behind", dur: 2.3, music: 0.08,
      camera: [{ t: 0, on: "nib", size: 0.62, yaw: -16, pitch: -5, lens: 65 }, { t: 2.3, on: "nib", size: 0.5, yaw: -10, pitch: -4, lens: 65 }],
      actors: { nib: { place: [2.0, -2.3, 0], pose: [[0, "idle"]], face: [[0, "bored"], [1.2, "smug"]], look: [[0, [0, -4]], [0.8, [0, 2]]] } },
      fx: [mist], light: { front: 1.0, frontColor: "#ffc79a" },
      say: [{ who: "nib", at: 0.35, text: "You should look behind me." }] },

    { id: "shadow", dur: 3.1, music: 0.5,
      camera: [{ t: 0, on: [1.6, 1.2, -5], height: 2, size: 1.5, yaw: 6, pitch: -3, lens: 28 }, { t: 2.0, on: [1.2, 3.6, -6], height: 2, size: 4.4, yaw: 3, pitch: -9, lens: 28, ease: "smooth", wide: { size: 5.2 } }, { t: 3.1, on: [1.2, 4.2, -6], height: 2, size: 4.0, yaw: 2, pitch: -9, lens: 28, wide: { size: 5 } }],
      actors: { nib: { place: [2.0, -2.3, 0], pose: "attention", face: "smug" }, shade: { place: [2.0, -4.85, 0], flat: true, pose: [[0, "attention"], [1.5, "loom", 0.8]], scale: [[0, 0.14], [0.5, 0.15], [1.9, 0.78, "smooth"], [3.1, 0.84]], power: [[0, 0], [1.4, 0.1], [2.0, 1.5]], face: [[0, "closed"], [1.95, "angry"]], alpha: [[0, 0.75], [1, 1]] } },
      light: { torches: [[0, 1], [1.6, 0.25]], key: [[0, 1], [1.6, 0.35]], front: [[0, 0.8], [1.8, 0.2]], fill: [[0, 1], [1.8, 0.55]] },
      fx: [mist, { type: "lightning", on: "shade.head", at: 2.0, reach: 3.4, count: 5, color: "#8f9cff", dur: 0.5, width: 0.05 }], shake: [[0, 0], [1.9, 0], [2.0, 1], [2.7, 0.15]],
      say: [] },

    { id: "catch", dur: 3.0, music: 0.9,
      camera: [{ t: 0, on: [2.6, 4.3, -0.6], height: 2, size: 4.9, wide: { size: 5.6, side: 0.03 }, yaw: 82, pitch: -4, lens: 30 }, { t: 0.8, on: [2.2, 4.3, -1.4], height: 2, size: 4.3, wide: { size: 5.6 }, yaw: 78, pitch: -5, lens: 30, ease: "in" }, { t: 3.0, on: [2.0, 4.1, -2.0], height: 2, size: 3.9, wide: { size: 5.2 }, yaw: 72, pitch: -6, lens: 30 }],
      speed: [[0, 1], [0.8, 1], [0.86, 0.06], [1.5, 0.12], [3.0, 0.5]],
      actors: { nib: { place: [2.0, -2.3, 0], pose: [[0, "look_up"], [0.55, "open_hand", 0.16]], face: "focus" }, brute: { place: [[0, [4.8, 5.8, 184]], [0.8, [5.0, 4.4, 184]]], pose: [[0, "overhead"], [0.48, "smash", 0.3]] }, shade: { place: [2.0, -4.0, 0], pose: [[0, "loom"], [0.5, "open_hand", 0.22]], face: "angry", power: [[0, 0.7], [0.8, 1.2], [0.9, 2.2], [2, 1.3]] } },
      fx: [mist, giant.embers, { type: "burst", on: [1.9, 4.9, -1.2], at: 0.8, size: 1.5, color: "#9aa6ff", dust: "#7d86b0" }, { type: "lightning", on: [1.9, 4.9, -1.2], at: 0.8, count: 6, reach: 3.2, dur: 0.6, color: "#a9b4ff" }, { type: "cracks", on: "nib.feet", at: 0.82, size: 4, color: "#7f8dff" }, { type: "debris", on: "nib.feet", at: 0.8, mode: "lift", spread: 3.2, count: 70, size: 0.55 }],
      light: { rim: 1.5, front: 0.6, torches: 0.5 }, say: [] },

    { id: "rise", dur: 3.0, music: 0.6,
      camera: [{ t: 0, on: "nib", size: 1.7, yaw: -8, pitch: -9, up: 0.12, lens: 28 }, { t: 1.4, on: "nib", size: 4.8, wide: { size: 7, up: 0.38 }, yaw: -4, pitch: -13, up: 0.4, lens: 26, ease: "smooth" }, { t: 3.0, on: "nib", size: 5.0, wide: { size: 7.2, up: 0.4 }, yaw: 3, pitch: -14, up: 0.42, lens: 26 }],
      actors: { nib: { place: [2.0, -1.8, 0], pose: [[0, "open_hand"], [1.3, "one_finger", 0.3]], face: [[0, "focus"], [1.4, "calm"]], wind: 1.4 }, shade: { place: [2.0, -4.6, 0], pose: [[0, "open_hand"], [0.5, "loom", 0.7]], face: "angry", power: [[0, 0.7], [1.3, 1.6]] } },
      fx: [mist, { type: "aura", on: "nib", color: "#6f86ff", power: [[0, 0], [0.5, 1.1], [3, 1.3]] }, { type: "debris", on: "nib.feet", mode: "lift", spread: 3.2, count: 90, size: 0.6 }, { type: "lightning", on: "nib.chest", at: 0.45, reach: 2, count: 4, color: "#a9b4ff", dur: 0.4 }],
      shake: [[0, 0.1], [0.5, 0.6], [3, 0.35]], light: { rim: 1.3, torches: 0.4, front: 0.5, frontColor: "#b8c4ff" },
      say: [{ who: "nib", at: 1.25, text: "It doesn't like the dark either." }] },

    { id: "strike", dur: 2.9, music: 1,
      camera: [{ t: 0, on: [1.8, 4.2, 0.8], height: 2, size: 5.2, wide: { size: 6.6 }, yaw: 86, pitch: -4, lens: 30 }, { t: 0.5, on: [1.8, 4.3, 1.8], height: 2, size: 4.7, wide: { size: 6 }, yaw: 82, pitch: -5, lens: 30, ease: "in" }, { t: 2.9, on: [1.8, 4.3, 2.4], height: 2, size: 5.4, wide: { size: 6.6 }, yaw: 74, pitch: -5, lens: 30, ease: "out" }],
      speed: [[0, 1], [0.5, 1], [0.52, 0.05], [0.72, 0.05], [0.78, 0.5], [1.6, 0.9]],
      actors: { nib: { place: [2.0, -2.3, 0], pose: "one_finger", face: "calm" }, shade: { place: [[0, [2.0, -4.0, 0]], [0.5, [1.9, -0.9, 0], "in"]], pose: [[0, "wind_up"], [0.34, "punch", 0.14]], face: "angry", power: [[0, 1.2], [0.5, 2.2], [1.2, 1]] }, brute: { place: [[0, [1.8, 4.4, 184]], [0.5, [1.8, 4.7, 184]]], pose: [[0, "roar"], [0.42, "stagger", 0.2]] } },
      fx: [giant.embers, { type: "speedlines", at: 0.2, dur: 0.4 }, { type: "ink", at: 0.5, dur: 0.125 }, { type: "burst", on: [1.8, 5.0, 2.8], at: 0.5, size: 2.2, color: "#9aa6ff", dust: "#8a7a78" }, { type: "shatter", on: "brute", at: 0.7, push: [-2, 2, 10], color: "#ff7a2f", per: 14 }],
      light: { rim: 1.5, torches: 0.4, front: 0.4 }, say: [] },

    { id: "night-shift", dur: 3.4, music: 0.12,
      camera: [{ t: 0, on: [1.6, 0.85, -2.3], height: 1.9, size: 1.45, yaw: -4, pitch: 0, lens: 40 }, { t: 3.4, on: [1.75, 0.85, -2.3], height: 1.9, size: 1.2, yaw: 2, pitch: -1, lens: 40 }],
      actors: { nib: { place: [2.15, -2.3, -8], pose: [[0, "one_finger"], [0.5, "attention", 0.4], [1.9, "shrug", 0.3]], face: [[0, "calm"], [1.8, "soft_smile"]], look: [[0, [0, 0]], [0.9, [-34, -14]]] }, bram: { place: [[0, [-0.4, -2.9, 40]], [0.8, [0.75, -2.7, 30]]], pose: [[0, "walk"], [0.8, "cower", 0.3]], face: "worried", look: [[0, [0, 0]], [0.9, [16, 12]]] }, shade: { place: [2.2, -5.9, 0], flat: true, pose: "attention", scale: 0.17, power: 0, face: [[0, "closed"], [2.5, "smug"]], alpha: 0.8 } },
      fx: [mist, { type: "air", kind: "embers", amount: 0.6 }], light: { front: 1.0 },
      say: [{ who: "bram", at: 0.35, text: "What was that?!" }, { who: "nib", at: 1.8, text: "The night shift." }] },
  ],
};
