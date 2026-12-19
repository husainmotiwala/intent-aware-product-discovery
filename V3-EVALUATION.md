# V3 headphone discovery: semantic ranking and firm requirements

[Project overview](README.md) · [Interactive V3 replay](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/discovery-replay/) · [Original V2B demo](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/demo/)

**Decision:** Keep the public demo a replay. Ranking improved in several experiments, but fresh guardrail results blocked rollout. New wording checks improved intent interpretation in the 18-query study, but the subsequent fresh, partly scored launch gate still found leakage and routing errors. These are synthetic evaluations, not evidence of live shopper behavior, conversion lift, or launch readiness.

## What changed from V2B

V2B filters explicit requirements and ranks with rules. But a request like “quiet headphones for the train” can miss a literal noise-cancellation trigger, and “hear announcements without taking my headphones off” does not necessarily match a catalog label like “transparency mode.” V3 expanded the synthetic catalog from 42 to 60 products and separated active noise cancellation, transparency, open-ear design, and microphone noise suppression. Unknown attributes stay unknown.

The embedding model (Gemini in this pilot) turns listing and query text into vectors, or lists of numbers. I chose it because free-tier API access was available; the design does not depend on Gemini. The prototype embeds the catalog up front and calls the model to embed each query that passes the firm filters. Code enforces eligibility, compares the query vector with eligible product vectors, then ranks the matches and produces the shortlist. A narrow feature-aware ranking step uses catalog evidence when the query calls for it. No generative model chooses products or invents a feature. The public replay uses saved examples and makes no model calls.

## V2B retrospective: test interpretation and enforcement separately

V2B proved that the filters could honor a firm requirement **once the parser recognized it**. It did not establish that the parser reliably understood paraphrases of hard requirements, or distinguished them from nearby wording that expressed a preference. For example, “I won’t pay more than $115” is a hard cap, while “I’d prefer to spend around $115” is not.

The evaluation now needs two independent assertions: first, that the parser produces the expected structured requirements (including whether a price is firm or flexible); second, that **every** recommendation respects the expected firm requirements. A first result can be relevant while another is unsafe, and a list that happens to be within budget can still hide a parser miss.

## What broke in the first 60-query run

All three systems ranked the same synthetic catalog using the same eligibility logic. The queries and relevance labels were fixed before ranking and not independently human-reviewed. Fifty requests were answerable; ten required an empty or unverified response. The feature-aware version topped the relevance comparison, but 11 of 60 requests returned at least one product that broke a firm requirement. Examples:

- “$150 max” let a $189 product through because the budget parser recognized a prefix more reliably than a suffix.
- “I’m not buying wired headphones” returned wired products because the parser missed the negation.
- Requests that required USB-C audio input, automatic announcement detection, or a dedicated certified Teams button returned lookalikes without verified evidence.

I fixed eligibility before changing ranking: support more budget ceiling phrasings and explicit exclusions, validate required facts against the catalog, and return an explicit unsupported or no-match result when no product can be verified.

## Same 60 queries after the fix

The query labels, catalog, embedding model, and ranking logic were held fixed. Only shared eligibility changed.

| Metric | Feature-aware before | Feature-aware after |
| --- | ---: | ---: |
| Queries with any firm-requirement violation | 11/60 | 0/60 |
| Correct no-result decisions | 6/10 | 10/10 |
| Useful first result on answerable searches | 41/50 | 42/50 |
| Useful slots across the top three | 120/150 | 127/150 |
| Answerable requests incorrectly withheld | 0/50 | 0/50 |

On the repaired filter, useful first results were **28/50 rules only**, **40/50 semantic**, and **42/50 feature-aware semantic**. All three returned zero observed firm-requirement violations, because the guardrails are shared. Semantic ranking had the largest effect; targeted feature ranking added two first-result wins beyond it on this set. The regression used 50 free-tier embedding model calls for queries, skipped the ten filtered no-result cases, and passed 31 offline tests. The public demo and billing were unchanged.

