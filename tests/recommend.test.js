const test = require('node:test');
const assert = require('node:assert/strict');
const { PRODUCTS, getProduct } = require('../js/data.js');
const { Recommender, bayesianRating, intraListDiversity } = require('../js/recommend.js');

const rec = new Recommender(PRODUCTS);
const DAY = 86400000;

test('bayesianRating pulls low-review items towards the mean', () => {
  const few = { rating: 5.0, reviews: 3 };
  const many = { rating: 4.7, reviews: 20000 };
  assert.ok(bayesianRating(many, 4.5, 5000) > bayesianRating(few, 4.5, 5000));
});

test('similarity is symmetric and highest within a sub-department', () => {
  assert.equal(rec.sim(3, 5), rec.sim(5, 3));
  assert.ok(rec.sim(3, 5) > rec.sim(3, 15)); // headphones vs headphones > headphones vs book
});

test('similar() never returns the item itself', () => {
  PRODUCTS.forEach(p => {
    assert.ok(!rec.similar(p.id, 4).some(s => s.id === p.id));
  });
});

test('similar items for headphones are audio products', () => {
  const subs = rec.similar(3, 3).map(p => p.sub);
  assert.deepEqual(subs, ['audio', 'audio', 'audio']);
});

test('cold start falls back to popularity', () => {
  const list = rec.forUser([], 5);
  assert.equal(list.length, 5);
  assert.ok(list.every(r => r.because === null));
});

test('carted items are excluded from recommendations', () => {
  const list = rec.forUser([{ id: 3, type: 'cart', t: Date.now() }], 8);
  assert.ok(!list.some(r => r.product.id === 3));
});

test('recent activity outweighs old activity', () => {
  const now = Date.now();
  const events = [
    { id: 14, type: 'view', t: now - 30 * DAY },   // protein, a month ago
    { id: 2, type: 'view', t: now },               // phone, just now
  ];
  const top = rec.forUser(events, 3, { now }).map(r => r.product);
  assert.equal(getProduct(top[0].id).category, 'electronics');
});

test('MMR increases diversity', () => {
  const events = [{ id: 3, type: 'view', t: Date.now() }];
  const plain = new Recommender(PRODUCTS, { lambda: 1 }).forUser(events, 5).map(r => r.product.id);
  const mmr = new Recommender(PRODUCTS, { lambda: 0.5 }).forUser(events, 5).map(r => r.product.id);
  assert.ok(intraListDiversity(rec, mmr) > intraListDiversity(rec, plain));
});

test('explanations point at something the user actually interacted with', () => {
  const list = rec.forUser([{ id: 3, type: 'view', t: Date.now() }], 8);
  list.filter(r => r.because).forEach(r => assert.equal(r.because.id, 3));
  assert.ok(list.some(r => r.because));
});
