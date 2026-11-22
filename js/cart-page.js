// pages/cart.html - full cart view. All the state lives in Cart (cart.js);
// this file only renders it.

document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const recs = getRecommender();

  function renderItems() {
    const lines = Cart.lines();
    const container = $('cartPageItems');
    const count = lines.reduce((s, l) => s + l.qty, 0);
    $('cartItemLabel').textContent = `${count} item${count === 1 ? '' : 's'}`;

    if (!lines.length) {
      container.innerHTML = `
        <div class="cart-empty-page">
          <i class="fa-solid fa-cart-shopping"></i>
          <h2>Your cart is empty</h2>
          <p>Shop today's deals or browse the categories to find something you'll love.</p>
          <a href="../index.html" class="btn-primary">Continue Shopping</a>
        </div>`;
      return;
    }

    container.innerHTML = lines.map(item => `
      <div class="cart-page-item">
        <img src="${item.img}" alt="" class="cart-page-img" loading="lazy" />
        <div class="cart-page-info">
          <div class="cart-page-brand">${esc(item.brand)}</div>
          <button class="cart-page-name" data-action="open" data-id="${item.id}">${esc(item.name)}</button>
          ${item.prime ? '<div class="prime-tag"></div>' : ''}
          <div class="cart-page-delivery"><i class="fa-solid fa-truck-fast"></i> ${esc(item.delivery || 'FREE delivery')}</div>
          <div style="font-size:12px;font-weight:600;color:${/only/i.test(item.stock) ? '#CC0C39' : '#007600'}">${esc(item.stock)}</div>
          <div class="cart-page-actions">
            <div class="qty-selector">
              <button data-cart="dec" data-id="${item.id}" aria-label="Decrease quantity">${item.qty === 1 ? '<i class="fa-regular fa-trash-can"></i>' : '−'}</button>
              <span aria-live="polite">${item.qty}</span>
              <button data-cart="inc" data-id="${item.id}" aria-label="Increase quantity" ${item.qty >= 10 ? 'disabled' : ''}>+</button>
            </div>
            <span class="cart-action-divider">|</span>
            <button class="cart-action-btn" data-cart="delete" data-id="${item.id}">Delete</button>
            <span class="cart-action-divider">|</span>
            <button class="cart-action-btn" data-cart="save" data-id="${item.id}">Save for later</button>
          </div>
        </div>
        <div class="cart-page-price">
          <div class="price-main">₹${formatPrice(item.price * item.qty)}</div>
          ${item.qty > 1 ? `<div class="price-each">₹${formatPrice(item.price)} each</div>` : ''}
          ${item.discount ? `<div class="cart-saved-badge">${item.discount}% off</div>` : ''}
        </div>
      </div>`).join('');
  }

  function renderSummary() {
    const s = Cart.summary();
    const promoOk = s.promo && !s.promo.error;
    $('summaryCount').textContent = s.count;
    $('summaryMrp').textContent = formatPrice(s.mrp);
    $('summaryProductSavings').textContent = formatPrice(s.mrp - s.subtotal);
    $('summaryPromoRow').hidden = !promoOk;
    if (promoOk) {
      $('summaryPromoCode').textContent = s.promo.code;
      $('summaryPromo').textContent = formatPrice(s.promo.discount);
    }
    $('summaryDelivery').textContent = s.delivery ? `₹${s.delivery}` : 'FREE';
    $('summaryTotal').textContent = formatPrice(s.total);

    const hint = $('deliveryHint');
    if (!s.count) hint.textContent = '';
    else if (s.delivery) {
      hint.className = 'delivery-hint';
      hint.textContent = `Add ₹${formatPrice(FREE_DELIVERY_ABOVE - (s.subtotal - (promoOk ? s.promo.discount : 0)))} more for FREE delivery.`;
    } else {
      hint.className = 'delivery-hint ok';
      hint.textContent = 'Your order qualifies for FREE delivery.';
    }

    $('promoApplied').hidden = !s.promo;
    $('promoForm').hidden = !!s.promo;
    if (s.promo) {
      $('promoAppliedText').textContent = promoOk
        ? `${s.promo.code}: −₹${formatPrice(s.promo.discount)}`
        : `${s.promo.code} not applied: ${s.promo.error}`;
      $('promoApplied').style.background = promoOk ? '' : '#fff4f4';
      $('promoApplied').style.color = promoOk ? '' : '#CC0C39';
    }
    $('checkoutMainBtn').disabled = s.count === 0;
  }

  function renderSaved() {
    const saved = Cart.saved();
    $('saved').hidden = saved.length === 0;
    $('savedCount').textContent = saved.length;
    $('savedItems').innerHTML = saved.map(p => `
      <div class="saved-row">
        <img src="${p.img}" alt="" loading="lazy" />
        <div style="flex:1;">
          <div class="saved-row-name">${esc(p.name)}</div>
          <div class="saved-row-price">₹${formatPrice(p.price)}</div>
          <div class="saved-row-actions">
            <button class="btn-primary btn-sm" data-cart="move" data-id="${p.id}">Move to Cart</button>
            <button class="btn-link" data-cart="unsave" data-id="${p.id}">Delete</button>
          </div>
        </div>
      </div>`).join('');
  }

  // "also looked at": sum of similarity to everything in the cart
  function renderRecs() {
    const lines = Cart.lines();
    const exclude = lines.map(l => l.id).concat(Cart.saved().map(p => p.id));
    let list;
    if (lines.length) {
      const events = lines.map(l => ({ id: l.id, type: 'view', t: Date.now() }));
      list = recs.forUser(events, 4, { exclude }).map(r => r.product);
    } else {
      list = recs.forUser(Activity.all(), 4, { exclude }).map(r => r.product);
    }
    $('recsSection').hidden = list.length === 0;
    $('recommendedGrid').innerHTML = list.map(p => buildProductCard(p)).join('');
  }

  function renderAll() {
    renderItems();
    renderSummary();
    renderSaved();
    renderRecs();
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-cart]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    switch (btn.dataset.cart) {
      case 'inc': Cart.updateQty(id, 1); break;
      case 'dec': Cart.updateQty(id, -1); break;
      case 'delete':
        Cart.remove(id);
        showToast('info', '<i class="fa-solid fa-trash"></i>', 'Removed from cart');
        break;
      case 'save':
        Cart.saveForLater(id);
        showToast('info', '<i class="fa-solid fa-bookmark"></i>', 'Saved for later');
        break;
      case 'move': Cart.moveToCart(id); break;
      case 'unsave': Cart.unsave(id); break;
    }
  });

  $('promoForm').addEventListener('submit', e => {
    e.preventDefault();
    const res = Cart.applyPromo($('promoInput').value);
    $('promoMsg').innerHTML = res.ok
      ? ''
      : `<span style="color:#CC0C39;">${esc(res.message)}. Try ARANYA10, SAVE20 or PRIME50.</span>`;
    if (res.ok) {
      $('promoInput').value = '';
      showToast('success', '<i class="fa-solid fa-tag"></i>', esc(res.message));
    }
  });
  $('promoRemove').addEventListener('click', () => Cart.clearPromo());

  $('checkoutMainBtn').addEventListener('click', () => {
    if (!Auth.isLoggedIn()) {
      showToast('info', '<i class="fa-solid fa-user"></i>', 'Please sign in to check out');
      setTimeout(() => { window.location.href = '../index.html#signin'; }, 1200);
      return;
    }
    const order = Cart.checkout(Auth.getUser());
    if (order) window.location.href = `orders.html?placed=${encodeURIComponent(order.id)}`;
  });

  Cart.onChange(renderAll);
  renderAll();
});
