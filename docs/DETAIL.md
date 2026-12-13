![Recite panel with a recall report](preview.svg)

**Recite** turns DeepSeek Harness into a recall trainer: keep a library of texts, let the Ebbinghaus ladder tell you what is due, type the text from memory, and read a fit report with the clauses you missed and the date of the next review.

## What the panel gives you

- **Today** — due texts with rung, size and last score; everything due in the next 7 days underneath.
- **Practice** — a full-window editor with a live timer, a 12-character hint and the written-character count. `Discard` drops the attempt, `I know it` records a skip, `Check` grades the recall.
- **Report** — a 0–100 fit score, four dimension bars (character fit, word fit, sentence recall, clause coverage), the missed clauses with their similarity, a red/green character diff, and the next review date with the rung change.
- **Library** — add, edit, search and delete texts; each row shows rung, size, last score and due pill. Deletes ask inline before removing.
- **History** — the last 60 attempts with time, text, score (or `Known`), duration and rung change.
- **Settings** — Ebbinghaus intervals, strict punctuation mode, and the sidebar count badge.
- **Sidebar row** — the localized Recite row (`Recite` in English, 默写 in Chinese, 暗唱 in Japanese …) with a due dot and, in the expanded sidebar, the live due count in the label.

## Highlights

- Native DSH look: host `--dsw-alias-*` tokens, light and dark palettes, no custom modal chrome.
- Eight languages: 简体中文, English, 日本語, Deutsch, Español, Français, Português, Русский.
- Four-dimension scoring with character-level diff, robust for Chinese and Latin text.
- Data stays on this machine in `$DSH_HOME/recite/state.json`.
- The agent can add texts, list what is due and grade a recall with the `recite_*` tools.

Open the panel from that row at the sidebar foot. Full documentation lives in the package README.
