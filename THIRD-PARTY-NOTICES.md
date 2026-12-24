# Source and rights

The [MIT license](LICENSE) covers the original code, text and drawings of Passed at Pick. It does not cover the match data, the fonts, or the names, pictures and trademarks of other companies.

| Part | Where it comes from | Rights |
| --- | --- | --- |
| Logo and ticket machine, [mark.svg](web/mark.svg) and [dispenser.svg](web/dispenser.svg) | Drawn for this project | MIT |
| Fonts Playfair Display and DM Sans (Latin subset, `web/*.woff2`) | The Playfair Display Project Authors and The DM Sans Project Authors | SIL Open Font License 1.1, see [FONT-LICENSE.txt](FONT-LICENSE.txt) |
| League champion pictures, `web/c-<name>.webp` | Riot Games' Data Dragon, version 16.24.1, resized to 72 px. Only the champions in the data | They stay the property of Riot Games, Inc. The organizers [allow them](https://cloud9.devpost.com/forum_topics/46150-category-2-lol-public-demo-with-a-short-replay-excerpt-riot-portraits-and-llm-summaries) when the app follows Riot's policies |
| Drafts, tables and pair studies, `public-data/*.json` | Made by this tool from the match data of the contest | See "Match data" |

The app has no match video, music, advertising or tracking.

## Match data

The files in `public-data/` hold small totals and references to games, not the match files. The [data notice](public-data/DATA-NOTICE.md) says what is inside.

The match files are the [contest starter of Cloud9](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/tree/af2355877299e99b27e247951415e6fb5a40fc82). They belong to GRID eSports GmbH, Riot Games, Inc. and Cloud9 Esports, Inc., under their own [data license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/af2355877299e99b27e247951415e6fb5a40fc82/LICENSE.md). They are not in this repository, and that license does not let anyone publish them. The organizers allow an entry to [show data points in public](https://cloud9.devpost.com/forum_topics/46150-category-2-lol-public-demo-with-a-short-replay-excerpt-riot-portraits-and-llm-summaries) as long as the files themselves stay out. To rebuild the totals, use your own copy of the starter.

## Draft rules

The rules behind the counts come from the [Full Fearless overview](https://lolesports.com/en-US/news/lol-esports-in-2025), the [2026 selection rules](https://lolesports.com/en-US/lolesports/news/season-start-2026-lol-esports) and the [LCS season information](https://lolesports.com/news/lcs-2026-address).

## Tools for development

| Tool | Version | License | Use |
| --- | --- | --- | --- |
| [TypeScript](https://github.com/microsoft/TypeScript) | 5.9.3 | Apache 2.0 | Build the browser code |
| [Playwright and Playwright Core](https://github.com/microsoft/playwright) | 1.65.2 | Apache 2.0 | Browser tests |
| [axe-core](https://github.com/dequelabs/axe-core) | 4.11.0 | MPL 2.0 | Accessibility tests |
| [orjson](https://github.com/ijl/orjson) | 3.13.0 | MPL 2.0 AND (Apache 2.0 OR MIT) | Read the match files |
| [python-zstandard](https://github.com/indygreg/python-zstandard) | 0.26.0 | BSD 3-Clause | Unpack the match files |
| [Pillow](https://github.com/python-pillow/Pillow) | 12.3.0 | MIT-CMU | Resize the champion pictures (`tools/bundle_icons.py`) |

The release package holds none of these tools. Python and Node.js are installed separately. Each tool keeps its own license.

Passed at Pick isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
