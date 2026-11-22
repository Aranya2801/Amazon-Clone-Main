// localStorage wrapper. A corrupted key or Safari private mode throwing on
// setItem used to crash the whole page at load (bare JSON.parse at the top
// of cart.js / auth.js), so every read goes through here now.
const Store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('Could not save', key, e);
    }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  },
};

// Interaction log for the recommender. Capped so it can't grow forever.
const Activity = {
  KEY: 'amazon_events',
  MAX: 200,
  log(type, id) {
    const events = Store.get(this.KEY, []);
    events.push({ type, id: Number(id), t: Date.now() });
    Store.set(this.KEY, events.slice(-this.MAX));
  },
  all() {
    return Store.get(this.KEY, []);
  },
};

// Anything that ends up in innerHTML and came from the user (search box,
// name on the register form) must go through this. Before, searching for
// <img src=x onerror=alert(1)> executed the script.
function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(n) {
  return Math.round(n).toLocaleString('en-IN');
}
