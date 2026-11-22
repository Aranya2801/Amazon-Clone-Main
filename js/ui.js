// Shared UI bits used on every page: theme, toasts, wishlist, product
// cards, the product modal and click handling for all of those.
//
// Cards used to carry inline onclick="..." strings with product data baked
// in, which broke on any name containing an apostrophe (Levi's). Now cards
// only carry data-id / data-action and one delegated listener handles them.

// Resolve asset paths from both / and /pages/
const ROOT = document.currentScript && document.currentScript.src.includes('/js/')
  ? document.currentScript.src.split('/js/')[0] + '/'
  : '';

// ---------- theme ----------
(function initTheme() {
  const saved = Store.get('amazon_theme', null)
    || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', saved);
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('darkModeBtn');
    const icon = document.getElementById('darkModeIcon');
    const sync = t => { if (icon) icon.className = t === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon'; };
    sync(saved);
    btn?.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      Store.set('amazon_theme', next);
      sync(next);
    });
  });
})();

// ---------- toast ----------
// `message` may contain HTML, so callers must esc() anything user-supplied.
function showToast(type, icon, message, duration = 3500) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.setAttribute('role', 'status');
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span>${message}</span>`;
  const close = document.createElement('button');
  close.className = 'toast-dismiss';
  close.setAttribute('aria-label', 'Dismiss');
  close.textContent = '✕';
  close.onclick = () => toast.remove();
  toast.appendChild(close);
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ---------- wishlist (stores ids only) ----------
const Wishlist = (() => {
  let ids = Store.get('amazon_wishlist', [])
    .map(x => Number(typeof x === 'object' ? x.id : x))
    .filter((id, i, arr) => getProduct(id) && arr.indexOf(id) === i);

  function toggle(id) {
    id = Number(id);
    const had = ids.includes(id);
    ids = had ? ids.filter(x => x !== id) : [...ids, id];
    Store.set('amazon_wishlist', ids);
    if (!had) Activity.log('wishlist', id);
    showToast(had ? 'info' : 'success',
      `<i class="fa-${had ? 'regular' : 'solid'} fa-heart"></i>`,
      had ? 'Removed from wishlist' : 'Added to wishlist');
    updateCount();
    syncButtons(id);
    return !had;
  }

  function syncButtons(id) {
    const on = ids.includes(id);
    document.querySelectorAll(`[data-action="wishlist"][data-id="${id}"]`).forEach(btn => {
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on);
      const icon = btn.querySelector('i');
      if (icon) icon.className = `fa-${on ? 'solid' : 'regular'} fa-heart`;
      const label = btn.querySelector('.label');
      if (label) label.textContent = on ? 'In Wishlist' : 'Add to Wishlist';
    });
  }

  function updateCount() {
    const el = document.getElementById('wishlistCount');
    const fab = document.getElementById('floatingWishlist');
    if (el) el.textContent = ids.length;
    if (fab) fab.hidden = ids.length === 0;
  }

  document.addEventListener('DOMContentLoaded', updateCount);
  return { toggle, has: id => ids.includes(Number(id)), products: () => ids.map(getProduct) };
})();

// ---------- rendering helpers ----------
function renderStars(rating) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5 ? 1 : 0;
  return `<span class="stars" aria-label="${rating} out of 5 stars">` +
    '<i class="fa-solid fa-star"></i>'.repeat(full) +
    (half ? '<i class="fa-solid fa-star-half-stroke"></i>' : '') +
    '<i class="fa-regular fa-star"></i>'.repeat(5 - full - half) + '</span>';
}

// Wrap matched query terms in <mark>. `terms` are index terms (stemmed),
// so match on word prefixes rather than exact words.
function highlight(text, terms) {
  const safe = esc(text);
  if (!terms || !terms.length) return safe;
  const pattern = terms
    .filter(t => t.length > 1)
    .map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  if (!pattern) return safe;
  return safe.replace(new RegExp(`\\b(${pattern})`, 'gi'), '<mark>$1</mark>');
}

const BADGES = { deal: ['badge-deal', 'Deal'], new: ['badge-new', 'New'], top: ['badge-top', '#1 Best Seller'] };

function buildProductCard(p, opts = {}) {
  const wished = Wishlist.has(p.id);
  const badge = BADGES[p.badge];
  const lowStock = /only/i.test(p.stock);
  return `
    <article class="product-card" data-id="${p.id}" data-action="open" tabindex="0" aria-label="${esc(p.name)}">
      <div class="product-card-img-wrap">
        ${badge ? `<span class="product-card-badge ${badge[0]}">${badge[1]}</span>` : ''}
        <img src="${p.img}" alt="" class="product-card-img" loading="lazy" />
        <button class="product-wishlist-btn ${wished ? 'active' : ''}" data-action="wishlist" data-id="${p.id}"
                aria-label="Add to wishlist" aria-pressed="${wished}">
          <i class="fa-${wished ? 'solid' : 'regular'} fa-heart"></i>
        </button>
      </div>
      <div class="product-card-body">
        <div class="product-brand">${esc(p.brand)}</div>
        <div class="product-name">${opts.terms ? highlight(p.name, opts.terms) : esc(p.name)}</div>
        <div class="product-rating">${renderStars(p.rating)}<span class="stars-count">${p.reviews.toLocaleString('en-IN')}</span></div>
        ${opts.because ? `<div class="rec-reason">Because you looked at ${esc(opts.because.brand)} ${esc(opts.because.name.split(' ').slice(1, 3).join(' '))}</div>` : ''}
        <div class="product-card-footer">
          <div class="price-block">
            <span class="price-current"><span class="price-symbol">₹</span>${formatPrice(p.price)}</span>
            ${p.originalPrice > p.price ? `<span class="price-original">₹${formatPrice(p.originalPrice)}</span>` : ''}
            ${p.discount ? `<span class="price-discount">(${p.discount}% off)</span>` : ''}
          </div>
          ${p.prime ? '<div class="prime-tag"></div>' : ''}
          ${lowStock ? `<div class="stock-tag">${esc(p.stock)}</div>` : ''}
          <div class="delivery-tag"><i class="fa-solid fa-truck-fast"></i> ${esc(p.delivery || 'FREE delivery')}</div>
          <button class="add-to-cart-btn" data-action="add-to-cart" data-id="${p.id}">Add to Cart</button>
        </div>
      </div>
    </article>`;
}

function buildDealCard(deal) {
  const p = getProduct(deal.productId);
  if (!p) return '';
  return `
    <article class="deal-card" data-id="${p.id}" data-action="open" tabindex="0" aria-label="${esc(p.name)}">
      <div class="deal-discount-badge">${p.discount}% off</div>
      <img src="${p.img}" alt="" class="deal-card-img" loading="lazy" />
      <div class="deal-card-body">
        <div class="deal-card-brand">${esc(p.brand)}</div>
        <div class="deal-card-name">${esc(p.name)}</div>
        <div class="deal-card-prices">
          <span class="deal-card-price">₹${formatPrice(p.price)}</span>
          <span class="deal-card-mrp">₹${formatPrice(p.originalPrice)}</span>
        </div>
        <div class="deal-progress-wrap">
          <div class="deal-progress-label">${deal.claimed}% claimed</div>
          <div class="deal-progress-bar"><div class="deal-progress-fill" style="width:${deal.claimed}%"></div></div>
        </div>
        <button class="add-to-cart-btn" data-action="add-to-cart" data-id="${p.id}">Add to Cart</button>
      </div>
    </article>`;
}

// ---------- recommender (shared instance) ----------
let _recs = null;
function getRecommender() {
  if (!_recs && window.ProductRecs) _recs = new ProductRecs.Recommender(PRODUCTS);
  return _recs;
}

// ---------- product modal ----------
let lastFocused = null;

function openProductModal(id) {
  const p = getProduct(id);
  const modal = document.getElementById('productModal');
  if (!p) return;
  if (!modal) {
    // sub-pages don't have the modal - open it on the homepage instead
    window.location.href = ROOT + 'index.html#product-' + p.id;
    return;
  }

  Activity.log('view', p.id);
  const recent = Store.get('amazon_recent', []).filter(x => x !== p.id);
  Store.set('amazon_recent', [p.id, ...recent].slice(0, 8));

  const similar = getRecommender() ? getRecommender().similar(p.id, 4) : [];
  const content = document.getElementById('productModalContent');
  const wished = Wishlist.has(p.id);

  content.innerHTML = `
    <div class="modal-img-section">
      <img src="${p.img}" alt="${esc(p.name)}" class="modal-main-img" />
    </div>
    <div class="modal-info">
      <div class="modal-brand">${esc(p.brand)}</div>
      <h2 class="modal-title" id="productModalTitle">${esc(p.name)}</h2>
      <div class="modal-rating">${renderStars(p.rating)}<span class="stars-count">${p.reviews.toLocaleString('en-IN')} ratings</span></div>
      <div class="modal-price-block">
        <span class="modal-price">₹${formatPrice(p.price)}</span>
        ${p.originalPrice > p.price ? `
          <div class="modal-price-orig">M.R.P.: ₹${formatPrice(p.originalPrice)}</div>
          <div class="modal-price-saving">You save: ₹${formatPrice(p.originalPrice - p.price)} (${p.discount}%)</div>` : ''}
      </div>
      <div class="modal-delivery"><i class="fa-solid fa-truck-fast"></i> ${esc(p.delivery || 'FREE delivery')}</div>
      <div class="modal-stock ${/only/i.test(p.stock) ? 'low' : ''}">${esc(p.stock)}</div>
      ${p.prime ? '<div class="prime-tag"></div>' : ''}
      <ul class="modal-features">
        ${(p.features || []).map(f => `<li class="modal-feature"><i class="fa-solid fa-circle-check"></i>${esc(f)}</li>`).join('')}
      </ul>
      <button class="btn-primary modal-add-btn" data-action="add-to-cart" data-id="${p.id}" data-close="1">
        <i class="fa-solid fa-cart-shopping"></i> Add to Cart
      </button>
      <button class="btn-buy-now" data-action="buy-now" data-id="${p.id}">Buy Now</button>
      <button class="modal-wishlist-btn ${wished ? 'active' : ''}" data-action="wishlist" data-id="${p.id}" aria-pressed="${wished}">
        <i class="fa-${wished ? 'solid' : 'regular'} fa-heart"></i> <span class="label">${wished ? 'In Wishlist' : 'Add to Wishlist'}</span>
      </button>
    </div>
    ${similar.length ? `
    <div class="modal-similar">
      <h3>Similar items</h3>
      <div class="modal-similar-row">
        ${similar.map(s => `
          <button class="similar-item" data-action="open" data-id="${s.id}">
            <img src="${s.img}" alt="" loading="lazy" />
            <span class="similar-name">${esc(s.name)}</span>
            <span class="similar-price">₹${formatPrice(s.price)}</span>
          </button>`).join('')}
      </div>
    </div>` : ''}
  `;

  if (modal.hidden) lastFocused = document.activeElement;
  modal.hidden = false;
  document.getElementById('productModalOverlay').hidden = false;
  document.body.style.overflow = 'hidden';
  modal.scrollTop = 0;
  document.getElementById('productModalClose').focus();
  document.dispatchEvent(new CustomEvent('product:viewed', { detail: p.id }));
}

function closeProductModal() {
  const modal = document.getElementById('productModal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.getElementById('productModalOverlay').hidden = true;
  document.body.style.overflow = '';
  if (lastFocused) lastFocused.focus();
  document.dispatchEvent(new CustomEvent('overlay:closed'));
}

// ---------- one listener for every card/button ----------
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || el.closest('#cartItems')) return;
  const id = Number(el.dataset.id);
  switch (el.dataset.action) {
    case 'open':
      openProductModal(id);
      break;
    case 'add-to-cart':
      e.stopPropagation();
      Cart.add(id);
      el.classList.add('added');
      setTimeout(() => el.classList.remove('added'), 1200);
      if (el.dataset.close) closeProductModal();
      break;
    case 'buy-now':
      Cart.add(id);
      window.location.href = ROOT + 'pages/cart.html';
      break;
    case 'wishlist':
      e.stopPropagation();
      Wishlist.toggle(id);
      break;
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('article[data-action="open"]')) {
    openProductModal(Number(e.target.dataset.id));
  }
});

// Broken remote images get a neutral placeholder instead of the alt-text box.
const PLACEHOLDER_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">' +
  '<rect width="400" height="400" fill="#f3f3f3"/>' +
  '<path d="M150 250l40-50 30 35 25-30 55 45z" fill="#d5d9d9"/><circle cx="170" cy="170" r="18" fill="#d5d9d9"/></svg>');
document.addEventListener('error', e => {
  const img = e.target;
  if (img.tagName !== 'IMG' || img.dataset.fallback) return;
  img.dataset.fallback = '1';
  img.src = PLACEHOLDER_IMG;
}, true);

// ---------- misc ----------
function initScrollReveal() {
  const els = document.querySelectorAll('.reveal:not(.visible)');
  if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('visible')); return; }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('visible'); observer.unobserve(en.target); }
    });
  }, { threshold: 0.1 });
  els.forEach(el => observer.observe(el));
}

function msUntilMidnight() {
  const end = new Date();
  end.setHours(24, 0, 0, 0);
  return end - Date.now();
}

function splitHMS(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = n => String(n).padStart(2, '0');
  return [pad(Math.floor(s / 3600)), pad(Math.floor(s / 60) % 60), pad(s % 60)];
}