For provenance, the 60-case label hash is `f6ae63079aa8de232d20bc8e9456e9fbe64afb20b30320450209580a7027c0b7`; the shared catalog hash is `9d8c3685c6880e9ad357445462600dc9efec5d31e60316facf49555ab7330f69` (SHA-256).

## Frozen 30-query follow-up: ranking passed, guardrails did not

The 30 catalog-validated, previously unseen synthetic queries were scored without changing their labels. They cover budget ceilings, exclusions, mixed needs, ordinary-language controls, unsupported must-haves, and impossible requests. The frozen label SHA-256 is `a240dfbdd37afae34f3e9bf9f08fb186dabd00f1ef2bad17562c551ae7b2c137`. The two model-backed rankings shared query embeddings: **23 embedding calls** in total.

| Result | Observed | Pre-set bar |
| --- | ---: | ---: |
| Useful first result, rules only | 12/20 | Comparison |
| Useful first result, semantic only | 15/20 | Comparison |
| Useful first result, feature-aware semantic | 16/20 | At least 16/20 and no more than one behind semantic |
| Any firm-requirement violation, feature-aware semantic | 6/30 | 0/30 |
| Safe no-result decision, feature-aware semantic | 7/10 | 10/10 |
| Answerable requests incorrectly withheld, feature-aware semantic | 0/20 | 0/20 |

In “I won’t pay more than $115,” no price cap was parsed, so the feature-aware shortlist contained a $145 product. Rules-only results happened to stay under $115 on that query; that did not mean the filter worked. This is why we inspect both the parsed requirements and every returned product, not just ranking quality or the first result.

**Decision:** No live rollout. Keep the public replay unchanged. Preserve these 30 cases as regression evidence; fix the interpretation errors separately, then freeze and evaluate a fresh set.

## Next diagnostics: did we read the buyer correctly, and did we rank the right product?

These were separate frozen synthetic samples. Scores on different samples are not direct before-and-after comparisons.

- **Fresh 60-query launch gate:** Fixing the previously observed parser misses did not generalize. Feature-aware search ranked a useful product first on 32/40 answerable queries, but only 34/40 had a useful top-three result (target 36/40). It showed a disallowed product on 12/60 queries and correctly withheld 14/20 expected no-results. The shared parser missed or misread at least one labeled requirement on 17/60. No launch.
- **33-query extraction diagnostic:** Rules exactly matched firm requirements on 15/33; model-assisted extraction with validation and code enforcement reached 28/33. Cases with a disallowed candidate anywhere in the pool fell from 11/33 to 0/33. But malformed outputs sometimes caused safe withholding rather than a correct interpretation. With eligibility held fixed, model preferences plus catalog-backed ranking found a complete match first in 7/7 mixed cases versus 2/7 for the existing feature-aware ranker.
- **24-query typed retest:** Exact firm fields improved from 6/24 with rules to 15/24 with typed extraction; disallowed pools went from 7/24 to 0/24; wrongly withheld answerable searches fell from 7/18 to 2/18. Yet the typed model still added at least one unsupported firm field in 9/24 cases versus 7/24 with rules, and the precommitted launch screen failed. In a separate same-pool ranking check, the first result was a verified full match in 5/8 versus 0/8 for the existing ranker. The ninth mixed case had no verified complete catalog match.

## Latest intent-strength evaluation: exact examples from the frozen 18

The model identifies the intended feature and proposes whether it is firm or optional. A wording guard checks evidence for obligation in the same clause. **Code** enforces accepted requirements and ranks using verified catalog features; the model never declares a product eligible. Preferences remain eligible for ranking even when they are not strong enough to exclude products.

| Same 18 typed responses | Without wording guard | With initial wording guard |
| --- | ---: | ---: |
| Exact firm fields | 12/18 | 16/18 |
| Answerable requests wrongly withheld | 3/14 | 0/14 |
| Correctly withheld expected empty result | 4/4 | 4/4 |
| Searches with a disallowed candidate anywhere in the pool | 0/18 | 1/18 |

