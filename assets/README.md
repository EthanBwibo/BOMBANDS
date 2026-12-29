# Source artwork

Full-size originals of the banner, logo and game tiles. They are **not** served by the site:
`public/` holds the web-sized WebP copies made from these (banner 1344 px wide, logo 320 px,
tiles 256 px), plus the app icons and share images in `app/` and `public/icons/`.

If you change a file here, regenerate its copy in `public/` at the same size. For the tiles, run
`python scripts/clean_tiles.py assets/tiles public/tiles`: it also cuts out the checkerboard
baked into their corners.

The Hangman tile was recoloured from purple to sky blue to match its accent, with
`scripts/recolor_tile.py` (the exact command is in that script). The purple original is in the git history.
