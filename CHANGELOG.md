# Changelog

All notable changes to this plugin are recorded here. Versions follow SemVer for the npm package (pre-1.0: minor versions carry features, patch versions carry fixes).

## [0.11.1] - 2026-12-27

### Fixed

- **DSH 0.4 compatibility declaration.** `engines.dsh` and the market index now accept `^0.4.0-rc.1` as well as `^0.3.0-rc.1`, so DSH `0.4.0-rc.1` no longer rejects the plugin at install/activation time. Verified against the running DSH `0.4.0-rc.1`: the bundle loads without `incompatible-version`, the `recite` client panel registers on the `main` slot, and the host tools are available.
- Rebuilt and re-verified with 90 tests on Node 24.22.3. No article, draft, analytics or library behaviour changed.

## [0.11.0] - 2026-12-24

### Added

- **One-click review round on Today.** The “Start today’s review” button queues every due article in due order. After a text report, **Next** opens the following article; the last report ends with a round summary. Formula cards advance through the same queue. The queue is a snapshot taken at start, so newly rescheduled articles do not loop back into the current round.
- **Progress-aware edits and content revisions.** When an article’s content or type changes, the edit form offers **Keep progress** (default, for typos or layout) or **Reset progress** (back to rung 1, with a fresh first interval); history sessions are kept either way. Every content/type change first snapshots the replaced version (the newest 10 are kept), and the edit form can preview or restore any snapshot. Revisions are included in JSON backups and merge imports; preview metadata stays out of the state list payload.
- **Three-level formula self-rating.** Formula practice now offers **I know it** (up one rung), **A bit fuzzy** (same rung, same interval from now) and **Not yet** (back to rung 1, 6 hours). All three remain self-assessments: no score or fit average is produced, and the rating is recorded in history and shown as the last formula state.
- **Text practice also has “A bit fuzzy”.** Regular texts now offer a one-click **A bit fuzzy** self-rating beside **I know it** and **Check**. It keeps the current rung and interval from now, records a skipped fuzzy attempt with no fit percentage, excludes it from the average, and shows “A bit fuzzy” as the article’s last state and in History. The existing text **I know it** skip and **Check** grading behave as before.
- **Autosaved practice drafts.** While typing a text recall, an unsent draft is saved automatically (debounced, plus page-exit flushing) to a separate `drafts.json` file next to `state.json`, so autosave never rewrites the library or bloats backups. Reopening the article offers **Continue draft** or **Start over**, with the saved time and accumulated elapsed seconds. If the article text changed after the draft was saved, the prompt warns that it may be stale. `Ctrl+Enter` / `Cmd+Enter` submits the recall. Drafts are cleared after grading, self-rating, trashing, purging or replacing the library; title/tag edits leave a draft valid.
- **Learning analytics in History.** The History tab now has a dashboard: seven-day completion and average fit cards, a seven-day due forecast including overdue, a per-article score trend (SVG sparkline for graded texts, self-rating pills for formulas), and the most-missed clauses across graded attempts. History can be filtered by article, text/formula type and last 7/30 days/all time; new graded sessions retain up to six missed clauses.
- **Library organisation and recycle bin.** Filter the library by text/formula, tag and due/upcoming status; sort by due time, creation time, last score or title. Select visible rows for batch tag add/remove or batch move to trash. Deletes are now reversible: articles move to **Trash**, can be restored individually or in batch, and can be permanently purged individually or by emptying the trash (history is kept in all cases). Drafts are cleared when an article is trashed or purged.

### Fixed

- **Editing an article low in the Library now brings the edit form into view.** The form renders above the list, so clicking Edit on a row far below the fold used to load the form off-screen and look like nothing happened. Opening or switching the edit target now scrolls the form into view, and the clicked row shows a loading state while its full content is fetched.

### Changed

- **Version 0.11.0.** This minor release bundles the review round, progress-aware edits with revision history, three-level formula/text self-rating, autosaved drafts, the History analytics dashboard, library filters/batch actions and the recycle bin. Verified with 90 tests.
- The `/recite/api/update` endpoint accepts `resetProgress: true`; `POST /recite/api/skip` accepts an optional `rating` of `known`, `fuzzy` or `unknown` for both text and formula articles. Formula cards default to `known` when omitted; text cards without a rating keep the legacy 100% free skip, while a text `fuzzy`/`unknown` self-rating stores no fit percentage. New read-only API routes expose revision metadata (`GET article`) and a single revision’s content (`GET revision?articleId=…&revisionId=…`).
- `POST /recite/api/remove` now soft-deletes into the recycle bin; added `restore`, `purge`, `purge-trash`, `batch` (`trash`/`restore`/`purge`/`tag`); trashed articles are returned as `trash` in `GET state`. Added `GET/POST draft`, `GET analytics`, and history query filters (`articleId`, `mode`, `days`). Sessions now carry `mode` and a bounded `missing` clause summary; `GET history` returns `missingCount` instead of the list of missed clauses.

## [0.10.0] - 2026-12-17

### Added

