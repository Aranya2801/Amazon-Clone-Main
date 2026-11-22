// Standard IR metrics. `ranked` = array of product ids in ranked order,
// `rel` = { id: grade } where grade 2 = target, 1 = acceptable.

function dcg(gains) {
  return gains.reduce((s, g, i) => s + (Math.pow(2, g) - 1) / Math.log2(i + 2), 0);
}

function ndcgAt(ranked, rel, k) {
  const gains = ranked.slice(0, k).map(id => rel[id] || 0);
  const ideal = Object.values(rel).sort((a, b) => b - a).slice(0, k);
  const idcg = dcg(ideal);
  return idcg === 0 ? 0 : dcg(gains) / idcg;
}

function reciprocalRank(ranked, rel) {
  const i = ranked.findIndex(id => (rel[id] || 0) > 0);
  return i < 0 ? 0 : 1 / (i + 1);
}

// top result is a grade-2 item
function successAt1(ranked, rel) {
  return ranked.length && rel[ranked[0]] === 2 ? 1 : 0;
}

function recallAt(ranked, rel, k) {
  const relevant = Object.keys(rel).filter(id => rel[id] > 0);
  if (!relevant.length) return 0;
  const top = new Set(ranked.slice(0, k).map(String));
  return relevant.filter(id => top.has(id)).length / relevant.length;
}

// fraction of the top-k that is not relevant at all
function noiseAt(ranked, rel, k) {
  const top = ranked.slice(0, k);
  if (!top.length) return 0;
  return top.filter(id => !rel[id]).length / top.length;
}

function mean(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

module.exports = { ndcgAt, reciprocalRank, successAt1, recallAt, noiseAt, mean };
