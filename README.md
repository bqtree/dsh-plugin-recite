# Recite

[![npm version](https://img.shields.io/npm/v/dsh-plugin-recite.svg)](https://www.npmjs.com/package/dsh-plugin-recite)

Recall practice for DeepSeek Harness (DSH): keep a personal library of texts and math formulas, review on an Ebbinghaus ladder, write a text from memory for a fit report, or show a rendered Markdown + LaTeX formula and rate how well you know it.

## Features

- **Article library** — add, edit, search, filter, sort and batch-manage texts inside the panel, or let the agent add them with `recite_add`. Deletes go to a recoverable trash.
- **One review timeline** — a single editable schedule replaces separate “first review” and “day ladder” settings. The first **two** entries are hours (`h`), every later entry is days (`d`), and actual durations must be strictly increasing. Default: `12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d` (the commonly cited Ebbinghaus points, with 1 day written as `24h` so the first two positions share the hour unit). Bare numbers are read by position: first two hours, rest days. New articles use the first entry; score ≥ 90 moves up a rung, 70–89 stays, 50–69 steps back with half the interval, < 50 restarts in 6 hours.
- **Four-dimension fit score** — character F1 (40%), word F1 (22%), sentence recall (18%), clause coverage (20%), plus the missed clauses, the added sentences and a character-level diff.
- **Math formula cards** — choose **Math formula** as the article type (or pass `mode: "formula"` to `recite_add`). Content is Markdown with LaTeX math (`$...$` inline, `$$...$$` block, also `\(...\)` / `\[...\]`), rendered in the panel by bundled **marked** and **KaTeX** with no CDN or network request. Formula practice shows the rendered original with **no text input and no scoring**; rate yourself **I know it** (up a rung), **A bit fuzzy** (stay) or **Not yet** (back to rung 1).
- **Today’s review round** — when articles are due, **Start today’s review** walks through all of them in due order. After each text report choose **Next**, and finish the last one to see the round summary; formula cards move through the same queue.
- **Progress-aware edits and previous versions** — changing content or type lets you keep the review schedule (typos/layout) or reset it to rung 1. Every change first snapshots the replaced version (latest 10 kept), with preview and restore from the edit form; backups keep the snapshots too.
- **Backup and restore** — export a versioned JSON backup of settings, articles, full content and history. Import merges by default; overwriting the local library needs explicit confirmation and automatically saves the old raw `state.json` first.
- **Cold-start samples** — an empty library offers one click to load six short and long public-domain pieces in Chinese and English (`岳阳楼记`, `陋室铭`, `爱莲说`, `春晓`, `If—`, `Sonnet 18`). The server re-checks emptiness inside the serialized mutation, so a second click or an existing article leaves the library untouched.
- **Self-mark text recall** — text practice can use “I know it” to mark the attempt as memorised and move up a rung, or “A bit fuzzy” to stay on the current rung; both skip scoring and stay out of the average.
- **Autosaved drafts** — text recall autosaves an unsent draft (in a separate `drafts.json`, so state and backups stay clean), offers **Continue draft** / **Start over** with saved time and elapsed seconds, warns when the article changed since the draft, and supports `Ctrl+Enter` / `Cmd+Enter` to submit.
- **Learning analytics** — History includes seven-day completion/average cards, a seven-day due forecast, per-article score trend sparklines or formula self-rating pills, the most-missed clauses ranking, and filters by article, type and 7/30/all days.
- **History** — every attempt with its score, duration and rung change, plus the analytics dashboard above it.
- **Native look** — host theme tokens, light and dark palettes, eight UI languages that follow the DSH language setting.
- **Agent tools** — the model can create texts, list what is due, and grade a recall it was given.
- **Local only** — no network, no telemetry; state lives in `$DSH_HOME/recite/state.json`.

## Using it

A **Recite**-named row at the sidebar foot opens the page (the label is localized: 默写, 暗唱, Wiederholung …). There are four tabs — **Today**, **Library**, **History** and **Settings** — plus two full-screen views, **Practice** and **Report**, opened from actions in Today or Library:

- **Today** — **Start today’s review** for a one-by-one queue over everything due, plus due texts and formulas with rung, size (texts) and last score (texts) or last self-rating (formulas); the next 7 days below. A finished round shows its summary at the top. An empty library shows the sample and manual-add entry points.
- **Practice (text)** — full-window editor with a live timer and a short hint. Drafts autosave while typing; returning to an unsent article offers **Continue draft** or **Start over** (with a stale warning if the article changed). Discard, mark as memorised, mark **A bit fuzzy**, or check the recall; `Ctrl+Enter` submits.
- **Practice (formula)** — shows the rendered original and a live timer. Choose **I know it**, **A bit fuzzy** or **Not yet**; there is no editor, no report and no score.
- **Report** — fit score, four metric bars, missed clauses, red/green diff, next review date; inside a review round the primary action continues the queue.
- **Library** — the article list and the add/edit form with a **Text / Math formula** type switch and a live Markdown + math preview for formulas. Filter by type, tag and due/upcoming status; sort by due, creation, last score or title; select rows for batch tag add/remove or move to trash. Editing changed content asks whether to keep or reset progress, and lists previous versions with preview/restore. Deleting moves an article to the **Trash** view, where it can be restored or permanently purged (individually, by selection or by empty trash); history stays. When empty it offers sample articles alongside “add the first”.
- **History** — analytics dashboard plus filtered attempts (up to 120 shown; API up to 200).
- **Settings** — one review timeline field (default `12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d`), strict punctuation mode, sidebar count badge, backup export/import, state file path.

The sidebar icon shows a dot (and the due count in the label) while texts are due.

## Screenshots

Actual captures of the installed plugin in DSH `0.3.0-rc.2` (Chinese UI, light theme), cropped to the plugin panel; the DSH sidebar and account details are not included. The demo library and recall attempt used for captures were temporary; screenshots are not mockups.

### Today

![Today: due and upcoming articles](docs/screenshots/today.png)

### Practice

![Practice: write the text from memory](docs/screenshots/practice.png)

### Report

![Report: fit score, four metrics and missed clauses](docs/screenshots/report.png)

### Character diff

![Report: red and green character diff](docs/screenshots/report-diff.png)

### Library

![Library: six sample articles](docs/screenshots/library.png)

### History

![History: recent recall attempts](docs/screenshots/history.png)

### Settings

![Settings: single review timeline and backup controls](docs/screenshots/settings.png)

## Install

```sh
dsh plugin add dsh-plugin-recite
```

Or install this folder as a local bundle from **Plugins → Add plugin → local directory**. Requires DSH `^0.3.0-rc.1 || ^0.4.0-rc.1` and Node `>=22.19`; 0.11.1 is tested against DSH `0.4.0-rc.1` and `0.3.0-rc.3`.

## Find it in Discover

DSH Discover searches plugin indexes, not npm. The repository ships `market/index.json` (format 1, Chinese and English titles, labels such as 记忆曲线 / 记忆 / 学习 / 默写 / 考研); host it at a public HTTPS address and add that address in **Discover → Add source**. When this repository is public, the address is:

```text
https://raw.githubusercontent.com/bqtree/dsh-plugin-recite/main/market/index.json
```

Or, once the package is on npm, jsDelivr serves the same file without exposing the repository:

```text
https://cdn.jsdelivr.net/npm/dsh-plugin-recite/market/index.json
```

Then search 记忆曲线, 记忆, 学习, 默写 or spaced repetition. The same terms are npm keywords, so npm search finds the package once it is published.

## Scoring and scheduling

Scoring applies to **text** articles only. Formula cards are never graded: they use three self-ratings and are excluded from the fit average. **I know it** moves up a rung, **A bit fuzzy** stays on the same rung, and **Not yet** returns to rung 1 with the 6-hour reset delay. Text articles keep **I know it** and **Check**, and also offer **A bit fuzzy**; a fuzzy text self-rating stays on the current rung, records no fit percentage and is excluded from the average.

| Component | Weight | Method |
| --- | --- | --- |
| Character fit | 40% | Character LCS F1, spacing ignored |
| Word fit | 22% | `Intl.Segmenter` word LCS F1 |
| Sentence recall | 18% | Sentence bigram Dice, ≥ 0.65 counts |
| Clause coverage | 20% | Clauses split on `，、：；。！？`, coverage ≥ 0.70 counts |

| Score | Effect |
| --- | --- |
| ≥ 90 | Up a rung |
| 70–89 | Stay |
| 50–69 | Down a rung, interval halved |
| < 50 | Back to rung 1 in 6 hours |

The diff uses a Hirschberg linear-space LCS; very long texts drop the diff and fall back to approximate scoring.

The four weights are a transparent expert rubric (`SCORE_WEIGHTS` in `lib/engine.js`), not fitted to a labelled dataset. Common alternatives are AHP (expert pairwise comparisons), entropy/CRITIC weighting (which needs a representative set of real responses) or regression on human ratings (which needs labels and should beat a character-F1-only baseline). Until that data exists the weights stay fixed, documented and covered by a formula test; see [docs/SCORING.md](docs/SCORING.md).

### Review timeline rules

- Exactly one field: `6h, 12h, 1d, 3d, 7d` or `6, 12, 1, 3, 7` (units implied by position).
- Entries 1–2 must be hours (`h`), entry 3 onward must be days (`d`).
- Durations must strictly increase in real time, including across the hour/day boundary: `24h` followed by `1d` is rejected because both are 24 hours; `24h, 2d` is valid.
- Invalid input is rejected by the server with a localized inline error and leaves the existing schedule untouched.
- Changing the schedule affects new articles; existing articles keep their current due time. State files from the earlier two-axis version are migrated on read to one timeline (for example `6h` + `[1, 3, 7]` days becomes `6h, 24h, 3d, 7d`), with article stages shifted so the next answer lands on the same old rung and `dueAt` left unchanged.

## Backup format and merge rules

Exports look like:

```json
{ "format": "recite-backup", "formatVersion": 1, "exportedAt": "…", "data": { "settings": {}, "articles": [], "sessions": [] } }
```

The import also accepts a raw `state.json` (anything with an `articles` array and valid article records). Invalid files and unsupported format versions are rejected before the store is touched.

- **Merge (default)** — keeps all local articles and settings, including each article’s content-revision snapshots. An incoming article with the same id and identical title/content/mode/tags is skipped; one with the same id but different content or mode gets a fresh id, and its history sessions are remapped to that new id. Re-importing the same backup is idempotent. Sessions with an existing id are skipped. Incoming settings are adopted only when both the local library and history are empty; a merge into a non-empty local library never changes its settings.
- **Replace (explicit only)** — the UI requires a second confirmation. The server first copies the current raw state file to `state.json.bak-<timestamp>-<suffix>` next to it (if the file exists), then atomically writes the backup contents and clears the unsent-draft file. If no local file exists yet, no safety copy is made.
- Exports are made from the live store and never write to `state.json`; importing without an existing file simply creates one. Trashed articles and content revisions travel with backups; unsent practice drafts live only in the separate `drafts.json` scratch file and are not part of backups.

## Languages and themes

UI text is available in 简体中文, English, 日本語, Deutsch, Español, Français, Português and Русский; the panel, the sidebar label and the page title all follow the DSH locale, falling back to English. Styling uses only host `--dsw-alias-*` tokens, so the panel follows light, dark and custom themes, including the primary button and the count badge.

## Agent tools

| Tool | Purpose |
| --- | --- |
| `recite_add` | Add an article and schedule its first recall; optional `mode: "formula"` stores a Markdown + LaTeX formula card. |
| `recite_list` | List articles, optionally filtered by `query` or `dueOnly`. |
| `recite_due` | What is due now, most overdue first. |
| `recite_check` | Grade a written recall of a text article and reschedule it; formula cards are rejected because they are self-marked only. |
| `recite_remove` | Move an article to the recycle bin; history stays and the UI can restore it. |

## Development

```sh
npm install
npm run build   # bundles marked + KaTeX into client.js and copies KaTeX fonts
npm test
```

90 tests cover the engine (including unified timeline parsing/validation, interval caps and the explicit score weights), the HTTP API and storage (including corrupt-state preservation, legacy two-axis migration, backup round-trips and revision snapshots, separate draft persistence, analytics/weak clauses, trash/restore/purge, batch operations, limits, merge conflicts, replace safety copies, concurrent sample seeding, progress-aware edits, three-level formula self-rating, text self-rating without a fake score and mode-preserving imports), the Markdown + KaTeX renderer (inline/block math, escaping and invalid TeX), assets (icon geometry/gradient and market icon sync, sample diversity, manifest/KaTeX asset sync), the real React page in jsdom (including single-field schedule settings, draft autosave/resume/Ctrl+Enter, formula add/preview and three-level self-rating, text fuzzy self-rating, the Today review queue, edit progress choice with preview/restore, History analytics and filters, Library filters/batch/trash, sample loading, export download and import confirmation, and scrolling a low row's edit form into view) and an 800-article stress case.

```text
index.js        Host: tools, JSON API, state
client.src.js   Client source (built to client.js by tools/build-client.mjs)
client/math-markdown.js  Markdown + KaTeX renderer with HTML escaping
client.js       Built client bundle: sidebar row, tabs, practice and report views
lib/engine.js   Similarity and scheduling (pure)
lib/store.js    JSON state, normalization, stats
lib/api.js      HTTP API shared by the route and the tests
lib/drafts.js   Separate unsent-draft store (drafts.json)
lib/analytics.js  Pure History analytics (forecast, trends, weak clauses)
lib/backup.js   Backup format, validation and conflict-aware merge (pure)
lib/samples.js  Built-in cold-start articles
locale/         Plugin Manager metadata, eight languages
docs/           Detail pages and scoring notes
assets/katex/   KaTeX woff2 fonts served through DSH's package asset route
tools/build-client.mjs  esbuild bundling of marked + KaTeX into client.js
```

## Limitations

- Titles are capped at 200 characters; tags at 12 per article.
- Lists render the first 50 due rows, 30 upcoming rows and 200 library rows.
- **Drafts:** one draft per active article, stored in `$DSH_HOME/recite/drafts.json`; each draft is capped at 200,000 characters and the store keeps at most 1,000 drafts. A damaged drafts file is preserved as `drafts.json.corrupt-…` and practice continues with no draft. Drafts are not exported; replacing the library clears them.
- **Analytics:** the seven-day forecast groups days by local time; the first bucket includes overdue cards. Weak-clause ranking uses the missed-clause summaries recorded from this version onward — older history rows have no clause detail. History shows up to 120 filtered rows.
- **Library/trash:** batch actions accept up to 500 ids; tags remain capped at 12 per article (40 characters each); emptying trash destroys those article records permanently, while sessions stay in history.
- Texts above about 20k characters still grade but skip the diff; 50k characters takes about 3 s.
- Reminders live in the sidebar dot and the panel; DSH must be open to see them.
- Legacy state files (`version: 1`, day-only rungs plus `settings.firstReviewHours`) are migrated on read to the unified timeline; their articles keep their stored `dueAt`, while stages are shifted by one to preserve the next-rung mapping.
- **Input limits:** HTTP request bodies are capped at 5 MiB, article content and recall submissions at 200,000 characters, schedules at 36,500 days per entry, and backups at 5,000 articles / 5,000 history entries. Oversized input is rejected without changing local state.
- **Corrupt state:** if `state.json` cannot be parsed, the raw file is renamed to `state.json.corrupt-<timestamp>-<suffix>` and an error is shown; the plugin does not silently treat it as an empty library.
- **Data boundary:** “local only” means the plugin makes no network calls, has no telemetry and stores its state in `$DSH_HOME/recite/state.json`; unsent recall drafts live beside it in `$DSH_HOME/recite/drafts.json`. Article text sent through agent tools such as `recite_add` or `recite_check` is part of the DSH conversation context and session logs, can be sent to the model provider with that conversation, and may appear in logs — that is outside what the plugin’s local-only storage controls. Exported backup files are plain JSON; keep them somewhere you trust.
- **Formula cards:** math uses the LaTeX subset supported by KaTeX; invalid TeX is rendered inline as an error instead of crashing the panel. Raw HTML in Markdown is escaped and unsafe link schemes are neutralised. Formula cards are self-assessed only — no score, no fit average and no `recite_check`; **I know it** moves up, **A bit fuzzy** stays and **Not yet** returns to rung 1. Editing or importing changes `mode` alongside `title`/`content`/`tags`.
- **Content revisions:** each article keeps up to 10 previous content/type versions, each capped at 200,000 characters; title and tag edits do not create revisions. Restoring a revision is saved as a normal edit, so it also snapshots the version it replaces.

## 中文

把文章或数学公式放进 DSH，按记忆曲线到点提醒复习：文章凭记忆默写，给出四维拟合度、漏掉的分句、逐字对照和下次复习时间；数学公式用 Markdown + LaTeX 编写并渲染原文，不需要输入，可按“熟记 / 有点模糊 / 还不会”自评，不打分；普通文章也可以点“有点模糊”留档。背写草稿自动保存，回来可继续上次或重新开始，`Ctrl+Enter` 直接提交；今日可一键开始整轮复习；修改正文或类型时可选择保留或重置进度，还会自动保留最近 10 个历史版本供查看和恢复。记录页提供近 7 天完成与到期预测、各文章成绩趋势、最常忘分句和筛选；文章库支持按类型/标签/到期状态筛选、排序、批量加/删标签和批量移入回收站，回收站可恢复或彻底删除。复习时间表只有一个输入框，前两项是小时、后面是天且严格递增；面板、侧栏行名和深浅色都跟随 DSH，八种界面语言，支持 JSON 备份和空库示例，状态与草稿只存本机。

## License

MIT © bqtree
