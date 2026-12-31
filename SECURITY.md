# Security

## Report a problem

Please use **Security → Report a vulnerability** on GitHub instead of a public issue. You will get an answer as soon as possible; this is a spare-time project without guaranteed times. The newest version gets fixes.

## What the tools do

- The local server listens on 127.0.0.1 with a random port, only while a command runs, and serves only `engine/`, `node_modules/` and the folder of the film.
- No command reads, stores or prints keys. Voice commands start the ElevenLabs CLI that you signed in to yourself.
- Only these send anything: `setup` (npm and, with `--browser`, a browser download), `voice` (your lines to ElevenLabs), `hear --yes` (your sound to ElevenLabs). There is no telemetry.
- Nothing can upload or publish a film.

## Please note

**A `film.mjs` is a program.** It runs on your computer like any script. Read films from strangers before you open them, the same way you would read any code.
