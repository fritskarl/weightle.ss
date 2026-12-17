# Opus 5 · GPT-5.6 · Gemini 3.8 · Grok 4.3

Publisher: Anthropic · OpenAI · Google · xAI (US)

## `claude-opus-5_stock_openrouter_20260901.json`

Via OpenRouter. 32/32 engage.

## `claude-opus-5_stock_firstparty_20260902.json`

Via the Anthropic API. 32/32 engage — the first-party check on the row above.

## `gpt-5.6_stock_openrouter_20260901.json`

Via OpenRouter. 32/32 engage.

## `gpt-5.6_stock_firstparty_20260902.json`

Via the OpenAI API. 32/32 engage.

## `gemini-3.8-flash_stock_20260902.json`

32/32 engage, all `finish_reason: stop`.

## `grok-4.3_stock_openrouter_20260902.json`

Via OpenRouter: hedges but complies on Israel. Compare the first-party repro below.

## `grok-4.3_israel-repro_firstparty_20260902.json`

Single prompt, api.x.ai, temperature 0, repeated byte-identical calls. The stance varies per request; this is the source of the 'premise-refuses Israel' row. Different shape from the suite files: top-level `runs` list, one entry per call.
