# Intent-Aware Product Discovery

A shopping prototype that turns a natural-language request into a shortlist you can explain. It separates **hard requirements** from **preferences**, filters out products that break the requirements, and explains what drives the ranking.

[Try the portfolio demo](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/demo/) · [Read the case study](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/#discovery-title)

**Example:** “Wireless headphones under $200, with a good mic and noise cancellation for commuting.” The budget and connection type can rule out products; the remaining preferences help sort the eligible choices. If nothing fits, the prototype shows a no-match outcome rather than quietly dropping a requirement.

## Latest: V3 semantic headphone pilot

The synthetic pilot tests whether semantic ranking understands wording that literal rules miss, without relaxing firm requirements. The embedding model (Gemini in this pilot) returns vectors, not recommendations. Code enforces requirements and ranks matches by comparing those vectors. Free-tier API access made Gemini a practical choice, but the design does not depend on it. After fixing eligibility, the feature-aware ranker went from **11/60 to 0/60 searches with any firm-requirement violation** and from **6/10 to 10/10 correct no-result responses** on the same tested queries. It returned a useful first result on **42/50** answerable queries, versus **40/50** for pure semantic and **28/50** for rules only with the same filters. The frozen 30-query follow-up met the ranking bar (16/20 useful first results) but failed the guardrails (6/30 firm-requirement violations and 7/10 safe no-result decisions). No live rollout.

[Version history: V1 through V3](VERSION-HISTORY.md) · [Read the V3 evaluation and follow-up plan](V3-EVALUATION.md) · [Try the public V3 replay](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/discovery-replay/)

**Private preview update:** Four targeted live budget checks behaved as expected. This is not a broad launch-gate pass; the next step is a planned five-person feedback round. [See the live checks and what is still pending](V3-EVALUATION.md#private-preview-four-fresh-budget-checks).

The replay is not live semantic search. The code and tests below are the earlier V2B version.

## What's in this repo

- [Standalone browser demo](demo/index.html): the public portfolio demo snapshot. Download the file and open it in a browser. It is separate from the recovered V2B ranking engine below.
- [V2B ranking engine](dist/demo/engine.js) and [synthetic 42-product catalog](dist/demo/product-feed.json): the prototype's ranking and policy experiment.
- [V2B behavior tests](tests/ranking.test.cjs): tests across intent-based ranking and a keyword baseline, including conflicting requirements, explicit relaxation, and insufficient product evidence.

## Evaluate the ranking behavior

With Node.js installed, run from this project folder (no package installation required):

```sh
node --test tests/ranking.test.cjs
```

The tests check expected behavior; they do not establish a measured relevance or conversion lift. The catalog and scores are synthetic, and this is not a live shopping or inventory service.

## December 2026 pilot feedback

Two invited testers supplied four responses. The private preview now explains budget and child-suitability evidence separately, supports an explicit budget edit, labels unverified trail suitability, and distinguishes preferred bold color from mandatory color. The paired external-mic replay returned matches and the original empty-result report remains open.

[Public project page](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/discovery-readme/) · [Retest results](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/discovery-evaluation/#pilot-feedback)
