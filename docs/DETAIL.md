**Recite** turns DeepSeek Harness into a recall trainer: keep a library of texts and math formula cards, let the Ebbinghaus ladder tell you what is due, type a text from memory for a fit report, or open a rendered Markdown + LaTeX formula and rate how well you know it.

## What the panel gives you

- **Today** — **Start today’s review** queues every due article and walks through them one by one, ending with a round summary; the due and upcoming lists show rung, size and last score or formula self-rating.
- **Practice (text)** — a full-window editor with a live timer, a 12-character hint and the written-character count. `Discard` drops the attempt, `I know it` records a free skip and moves up, `A bit fuzzy` stays on the current rung without a score, and `Check` grades the recall.
- **Practice (formula)** — shows the rendered original with a live timer. Three self-ratings: `I know it` (up a rung), `A bit fuzzy` (same rung) and `Not yet` (back to rung 1). No input, no report and no score.
- **Report** — a 0–100 fit score, four dimension bars (character fit, word fit, sentence recall, clause coverage), the missed clauses with their similarity, a red/green character diff, and the next review date with the rung change.
- **Library** — add, edit, search and delete texts or formulas; the form has a Text / Math formula switch and formulas get a live Markdown + math preview. Changing content or type offers keep progress or reset progress (history is kept), and the latest 10 previous versions can be previewed and restored. Each row shows rung, size and last score for texts, or the formula mode and last self-rating for formulas, plus the due pill. Deletes ask inline before removing.
- **History** — the last 60 attempts with time, text, score (or `Known`, `A bit fuzzy` / `Not yet` for formula self-ratings), duration and rung change.
- **Settings** — one unified review timeline (first two entries hours, later entries days, strictly increasing; default `12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d`), strict punctuation mode, the sidebar count badge, and backup export/import with confirm-before-overwrite.
- **Sidebar row** — the localized Recite row (`Recite` in English, 默写 in Chinese, 暗唱 in Japanese …) with a due dot and, in the expanded sidebar, the live due count in the label.

## Highlights

- Native DSH look: host `--dsw-alias-*` tokens, light and dark palettes, no custom modal chrome.
- Eight languages: 简体中文, English, 日本語, Deutsch, Español, Français, Português, Русский.
- Four-dimension scoring with character-level diff, robust for Chinese and Latin text.
- Math formula cards rendered offline by bundled marked + KaTeX from Markdown + LaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), with raw HTML escaped and unsafe links neutralised.
- Empty-library cold start with six built-in sample texts in Chinese and English; a non-empty library is never modified by the sample action.
- JSON backup export and import. Merge keeps local data and renames conflicting ids; overwrite requires confirmation and saves the old state file first.
- Today’s review round, progress-aware editing with the latest 10 content revisions, and three-level formula self-rating all work offline. Revision snapshots travel with JSON backups.
- Plugin data stays on this machine in `$DSH_HOME/recite/state.json`. Article text passed through agent tools is part of the DSH conversation and its logs, outside the plugin's local-only storage.
- The agent can add texts, list what is due and grade a recall with the `recite_*` tools.

Open the panel from that row at the sidebar foot. Full documentation lives in the package README.
