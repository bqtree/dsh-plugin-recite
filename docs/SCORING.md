# Scoring and weighting notes

Recite's headline score is a weighted average of four lexical overlap measures:

| Component | Weight | Raw measure |
| --- | --- | --- |
| Character fit (`charF1`) | 0.40 | Character LCS F1 after whitespace/punctuation cleaning |
| Word fit (`wordF1`) | 0.22 | Word-token LCS F1 (`Intl.Segmenter`) |
| Sentence recall (`sentRecall`) | 0.18 | Fraction of original sentences whose best bigram Dice similarity is ≥ 0.65 |
| Clause coverage (`clauseRecall`) | 0.20 | Fraction of original clauses with ≥ 0.70 coverage in the typed recall |

The weights live in `SCORE_WEIGHTS` in `lib/engine.js` and a test recomputes the headline score from the four metrics, so the published formula and the implementation cannot drift apart silently.

## Why not a different weighting method yet?

The common options fall into three families:

1. **Expert rubric / AHP** — assign relative importance by judgement (AHP adds a pairwise comparison matrix to make those judgements consistent). This is useful when experts agree on what “good recall” means, but it still needs domain judgements rather than a single developer's guess, and a consistency ratio does not create validity.
2. **Objective data-driven weights** — entropy weight method, CRITIC, PCA, etc. These derive weights from the dispersion and redundancy of a response dataset. They do not know which differences mean “remembered the text”; a dataset of unusual responses can give the most variable metric the most weight. They also need a representative corpus of real attempts.
3. **Supervised calibration** — fit weights by regression on human ratings or use learning-to-rank on graded pairs. This is the most direct route to a validated score but needs labelled recall attempts. With a small sample it overfits and can produce impressive-looking coefficients that do not generalise.

There is no single universal weight vector for automated text recall: ROUGE-L, BLEU and similar overlap measures are standard for measuring reference overlap, not fixed prescriptions for combining heterogeneous features into a human score. Until Recite has a labelled dataset, the four weights remain an explicit, fixed expert heuristic. They should be read as a practice signal, not a psychometrically validated grade.

## Validation path (future work)

A useful pilot is 30–50 attempts across texts the target users actually recall, each labelled by a human as remembered / not remembered and optionally rated 0–100. Compare:

- the four-dimension score,
- a character-F1-only baseline,
- any candidate reweighting.

Report rank correlation (Spearman) with human ratings and AUC for the binary label with confidence intervals. If the four-dimension score does not beat the character-only baseline, simplify the rubric or refit. Do not write calibrated weights into the README until a held-out sample agrees. A training-only metric with no baseline is not evidence.
