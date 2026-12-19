# Source and rights

The license at the root covers only the original work in Passed at Pick. The logo is an original geometric mark in [mark.svg](web/mark.svg). The 0.3.0 [ticket dispenser](web/dispenser.svg) uses newly authored SVG paths. It was drawn for this project. Neither illustration encodes study evidence. The 0.5.0 look bundles two fonts, Playfair Display and DM Sans (Latin subset, woff2 files in `web/`), under the SIL Open Font License 1.1; the license text is [FONT-LICENSE.txt](FONT-LICENSE.txt). It also bundles the League champion pictures: square icons from Riot Games' Data Dragon (version 16.24.1), resized to 72 px and saved as `web/c-<name>.webp` by `tools/bundle_icons.py`, only for the champions that appear in `public-data/drafts.json`. The pictures stay Riot Games' property and are used here as the organizers allow for this contest. The page has no replay footage, music, advertising or tracking service. Names and events in the test fixtures are made up. References to organizations, competition titles or products do not grant rights in their trademarks.

## Processing and development dependencies

| Component | Pinned version | License | Use |
| --- | --- | --- | --- |
| [TypeScript](https://github.com/microsoft/TypeScript) | 5.9.3 | Apache 2.0 | Build the browser code |
| [Playwright and Playwright Core](https://github.com/microsoft/playwright) | 1.65.2 | Apache 2.0 | Browser checks |
| [axe-core](https://github.com/dequelabs/axe-core) | 4.11.0 | MPL 2.0 | Automated accessibility checks |
| [orjson](https://github.com/ijl/orjson) | 3.13.0 | MPL 2.0 AND (Apache 2.0 OR MIT) | Read historical inputs |
| [python-zstandard](https://github.com/indygreg/python-zstandard) | 0.26.0 | BSD 3-Clause | Stream compressed feeds |
| [Pillow](https://github.com/python-pillow/Pillow) | 12.3.0 | MIT-CMU | Resize the champion pictures (`tools/bundle_icons.py`, development only) |

The runtime practice files exclude those dependencies. Python and Node.js are installed separately. The original license and notices of each dependency remain with that package. Prettier 3.6.2 and Ruff 0.14.6 formatted source during development. No editor, dependency distribution, private study or historical file is bundled with the practice site.

## Optional historical source

Use the [Cloud9 contest starter at the verified revision](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/tree/af2355877299e99b27e247951415e6fb5a40fc82) only under its [proprietary license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/af2355877299e99b27e247951415e6fb5a40fc82/LICENSE.md). All rights in the GRID files and their restricted derivatives remain with their respective owners. They are excluded from the code license. Never distribute an input, prepared result file, public download or reconstruction of a feed. Use the participant's own licensed copy locally and follow all expiration and deletion obligations.

Draft interpretation relies on the [Full Fearless overview](https://lolesports.com/en-US/news/lol-esports-in-2025), [2026 selection rules](https://lolesports.com/en-US/lolesports/news/season-start-2026-lol-esports), and [LCS season information](https://lolesports.com/news/lcs-2026-address). The product does not infer event-specific champion availability from an absence.

Passed at Pick isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
