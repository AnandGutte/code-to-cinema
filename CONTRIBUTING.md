# Contributing

Bug reports, films, poses, sets and effects are welcome.

1. Open an issue first for anything larger than a fix.
2. Keep the main rule of the engine: everything depends on the time only, never on the picture before. No `Math.random()`, no counters that grow per picture.
3. Run `npm test`, and `npm run test:render` when you touched `engine/` or `scripts/render.mjs`. Add a small contact sheet to a pull request that changes how something looks.
4. New names (poses, effects, sets) need a line in the matching file in `docs/`.
5. Commits follow [Conventional Commits](https://www.conventionalcommits.org/), for example `feat(poses): add salute`.

**Rights.** Contribute only what you wrote yourself or may license under Apache-2.0. No characters, logos, fonts, sounds or music of others, and nothing copied from skills or projects without a licence. Contributions are licensed under the Apache License 2.0.

Never commit keys, voice files of real people, private paths or rendered films.
