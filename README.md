# Amazon Clone: search ranking and recommendations without a backend

[![tests](https://github.com/Aranya2801/Amazon-Clone-Main/actions/workflows/ci.yml/badge.svg)](https://github.com/Aranya2801/Amazon-Clone-Main/actions/workflows/ci.yml)
![license](https://img.shields.io/badge/license-MIT-blue)
![no build step](https://img.shields.io/badge/build-none-lightgrey)
[![live demo](https://img.shields.io/badge/demo-live-brightgreen)](https://aranya2801.github.io/Amazon-Clone-Main/)

**Live demo:** https://aranya2801.github.io/Amazon-Clone-Main/

An Amazon India-style storefront in plain HTML, CSS and JavaScript. It started as a UI
clone. The part I actually care about now is the question underneath it:

> **How good can product search and recommendations get when everything has to run in the
> browser, with no server, no query logs and no other users?**

The storefront is the test bed. The answer lives in two small, dependency-free modules,
[`js/search.js`](js/search.js) and [`js/recommend.js`](js/recommend.js), plus an offline
evaluation in [`eval/`](eval/) that measures them.

**Headline result:** on 46 hand-labelled queries, replacing the original substring search
with the new ranker takes **nDCG@5 from 0.37 to 0.97** and the **zero-result rate from 61%
to 0%**, at well under a millisecond per query.

---

## Quick start

The quickest way to try it is the [live demo](https://aranya2801.github.io/Amazon-Clone-Main/).
To run it locally:

```bash
git clone https://github.com/Aranya2801/Amazon-Clone-Main.git
cd Amazon-Clone-Main
python3 -m http.server 3000        # or: npm start
# open http://localhost:3000
```

Opening `index.html` straight from disk also works. There's nothing to install. Node 18+
is only needed for the tests and the evaluation:

```bash
npm test          # 30 unit tests (node:test, no dependencies)
npm run eval      # regenerates eval/RESULTS.md and eval/results.json
```

Things to try:
- search `hedphones under 3000`, `samsng`, `sneakers`, `air pods` or `phone below 20k`
- open a few products and watch **Recommended for you** change (each card says why)
- demo login `test@amazon.in` / `test123`, promo codes `ARANYA10`, `SAVE20`, `PRIME50`
- check out, then watch the order move through tracking on the Orders page

---

## 1. Search

### The problem

The first version did this:

```js
PRODUCTS.filter(p => p.name.toLowerCase().includes(query))
```

That works only if the user types a substring of the title exactly. "hedphones", "earbuds",
"sneakers", "levis jeans", "phone under 20000" all return nothing. On my query set, **61%
of queries got zero results.**

### What I built

`js/search.js` is a small ranking pipeline. Every stage can be switched off from the
options object, which is how the ablation below was produced.

| Stage | What it does | Why |
|---|---|---|
| Tokeniser | lowercase, strip accents and apostrophes, drop stopwords, plural-only stemming | `Levi's` → `levis`. Full stemming merges too many unrelated product words. |
| **BM25F** | BM25 computed over 4 fields (name, brand, category, features), each with its own weight and length normalisation | A brand match should count more than a word buried in the feature list. ([Robertson & Zaragoza, 2009](#references)) |
| Compound terms | adjacent title words are also indexed glued together | `airmax` ↔ `Air Max`, `air pods` ↔ `AirPods` |
| Typo correction | Damerau-Levenshtein (OSA) against the vocabulary: 1 edit for words of 4-7 letters, 2 edits for 8+ | Transpositions like `protien` count as a single edit |
| Synonyms | hand-written groups (`earphones`, `earbuds`, `tws`, …) at 0.6 weight | Users and sellers use different words |
| Prefix completion | matches for the word still being typed; runs *before* typo correction | `prot` is an unfinished word, not a misspelling of something else |
| Price intent | parses `under 3k`, `below ₹20,000`, `above 10000`, `between 1000 and 3000` into a filter | Very common in Indian e-commerce queries |
| Coverage factor | score × (matched query words / total query words) | Prefer documents that match the whole query |

Each query word takes only its **best** expansion per document, so a word and its synonym
can't both add to the score. The UI shows corrections ("Showing results for *headphone*")
and highlights the matched words.

### Evaluation

`eval/queries.json` has 46 queries in six types, each with graded relevance labels
(2 = what the user wants, 1 = acceptable). Metrics: nDCG@5 (Järvelin & Kekäläinen, 2002),
MRR, Success@1, Recall@10 and the zero-result rate. Each row adds one component to the row above it:

| System | nDCG@5 | MRR | Success@1 | Recall@10 | Zero-result rate |
|---|---|---|---|---|---|
| Substring match (original) | 0.367 | 0.391 | 39.1% | 0.353 | 60.9% |
| BM25F | 0.613 | 0.641 | 63.0% | 0.598 | 34.8% |
| + typo correction | 0.720 | 0.772 | 73.9% | 0.696 | 19.6% |
| + synonyms | 0.876 | 0.902 | 89.1% | 0.864 | 8.7% |
| + prefix completion | 0.963 | 0.989 | 97.8% | 0.951 | 0.0% |
| + price intent | 0.969 | 1.000 | 100.0% | 0.951 | 0.0% |
| + coverage factor (full) | 0.969 | 1.000 | 100.0% | 0.951 | 0.0% |

By query type (nDCG@5):

| Query type | n | Substring | Full engine |
|---|---|---|---|
| exact | 10 | 0.800 | 0.991 |
| typo | 10 | 0.000 | 0.993 |
| synonym | 10 | 0.061 | 0.915 |
| descriptive | 8 | 0.533 | 1.000 |
| price | 4 | 0.000 | 0.903 |
| prefix | 4 | 1.000 | 1.000 |

What I take from this:

- **Synonyms and typo correction do most of the work.** Together they are worth about
  +0.26 nDCG. BM25F on its own fixes ranking but can't fix vocabulary.
- **The coverage factor did nothing here.** BM25 already rewards matching more terms, and
  most queries are 1-3 words. I kept it because it should matter for longer queries, but
  this data doesn't show that.
- **The remaining failures are all one problem.** `earphones`, `earbuds` and
  `headphones above 20000` miss the AirPods because its listing never says "earbuds" or
  "headphones". No lexical method can recover that link. It needs either a product-type
  field in the catalogue or semantic matching (see [Next steps](#next-steps)).
- **Building the eval found a bug.** The glued compound `protw` (from "Pro TWS") was
  in the typo vocabulary, so the prefix query `prot` matched the Realme earbuds above the
  protein powder. Compounds now only ever match exactly.

---

## 2. Recommendations

With no server and no other users, collaborative filtering is off the table. What's
available is the catalogue text and this browser's own history. `js/recommend.js` uses
both:

1. **Item representation.** Each product gets an L2-normalised TF-IDF vector over its
   name, brand, category and features. Text cosine alone turned out to be too weak: two
   pairs of headphones scored only ~0.08, because each product has its own unique feature
   words. So item similarity is `0.6 · cosine + 0.4 · department overlap` (same
   sub-department = 1, same category = 0.5).
2. **User profile.** Every view, wishlist, add-to-cart and purchase is logged locally with
   a weight (1, 2, 3, 4) and an exponential time decay (half-life 3 days). Recommendation
   score = weighted item-kNN affinity to that history, blended 85/15 with a popularity
   prior. The prior uses a **Bayesian average rating**, so a 5.0 with three reviews doesn't
   beat a 4.7 with 20,000.
3. **Diversity.** The top 30 are re-ranked with **Maximal Marginal Relevance**
   ([Carbonell & Goldstein, 1998](#references)), λ = 0.7, so the row isn't five pairs of
   headphones.
4. **Explanations.** Each card says *"Because you looked at …"* when its similarity to
   something you interacted with is above 0.2. Otherwise it says nothing, rather than
   inventing a reason.
5. **Cold start.** With no history the row is titled *Popular right now* and uses the
   prior only.

"Similar items" in the product modal uses the same similarity, scaled by price proximity
(`exp(-|log(p1/p2)|)`). An early version *added* the price term instead, and a ₹28k LEGO
set came out "similar" to ₹27k headphones.

### Evaluation

There's no click data, so these are proxies. For every product, simulate a user who viewed
only that product, take the top 5, and measure:

| MMR λ | Same sub-dept hit rate | Intra-list diversity | Departments covered |
|---|---|---|---|
| 1.00 (no MMR) | 100.0% | 0.813 | 2.50 |
| 0.85 | 100.0% | 0.839 | 2.86 |
| **0.70 (default)** | 100.0% | 0.874 | 3.14 |
| 0.50 | 100.0% | 0.992 | 4.68 |

"Similar items" precision@3 (same sub-department, products with ≥ 3 peers): **100%**.

Diversity goes up steadily as λ drops, while the relevance proxy stays flat. That
proxy is too easy: it only asks whether *one* item in the top 5 shares the sub-department,
and MMR always keeps the best match first. It can't see the cost of diversity, so I chose
λ = 0.7 by looking at the lists, not from this table. A better offline metric needs real
co-view data.

---

## 3. The storefront

Everything is wired to the modules above. Features:

- sticky header with live search suggestions (keyboard navigable), a department filter and
  a mega menu
- hero carousel (pauses on hover, focus and hidden tabs; respects `prefers-reduced-motion`)
- lightning deals with a countdown to midnight
- product modal with *Similar items*, *Buy Now* and wishlist
- cart drawer and a full cart page: quantities, save for later, promo codes with real
  rules (minimum order, caps), a free-delivery threshold
- sign in / register (salted SHA-256, see the note below), sign out, checkout guard
- orders page: real orders from checkout plus sample history, simulated tracking, search
  and filters, cancel, *Buy it again*, downloadable invoice
- dark mode (follows the OS setting by default), responsive down to mobile
- accessibility basics: skip link, labelled controls, focus return from the product modal, `aria-live`
  for cart count and toasts

## Project structure

```
index.html              homepage
pages/cart.html         cart page
pages/orders.html       order history + tracking
css/                    main, navbar, hero, products, modals, footer, animations
js/
  data.js               catalogue (22 products), categories, deals
  store.js              safe localStorage wrapper, activity log, HTML escaping
  search.js             BM25F search engine (no DOM, runs in Node too)
  recommend.js          recommender (no DOM, runs in Node too)
  ui.js                 theme, toasts, wishlist, product cards, product modal
  cart.js               cart state, pricing rules, checkout
  auth.js               accounts and session
  main.js               homepage wiring
  cart-page.js          cart page wiring
  orders-page.js        orders page wiring
eval/
  queries.json          46 labelled queries
  metrics.js            nDCG, MRR, Success@1, Recall
  run-eval.js           search ablation + recommender diversity study
  RESULTS.md            last generated results
tests/                  node:test unit tests for search, recs and pricing
```

## Limitations

I'd rather list these than have someone find them:

- **Tiny catalogue, author-made labels.** 22 products and 46 queries that I wrote and
  labelled myself. The numbers show the components work as intended. They are not a
  benchmark, and there's an obvious risk that I tuned toward my own queries.
- **Synonyms are hand-written.** That works for 22 products and doesn't scale. In
  production they'd be mined from query reformulations and co-clicks.
- **Recommendation metrics are proxies** (see above).
- **Auth is a demo.** Hashing passwords in `localStorage` is better than plain text (which
  is what v1 did), but anything client-side is readable by whoever owns the browser.
- **Product images** come from Unsplash and only roughly match the products. Broken images
  fall back to a placeholder.

## Next steps

- Semantic matching for the vocabulary gap: a small sentence-embedding model running in
  the browser (e.g. `all-MiniLM-L6-v2` through transformers.js), fused with BM25 using
  reciprocal rank fusion. Then measure whether it fixes `earbuds` → AirPods without hurting
  exact queries.
- A bigger catalogue (a public product dataset) and a query set labelled by someone other
  than me.
- Logging anonymous search → click events to replace the proxy metrics with real ones.
- Learning-to-rank on top of the current features once there's click data.

## What changed from v1

v1 was a static UI clone. Beyond the search and recommendation work, v2 fixes:

- the site loaded **without any CSS or JS** because the files were in the repo root
  while the HTML linked to `css/`, `js/` and `pages/`
- search inserted the raw query into `innerHTML` (XSS: try `<img src=x onerror=alert(1)>` on v1)
- product names with an apostrophe (Levi's) broke the inline `onclick` handlers
- deals used ids that weren't in the catalogue, so they couldn't be opened or bought
- promo codes showed "applied!" but never changed the total
- passwords were stored in plain text; the demo account in the README didn't exist
- no sign-out button; checkout did nothing; the orders page crashed on every click; one
  sample order total was off by ₹5,798
- the `hidden` attribute was overridden by `display: flex`, so closed panels stayed
  focusable
- cart prices went stale (whole product objects were stored instead of ids)
- corrupted `localStorage` crashed the page on load

## References

- S. Robertson, H. Zaragoza. *The Probabilistic Relevance Framework: BM25 and Beyond.*
  Foundations and Trends in IR, 2009.
- J. Carbonell, J. Goldstein. *The Use of MMR, Diversity-Based Reranking for Reordering
  Documents and Producing Summaries.* SIGIR 1998.
- K. Järvelin, J. Kekäläinen. *Cumulated Gain-Based Evaluation of IR Techniques.* ACM TOIS, 2002.
- F. Damerau. *A Technique for Computer Detection and Correction of Spelling Errors.* CACM, 1964.

## License

MIT, see [LICENSE](LICENSE). This is an educational project and is not affiliated with
Amazon. Product names and brands belong to their owners.

Built by [Aranya Ghosh](https://github.com/Aranya2801).
