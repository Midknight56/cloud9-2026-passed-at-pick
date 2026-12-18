# Rules for Junie in this repo (Passed at Pick)

- Work only on the task file you are given. Do not run `git commit`, `git push`, `git checkout` or `git merge`. The lead does that.
- Commit messages are plain: one line that says what changed. No `Co-authored-by` lines and no signatures.
- Match data stays outside the repo. Read it only from the folder in `STL_DATA_DIR`. Never copy a raw file, a `.zst`, `.jsonl`, `.parquet` or `.sqlite` file into the repo, and never paste raw match lines into a file.
- Only `public-data/` may hold counts made from the data. It must have `DATA-NOTICE.md`.
- Test first. Write the test, run it, see it fail, then write the code, then see it pass. Keep old tests green.
- Python: `python -m unittest discover -s tests`. TypeScript: `npm run build`. Core: `npm run test:core`. Screens: `npm run test:wide` and `npm run test:views`. Old pair study: `npm run test:browser`. Package: `npm run demo` then `npm run test:package`.
- Tests are silent and open no window: headless browser with `--mute-audio`. Check free memory first (6 GB).
- Text a user can read: short plain sentences, no dashes between words, no words like invented, practice, sample, demo or simulated on the main screens.
- Version stays below 1.0.
- No secrets, no personal paths in any file.
