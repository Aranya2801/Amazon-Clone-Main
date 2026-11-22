#!/usr/bin/env node
// Offline evaluation for search and recommendations.
//   node eval/run-eval.js            -> prints markdown tables
//   node eval/run-eval.js --json     -> writes eval/results.json too
//
// Search: the original substring match vs. BM25F with each component
// added one at a time, on the hand-labelled queries in queries.json.
// Recs: relevance vs. diversity trade-off of the MMR lambda.

const fs = require('fs');
const path = require('path');
const { PRODUCTS, CATEGORIES } = require('../js/data.js');
const { SearchIndex, substringSearch } = require('../js/search.js');
const { Recommender, intraListDiversity } = require('../js/recommend.js');
const M = require('./metrics.js');

const { queries } = JSON.parse(fs.readFileSync(path.join(__dirname, 'queries.json'), 'utf8'));

// ---------------- search ----------------

const OFF = { synonyms: false, fuzzy: false, prefix: false, coverage: false, priceIntent: false };
const SYSTEMS = [
  ['Substring match (original)', null],
  ['BM25F', { ...OFF }],
  ['+ typo correction', { ...OFF, fuzzy: true }],
  ['+ synonyms', { ...OFF, fuzzy: true, synonyms: true }],
  ['+ prefix completion', { ...OFF, fuzzy: true, synonyms: true, prefix: true }],
  ['+ price intent', { ...OFF, fuzzy: true, synonyms: true, prefix: true, priceIntent: true }],
  ['+ coverage factor (full)', {}],
];

function runSystem(opts) {
  const index = opts ? new SearchIndex(PRODUCTS, CATEGORIES, opts) : null;
  const t0 = process.hrtime.bigint();
  const rows = queries.map(({ q, type, rel }) => {
    const ranked = index
      ? index.search(q).results.map(r => r.product.id)
      : substringSearch(PRODUCTS, q).map(p => p.id);
    return {
      q, type,
      ndcg: M.ndcgAt(ranked, rel, 5),
      mrr: M.reciprocalRank(ranked, rel),
      s1: M.successAt1(ranked, rel),
      recall: M.recallAt(ranked, rel, 10),
      noise: M.noiseAt(ranked, rel, 5),
      zero: ranked.length === 0 ? 1 : 0,
      top: ranked.slice(0, 3),
    };
  });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / queries.length;
  return { rows, ms };
}

function summarise(rows) {
  return {
    ndcg: M.mean(rows.map(r => r.ndcg)),
    mrr: M.mean(rows.map(r => r.mrr)),
    s1: M.mean(rows.map(r => r.s1)),
    recall: M.mean(rows.map(r => r.recall)),
    noise: M.mean(rows.map(r => r.noise)),
    zero: M.mean(rows.map(r => r.zero)),
  };
}

const f3 = x => x.toFixed(3);
const pct = x => (x * 100).toFixed(1) + '%';

const results = SYSTEMS.map(([name, opts]) => {
  const { rows, ms } = runSystem(opts);
  return { name, rows, ms, ...summarise(rows) };
});

const out = [];
out.push(`## Search (${queries.length} queries, ${PRODUCTS.length} products)\n`);
out.push('| System | nDCG@5 | MRR | Success@1 | Recall@10 | Zero-result rate | ms/query |');
out.push('|---|---|---|---|---|---|---|');
results.forEach(r => out.push(`| ${r.name} | ${f3(r.ndcg)} | ${f3(r.mrr)} | ${pct(r.s1)} | ${f3(r.recall)} | ${pct(r.zero)} | ${r.ms.toFixed(2)} |`));

const types = Array.from(new Set(queries.map(q => q.type)));
const base = results[0], full = results[results.length - 1];
out.push('\n### nDCG@5 by query type\n');
out.push('| Query type | n | Substring | Full engine |');
out.push('|---|---|---|---|');
types.forEach(t => {
  const b = base.rows.filter(r => r.type === t), f = full.rows.filter(r => r.type === t);
  out.push(`| ${t} | ${b.length} | ${f3(M.mean(b.map(r => r.ndcg)))} | ${f3(M.mean(f.map(r => r.ndcg)))} |`);
});

const misses = full.rows.filter(r => r.ndcg < 0.8);
out.push(`\n### Where the full engine still struggles (nDCG@5 < 0.8)\n`);
if (!misses.length) out.push('None.');
misses.forEach(r => {
  const q = queries.find(x => x.q === r.q);
  out.push(`- \`${r.q}\`: nDCG ${f3(r.ndcg)}, top-3 = [${r.top.join(', ')}], relevant = {${Object.entries(q.rel).map(([k, v]) => `${k}:${v}`).join(', ')}}`);
});

// ---------------- recommendations ----------------
// Protocol: for every product, pretend the user viewed only that product and
// take the top-5 "Recommended for you". We can't measure real clicks, so we
// report proxies: does the list contain something from the same
// sub-department (relevance), how different are the items from each other
// (intra-list diversity), and how many departments it spans (coverage).

const LAMBDAS = [1.0, 0.85, 0.7, 0.5];
const recRows = LAMBDAS.map(lambda => {
  const rec = new Recommender(PRODUCTS, { lambda });
  let hit = 0, eligible = 0;
  const ild = [], cov = [];
  PRODUCTS.forEach(p => {
    const top = rec.forUser([{ id: p.id, type: 'view', t: Date.now() }], 5).map(r => r.product);
    const peers = PRODUCTS.filter(o => o.id !== p.id && o.sub === p.sub);
    if (peers.length) {
      eligible++;
      if (top.some(o => o.id !== p.id && o.sub === p.sub)) hit++;
    }
    ild.push(intraListDiversity(rec, top.map(o => o.id)));
    cov.push(new Set(top.map(o => o.category)).size);
  });
  return { lambda, hit: hit / eligible, ild: M.mean(ild), cov: M.mean(cov) };
});

out.push(`\n## Recommendations (single-view profiles, top-5)\n`);
out.push('| MMR λ | Same sub-dept hit rate | Intra-list diversity | Departments covered |');
out.push('|---|---|---|---|');
recRows.forEach(r => out.push(`| ${r.lambda.toFixed(2)}${r.lambda === 0.7 ? ' (default)' : ''} | ${pct(r.hit)} | ${f3(r.ild)} | ${r.cov.toFixed(2)} |`));

// similar(): precision@3 of "same sub-department" for products that have >= 3 peers
const rec = new Recommender(PRODUCTS);
const simRows = PRODUCTS.filter(p => PRODUCTS.filter(o => o.id !== p.id && o.sub === p.sub).length >= 3).map(p => {
  const top = rec.similar(p.id, 3);
  return top.filter(o => o.sub === p.sub).length / 3;
});
out.push(`\n"Similar items" precision@3 (same sub-department, products with ≥3 peers, n=${simRows.length}): **${pct(M.mean(simRows))}**`);

console.log(out.join('\n'));

if (process.argv.includes('--json')) {
  const json = {
    generatedAt: new Date().toISOString(),
    search: results.map(({ rows, ...rest }) => ({ ...rest, perQuery: rows })),
    recommendations: recRows,
  };
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(json, null, 2));
  fs.writeFileSync(path.join(__dirname, 'RESULTS.md'), `<!-- generated by node eval/run-eval.js --json -->\n# Evaluation results\n\n${out.join('\n')}\n`);
}
