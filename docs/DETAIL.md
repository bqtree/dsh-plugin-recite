**Recite** turns DeepSeek Harness into a recall trainer: keep a library of texts and math formula cards, let the Ebbinghaus ladder tell you what is due, type a text from memory for a fit report, or open a rendered Markdown + LaTeX formula and mark it as memorised.

## What the panel gives you

- **Today** — due texts with rung, size and last score; everything due in the next 7 days underneath.
- **Practice (text)** — a full-window editor with a live timer, a 12-character hint and the written-character count. `Discard` drops the attempt, `I know it` records a skip, `Check` grades the recall.
- **Practice (formula)** — shows the rendered original with a live timer and a single `I know it` button. No input, no confirmation step, no report and no score; the self-mark advances one rung.
- **Report** — a 0–100 fit score, four dimension bars (character fit, word fit, sentence recall, clause coverage), the missed clauses with their similarity, a red/green character diff, and the next review date with the rung change.
- **Library** — add, edit, search and delete texts or formulas; the form has a Text / Math formula switch and formulas get a live Markdown + math preview. Each row shows rung, size and last score for texts, or the formula mode and last self-mark for formulas, plus the due pill. Deletes ask inline before removing.
- **History** — the last 60 attempts with time, text, score (or `Known` for self-marks, including every formula), duration and rung change.
- **Settings** — one unified review timeline (first two entries hours, later entries days, strictly increasing; default `12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d`), strict punctuation mode, the sidebar count badge, and backup export/import with confirm-before-overwrite.
- **Sidebar row** — the localized Recite row (`Recite` in English, 默写 in Chinese, 暗唱 in Japanese …) with a due dot and, in the expanded sidebar, the live due count in the label.

## Highlights

- Native DSH look: host `--dsw-alias-*` tokens, light and dark palettes, no custom modal chrome.
- Eight languages: 简体中文, English, 日本語, Deutsch, Español, Français, Português, Русский.
- Four-dimension scoring with character-level diff, robust for Chinese and Latin text.
- Math formula cards rendered offline by bundled marked + KaTeX from Markdown + LaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), with raw HTML escaped and unsafe links neutralised.
- Empty-library cold start with six built-in sample texts in Chinese and English; a non-empty library is never modified by the sample action.
- JSON backup export and import. Merge keeps local data and renames conflicting ids; overwrite requires confirmation and saves the old state file first.
- Plugin data stays on this machine in `$DSH_HOME/recite/state.json`. Article text passed through agent tools is part of the DSH conversation and its logs, outside the plugin's local-only storage.
- The agent can add texts, list what is due and grade a recall with the `recite_*` tools.

Open the panel from that row at the sidebar foot. Full documentation lives in the package README.