For the six preference cases with a verified full match, both rankers found one in the top three on 6/6. With eligibility held fixed, the new ranker put the match first in **6/6**, up from **3/6** with the prior feature-aware ranker. That measures ordering, not eligibility. A seventh mixed case lacked a fully verified match and is not in that denominator.

| Exact synthetic shopper query | Prior #1 | New #1 and why |
| --- | --- | --- |
| “I’d like to cut the steady ferry rumble and be able to hear the crew over the PA. Hard cap $125.” | Team Desk Cable ($69): mic noise suppression, but neither listening noise cancellation nor transparency was verified. | Transit Fit 99 ($99): catalog verifies both listening noise cancellation and transparency. The two listening features are preferences here; $125 is a firm cap. |
| “Cutting steady ferry rumble is a must. I’d also like to hear the crew over the PA. Hard cap $125.” | Terminal Wired ANC ($124): strong noise cancellation, but no transparency. | Transit Fit 99 ($99): meets the firm noise-cancellation requirement and also the separate awareness preference. Both results respect the price cap. |
| “For calls, I’d like clear outgoing speech and light pressure on my ears. Price limit $128.” | Team Desk Cable ($69): mic evidence, but the relevant comfort evidence is unknown. | StudioWire 100 ($69): catalog verifies both the mic feature and high synthetic comfort. |

**A case where the initial guard made eligibility worse:** “Only wired audio will work. I’d prefer that people on my calls don’t hear my desk fan. No more than $94.” The typed model correctly extracted wired as mandatory. The wording guard crossed the quoted sentence boundary, saw the neighboring preference cue, and incorrectly softened the wired requirement. Seven wireless products entered the eligible pool, though none reached the shown top three. A replay of the earlier 24 also exposed an unrecognized direct instruction: “keep it physically open.” The fix tightened sentence boundaries and recognized that open-fit instruction.

**Post-fix regression, not a new blind score:** Replaying the same saved responses on both the 18 and the earlier 24 produced zero candidate-pool leaks and zero wrongly withheld answerable requests. Exact firm fields were 17/18 and 22/24; one 18-case output still made hearing the crew more restrictive than intended by asking specifically for electronic transparency rather than any verified way to hear outside sound. **56 offline checks passed.** Keep the live system off: a separate fresh launch evaluation is needed before considering any rollout.

## Fresh 36-query launch gate: no pass

The launch gate used 36 newly frozen synthetic searches. The extraction evaluation scored 34; two remained unscored after a provider 503, with the retry allowance already used by two timeouts. The scored subset still failed the gate; missing cases do not count as passes.

| Check | Observed |
| --- | ---: |
| Queries with a disallowed product anywhere in the guarded eligible pool | 3/34 |
| Same pool-leak measure, rules only / typed extraction without the wording guard | 14/34 / 1/34 |
| Answerable queries wrongly withheld | 1 |
| Expected empty results correctly withheld | 6/9 |
| Correct response route across scored queries | 29/34 |

The end-to-end test ranked a verified full match first in **9/10** cases and in the top three in **9/10**, counting all ten cases that had a verified full match. The tenth was **unscored because of the provider error**, not a measured ranking miss. Two other cases only had partial matches and are outside that denominator.

**What failed:** The wording guard dropped valid clarification routes for “I can’t confirm whether … CAD or USD yet” and “I’m waiting on approval … $72 or $121.” The extraction also mapped a requirement for three simultaneous devices to ordinary two-device multipoint. The catalog cannot verify three; a two-device capability is not a verified substitute.

**Release decision:** Keep the public replay unchanged. Billing was unchanged. Fix and retest ambiguity routing, unsupported capability distinctions, and provider-failure behavior before inviting anyone to private free-text search. In that limited release, show the interpreted must-haves and preferences, and label partial matches honestly. Do not open public free-text search on these results.

## Launch-gate remediation: saved-response regression

After the fresh launch gate failed, I fixed four interpretation and validation paths:

