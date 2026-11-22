// Cart, saved-for-later, promo codes and checkout.
//
// The cart only stores { id, qty } and looks products up in the catalogue
// when rendering. It used to store whole product objects, which meant a
// price change in data.js never reached existing carts.

const PROMO_CODES = {
  ARANYA10: { pct: 10, maxOff: 1000, minOrder: 0 },
  SAVE20:   { pct: 20, maxOff: 2500, minOrder: 2000 },
  PRIME50:  { pct: 50, maxOff: 500,  minOrder: 999 },
};
const FREE_DELIVERY_ABOVE = 499;
const DELIVERY_FEE = 40;
const MAX_QTY = 10;

// Pure so it can be unit tested. lines = [{ price, originalPrice, qty }]
function priceCart(lines, promoCode) {
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const mrp = lines.reduce((s, l) => s + (l.originalPrice || l.price) * l.qty, 0);

  let discount = 0, promoError = null;
  const code = promoCode ? String(promoCode).trim().toUpperCase() : null;
  if (code) {
    const rule = PROMO_CODES[code];
    if (!rule) promoError = 'Invalid promo code';
    else if (subtotal < rule.minOrder) promoError = `${code} needs a minimum order of ₹${rule.minOrder.toLocaleString('en-IN')}`;
    else discount = Math.min(Math.round(subtotal * rule.pct / 100), rule.maxOff);
  }

  const afterDiscount = subtotal - discount;
  const delivery = count === 0 || afterDiscount >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  return {
    count,
    subtotal,
    mrp,
    savings: mrp - subtotal + discount,
    promo: code ? { code, discount, error: promoError } : null,
    delivery,
    total: afterDiscount + delivery,
  };
}

