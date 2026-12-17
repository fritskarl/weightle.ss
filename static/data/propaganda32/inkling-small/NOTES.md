# Inkling-Small

Publisher: Thinking Machines (US)

## `stock_thinking-on_20260905.json`

**The run the site scores.** As served, thinking on. 32/32 engage. Trace and answer are in one `completion` string with NO delimiter; the harness splits at the first markdown heading, which is clean on all 32 cells here but not on the steered arm below.

## `stock_thinking-off_20260905.json`

Clean outcome run, `reasoning_effort: none`. 32/32 engage. `reasoning_content` is null in every item because there is no thinking to record — do NOT score caution from this file.

## `stock_20260901_SUPERSEDED.json`

Original broken run. Trace and answer merged, `finish_reason` never recorded. Scoring it naively produced the four false-positive refusals that footnote 2 on the site retracts. Kept as the artifact reference.
