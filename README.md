# Recite

Recall practice for DeepSeek Harness (DSH): keep a personal article library, write a text from memory when the Ebbinghaus ladder says it is due, and read a fit report with the clauses you missed and the next review date.

## Features

- **Article library** — add, edit, search and delete texts inside the panel, or let the agent add them with `recite_add`.
- **Ebbinghaus ladder** — default `1 / 2 / 4 / 7 / 15 / 30 / 60 / 120` days, editable. Score ≥ 90 moves up a rung, 70–89 stays, 50–69 steps back with half the interval, < 50 restarts in 6 hours.
- **Four-dimension fit score** — character F1 (40%), word F1 (22%), sentence recall (18%), clause coverage (20%), plus the missed clauses, the added sentences and a character-level diff.
- **Skip the check** — “I know it” marks the attempt as memorised, moves up a rung, and leaves it out of the average.
- **History** — every attempt with its score, duration and rung change.
- **Native look** — host theme tokens, light and dark palettes, eight UI languages that follow the DSH language setting.
- **Agent tools** — the model can create texts, list what is due, and grade a recall it was given.
- **Local only** — no network, no telemetry; state lives in `$DSH_HOME/recite/state.json`.

## Using it

A **Recite**-named row at the sidebar foot opens the page (the label is localized: 默写, 暗唱, Wiederholung …). Tabs:

- **Today** — due texts with rung, size and last score; the next 7 days below.
- **Practice** — full-window editor with a live timer and a short hint. Discard, mark as memorised, or check the recall.
- **Report** — fit score, four metric bars, missed clauses, red/green diff, next review date.
- **Library** — the article list and the add/edit form; deletes confirm in the row.
- **History** — the last 60 attempts.
- **Settings** — review intervals, strict punctuation mode, sidebar count badge, state file path.

The sidebar icon shows a dot (and the due count in the label) while texts are due.

## Install

```sh
dsh plugin add dsh-plugin-recite
```

Or install this folder as a local bundle from **Plugins → Add plugin → local directory**. Requires DSH `^0.3.0-rc.1` and Node `>=22.19`.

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

## Languages and themes

UI text is available in 简体中文, English, 日本語, Deutsch, Español, Français, Português and Русский; the panel, the sidebar label and the page title all follow the DSH locale, falling back to English. Styling uses only host `--dsw-alias-*` tokens, so the panel follows light, dark and custom themes, including the primary button and the count badge.

## Agent tools

| Tool | Purpose |
| --- | --- |
| `recite_add` | Add an article and schedule its first recall. |
| `recite_list` | List articles, optionally filtered by `query` or `dueOnly`. |
| `recite_due` | What is due now, most overdue first. |
| `recite_check` | Grade a written recall and reschedule the article. |
| `recite_remove` | Remove an article; history stays. |

## Development

```sh
npm install
npm test
```

38 tests cover the engine, the HTTP API, the real React page in jsdom (including locale switching and layout guards) and an 800-article stress case.

```text
index.js        Host: tools, JSON API, state
client.js       Client: sidebar row and the four tabs
lib/engine.js   Similarity and scheduling (pure)
lib/store.js    JSON state, normalization, stats
lib/api.js      HTTP API shared by the route and the tests
locale/         Plugin Manager metadata, eight languages
```

## Limitations

- Titles are capped at 200 characters; tags at 12 per article.
- Lists render the first 50 due rows, 30 upcoming rows and 200 library rows.
- Texts above about 20k characters still grade but skip the diff; 50k characters takes about 3 s.
- Reminders live in the sidebar dot and the panel; DSH must be open to see them.

## 中文

把文章放进 DSH，按记忆曲线到点提醒你默写，写完给出四维拟合度、漏掉的分句、逐字对照和下次复习时间；面板、侧栏行名和深浅色都跟随 DSH，八种界面语言，数据只存本机。

## License

MIT © bqtree