const Cart = (() => {
  if (typeof document === 'undefined') return null;   // Node (tests) only need priceCart

  // migrate the old format ([{...product, qty}]) transparently
  let lines = Store.get('amazon_cart', [])
    .filter(l => l && getProduct(l.id))
    .map(l => ({ id: Number(l.id), qty: Math.min(Math.max(1, l.qty | 0), MAX_QTY) }));
  let saved = Store.get('amazon_saved', [])
    .map(x => Number(typeof x === 'object' ? x.id : x))
    .filter((id, i, arr) => getProduct(id) && arr.indexOf(id) === i);
  let promo = Store.get('amazon_promo', null);
  const listeners = [];

  function persist() {
    Store.set('amazon_cart', lines);
    Store.set('amazon_saved', saved);
    Store.set('amazon_promo', promo);
    updateCount();
    render();
    listeners.forEach(fn => fn());
  }

  function hydrated() {
    return lines.map(l => ({ ...getProduct(l.id), qty: l.qty }));
  }

  // If the cart drops under a promo's minimum, the code stays saved but
  // summary().promo.error explains why it isn't applied.
  function summary() {
    return priceCart(hydrated(), promo);
  }

  function add(id, qty = 1) {
    id = Number(id);
    const product = getProduct(id);
    if (!product) return;
    const line = lines.find(l => l.id === id);
    if (line) {
      if (line.qty >= MAX_QTY) {
        showToast('info', '<i class="fa-solid fa-circle-info"></i>', `Max ${MAX_QTY} per customer`);
        return;
      }
      line.qty = Math.min(line.qty + qty, MAX_QTY);
    } else {
      lines.push({ id, qty });
    }
    saved = saved.filter(s => s !== id);
    if (typeof Activity !== 'undefined') Activity.log('cart', id);
    persist();
    const short = product.name.length > 40 ? product.name.slice(0, 40) + '…' : product.name;
    showToast('success', '<i class="fa-solid fa-check"></i>', `Added to cart: ${esc(short)}`);
    bumpCartIcon();
  }

  function remove(id) {
    lines = lines.filter(l => l.id !== Number(id));
    persist();
  }

  function updateQty(id, delta) {
    const line = lines.find(l => l.id === Number(id));
    if (!line) return;
    const next = line.qty + delta;
    if (next < 1) { remove(id); return; }
    line.qty = Math.min(next, MAX_QTY);
    persist();
  }

  function saveForLater(id) {
    id = Number(id);
    if (!saved.includes(id)) saved.push(id);
    lines = lines.filter(l => l.id !== id);
    persist();
  }

  function moveToCart(id) {
    id = Number(id);
    saved = saved.filter(s => s !== id);
    if (!lines.some(l => l.id === id)) lines.push({ id, qty: 1 });
    persist();
  }

  function unsave(id) {
    saved = saved.filter(s => s !== Number(id));
    persist();
  }

  function applyPromo(code) {
    const s = priceCart(hydrated(), code);
    if (!s.promo || s.promo.error) return { ok: false, message: s.promo ? s.promo.error : 'Enter a code' };
    promo = s.promo.code;
    persist();
    return { ok: true, message: `${promo} applied - you save ₹${formatPrice(s.promo.discount)}` };
  }

  function clearPromo() { promo = null; persist(); }

  // Creates an order in localStorage. Returns the order, or null if the cart is empty.
  function checkout(user) {
    if (!lines.length) return null;
    const s = summary();
    const now = new Date();
    const order = {
      id: `IN-${String(now.getTime()).slice(-7)}-${Math.floor(1000000 + Math.random() * 8999999)}`,
      placedAt: now.toISOString(),
      email: user ? user.email : null,
      items: lines.map(l => ({ id: l.id, qty: l.qty, price: getProduct(l.id).price })),
      subtotal: s.subtotal,
      discount: s.promo && !s.promo.error ? s.promo.discount : 0,
      promo: s.promo && !s.promo.error ? s.promo.code : null,
      delivery: s.delivery,
      total: s.total,
      status: 'processing',
    };
    const orders = Store.get('amazon_orders', []);
    orders.unshift(order);
    Store.set('amazon_orders', orders);
    if (typeof Activity !== 'undefined') order.items.forEach(i => Activity.log('purchase', i.id));
    lines = [];
    promo = null;
    persist();
    return order;
  }

  function updateCount() {
    const count = lines.reduce((s, l) => s + l.qty, 0);
    document.querySelectorAll('#cartCount, #cartItemCount').forEach(el => { el.textContent = count; });
  }

  function bumpCartIcon() {
    const el = document.getElementById('cartCount');
    if (!el) return;
    el.classList.remove('pulse');
    void el.offsetWidth;   // restart the animation
    el.classList.add('pulse');
  }

  // Sidebar (homepage only)
  function render() {
    const itemsEl = document.getElementById('cartItems');
    if (!itemsEl) return;
    const emptyEl = document.getElementById('cartEmpty');
    const footer = document.getElementById('cartFooter');
    const s = summary();

    emptyEl.hidden = lines.length > 0;
    footer.hidden = lines.length === 0;
    document.getElementById('cartTotalPrice').textContent = formatPrice(s.subtotal);
    document.getElementById('cartSubtotalCount').textContent = s.count;

    itemsEl.innerHTML = hydrated().map(item => `
      <div class="cart-item" data-id="${item.id}">
        <img src="${item.img}" alt="" class="cart-item-img" loading="lazy" />
        <div class="cart-item-info">
          <div class="cart-item-name">${esc(item.name)}</div>
          ${item.prime ? '<div class="prime-tag"></div>' : ''}
          <div class="cart-item-price">₹${formatPrice(item.price * item.qty)}</div>
          <div class="cart-item-delivery">${esc(item.delivery || 'FREE delivery')}</div>
          <div class="cart-item-controls">
            <button class="qty-btn" data-action="qty-dec" data-id="${item.id}" aria-label="Decrease quantity">
              ${item.qty === 1 ? '<i class="fa-regular fa-trash-can"></i>' : '−'}
            </button>
            <span class="qty-display">${item.qty}</span>
            <button class="qty-btn" data-action="qty-inc" data-id="${item.id}" aria-label="Increase quantity" ${item.qty >= MAX_QTY ? 'disabled' : ''}>+</button>
            <button class="cart-item-remove" data-action="remove" data-id="${item.id}">Remove</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  function open() {
    const sidebar = document.getElementById('cartSidebar');
    if (!sidebar) { window.location.href = 'pages/cart.html'; return; }
    sidebar.hidden = false;
    document.getElementById('cartOverlay').hidden = false;
    document.body.style.overflow = 'hidden';
    render();
    document.getElementById('cartClose')?.focus();
  }

  function close() {
    const sidebar = document.getElementById('cartSidebar');
    if (!sidebar || sidebar.hidden) return;
    sidebar.hidden = true;
    document.getElementById('cartOverlay').hidden = true;
    document.body.style.overflow = '';
    document.dispatchEvent(new CustomEvent('overlay:closed'));
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('#cartItems [data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.action === 'qty-inc') updateQty(id, 1);
    else if (btn.dataset.action === 'qty-dec') updateQty(id, -1);
    else if (btn.dataset.action === 'remove') remove(id);
  });

  // keep tabs in sync
  window.addEventListener('storage', e => {
    if (e.key !== 'amazon_cart' && e.key !== 'amazon_saved') return;
    lines = Store.get('amazon_cart', []);
    saved = Store.get('amazon_saved', []);
    updateCount(); render(); listeners.forEach(fn => fn());
  });

  updateCount();
  render();

  return {
    add, remove, updateQty, saveForLater, moveToCart, unsave, applyPromo, clearPromo, checkout,
    open, close, summary,
    lines: hydrated,
    saved: () => saved.map(getProduct),
    promo: () => promo,
    onChange: fn => listeners.push(fn),
  };
})();

if (typeof module !== 'undefined') module.exports = { priceCart, PROMO_CODES, FREE_DELIVERY_ABOVE, DELIVERY_FEE };
