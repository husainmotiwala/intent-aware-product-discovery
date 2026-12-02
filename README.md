# Intent-Aware Product Discovery

> This is the original standalone snapshot. The [current project home](https://github.com/husainmotiwala/product-portfolio/tree/main/intent-aware-product-discovery) is in the Product Portfolio, alongside AdPilot.

A shopping prototype that turns a natural-language request into a shortlist you can explain. It separates **hard requirements** from **preferences**, filters out products that break the requirements, and explains what drives the ranking.

[Try the portfolio demo](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/demo/) · [Read the case study](https://husain-motiwala-product-portfolio.husain-im13.chatgpt.site/#discovery-title)

**Example:** “Wireless headphones under $200, with a good mic and noise cancellation for commuting.” The budget and connection type can rule out products; the remaining preferences help sort the eligible choices. If nothing fits, the prototype shows a no-match outcome rather than quietly dropping a requirement.

## What's in this repo

- [Standalone browser demo](demo/index.html): the public portfolio demo snapshot. Download the file and open it in a browser. It is separate from the recovered V2B ranking engine below.
- [V2B ranking engine](dist/demo/engine.js) and [synthetic 42-product catalog](dist/demo/product-feed.json): the prototype's ranking and policy experiment.
- [V2B behavior tests](tests/ranking.test.cjs): tests across intent-based ranking and a keyword baseline, including conflicting requirements, explicit relaxation, and insufficient product evidence.

## Evaluate the ranking behavior

With Node.js installed, run from the repo root (no package installation required):

```sh
node --test tests/ranking.test.cjs
```

The tests check expected behavior; they do not establish a measured relevance or conversion lift. The catalog and scores are synthetic, and this is not a live shopping or inventory service.