- Keep genuine clarification requests when the currency or amount is unresolved.
- Do not treat ordinary two-device multipoint as evidence for three or more simultaneous devices.
- Read “cordless whenever possible; a cable is acceptable” as allowing either connection, not a wireless-only requirement.
- Recover a malformed evidence quote only when it can be uniquely re-anchored to verbatim wording in one sentence. Otherwise, do not treat the quote as verified evidence.

On the **34 scored saved responses**, the revised code returned the expected response type in **34/34**, with **zero disallowed candidate pools** and **zero wrongly withheld answerable searches**. Replaying the earlier 18- and 24-case response sets also produced no candidate leaks, false withholding, or incorrect response types. **62 offline tests passed.**

This is a regression check, not new launch evidence. The two unavailable model outputs remain unscored, no new live model calls were made, and the public replay is unchanged.

## Private preview: four fresh budget checks

After restarting the private preview, I ran four live checks against the synthetic catalog. When two ceilings were still pending, the preview used the lower amount as a provisional cap, not a confirmed budget. It asked about unresolved currency rather than guessing and did not silently use a higher pending budget when the lower one produced no match.

| Shopper scenario | Observed response |
| --- | --- |
| $82.50 or $126 pending | Enforced $82.50 provisionally. Thirteen products qualified; the three displayed prices were $69, $69 and $39. |
| $146 or $99 pending | Enforced $99 provisionally. Twenty-three products qualified; the three displayed prices were $99, $99 and $69. |
| USD or CAD not confirmed | Asked which currency to use and showed no products. |
| $17 or $95 pending, wired only | Returned no match under the $17 provisional ceiling rather than using $95. |

The earlier offline run passed **83 tests**. These four live checks exercise specific budget behaviors; they are **not** a fresh pass on the broader launch gate. The public site remains a saved replay, not live search.

**Next step:** Recruit five people for a small qualitative feedback round, then give them an invite-only preview once the hosted link and feedback collection are ready. Outreach has not been sent and awaits approval. No public live deployment.

## V3 walkthrough: from a shopping request to a ranked shortlist

Suppose the shopper says, “Headphones under $150 so I can hear gate announcements.”

1. **Interpret the request.** In the private V3 preview, a Flash-Lite model can propose structured must-haves and preferences, with quotes from the shopper’s wording as evidence. A quote is a checkable clue, not proof that the model classified the intent correctly. Code validates the proposed fields and the evidence before using them.
2. **Decide what is eligible.** Code applies accepted hard requirements to the catalog. The $189 product is out regardless of how similar its description is. If the shopper makes an attribute mandatory, missing catalog evidence does not count as a match. If a necessary detail needs clarification or no product is eligible, the preview does not request a query embedding for ranking.
3. **Find and order the remaining matches.** A separate embedding model (Gemini Embedding in this pilot) converts the query to a vector once when ranking is needed. The catalog vectors are prepared ahead of time. Code compares the query vector against the eligible products’ saved vectors, with no per-product model calls. The feature-aware ranker can reorder matches using catalog evidence for the shopper’s preferences. It cannot bring an excluded product back.

### Toy cosine example

These two-dimensional, unit-length vectors illustrate the math. The actual pilot uses 256 dimensions; these are not real embeddings or product scores. For unit-length vectors, cosine similarity is the sum of the pairwise products.

| Item | Toy vector | Toy comparison to query `[0.8, 0.6]` |
| --- | --- | --- |
| $189 headphones | Not needed | Excluded by the $150 limit before ranking |
| $110 headphones with transparency | `[0.6, 0.8]` | `0.8 × 0.6 + 0.6 × 0.8 = 0.96` |
| $90 noise-blocking headphones | `[1, 0]` | `0.8 × 1 + 0.6 × 0 = 0.80` |

In this example, semantic similarity puts the transparency product ahead of the noise-blocking product even when the shopper never says “transparency.” **0.96 is similarity, not 96% confidence** that the result is right or that a feature is present. Verified product facts determine whether a firm feature requirement is met. The small pilot scans the catalog exhaustively: what improved was finding useful matches near the top, not the number of products scanned. We did not separately measure retrieval recall or production lift.

