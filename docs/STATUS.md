# Development record · December 18, 2026

## 0.4.1

The pair study at `/pairs.html` now runs on real LCS 2026 drafts from `public-data/pairs.json`. The made up cards are used only by tests, through `serve.py --fixture`. The team table shows the top 15 rows with a `Show all` button and prints in full. The app has a favicon. The README and the workflow story are rewritten from the log.

## 0.4.0

The main page now opens on real public draft data in a wide table. The pair study has its own page and keeps its practice exercises. The static package includes the public data files.

## 0.3.1 local review

Before showing a study, the viewer now checks the source game identities, opening actions and earlier picks behind its totals. Historical availability must come from observed actions. A separate four-game teaching example covers the case where every removal was a rival opener. [Versioned checks](VERIFICATION.md) describe the practice package and invented regression cases.

## 0.3.0 local review

The desktop header now uses a native SVG drawing of a ticket machine. See the [versioned results](VERIFICATION.md) for the rendered and missing-image checks, fresh practice package and earlier evidence. Prior release artifacts remain separate.

## 0.2.0 local review

The practice release includes independently checked totals and warnings, explicit denominators, a pass key, a return to the comparison and a printable four-draft teaching example. [Versioned checks](VERIFICATION.md) separate this build from the earlier recordings. The new tests use only invented cases, including the permission checks. Follow-up review of commit `fb341d9` found that an incorrect low-confidence flag could pass validation. The browser now compares the recomputed flag with the supplied flag in both directions.

## Original development

Started with an empty local repository. Draft replay, eligibility, turn-by-turn removal ledger, common opportunities, reliability and printable review question.

See [current verification](VERIFICATION.md), [the local setup](../README.md) and [the workflow story](../AI_SHOWCASE.md). All professional records remain outside this repository. Original practice materials and permission-limited local studies have separate launch paths. There is no public deployment or submission receipt in this checkout.
