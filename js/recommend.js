/*
 * Recommendations.
 *
 * There's no server and no other users, so collaborative filtering is out.
 * What we do have is the product text and this browser's own history
 * (views, wishlist, cart). So:
 *
 *   - every product becomes an L2-normalised TF-IDF vector; item similarity
 *     is that cosine blended with department overlap
 *   - "Similar items" = that similarity, scaled by price proximity
 *     so a ₹1,299 headphone doesn't recommend a ₹26,990 one first
 *   - "Recommended for you" = weighted item-kNN over the things this browser
 *     interacted with (weight = action type x exponential time decay),
 *     blended with a Bayesian-averaged popularity prior for cold start
 *   - final lists are re-ranked with MMR (Carbonell & Goldstein, 1998) so we
 *     don't show five pairs of headphones in a row
 *
 * Pure functions + one small class. Storage of events is done by the caller.
 */
(function (root) {
  'use strict';

  const tokenize = (typeof module !== 'undefined' && module.exports)
    ? require('./search.js').tokenize
    : root.ProductSearch.tokenize;

  const ACTION_WEIGHT = { view: 1, wishlist: 2, cart: 3, purchase: 4 };
  const HALF_LIFE_DAYS = 3;

  // IMDb-style weighted rating: pull items with few reviews towards the
  // catalogue mean so a 5.0 with 3 reviews doesn't beat a 4.7 with 20k.
  function bayesianRating(p, meanRating, m) {
    const v = p.reviews || 0;
    return (v / (v + m)) * p.rating + (m / (v + m)) * meanRating;
  }

  function dot(a, b) {
    // a and b are Maps; iterate the smaller one
    if (a.size > b.size) { const t = a; a = b; b = t; }
    let s = 0;
    a.forEach((v, k) => { const w = b.get(k); if (w) s += v * w; });
    return s;
  }

  function normalize(vec) {
    let n = 0;
    vec.forEach(v => { n += v * v; });
    n = Math.sqrt(n) || 1;
    const out = new Map();
    vec.forEach((v, k) => out.set(k, v / n));
    return out;
  }

  class Recommender {
    constructor(products, opts) {
      this.opts = Object.assign({ lambda: 0.7, popularityWeight: 0.15, priceWeight: 0.3, structureWeight: 0.4, m: 5000 }, opts || {});
      this.simCache = new Map();
      this.products = products;
      this.byId = new Map(products.map(p => [p.id, p]));

      // document text: brand and category repeated so they count a bit more
      const docs = products.map(p => tokenize([
        p.name, p.brand, p.brand, p.category, p.category, p.sub || '', (p.features || []).join(' '),
      ].join(' ')));

      const df = new Map();
      docs.forEach(toks => new Set(toks).forEach(t => df.set(t, (df.get(t) || 0) + 1)));
      const N = products.length;

      this.vectors = new Map();
      products.forEach((p, i) => {
        const tf = new Map();
        docs[i].forEach(t => tf.set(t, (tf.get(t) || 0) + 1));
        const vec = new Map();
        tf.forEach((c, t) => vec.set(t, (1 + Math.log(c)) * Math.log((N + 1) / (df.get(t) + 1) + 1)));
        this.vectors.set(p.id, normalize(vec));
      });

      const mean = products.reduce((s, p) => s + p.rating, 0) / Math.max(1, N);
      const bayes = products.map(p => bayesianRating(p, mean, this.opts.m));
      const lo = Math.min(...bayes), hi = Math.max(...bayes);
      this.popularity = new Map();
      products.forEach((p, i) => {
        // log(reviews) so the 150k-review book doesn't dominate everything
        const r = hi > lo ? (bayes[i] - lo) / (hi - lo) : 0.5;
        this.popularity.set(p.id, 0.7 * r + 0.3 * Math.min(1, Math.log10(p.reviews + 1) / 5));
      });
    }

    // Text cosine on its own was too weak here: two pairs of headphones only
    // scored ~0.08 because each product has its own unique feature words.
    // Blending in the department structure fixes that.
    sim(a, b) {
      const key = a < b ? a + ':' + b : b + ':' + a;
      let v = this.simCache.get(key);
      if (v === undefined) {
        const pa = this.byId.get(a), pb = this.byId.get(b);
        const structural = pa.sub && pa.sub === pb.sub ? 1 : pa.category === pb.category ? 0.5 : 0;
        const w = this.opts.structureWeight;
        v = (1 - w) * dot(this.vectors.get(a), this.vectors.get(b)) + w * structural;
        this.simCache.set(key, v);
      }
      return v;
    }

    priceSim(a, b) {
      const pa = this.byId.get(a).price, pb = this.byId.get(b).price;
      return Math.exp(-Math.abs(Math.log(pa / pb)));
    }

    // Maximal Marginal Relevance. `scored` = [{id, score}] (score in ~[0,1]).
    mmr(scored, k, lambda) {
      const pool = scored.slice();
      const picked = [];
      while (picked.length < k && pool.length) {
        let bestIdx = 0, bestVal = -Infinity;
        for (let i = 0; i < pool.length; i++) {
          const red = picked.length ? Math.max(...picked.map(p => this.sim(p.id, pool[i].id))) : 0;
          const val = lambda * pool[i].score - (1 - lambda) * red;
          if (val > bestVal) { bestVal = val; bestIdx = i; }
        }
        picked.push(pool.splice(bestIdx, 1)[0]);
      }
      return picked;
    }

    similar(id, k, opts) {
      const o = Object.assign({ exclude: [], lambda: 1 }, opts || {});
      id = Number(id);
      if (!this.vectors.has(id)) return [];
      const skip = new Set([id, ...o.exclude.map(Number)]);
      const w = this.opts.priceWeight;
      const scored = this.products
        .filter(p => !skip.has(p.id))
        // price only re-weights relevance; adding it made a ₹28k LEGO set
        // "similar" to ₹27k headphones
        .map(p => ({ id: p.id, score: this.sim(id, p.id) * (1 - w + w * this.priceSim(id, p.id)) }))
        .filter(s => s.score > 0.05)
        .sort((a, b) => b.score - a.score);
      return this.mmr(scored.slice(0, 20), k || 4, o.lambda).map(s => this.byId.get(s.id));
    }

    // events: [{ id, type: 'view'|'wishlist'|'cart'|'purchase', t: epoch ms }]
    // Returns product id -> interaction weight (action weight x recency decay).
    buildProfile(events, now) {
      now = now || Date.now();
      const weights = new Map();
      for (const e of events || []) {
        const id = Number(e.id);
        if (!this.byId.has(id)) continue;
        const ageDays = Math.max(0, (now - (e.t || now)) / 86400000);
        const w = (ACTION_WEIGHT[e.type] || 1) * Math.pow(0.5, ageDays / HALF_LIFE_DAYS);
        weights.set(id, (weights.get(id) || 0) + w);
      }
      return weights;
    }

    // Weighted item-kNN: affinity(j) = sum_a w_a * sim(a, j) / sum_a w_a
    affinity(weights, id) {
      let s = 0, total = 0;
      weights.forEach((w, a) => { if (a !== id) { s += w * this.sim(a, id); total += w; } });
      return total ? s / total : 0;
    }

    forUser(events, k, opts) {
      const o = Object.assign({ exclude: [], lambda: this.opts.lambda, now: Date.now() }, opts || {});
      const weights = this.buildProfile(events, o.now);
      const skip = new Set(o.exclude.map(Number));
      // don't recommend what they carted/bought; viewed items can come back
      (events || []).forEach(e => { if (e.type === 'cart' || e.type === 'purchase') skip.add(Number(e.id)); });

      const pw = weights.size ? this.opts.popularityWeight : 1;   // cold start = popularity only
      const scored = this.products
        .filter(p => !skip.has(p.id))
        .map(p => ({ id: p.id, score: (1 - pw) * this.affinity(weights, p.id) + pw * this.popularity.get(p.id) }))
        .sort((a, b) => b.score - a.score);

      const top = this.mmr(scored.slice(0, 30), k || 8, o.lambda);
      const anchors = Array.from(weights.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]);

      return top.map(s => {
        let because = null, best = 0.2;   // only explain when the link is real
        anchors.forEach(a => {
          if (a === s.id) return;
          const v = this.sim(a, s.id);
          if (v > best) { best = v; because = a; }
        });
        return { product: this.byId.get(s.id), score: s.score, because: because ? this.byId.get(because) : null };
      });
    }
  }

  // Intra-list diversity: mean pairwise (1 - cosine). Used by the eval.
  function intraListDiversity(rec, ids) {
    let s = 0, n = 0;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) { s += 1 - rec.sim(ids[i], ids[j]); n++; }
    }
    return n ? s / n : 0;
  }

  const api = { Recommender, bayesianRating, intraListDiversity, ACTION_WEIGHT, HALF_LIFE_DAYS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ProductRecs = api;
})(typeof window !== 'undefined' ? window : globalThis);
