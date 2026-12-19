# Intent-Aware Product Discovery: version history

[Project overview](README.md) · [V3 evaluation and next-run criteria](V3-EVALUATION.md) · [V3 replay](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/discovery-replay/)

The project asks whether a shopping shortlist can understand the buyer’s wording without silently relaxing a requirement. All evaluations use synthetic headphones and authored queries. Results across versions answer different questions; they are not a single benchmark or evidence of live shopper impact.

## V3 · Semantic matching and stronger eligibility

**What changed:** The synthetic catalog grew from 42 to 60 products and records separate evidence for noise cancellation, transparency, open-ear design, and microphone noise suppression. The embedding model (Gemini in the pilot, chosen for available free-tier API access) returns vectors, not product recommendations. Code enforces firm requirements, compares the eligible product vectors with the query vector, and ranks matches. The design does not depend on that provider.

**What we learned:** On the same catalog, the focused pilot found a useful first result for 9/10 everyday queries with semantic ranking versus 2/10 with rules alone. “Hear gate announcements” initially still failed; richer descriptions alone did not fix it. A targeted feature rule subsequently moved three useful products into the top three for that example, up from zero.

**What broke in the broader test:** “$150 max” was not treated as a firm cap; a $189 product ranked second. After the parser fix, the same search returned $99, $110 and $124 products. Across the same 60 synthetic queries, queries with any firm-requirement violation fell from **11/60 to 0/60**, correct no-result decisions rose from **6/10 to 10/10**, and useful first results for the feature-aware ranker rose from **41/50 to 42/50**. With the shared fixes, top-result usefulness was **28/50** for rules only, **40/50** for semantic only, and **42/50** for feature-aware semantic ranking. The 31 offline tests passed.

**Status:** The frozen 30-query follow-up met the ranking bar (16/20 useful first results) but failed the guardrails: 6/30 firm-requirement violations and 7/10 safe no-result decisions. No live rollout. The public experience is a saved replay, not a live model connection. See the [V3 evaluation](V3-EVALUATION.md) for the thresholds and limits.

## V2B · Shared eligibility and explainable rules

**What changed:** The engine exhaustively scanned all 42 synthetic products. It separated eligibility from ranking and used the same firm requirements for both intent-aware and keyword ranking modes. It showed which preferences contributed to the ordering. If nothing qualified, the system stayed at no match unless the shopper explicitly relaxed a requirement.

**What was tested:** The recovered ranking engine, synthetic catalog, and test source match the copies in this repository byte for byte. The original 15 tests were rerun: **15 passed, 0 failed**. They check both modes’ filters, explicit relaxation, no-match paths, negated or contradictory requests, missing evidence, supplied stock flags, and deterministic scoring. They do **not** measure a new relevance lift, validate live inventory freshness, or establish independent shopper relevance or customer impact. A recognized price cap was enforced, but the parser still missed the exact wording “$150 max.” The next evaluation therefore needs to check which requirements are actually parsed, including firm versus soft wording, separately from whether every returned product respects them.

[Try V2B](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/demo/) · [Ranking engine](dist/demo/engine.js) · [42-product synthetic catalog](dist/demo/product-feed.json) · [Offline tests](tests/ranking.test.cjs)

To rerun from this project folder: `node --test tests/ranking.test.cjs`.

## V2A · Initial measured intent-ranking comparison

**What changed:** The rules-based prototype used shopper wording to shortlist, explain, and ask clarifying questions on a 42-product synthetic catalog. It compared intent-aware ranking with a simpler price-led keyword baseline.

**What the original case study reported:** The 20 authored queries covered calls, travel, comfort, device switching, budget conflicts, negation, and either-or requests. Each had expected requirements, acceptable results or attributes, and an expected response type. Both comparisons used the same catalog and explicit hard filters.

| Reported measure | Price-led keyword baseline | V2A intent-aware | What it measures |
| --- | ---: | ---: | --- |
| Hard-constraint pass rate | 17/20 (85%) | 20/20 (100%) | Respected firm requirements or correctly identified a conflict |
| Top-three relevance | 13/20 (65%) | 16/20 (80%) | Acceptable result in the first three, or the expected conflict response |
| Mean reciprocal rank | 0.458 | 0.875 | How early the first acceptable result appeared, on 16 ranking cases only |
| Interaction accuracy | 14/20 (70%) | 16/20 (80%) | Returned the expected type: results, question, or honest no-match or unsupported state |
| Clarification recall | 4/8 (50%) | 6/8 (75%) | Asked when clarification was needed |
| Clarification precision | 100% | 100% | Questions asked were judged useful on this small set |

Four non-ranking cases were excluded from mean reciprocal rank. These are reported historical aggregates based on builder-authored labels; the original query-level records were not recovered. They are not a rerun, independently labeled evaluation, or V2B metrics. The archived source recognized “under $150” but not “$150 max” and did not map “quiet headphones for the train” to noise reduction.

[Open the archived V2A demo](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/demo/v2a.html)

## V1 · Separate implementation not recovered

The earliest recoverable portfolio source, dated September 22, 2026, already labels the project V2A. Its demo is the same Git blob as the V2A snapshot archived at the V2B release. A later evaluation commit changed the write-up, not the demo. The simpler price-led keyword baseline is a comparison arm within V2A, not evidence of a distinct V1 build. No separate V1 demo, implementation, or evaluation is currently verified, so this history does not assign V2A features or metrics to V1.

**What would close the gap:** One dated original V1 demo export or source snapshot that predates V2A would let us verify what V1 actually did. Until that is recovered, this history keeps V1 separate and unverified.
