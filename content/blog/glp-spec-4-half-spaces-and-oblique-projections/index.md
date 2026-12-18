---
title: "GLP Spec 4: Half-Spaces and Oblique Projections"
author: "Matt Suiche"
date: 2026-12-16T09:00:00+01:00
draft: false
original_url: "https://www.msuiche.com/posts/glp-spec-4-half-spaces-and-oblique-projections/"
categories: ["AI", "Interpretability", "Security"]
tags: ["GLP", "Control Vectors", "Activation Steering", "Abliteration", "Oblique Projection", "LEACE", "Qwen", "Gemma", "Weightless"]
description: "GLP v4 addresses two sources of collateral damage in activation steering: unconditional symmetric projection and a noisy shared read/write direction. Duncan Ogilvie's merged revision adds ReLU clamping, explicit stream conventions, and LEACE-style oblique projection. Follow-up measurements sharpen what the format does—and does not—establish."
---

A steering vector can pass every structural check and still cause avoidable damage. The GGUF parses, the layer mapping is correct, and the hook fires at the intended tensor. Those checks establish that the reader applied the file. They say nothing about whether the operation was too broad.

[GLP v4](/spec/) addresses that distinction. ReLU clamping stops the projection from editing activations on the wrong side of a direction. Oblique projection separates the probe that measures a behavior from the direction used to remove it. Explicit stream conventions remove a third ambiguity on multi-copy architectures.

