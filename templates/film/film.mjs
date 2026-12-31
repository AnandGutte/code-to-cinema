// A first film: three shots, ten seconds. Change it, look at it, change it again.
//   node c2c.mjs sheet NAME      every shot as small pictures
//   node c2c.mjs render NAME     the finished film
export default {
  title: "My first film",
  format: "vertical", // or "wide", "square"
  fps: 24,
  fade: [0.3, 0.3],
  world: { set: "village", mood: "dawn" },
  music: { key: "D", bpm: 92, seed: 1 },

  cast: {
    hero: { height: 1.7, skin: "#d9a066", hair: "spiky", hairColor: "#3a2416", top: "#b5523b", legs: "#2f3440", scarf: "#e8c15a", caption: "#ffd35c" },
    rival: { height: 2.3, build: "broad", skin: "#a8744f", hair: "none", top: "#3d4a63", pads: true, cape: "#2a3350", caption: "#9fc3ff" },
  },

  // The street of the village runs from front to back, so the two stand left and right and the camera stays in the street.
  shots: [
    { id: "meet", dur: 3, music: 0.3,
      camera: [{ t: 0, on: "hero+rival", size: "wide", yaw: 14, pitch: 4, world: true }, { t: 3, on: "hero+rival", size: "full", yaw: 4, pitch: 0, world: true }],
      actors: { hero: { place: [-1.3, 0, 62], pose: "idle" }, rival: { place: [1.3, 0, -50], pose: "crossed", face: "smug" } },
      fx: [{ type: "air", kind: "leaves" }], light: { front: 0.8 },
      say: [{ who: "rival", at: 0.4, text: "You brought no weapon." }] },

    { id: "power", dur: 3, music: 0.7,
      camera: [{ t: 0, on: "hero", size: "medium", yaw: -34, pitch: -6 }, { t: 3, on: "hero", size: "close", yaw: -24, pitch: -8, ease: "in" }],
      actors: { hero: { place: [-1.3, 0, 60], pose: [[0, "idle"], [1.2, "ready"]], face: [[0, "calm"], [1.2, "focus"]] } },
      fx: [{ type: "aura", on: "hero", color: "#ffa030", power: [[0, 0], [1.2, 0], [1.6, 1]] }, { type: "debris", mode: "lift", on: "hero.feet", at: 1.2, spread: 2, count: 40, size: 0.5 }],
      shake: [[0, 0], [1.2, 0], [1.4, 0.8], [3, 0.2]], light: { front: 0.6 },
      say: [{ who: "hero", at: 0.3, text: "I never need one." }] },

    { id: "strike", dur: 4, music: 1,
      camera: [{ t: 0, on: [-0.2, 1.1, 0], height: 2, size: "full", yaw: 6, pitch: -3 }, { t: 0.7, on: [0.4, 1.2, 0], height: 2, size: "cowboy", yaw: 0, pitch: -4, ease: "in" }, { t: 4, on: [1.2, 1.1, 0], height: 2, size: 1.9, yaw: -8, pitch: 0, ease: "out" }],
      speed: [[0, 1], [0.7, 1], [0.74, 0.08], [1.1, 0.08], [1.5, 1]],
      actors: {
        hero: { place: [[0, [-1.6, 0, 90]], [0.7, [0.1, 0, 90], "in"]], pose: [[0, "wind_up"], [0.6, "punch", 0.1]], face: "focus" },
        rival: { place: [[0, [1.2, 0, -90]], [0.7, [1.2, 0, -90]], [1.9, [2.9, 0, -80], "out"]], pose: [[0, "block"], [0.72, "stagger", 0.15], [2.2, "kneel", 0.5]], face: [[0, "smug"], [0.7, "shock"], [2.2, "worried"]] },
      },
      fx: [{ type: "ink", at: 0.7 }, { type: "burst", on: [0.95, 1.4, 0.2], at: 0.7, size: 0.7, color: "#ffb03a" }, { type: "debris", on: [0.8, 0, 0], at: 0.7, count: 50, size: 0.5 }],
      light: { front: 0.8 },
      say: [{ who: "rival", at: 2.2, text: "...Point taken." }] },
  ],
};