- **Math formula cards (`mode: "formula"`).** A new article type for memorising math formulas written in Markdown + LaTeX. The Client bundle includes **marked** and **KaTeX** (no CDN or network request); inline math (`$...$`, `\(...\)`) and block math (`$$...$$`, `\[...\]`) render with Markdown headings, lists, tables, emphasis and code. Raw HTML is escaped and unsafe link schemes are neutralised.
- **Formula practice without input or scoring.** Opening a formula article shows the rendered original with a timer and one **I know it** button (我已熟记). There is no editor, no confirmation step, no report, no fit score and no `recite_check`; the self-mark advances one rung, records a `熟记` history row and is excluded from the fit average.
- **Formula editor and preview.** The Library add/edit form has a Text / Math formula switch and a live rendered preview. Today and Library rows label formula cards and show their last self-mark instead of a percentage; formula articles are exposed with `mode` by the HTTP API and `recite_add` (`mode: "formula"`).
- **Backup support.** Exports keep `mode`; merge compares title/content/mode/tags, so a mode change is treated as a conflict and preserved under a new id with its history remapped.
- **Client build pipeline.** `client.src.js` + `client/math-markdown.js` are bundled into `client.js` by `tools/build-client.mjs` (esbuild); KaTeX woff2 fonts ship under `assets/katex/fonts` and are served through the DSH package asset route. Added `THIRD_PARTY_NOTICES.md` and the `npm run build` script.

### Changed

- Version bumped to 0.10.0; `recite_check` rejects formula articles with a localized error instead of scoring them; `recite_add` accepts an optional `mode`.
- Verified against DSH `0.3.0-rc.3` (engine range unchanged at `^0.3.0-rc.1`) with Node 24.22.3; test suite expanded from 64 to 72 tests.
- Market index advertises 0.10.0 with formula keywords and description; publish timestamp is finalized after npm publish.

## [0.9.1] - 2026-12-15

### Fixed

- **Corrupt state files are no longer treated as an empty library.** When `state.json` cannot be parsed (or has an invalid top-level shape), the plugin renames the bad file to `state.json.corrupt-<timestamp>-<suffix>`, reports `State file is corrupted` with the preserved path and stops the read/write instead of silently replacing the user's articles with defaults.
- **Bounded requests and inputs.** The HTTP route caps request bodies at 5 MiB; stored article content and recall submissions are capped at 200,000 characters; backup imports are capped at 5,000 articles, 5,000 history entries and 200,000 characters per article. Rejections return clear errors and leave local state untouched. Backup merge now uses maps/sets for duplicate checks instead of quadratic scans.
- **Review-schedule bounds.** Interval entries are capped at 36,500 days (876,000 hours). Extremely large values such as `999999999999999999d` are rejected at parse time instead of producing a `RangeError` later when computing a due date.
- New error messages are localized in all eight UI languages; the market index advertises 0.9.1 (timestamp synced after npm publish).

## [0.9.0] - 2026-12-14

### Added

- **One unified review timeline** — the separate “first review in hours” and “day intervals” axes are merged into a single Settings field. The first two entries are hours (`h`), later entries are days (`d`), and real durations must strictly increase. Default: `12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d` (Ebbinghaus points with 1 day written as `24h`). Bare numbers are interpreted by position. Invalid schedules are rejected with a localized error instead of being silently replaced. Legacy v1 state (day rungs + `firstReviewHours`) migrates on read to one timeline, shifting article stages by one to keep the next-rung mapping while leaving stored `dueAt` values untouched.
- **Backup export and import** — versioned `recite-backup` JSON wrapper with full article content, settings and history; raw `state.json` is accepted on import too. Merge is the default and preserves local data. Same-id conflicts with different content are kept under a fresh id with sessions remapped; repeated imports are idempotent. Incoming settings are adopted only into an empty library/history. Overwrite requires explicit confirmation in the UI and automatically copies the old raw state file to `state.json.bak-<timestamp>-<suffix>` before writing.
- **Cold-start samples** — empty Today and Library views offer one-click loading of six short and long public-domain texts in Chinese and English (`岳阳楼记`, `陋室铭`, `爱莲说`, `春晓`, `If—`, `Sonnet 18`). The server refuses with HTTP 409 if the library is non-empty, re-checked inside the serialized mutation so double clicks and concurrent adds cannot overwrite or duplicate content.
- **Scoring notes** — `docs/SCORING.md` records the four-dimension rubric rationale, why AHP/entropy/supervised weighting need data this project does not yet have, and a validation path against a character-F1 baseline. Weights are now a named `SCORE_WEIGHTS` constant covered by a formula test.
- **Data boundary note** — README clarifies that “local only” covers the plugin's own network and storage behaviour; article text passed through agent tools is part of the DSH conversation context/logs.

### Changed

- Settings now has the single unified timeline field and backup controls; new strings are localized in all eight UI languages.
- The plugin icon is now a transparent 36×36 blue-gradient glyph matching the official DSH icon treatment (no self-drawn tile; render size is controlled by the host), and the bundled market index copies the same SVG.
- Settings hints were shortened and localized in all eight UI languages.
- README corrected to describe four tabs plus the Practice/Report views, timeline rules, backup merge semantics, cropped real screenshots of Today, Practice, Report, Library, History and Settings, and the current test count (64).
- Package version bumped to 0.9.0; bundled market index updated to advertise it.

## [0.8.2] - 2026-12-14

### Fixed

- Resolve the locale service lazily so the immediate client half registers its dictionaries after the host locale service is ready.
- Ship the plugin-market index (`market/index.json`) in the npm package.

## [0.8.1] - 2026-12-13

### Added

- Initial public release: article library, Ebbinghaus ladder, four-dimension fit score with character diff, recall history, eight UI languages, native light/dark themes and `recite_*` agent tools.
