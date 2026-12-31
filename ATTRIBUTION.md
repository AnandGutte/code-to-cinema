# Attribution

## Inspiration

**Rev AI** ([@revaihub](https://www.youtube.com/@revaihub)) created *aura-reel*, a Claude skill that makes vertical films in code, and presented it in [this video](https://www.youtube.com/watch?v=dGNWj5YkXU4). It is the reason this project exists. aura-reel has no licence that allows redistribution, so **no part of it is included here**: no code, changed copies, texts, examples or music. Get it from its author.

The tutorial video that demonstrates this toolkit also shows two short films, *The Sky Is Green* and *The Last Straw*. Both were made with aura-reel, not with Code to Cinema.

## Techniques

Written for this project from publicly known methods:

- value noise and layered noise in shaders
- the filmic curve in `engine/post.js` is Krzysztof Narkowicz's published fit of the ACES curve
- `rng` in `engine/math.js` is the public-domain mulberry32 generator
- the reverb is a feedback delay network, the filters are state-variable filters

## Packages

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Crediting this project

Welcome, never required: *Made with Code to Cinema by Anand Gutte, https://github.com/AnandGutte/code-to-cinema*
