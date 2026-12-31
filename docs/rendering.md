# Rendering

```
node c2c.mjs render my-film                        final, 1080x1920
node c2c.mjs render my-film --quality draft        a third of the size, for timing
node c2c.mjs render my-film --format wide          1920x1080 from the same film file
node c2c.mjs render my-film --workers 2            fewer browsers, less memory
```

| Quality | Size (vertical) | Motion blur | For |
|---|---|---|---|
| `draft` | 360x640 | no | movement, timing |
| `preview` | 540x960 | no | showing somebody |
| `final` | 1080x1920 | 6 moments per picture | publishing |

**Measured** with the 32-second example (768 pictures) on one laptop: Windows 11, Intel CPU with 22 threads, RTX 4070 Laptop GPU, Node 20.17, FFmpeg 9.0. Other computers will differ.

| Step | Time |
|---|---|
| contact sheet, 36 pictures | about 21 s |
| draft film | about 31 s |
| final film, picture and sound | about 72 s |
| sound alone | about 3 s |

## Stopped? Run it again

Finished pieces stay in `out/pieces`. The same command continues with what is missing. If a browser crashes, its piece is tried again up to three times before the render stops with a message.

## Changed one shot?

Run `render` again. It prints which shots it draws and takes the others from the pieces. Changes in `cast` affect only shots with that character. Changes in `engine/` affect everything.

`--fresh` draws everything again. Old pieces are not deleted on their own: remove `out/pieces` when a film is finished and you need the space.

## No graphics card

It works with software drawing, many times slower. Use `--quality draft` for tests and `--workers 1`.
