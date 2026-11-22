const test = require('node:test');
const assert = require('node:assert/strict');
const { PRODUCTS, CATEGORIES } = require('../js/data.js');
const { SearchIndex, tokenize, stem, editDistance, parsePriceIntent } = require('../js/search.js');

const index = new SearchIndex(PRODUCTS, CATEGORIES);
const topId = q => (index.search(q).results[0] || {}).product?.id;
const ids = q => index.search(q).results.map(r => r.product.id);

test('tokenize lowercases, strips apostrophes and stopwords', () => {
  assert.deepEqual(tokenize("Levi's Jeans for Men"), ['levis', 'jean', 'men']);
  assert.deepEqual(tokenize('WH-1000XM5'), ['wh', '1000xm5']);
});

test('stem only removes plurals', () => {
  assert.equal(stem('headphones'), 'headphone');
  assert.equal(stem('glasses'), 'glass');
  assert.equal(stem('running'), 'running');
  assert.equal(stem('bus'), 'bus');
});

test('editDistance handles transpositions as one edit', () => {
  assert.equal(editDistance('protien', 'protein', 2), 1);
  assert.equal(editDistance('samsng', 'samsung', 2), 1);
  assert.equal(editDistance('apple', 'zebra', 2), 3); // early exit returns max + 1
});

test('parsePriceIntent understands common phrasings', () => {
  assert.deepEqual(parsePriceIntent('phone under 20000'), { text: 'phone', min: null, max: 20000 });
  assert.deepEqual(parsePriceIntent('speaker below 5k'), { text: 'speaker', min: null, max: 5000 });
  assert.deepEqual(parsePriceIntent('shoes above ₹2,500'), { text: 'shoes', min: 2500, max: null });
  const r = parsePriceIntent('headphones between 1000 and 3000');
  assert.equal(r.min, 1000);
  assert.equal(r.max, 3000);
});

test('exact brand query ranks that brand first', () => {
  assert.equal(topId('dyson'), 10);
  assert.equal(topId('jbl'), 22);
});

test('typos are corrected and reported', () => {
  const res = index.search('macbok');
  assert.equal(res.results[0].product.id, 4);
  assert.deepEqual(res.corrections, [{ from: 'macbok', to: 'macbook' }]);
});

test('synonyms are not treated as typos', () => {
  const res = index.search('sneakers');
  assert.equal(res.results[0].product.id, 8);
  assert.equal(res.corrections.length, 0);
});

test('price intent filters results', () => {
  const results = index.search('headphones under 3000').results;
  assert.ok(results.length > 0);
  assert.ok(results.every(r => r.product.price <= 3000));
});

test('category filter restricts results, including sub-departments', () => {
  assert.ok(ids('apple').length >= 2);
  assert.deepEqual(index.search('apple', { category: 'computers' }).results.map(r => r.product.id), [4]);
});

test('prefix completion works for the word being typed', () => {
  assert.equal(topId('sams'), 2);
  assert.equal(topId('prot'), 14);
});

test('split and joined spellings both match', () => {
  assert.equal(topId('air pods'), 1);
  assert.equal(topId('airmax'), 8);
});

test('gibberish returns nothing', () => {
  assert.equal(ids('qwxzv').length, 0);
});

test('search input is treated as text, not markup', () => {
  // the engine should simply not match; escaping happens in the UI layer
  assert.doesNotThrow(() => index.search('<img src=x onerror=alert(1)>'));
});
