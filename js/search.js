/*
 * Product search for the clone.
 *
 * The original version did `name.includes(query)`, which fails on almost
 * everything a real user types: "hedphones", "earphones", "levis jeans",
 * "phone under 20000". This file replaces it with a small ranking engine:
 *
 *   1. Tokenise + light stemming (plural stripping only, on purpose)
 *   2. BM25F over four fields (name, brand, category, features)
 *   3. Query expansion: synonyms, typo correction (Damerau-Levenshtein),
 *      prefix completion for the word currently being typed
 *   4. A coverage factor so docs matching more of the query win
 *   5. Price intent parsing ("under 2k", "above 10000")
 *
 * Each step can be switched off through the options object so that
 * eval/run-eval.js can measure what it actually contributes.
 *
 * No DOM access in here so it also runs under Node for tests/eval.
 */
(function (root) {
  'use strict';

  const STOPWORDS = new Set([
    'a', 'an', 'and', 'the', 'for', 'with', 'of', 'in', 'on', 'to', 'by',
    'from', 'up', 'per', 'x', 'buy', 'best', 'new', 'me', 'my', 'some',
  ]);

  // Hand-written for this catalogue. A real system would mine these from
  // query logs (queries that lead to clicks on the same products).
  const SYNONYM_GROUPS = [
    ['headphones', 'headset', 'earphones', 'earbuds', 'buds', 'tws'],
    ['phone', 'mobile', 'smartphone', 'cellphone'],
    ['laptop', 'notebook', 'macbook'],
    ['tv', 'television', 'firestick', 'streaming'],
    ['shoes', 'sneakers', 'trainers', 'footwear'],
    ['jeans', 'denim', 'trousers', 'pants'],
    ['speaker', 'soundbar'],
    ['vacuum', 'hoover'],
    ['protein', 'whey', 'supplement'],
    ['serum', 'skincare'],
    ['foundation', 'makeup', 'cosmetics'],
    ['book', 'novel', 'paperback'],
    ['lego', 'bricks'],
    ['yoga', 'workout', 'gym', 'fitness', 'exercise'],
    ['alexa', 'echo'],
    ['cooker', 'instapot'],
    ['anc', 'cancelling', 'canceling', 'cancellation'],
  ];

  const DEFAULTS = {
    fieldWeights: { name: 3.0, brand: 4.0, category: 2.0, features: 1.0 },
    fieldB: { name: 0.75, brand: 0.0, category: 0.0, features: 0.5 },
    k1: 1.2,
    synonyms: true,
    fuzzy: true,
    prefix: true,
    coverage: true,
    priceIntent: true,
    synonymWeight: 0.6,
    prefixWeight: 0.7,
  };

  // ---------- text processing ----------

  function stem(t) {
    // Only undo plurals. A full Porter stemmer would also merge things like
    // "cooker"/"cooking", which is more likely to hurt than help on product
    // titles. (Not measured yet - see "Next steps" in the README.)
    if (t.length > 4 && /(ss|x|ch|sh)es$/.test(t)) return t.slice(0, -2);
    if (t.length > 3 && t.endsWith('s') && !/(ss|us|is)$/.test(t)) return t.slice(0, -1);
    return t;
  }

  function normalise(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/['’]/g, '');          // levi's -> levis
  }

  function tokenize(text, keepStopwords) {
    return normalise(text)
      .split(/[^a-z0-9]+/)
      .filter(t => t && (keepStopwords || !STOPWORDS.has(t)))
      .map(stem);
  }

  // Optimal string alignment distance (Damerau-Levenshtein without
  // non-adjacent transpositions). Bails out early once `max` is exceeded.
  function editDistance(a, b, max) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const rows = a.length + 1, cols = b.length + 1;
    let prev2 = null, prev = new Array(cols), cur;
    for (let j = 0; j < cols; j++) prev[j] = j;
    for (let i = 1; i < rows; i++) {
      cur = new Array(cols);
      cur[0] = i;
      let rowMin = cur[0];
      for (let j = 1; j < cols; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
        }
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[cols - 1];
  }

  function maxTyposFor(term) {
    if (term.length < 4) return 0;   // "tv", "mac" - too risky
    if (term.length < 8) return 1;
    return 2;
  }

  // "under 2000", "below rs 5k", "above ₹10,000", "between 1000 and 3000"
  function parsePriceIntent(raw) {
    let text = normalise(raw).replace(/(\d),(\d)/g, '$1$2');
    const num = '(?:rs\\.?|inr|₹)?\\s*(\\d+(?:\\.\\d+)?)\\s*(k)?';
    const toNum = (n, k) => parseFloat(n) * (k ? 1000 : 1);
    let min = null, max = null;

    text = text.replace(new RegExp('\\bbetween\\s+' + num + '\\s+(?:and|to|-)\\s+' + num, 'g'), (_, a, ak, b, bk) => {
      min = toNum(a, ak); max = toNum(b, bk); return ' ';
    });
    text = text.replace(new RegExp('\\b(?:under|below|less than|within|upto|up to|<)\\s*' + num, 'g'), (_, n, k) => {
      max = toNum(n, k); return ' ';
    });
    text = text.replace(new RegExp('\\b(?:above|over|more than|>)\\s*' + num, 'g'), (_, n, k) => {
      min = toNum(n, k); return ' ';
    });
    return { text: text.trim(), min, max };
  }

  // ---------- index ----------

  function fieldTexts(p, categoryNames) {
    return {
      name: p.name,
      brand: p.brand,
      category: [p.category, categoryNames[p.category] || '', p.sub || ''].join(' '),
      features: (p.features || []).join(' '),
    };
  }

  class SearchIndex {
    constructor(products, categories, options) {
      this.opts = Object.assign({}, DEFAULTS, options || {});
      this.opts.fieldWeights = Object.assign({}, DEFAULTS.fieldWeights, (options || {}).fieldWeights);
      this.products = products;
      this.fields = Object.keys(this.opts.fieldWeights);

      const categoryNames = {};
      (categories || []).forEach(c => { categoryNames[c.id] = c.name; });

      this.docs = [];            // per doc: { product, tf: {field: Map}, len: {field: n} }
      const plain = new Set();   // real words, used for typo/prefix matching
      this.df = new Map();       // term -> number of docs containing it (any field)
      this.avgLen = {};
      this.fields.forEach(f => { this.avgLen[f] = 0; });

      for (const p of products) {
        const texts = fieldTexts(p, categoryNames);
        const doc = { product: p, tf: {}, len: {} };
        const seen = new Set();
        for (const f of this.fields) {
          const toks = tokenize(texts[f]);
          toks.forEach(t => plain.add(t));
          // Index adjacent pairs glued together in the name so that
          // "airmax" finds "Air Max" and "air pods" finds "AirPods".
          if (f === 'name') {
            const n = toks.length;
            for (let i = 0; i < n - 1; i++) {
              const glued = stem(toks[i] + toks[i + 1]);
              toks.push(glued);
            }
          }
          const tf = new Map();
          toks.forEach(t => { tf.set(t, (tf.get(t) || 0) + 1); seen.add(t); });
          doc.tf[f] = tf;
          doc.len[f] = toks.length;
          this.avgLen[f] += toks.length;
        }
        seen.forEach(t => this.df.set(t, (this.df.get(t) || 0) + 1));
        this.docs.push(doc);
      }
      const n = Math.max(1, this.docs.length);
      this.fields.forEach(f => { this.avgLen[f] = this.avgLen[f] / n || 1; });
      // Glued pairs only exist to catch "airpods" vs "air pods", so they are
      // left out of typo/prefix matching ("pro tws" -> "protw" was hijacking
      // the prefix "prot").
      this.vocab = Array.from(plain);

      this.synonyms = new Map();
      if (this.opts.synonyms) {
        for (const group of SYNONYM_GROUPS) {
          const stems = group.map(stem);
          stems.forEach(s => this.synonyms.set(s, stems.filter(o => o !== s)));
        }
      }
    }

    idf(term) {
      const N = this.docs.length;
      const df = this.df.get(term) || 0;
      return Math.log(1 + (N - df + 0.5) / (df + 0.5));
    }

    // BM25F: length-normalise each field's tf, combine with field weights,
    // then apply a single saturation. (Robertson & Zaragoza, 2009)
    termScore(doc, term) {
      const { fieldWeights, fieldB, k1 } = this.opts;
      let tf = 0;
      for (const f of this.fields) {
        const raw = doc.tf[f].get(term);
        if (!raw) continue;
        const b = fieldB[f] || 0;
        const norm = 1 - b + b * (doc.len[f] / this.avgLen[f]);
        tf += fieldWeights[f] * raw / norm;
      }
      if (tf === 0) return 0;
      return this.idf(term) * (tf * (k1 + 1)) / (tf + k1);
    }

    // For one query token, list the index terms it may match and how much
    // we trust each one. Returns [] if nothing plausible exists.
    expand(token, isLast) {
      const out = [];
      if (this.df.has(token)) out.push({ term: token, w: 1, kind: 'exact' });

      if (this.opts.synonyms) {
        (this.synonyms.get(token) || []).forEach(s => {
          if (this.df.has(s)) out.push({ term: s, w: this.opts.synonymWeight, kind: 'synonym' });
        });
      }

      // Prefix matching is for the word still being typed ("sams" ->
      // "samsung"). A token that is the start of a real word is more likely
      // unfinished than misspelt, so this runs before typo correction.
      if (out.length === 0 && this.opts.prefix && isLast && token.length >= 2) {
        for (const v of this.vocab) {
          if (v !== token && v.startsWith(token)) out.push({ term: v, w: this.opts.prefixWeight, kind: 'prefix' });
        }
      }

      // Only reach for typo correction when the word is genuinely unknown -
      // otherwise "sneakers" (a synonym of shoes) gets "corrected" to "speaker".
      if (out.length === 0 && this.opts.fuzzy) {
        const max = maxTyposFor(token);
        if (max > 0) {
          const hits = [];
          for (const v of this.vocab) {
            if (v.length < 4) continue;
            const d = editDistance(token, v, max);
            if (d <= max) hits.push({ term: v, d });
          }
          hits.sort((a, b) => a.d - b.d || (this.df.get(b.term) - this.df.get(a.term)));
          const best = hits.length ? hits[0].d : 0;
          hits.filter(h => h.d === best).slice(0, 3).forEach(h => {
            out.push({ term: h.term, w: h.d === 1 ? 0.8 : 0.6, kind: 'typo' });
            // a corrected word should still pick up its synonyms
            (this.synonyms.get(h.term) || []).forEach(syn => {
              if (this.df.has(syn)) out.push({ term: syn, w: 0.8 * this.opts.synonymWeight, kind: 'synonym' });
            });
          });
        }
      }

      // Last resort for earlier words too: "logi mouse"
      if (out.length === 0 && this.opts.prefix && token.length >= 3) {
        for (const v of this.vocab) {
          if (v.startsWith(token)) out.push({ term: v, w: this.opts.prefixWeight, kind: 'prefix' });
        }
      }
      return out;
    }

    search(rawQuery, options) {
      const o = Object.assign({ category: 'all', limit: 50 }, options || {});
      let text = rawQuery;
      let price = { min: null, max: null };
      if (this.opts.priceIntent) {
        const parsed = parsePriceIntent(rawQuery);
        text = parsed.text;
        price = { min: parsed.min, max: parsed.max };
      }

      let tokens = tokenize(text);
      // glue adjacent query words too ("air pods" -> "airpod")
      const glued = [];
      for (let i = 0; i < tokens.length - 1; i++) {
        const g = stem(tokens[i] + tokens[i + 1]);
        if (this.df.has(g) && !this.df.has(tokens[i + 1])) {
          glued.push(i);
        }
      }
      glued.reverse().forEach(i => tokens.splice(i, 2, stem(tokens[i] + tokens[i + 1])));
      tokens = Array.from(new Set(tokens));

      const corrections = [];
      const groups = tokens.map((tok, i) => {
        const cands = this.expand(tok, i === tokens.length - 1);
        const typo = cands.find(c => c.kind === 'typo');
        if (typo && !cands.some(c => c.kind === 'exact')) corrections.push({ from: tok, to: typo.term });
        return { token: tok, cands };
      }).filter(g => g.cands.length);

      const inCategory = p => o.category === 'all' || p.category === o.category || p.sub === o.category;
      const inPrice = p => (price.min == null || p.price >= price.min) && (price.max == null || p.price <= price.max);

      const results = [];
      for (const doc of this.docs) {
        const p = doc.product;
        if (!inCategory(p) || !inPrice(p)) continue;

        let score = 0, matchedTokens = 0;
        const matchedTerms = [];
        for (const g of groups) {
          // best candidate per query token, so a word and its synonym
          // don't both count
          let best = 0, bestTerm = null;
          for (const c of g.cands) {
            const s = c.w * this.termScore(doc, c.term);
            if (s > best) { best = s; bestTerm = c.term; }
          }
          if (best > 0) { score += best; matchedTokens++; matchedTerms.push(bestTerm); }
        }

        if (tokens.length === 0) {
          // pure price/category query: rank by popularity instead
          if (price.min != null || price.max != null || o.category !== 'all') {
            results.push({ product: p, score: Math.log10(p.reviews + 10) * p.rating, matchedTerms });
          }
          continue;
        }
        if (score <= 0) continue;
        if (this.opts.coverage) score *= matchedTokens / tokens.length;
        results.push({ product: p, score, matchedTerms });
      }

      results.sort((a, b) => b.score - a.score || b.product.reviews - a.product.reviews);
      return {
        results: results.slice(0, o.limit),
        tokens,
        corrections,
        price,
      };
    }

    // Autocomplete: product names that match what's typed so far.
    suggest(raw, limit) {
      const res = this.search(raw, { limit: limit || 6 });
      return res.results.map(r => r.product.name);
    }
  }

  // The original search, kept as a baseline for the evaluation.
  function substringSearch(products, query) {
    const q = String(query).toLowerCase().trim();
    if (!q) return [];
    return products.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q));
  }

  const api = { SearchIndex, tokenize, stem, editDistance, parsePriceIntent, substringSearch, DEFAULTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ProductSearch = api;
})(typeof window !== 'undefined' ? window : globalThis);
