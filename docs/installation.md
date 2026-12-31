# Installation

You need about ten minutes and roughly 200 MB.

| Program | Why | Get it |
|---|---|---|
| Node.js 22.12 or newer (20 also works, npm then prints warnings) | runs the tools | https://nodejs.org |
| FFmpeg | makes the video file | Windows `winget install Gyan.FFmpeg`, macOS `brew install ffmpeg`, Linux `sudo apt install ffmpeg` |
| Chrome, Edge or Chromium | draws the pictures | probably installed already, or `node c2c.mjs setup --browser` |
| Claude Code | writes the films with you | https://claude.com/claude-code (needs a paid Claude plan or API account) |
| ElevenLabs CLI | optional voices | see [voice-and-audio](voice-and-audio.md) |

```
git clone https://github.com/AnandGutte/code-to-cinema.git
cd code-to-cinema
node c2c.mjs setup
```

`setup` installs three packages (three, puppeteer-core, the Lexend font) with everything they need, looks for the programs above and measures which graphics path is fastest on your computer. It writes only inside this folder: `node_modules/` and `.c2c/`.

You should see `Ready.` at the end. If a line starts with `missing`, do what it says, open a new terminal and run it again.

**Use it with Claude Code:** open this folder in Claude Code. The skill in `.claude/skills/code-to-cinema` is found on its own. Type `/code-to-cinema` or just describe a film.

**Without Claude Code:** the tools and the film file work alone. You write `film.mjs` yourself.

**Remove it:** delete the folder. Nothing is installed anywhere else.

## Where programs are found

Set these only if `setup` does not find something: `FFMPEG_PATH`, `FFPROBE_PATH`, `BROWSER_PATH`, `ELEVENLABS_CLI`. See `.env.example`.