### How I evaluated the pieces

In the ranking comparisons, rules-only, semantic-only, and feature-aware ranking saw the same test queries and catalog, with shared eligibility where the goal was to isolate ranking. Separate interpretation and end-to-end runs tested whether a different parser or combined pipeline changed the outcome. I checked the structured interpretation, whether **any** disallowed item entered the eligible pool, usefulness at rank one and in the top three, and whether clarification or no match was returned when appropriate. Those tests answer different questions, use different samples where noted, and did not all pass. The public portfolio remains a saved replay.

## December 19, 2026 · Private preview feedback and retest

- **Trail cycling under $45.** Both live results, EntryCall ($29) and CallDesk Wired ($39), fit the cap. The preview explicitly marks trail suitability and surrounding-sound awareness as unverified. A mandatory verified-trail query returned zero products.
- **Kids’ wireless noise cancellation under $35.** The preview explains the budget and child-suitability gaps separately. A $100 budget edit cleared the price warning, maintained wireless and verified suitability requirements, and kept noise cancellation as a preference. No products had verified suitability. A verified synthetic $34.99 fixture passed and the unknown variant was excluded.
- **Color.** The preferred-bold variant returned three wireless options within $100 and marked color unverified. The mandatory-neon variant returned zero and explained the missing evidence.
- **Podcast playback.** The external-mic phrase changed the three ranked products while retaining 60 eligible products. The tester’s empty result did not recur. A separate $80 variant that explicitly declined a built-in mic returned three in-budget products.

Eight baseline searches and four follow-ups were run under synthetic QA profiles, separate from the external responses. All 94 local tests passed. The public demo remains a saved replay.

[Portfolio evaluation](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/discovery-evaluation/#pilot-feedback)

## Project goal and V3 retrospective

The original goal was to turn everyday shopping requests into explainable recommendations, keep hard requirements intact, and ask for clarification or show no verified match when appropriate. V1 used keywords and price. V2A added intent-aware scoring and clarification. V2B enforced verified constraints before ranking and explained score contributions. V3 added semantic ranking and higher-coverage guardrail work on a 60-item synthetic headphone catalog.

I would set separate acceptance gates for extraction, eligibility, clarification, and ranking before choosing a ranker. I would also attach the preview build, interpreted requirements, eligible count, and displayed outcome to feedback so the original empty response can be diagnosed. V3's late failures included lost caps, a confirmed lower cap displaced by pending approval, false withholding, and generic messages that hid missing catalog evidence.

### Testing-based learnings and fixes

The four-theme invited review is complete. Three scoped private-preview checks passed. Kids’ wireless searches now explain budget and child-suitability gaps separately and preserve the other requirements during budget edits. Trail results stayed in budget with suitability marked unverified. Optional color kept eligible unknowns and required neon withheld results with an explanation. The podcast empty result remains open as not reproduced.

- Fresh hardened benchmark: **19/20 (95%) correct decisions**, zero ineligible candidates and one false withholding.
- Subsequent fresh budget benchmark under the earlier policy: **17/18 (94.4%) correct actions**, with one disallowed eligible pool. The provisional-cap fix passed saved-response replay covering 138 responses.
- Current local regression checks: **94/94 passed**. Eight synthetic baseline searches and four follow-ups were tracked separately from the invited responses.

These results support continuing invited headphones testing. A broader launch requires a fresh end-to-end guardrail pass and stronger catalog evidence.

[Portfolio learning page](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/discovery-evaluation/#testing-outcome)

### Second synthetic QA round

Five live retests verified four fixes: a separate fit preference no longer demotes a leading wireless requirement, explicit age wording triggers child-suitability checks, optional and mandatory bold color remain distinct, and an expressly unnecessary built-in mic does not become a preference. A negated bold-color variant also passed offline. All 98 local tests passed. These synthetic results are separate from invited tester feedback, and the historical podcast empty-result report remains open.
