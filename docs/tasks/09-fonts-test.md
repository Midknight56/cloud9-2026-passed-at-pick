# Task 09: a check for the bundled fonts

## Goal

Passed at Pick 0.5.0 bundles two fonts (Playfair Display and DM Sans, SIL Open Font License 1.1) and 156 champion pictures so the screen looks the same on every machine and works offline. Add a Python test that fails when a font file, its `@font-face` rule, its server rule or its license goes missing.

## Files

- Create `tests/test_fonts.py` (Python `unittest`, no new dependency).
- Do not change any other file.

## The test to write first (it must fail when you remove a font file or the license line)

1. Every file named in an `@font-face` `src: url(...)` of `web/wide.css` (the URLs start with `/`) exists in `web/` and starts with the bytes `wOF2`. The set of referenced files equals the set of `web/*.woff2` files.
2. The first family of `--serif` and of `--sans` in `web/wide.css` each have at least one `@font-face`.
3. `serve.py` serves the font type: its handler regular expression for fonts and pictures accepts (read the source text of `serve.py`, it has no `STATIC` name; check that `/c-orianna.webp` and the font file names are matched by the pattern with `.woff2`/`.webp`) `/playfair-display-700-normal.woff2` and `/dm-sans-700-normal.woff2`.
4. `package_demo.build()` puts every font file, every `web/c-*.webp` picture and `FONT-LICENSE.txt` into `dist/passed-at-pick-<version>.zip` (read the archive with `zipfile`).
5. `FONT-LICENSE.txt` contains the words "SIL OPEN FONT LICENSE Version 1.1".
6. The CSS has no `url(` that starts with `http`.

## Done when

`python -m unittest tests.test_fonts` passes, and `python -m unittest discover -s tests` still passes. Show the failing run: temporarily rename `web/playfair-display-700-normal.woff2`, run the test, see it fail, rename it back.

## Rules

Do not commit. Use short plain sentences in comments.
