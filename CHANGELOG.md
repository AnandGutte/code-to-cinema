# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-12-31

First public version.

### Added

- Animation engine on Three.js: block characters, stone giants and shades; 34 poses, 10 faces, 5 sets, 6 moods, 14 effects; framing by subject for vertical, wide and square films; slow motion, focus blur, motion blur, glow and word captions; optional `wide` values per camera key
- Film file format with validation and spelling suggestions
- Contact sheet and live preview with automatic detection of hidden subjects and speakers outside the picture
- Renderer that works in pieces: parallel browsers, continues after a stop, redraws only changed shots
- Synthesizer for effects, ambience and music that follow the film
- Optional ElevenLabs voices through the user's signed-in CLI, with a cost limit, mouth movement and word-accurate captions
- File check, subtitle export, speech check, upload folder and comparison of saved analytics exports
- Claude Code skill, documentation, templates and the 32-second example *The Smallest Guard*

[Unreleased]: https://github.com/AnandGutte/code-to-cinema/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/AnandGutte/code-to-cinema/releases/tag/v1.0.0