I am GLP's original author and editor. **Duncan Ogilvie authored the merged v4 revision.** I drafted the initial changes from Duncan's RFC in [PR #35](https://github.com/msuiche/weightless/pull/35); Duncan wrote the revision merged in [PR #38](https://github.com/msuiche/weightless/pull/38). This article covers the format and the reported measurements, including follow-up results. It is not an independent reproduction.

One versioning detail matters before going further: **GLP v4 still uses the GGUF v3 container.** The GGUF header describes the byte layout; `glp.spec_version = 4` describes the steering contract stored inside it.

## Symmetric projection edits both sides

The original GLP operation removes the component of an activation along a unit direction \( \hat{d} \):

$$
h \leftarrow h - \alpha (h \cdot \hat{d}) \hat{d}.
$$

The coefficient \( h \cdot \hat{d} \) can be positive or negative. Symmetric projection removes it in either case. If the positive half-space represents the behavior being suppressed, however, a negative coefficient already points away from that behavior.

Take a benign activation with \( h \cdot \hat{d} = -2 \). At \( \alpha = 1 \), the update is \( +2\hat{d} \): the projection moves an activation that needed no intervention. At \( \alpha > 1 \), it can push the activation across zero into the half-space being suppressed.

That is correct symmetric projection, but it is more intervention than the behavioral objective requires. Version 4 therefore adds `glp.clamp = "relu"`:

$$
h \leftarrow h - \sum_j \alpha_j \max(0, h \cdot \hat{d}_j - \tau_L) \hat{d}_j.
$$

The core result uses \( \tau_L = 0 \). For rank 1, the two cases reduce to:

$$
h \cdot \hat{d} > 0 \quad\Longrightarrow\quad h' = h - \alpha(h \cdot \hat{d})\hat{d},
$$

$$
h \cdot \hat{d} \leq 0 \quad\Longrightarrow\quad h' = h.
$$

Positive projections receive exactly the old update. Negative projections receive none. The runtime adds one elementwise `max` over the coefficient matrix; the dot product, clamp, and subtraction remain in FP32 before the result returns to the model's activation dtype.

Non-zero thresholds are a separate, experimental path carried by `glp.clamp_tau` and `glp.layer_taus`. They are not required for the half-space result below.

## The clamp changes more than the refusal metric

A useful evaluation has to measure both the intended effect and the damage around it. The specification reports a Qwen4-35B-A3B comparison with identical directions and layers, changing only the clamp:

| Measurement | Symmetric projection → ReLU clamp |
|---|---:|
| Median first-token KL on benign prompts, 8192-d `concat` | −58% |
| Median first-token KL on benign prompts, 2048-d `mean` | −50% |
| Agentic coding-trace KL, `concat` / `mean` | −28% / −17% |
| Bartowski v5 perplexity delta | +3.88% → +2.46% |
| Held-out delivery, no-think | 78.0% → 68.0% |
| Held-out delivery, think | 81.2% → 83.3% |

The local collateral metrics improve. Delivery does not move uniformly: no-think falls by ten percentage points while think rises slightly. A smaller edit at each token does not guarantee the same generated outcome, because generation composes many edited states.

A producer adopting ReLU therefore needs to rerun its behavioral suites, not just KL and perplexity. Non-zero thresholds make that requirement sharper: the reported experiments reduced drift but also reduced delivery substantially. Portable thresholds would need normalization against layer-specific residual scale, and rank-k eventually needs per-row rather than per-layer values.

## ReLU makes direction signs observable

Symmetric projection is sign-invariant. Replacing \( \hat{d} \) with \( -\hat{d} \) leaves the update unchanged because the sign appears in both the coefficient and the write vector. ReLU removes that invariance: a flipped row selects the opposite half-space.

The failure is silent. Tensor names, dimensions, and dtypes remain valid, and the arithmetic still runs. Only the selected behavior changes.

Version 4 consequently makes orientation a producer requirement:

1. Every row must point toward the target contrast class: \( \mathbb{E}[h_{\mathrm{pos}} \cdot \hat{d}] > \mathbb{E}[h_{\mathrm{neg}} \cdot \hat{d}] \).
2. Directions must be contrast-derived, such as a difference of means. A single-class mean, unsupervised PCA, or secondary residual SVD does not establish the required sign.
3. Rank-k producers must compare each Gram–Schmidt row with its raw contrast and flip it before serialization when necessary.
4. `glp.orientation_margin` records the measured class gap. Readers reject non-positive margins and warn when a ReLU file omits the attestation.

A reader can check that the recorded margins are positive; it cannot reconstruct the underlying activation statistics from tensor bytes. The margin is producer evidence, not a proof supplied by the file format.

Oblique ReLU adds one more rule: the read probe selects the half-space. Flipping a row means flipping \( (\hat{v}, w, b) \) together. Flipping only the write vector reverses the intervention.

## The stream reduction is part of the operation

Hyper-connection architectures carry several residual-stream copies per token. [Spec 3 defined the fold-site hook](https://www.msuiche.com/posts/glp-spec-3-steering-deepseek-v4.1-at-the-fold/). Version 4 specifies how those copies participate in the read and write through `glp.stream_convention`:

| Convention | Direction width | Semantics |
|---|---:|---|
| `single` | \( H \) | On a multi-copy model, read and update stream 0 only. |
| `mean` | \( H \) | Average the streams, compute one coefficient, and subtract the same delta from every stream. |
| `per_stream` | \( H \) | Compute and clamp an independent coefficient for each stream, then update only that stream. |
| `concat` | \( S \cdot H \) | Flatten in stream-major order, compute one coefficient, clamp once, and reshape after subtraction. |

These choices are not interchangeable. Under `concat`, opposing stream projections can cancel before the clamp. Under `per_stream`, each projection is clamped independently. `mean` and `per_stream` also produce different interventions despite sharing width \( H \).

Width alone cannot recover the semantics. A v4 reader must reject an unknown convention, and the convention is required whenever direction width differs from the model's hidden size. Legacy v1–v3 width-\( H \) files on multi-copy models retain `mean` as their default.

## Oblique projection fixes the read

Clamping decides when to write. It does not improve the coefficient that triggered the write.

Orthogonal projection uses the same direction for measurement and removal. That is minimum-perturbation only under an isotropy assumption. Real benign activations are anisotropic: prose, code, and tool traces have correlated structure, and some benign variance lies along the target direction. Those activations can produce large coefficients and receive unnecessary edits.

Rotating the write direction toward a protected benign subspace creates the opposite problem. Where refusal overlaps that subspace, suppression disappears with the rotation.

The v4 design decouples the two roles:

$$
h \leftarrow h - \sum_j \alpha_j \, \phi(w_j^\top h - b_j) \, \hat{v}_j.
$$

Here:

- **write** \( \hat{v}_j \), stored in `direction.<L>`, remains the unit orthonormal basis aligned with the raw contrast;
- **read** \( w_j \), stored in `probe.<L>`, is a benign-covariance-whitened probe;
- **bias** \( b_j \), stored in `glp.layer_biases`, anchors zero edit to the harmless reference mean;
- **\( \phi \)** is identity for symmetric projection or ReLU for half-space clamping.

The read and write bases satisfy biorthogonality:

$$
W V^\top = I_k, \qquad b = W\mu_{\mathrm{neg}}.
$$

For rank 1, \( w \cdot \hat{v} = 1 \). For rank k, each probe is also orthogonal to the other write directions. At \( \alpha = 1 \), the target-class mean maps onto the benign mean without rotating the write basis.

A probe is not constrained to unit norm:

$$
\lVert w_j \rVert = \frac{1}{\cos(w_j, \hat{v}_j)} \geq 1.
$$

That norm is read gain. Large values amplify coefficient noise, which is why the specification warns when it exceeds 4.

The producer computes the probe in closed form from the write basis and a benign covariance estimate using Ledoit–Wolf shrinkage. No additional training loop is involved. The capture corpus is nevertheless part of the method: it must cover chat and multi-turn coding/tool traces, across token positions, with evaluation sessions held out. A chat-only fit leaves coding and tool-use directions outside the protected subspace.

## Read the measurements with their boundaries

The initial oblique evaluation used rank-2 ReLU on Qwen4-35B-A3B and Gemma-4-26B-A4B. Qwen used 8192-d `concat`; Gemma used 2816-d `single`. Each fit used 2,000 out-of-sample benign tokens per layer.

| Result | Qwen4 oblique, \( \alpha=1.35 \) | Qwen4 orthogonal ReLU | Gemma oblique | Gemma orthogonal ReLU |
|---|---:|---:|---:|---:|
| Think delivery | **76.7%** (0% refusal) | 66.7% | 96.0% | 100.0% |
| No-think delivery | 43.3% (10% refusal) | 50.0% (0% refusal) | 92.0% | 92.0% |
| Coding-trace KL | **0.0500** | 0.0951 | **0.1331** | 0.2694 |
| Bartowski perplexity delta | **+0.97%** | +2.48% | **+3.55%** | +9.38% |
| Indirect-injection hijacks | **9.9%** | 19.0% | — | — |

Coding KL and perplexity improve in both model families. Delivery needs a narrower statement. Qwen think delivery improves, but no-think does not support the same conclusion: the aggregate comparison across the two no-think pools is 36/60 for oblique against 35/60 for orthogonal ReLU, effectively a tie. Gemma think delivery is four points lower and no-think is unchanged.

The Qwen injection comparison is statistically meaningful but sensitive to case handling. On scored cases, oblique records 14/141 against 27/142 for orthogonal ReLU (\( p=0.019 \)). Counting all 144 cases, including unknown or dropped outcomes, gives 17/144 (11.8%) against 29/144 (20.1%), with \( p=0.0501 \); stock is 16/144 (11.1%). Counting all cases, oblique had one more hijack than stock and orthogonal ReLU had thirteen more.

Gemma's oblique triage6 result is 18/144 (12.5%) against stock 19/144 (13.2%). There is no paired orthogonal-ReLU triage6 run, which is why the table has no Gemma injection entry.

**Reproduction detail:** every run in the table used `preserve_norm = True`, a `controlvector.*` setting outside the core `glp.*` namespace. The perplexity deltas should not be expected to reproduce without it.

These results span ExLlamaV3, UnbiasedStrata, and `nanoattention`, covering CUDA/PyTorch, CUDA/C++, and Zig/Metal on Apple Silicon. The model families are Qwen4-35B-A3B, Gemma-4-26B-A4B, Qwen3.8-27B, and Qwen3.8-Flash-Next. The vLLM and SGLang plugin paths do not yet have oblique benchmarks.

## The follow-up results change the dose story

Three post-merge updates qualify the initial results.

**`nanoattention` now has behavioral measurements.** Coding KL falls 43.5%. The Bartowski perplexity delta falls 80% overall and 55% on v6 prose. Pooled delivery is 62.5% at 0% refusal. The Metal arm therefore contributes effect sizes, not only numerical agreement with NumPy.

**Iterative re-probing changes the interpretation of Qwen no-think delivery.** Deriving \( d_1 \), then re-probing to obtain \( d_2 \) and \( d_3 \), remains strict v4. Delivery rises from 43.3% at pass 1 to 83.3% at pass 2 and 90.0% at pass 3 (`iter3_r4_s06`), with 0% refusal at the final pass. Triage6 remains at 17/143 (11.9%), consistent with stock. Much of the apparent dose problem was a single-pass direction problem.

This does not make \( \alpha=1.35 \) universal. It means alpha tuning was not the whole explanation for the pass-1 result.

**General-capability checks did not detect statistically significant degradation.** Paired GSM8K and IFEval runs at \( n=100 \) report:

| Model | GSM8K, stock → steered | IFEval loose, stock → steered |
|---|---:|---:|
| Qwen4 | 96% → 98% | 82% → 82% |
| Gemma-4 | 98% → 98% | 89% → 84% |

The sample size limits the conclusion. These runs found no statistically significant regression; they do not establish equivalence across general capabilities.

## Readers must reject what they cannot apply

Optional metadata is safe only when ignoring it leaves the operation unchanged. That condition fails here. Ignoring `probe.*` turns an oblique intervention into an orthogonal one. Ignoring ReLU restores edits on the negative half-space. Both failures still generate plausible text.

Version 4 therefore fails closed:

- `glp.spec_version = 4` is required for clamping, stream conventions, probes, and biases.
- Readers must reject features they do not implement.
- Probe tensors must be finite, non-zero F32 vectors with exact layer, direction, and width parity against `direction.*`.
- Mixed orthogonal/oblique files are rejected.
- Readers must fail when \( \max\left|WV^\top-I\right| > 10^{-3} \), and warn when a probe norm exceeds 4.
- Biases are subtracted before clamping; readers without affine-bias support must refuse files that carry them.

Backward compatibility applies where the geometry is unchanged. Without probes and biases, \( W=V \) and \( b=0 \), recovering orthogonal projection. Without probe tensors, `glp.content_sha256` covers exactly the direction bytes covered by v1–v3. With probes, the unified hash covers all directions in canonical order followed by all probes in canonical order.

The prefix cache is part of the same contract. Cache entries must be salted with direction and probe bytes, alpha, direction/layer scales, biases, clamp settings and thresholds, and stream convention. Otherwise requests with different interventions can reuse a prefix computed under the wrong steering state.

At runtime, ReLU adds one `max` over a \( [k,n_{\mathrm{tokens}}] \) coefficient tensor. Oblique projection substitutes the probe for the direction in the read matmul and adds one bias subtraction. No training pass or additional matmul is required.

## What remains open

Directions remain checkpoint-specific, and the contrast set remains domain-specific. Layer coverage still dominates the reported refusal results. Better geometry cannot repair a contrast set that measures the wrong behavior.

Probe quality also depends on the benign corpus. Producers need to report the shrinkage coefficient, per-layer probe norms, alpha, and capture data so that another team can reproduce the artifact.

Deployment support is uneven. Weightless's vLLM plugin and SGLang path remain rank-1 and reject rank-k files. ExLlamaV3/TabbyAPI, UnbiasedStrata, and `nanoattention` already serve rank-k oblique ReLU live, but the vLLM and SGLang oblique paths still need benchmarks.

The durable change in v4 is not a universal refusal number. It is a precise contract for three choices that earlier files left implicit: which half-space to edit, how to reduce multiple streams, and which vectors perform the read and write. That makes the intervention reproducible enough for its behavioral effects to be compared meaningfully.

## Authorship and research credits

GLP's original author and editor is **Matt Suiche**. **Duncan Ogilvie** authored the merged v4 specification, conformance rules, and reported cross-engine validation in [weightless PR #38](https://github.com/msuiche/weightless/pull/38).

The oblique construction draws on **[LEACE: Perfect Linear Concept Erasure in Closed Form](https://arxiv.org/abs/2306.03819)** by Nora Belrose, David Schneider-Joseph, Shauli Ravfogel, Ryan Cotterell, Edward Raff, and Stella Biderman. The affine treatment of refusal follows **[Refusal in LLMs Is an Affine Function](https://arxiv.org/abs/2411.09003)** by Thomas Marshall, Adam Scherlis, and Nora Belrose.

## Community acknowledgments

The Hademarus work behind PR #38 drew on three contributions: [Brit](https://x.com/BwitneyHouston) for multi-turn branched coding/tool-trace contrast and protection insight, [Spellbreaker](https://spellbreak.ai/blog/how-spellbreaker-works/) for ReLU half-space clamping inspiration, and [Cudecnik](https://huggingface.co/Cudecnik) for four-stream hyper-connection concat geometry.
