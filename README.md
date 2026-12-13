# Recite · 默写

Recall practice for DeepSeek Harness (DSH). Keep a personal article library, write the text from memory when the Ebbinghaus ladder says it is due, and read a fit report: character/word/sentence/clause similarity, the exact clauses you missed, a line-by-line diff, and the next review date.

记忆曲线默写插件：把文章放进 DSH，到点提醒你默写，写完给出拟合度、漏掉的分句、逐字对照和下次复习时间。

## What it does

- **Article library** — add / edit / delete texts inside the panel, or let the agent add them with `recite_add`.
- **Ebbinghaus ladder** — default `1 / 2 / 4 / 7 / 15 / 30 / 60 / 120` days, configurable.
  Score ≥ 90 moves up a rung, 70–89 stays, 50–69 steps back with half the interval, < 50 restarts in 6 hours.
- **Recall report** — fit score 0–100 and four dimensions: character F1 (40%), word F1 (22%), sentence recall (18%), clause coverage (20%); plus the missed clauses, added sentences and a word-level diff.
- **Skip the check** — 「我已熟记」 marks the attempt as memorised, moves up a rung and records it as a skipped attempt (excluded from the fit average).
- **History** — every attempt with its score, duration and rung change.
- **Agent tools** — the model can create articles, list what is due, and grade a recall it was given.

## Where it lives in DSH

- Sidebar navigation: a **Recite** row with a due dot sits beside Plugins / Scheduled tasks and switches the central column to the Recite page (the same `sidebar.panellist` + `main` mechanism those pages use).
- Due badge: the sidebar icon shows the number of due texts; switch it off in Settings (`Sidebar count badge`).
- The page is a native-styled surface (host tokens, no custom palette) with Today / Library / History / Settings tabs; practice and the report are steps inside Today.
- Data: `$DSH_HOME/recite/state.json` (no network, no telemetry).

## Install

```sh
dsh plugin add dsh-plugin-recite
```

Or, in the Web UI: **Plugins → Add plugin → local directory** and pick this folder
(`install_bundle` also works: `plugin_manager` with `action: install_bundle`, `target: <this folder>`).

Requires DSH `^0.3.0-rc.1` and Node `>=22.19`.

## Tools

| Tool | Purpose |
|---|---|
| `recite_add` | Add an article (`title`, `content`, optional `tags`); schedules the first recall. |
| `recite_list` | List articles, filter by `query` or `dueOnly`. |
| `recite_due` | What is due now, most overdue first. |
| `recite_check` | Grade a written recall (`article`, `text`, optional `durationSec`); reschedules and records it. |
| `recite_remove` | Remove an article (history stays). |

## Algorithm

- Character F1 over LCS (punctuation and spacing ignored by default).
- Word F1 over `Intl.Segmenter` tokens (Chinese word segmentation).
- Sentence recall via bigram Dice (≥ 0.65 counts as recalled).
- Clause coverage: clauses split on `，、：；。！？`, each matched by coverage ≥ 0.70.
- Diff: Hirschberg linear-space LCS alignment, rendered word by word.

## Development

```sh
npm test             # engine + HTTP API + jsdom UI coverage (27 cases)
node --check index.js client.js lib/*.js
```

Layout:

```
index.js          Host half: tools, JSON API, state
client.js         Client half: sidebar panel icon + central page
lib/engine.js     similarity and scheduling (pure)
lib/store.js      JSON state, normalization, stats
lib/api.js        HTTP API: request → response, shared by the route and tests
test/             engine, api and jsdom UI coverage
locale/           Plugin Manager metadata
docs/             detail page and preview
```

## Limitations

- Chinese segmentation relies on the ICU data shipped with Node/Chromium; other LTR languages work but are segmented less precisely.
- The panel is one modal: no per-session state, and closing DSH closes the panel.
- Reminders appear in the sidebar badge and the panel; there is no OS-level notification while DSH is closed.
- Long lists render the first 50 due rows, 30 upcoming rows and 200 library rows; the rest are summarized.
- Texts above about 20k characters still grade, but the diff view is dropped and scoring uses approximate LCS; 50k characters takes about 3 s.

## License

MIT © bqtree
