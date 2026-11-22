// pages/orders.html - real orders placed through checkout (localStorage)
// followed by a few sample orders so the page isn't empty on first visit.

const DAY = 86400000;

// Sample orders use "days ago" so the date filter keeps working over time.
// Totals are computed from the items (they were hardcoded before and one
// of them was off by ₹5,798).
const SAMPLE_ORDERS = [
  { id: 'IN-408-7291034-5671823', daysAgo: 6, status: 'delivered', items: [{ id: 3, qty: 1 }] },
  { id: 'IN-408-8847291-2039485', daysAgo: 2, status: 'shipped', items: [{ id: 1, qty: 1 }] },
  { id: 'IN-408-5532901-8764321', daysAgo: 24, status: 'delivered', items: [{ id: 5, qty: 1 }, { id: 15, qty: 1 }, { id: 13, qty: 1 }, { id: 11, qty: 1 }] },
  { id: 'IN-408-1234567-8901234', daysAgo: 47, status: 'delivered', items: [{ id: 14, qty: 1 }] },
  { id: 'IN-408-9988776-6554433', daysAgo: 70, status: 'cancelled', items: [{ id: 12, qty: 1 }] },
].map(o => {
  const items = o.items.map(i => ({ ...i, price: getProduct(i.id).price }));
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const delivery = subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  return {
    id: o.id,
    placedAt: new Date(Date.now() - o.daysAgo * DAY).toISOString(),
    items, subtotal, discount: 0, delivery, total: subtotal + delivery,
    status: o.status, sample: true,
  };
});

const STATUS = {
  processing: { label: 'Processing', cls: 'status-processing', icon: 'fa-clock', step: 1 },
  shipped: { label: 'Shipped', cls: 'status-shipped', icon: 'fa-truck', step: 2 },
  out: { label: 'Out for delivery', cls: 'status-shipped', icon: 'fa-truck-fast', step: 3 },
  delivered: { label: 'Delivered', cls: 'status-delivered', icon: 'fa-circle-check', step: 4 },
  cancelled: { label: 'Cancelled', cls: 'status-cancelled', icon: 'fa-circle-xmark', step: -1 },
};
const TIMELINE = ['Order Placed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered'];

// Orders placed here have no courier behind them, so fake the progress
// from the time since checkout. Fast on purpose so it's visible in a demo.
function liveStatus(order) {
  if (order.sample || order.status === 'cancelled') return order.status;
  const mins = (Date.now() - new Date(order.placedAt)) / 60000;
  if (mins < 2) return 'processing';
  if (mins < 10) return 'shipped';
  if (mins < 30) return 'out';
  return 'delivered';
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function userOrders() {
  const user = Auth.getUser();
  return Store.get('amazon_orders', []).filter(o => !o.email || (user && o.email === user.email));
}

function allOrders() {
  return [...userOrders(), ...SAMPLE_ORDERS];
}

function renderTimeline(step) {
  if (step < 0) return '';
  return `
    <div class="tracking-timeline">
      <h4><i class="fa-solid fa-map-location-dot"></i> Order Tracking</h4>
      <ol class="timeline">
        ${TIMELINE.map((label, i) => {
          const cls = i < step ? 'completed' : i === step ? 'active' : '';
          return `<li class="timeline-step">
              <div class="timeline-dot ${cls}">${i < step ? '<i class="fa-solid fa-check" style="font-size:10px;"></i>' : i + 1}</div>
              <div class="timeline-label ${cls}">${label}</div>
            </li>`;
        }).join('')}
      </ol>
    </div>`;
}

function renderOrder(order) {
  const status = liveStatus(order);
  const st = STATUS[status];
  const eta = new Date(new Date(order.placedAt).getTime() + 2 * DAY);

  const items = order.items.map(oi => {
    const p = getProduct(oi.id);
    if (!p) return '';
    return `
      <div class="order-item-row">
        <img src="${p.img}" alt="" class="order-item-img" loading="lazy"/>
        <div class="order-item-info">
          <button class="order-item-name" data-action="open" data-id="${p.id}">${esc(p.name)}</button>
          <div class="order-item-meta">${esc(p.brand)} &bull; Qty: ${oi.qty}</div>
          <div class="order-item-price">₹${formatPrice(oi.price * oi.qty)}</div>
          <div class="order-actions">
            ${status !== 'cancelled' ? `<button class="order-action-btn primary" data-order="again" data-id="${p.id}"><i class="fa-solid fa-rotate-right"></i> Buy it again</button>` : ''}
            ${status === 'delivered' ? `<button class="order-action-btn" data-order="return" data-id="${p.id}">Return or replace</button>` : ''}
          </div>
        </div>
      </div>`;
  }).join('');

  return `
    <article class="order-card fade-in" id="order-${esc(order.id)}">
      <div class="order-card-header">
        <div class="order-header-cell">
          <span class="order-header-label">Order placed</span>
          <span class="order-header-value">${fmtDate(order.placedAt)}</span>
        </div>
        <div class="order-header-cell">
          <span class="order-header-label">Total</span>
          <span class="order-header-value">₹${formatPrice(order.total)}</span>
        </div>
        <div class="order-header-cell">
          <span class="order-header-label">${status === 'delivered' ? 'Delivered' : status === 'cancelled' ? 'Cancelled' : 'Arriving'}</span>
          <span class="order-header-value">${status === 'cancelled' ? '-' : fmtDate(eta)}</span>
        </div>
        <div class="order-header-cell">
          <span class="order-header-label">Status</span>
          <span class="status-badge ${st.cls}"><i class="fa-solid ${st.icon}"></i>${st.label}</span>
        </div>
        <div class="order-header-cell">
          <span class="order-header-label">Order # ${order.sample ? '<span class="sample-tag">SAMPLE</span>' : ''}</span>
          <button class="order-header-value order-id-link" data-order="copy" data-oid="${esc(order.id)}" title="Copy order number" style="background:none;border:none;padding:0;font:inherit;font-weight:700;">${esc(order.id)}</button>
        </div>
      </div>
      <div class="order-body">
        ${items}
        <div class="order-totals">
          Items ₹${formatPrice(order.subtotal)}
          ${order.discount ? ` &bull; Promo ${esc(order.promo || '')} −₹${formatPrice(order.discount)}` : ''}
          &bull; Delivery ${order.delivery ? '₹' + order.delivery : 'FREE'}
        </div>
        <div class="order-actions" style="justify-content:flex-end;">
          <button class="order-action-btn" data-order="invoice" data-oid="${esc(order.id)}"><i class="fa-solid fa-file-invoice"></i> Invoice</button>
          ${status === 'processing' && !order.sample ? `<button class="order-action-btn" data-order="cancel" data-oid="${esc(order.id)}">Cancel order</button>` : ''}
        </div>
        ${renderTimeline(st.step)}
      </div>
    </article>`;
}

function filterOrders() {
  const q = document.getElementById('orderSearch').value.trim().toLowerCase();
  const f = document.getElementById('statusFilter').value;
  return allOrders().filter(o => {
    const status = liveStatus(o);
    if (f === '30d' && Date.now() - new Date(o.placedAt) > 30 * DAY) return false;
    if (f === 'open' && (status === 'delivered' || status === 'cancelled')) return false;
    if ((f === 'delivered' || f === 'cancelled') && status !== f) return false;
    if (!q) return true;
    const names = o.items.map(i => (getProduct(i.id) || { name: '' }).name.toLowerCase());
    return o.id.toLowerCase().includes(q) || names.some(n => n.includes(q)) || status.includes(q);
  });
}

function render() {
  const orders = filterOrders();
  const container = document.getElementById('ordersContainer');
  document.getElementById('orderCount').textContent = `${orders.length} order${orders.length === 1 ? '' : 's'}`;
  container.innerHTML = orders.length
    ? orders.map(renderOrder).join('')
    : `<div class="no-orders">
         <i class="fa-solid fa-box-open"></i>
         <h2>No orders found</h2>
         <p>Try a different filter, or go find something you like.</p>
         <a href="../index.html" class="btn-primary">Start Shopping</a>
       </div>`;
}

function downloadInvoice(order) {
  const lines = [
    'AMAZON CLONE - TAX INVOICE (demo)',
    '',
    `Order:  ${order.id}`,
    `Date:   ${fmtDate(order.placedAt)}`,
    '',
    ...order.items.map(i => {
      const p = getProduct(i.id);
      return `${String(i.qty).padStart(2)} x ${p.name.slice(0, 48).padEnd(48)} Rs ${formatPrice(i.price * i.qty).padStart(10)}`;
    }),
    '',
    `${'Subtotal'.padEnd(53)} Rs ${formatPrice(order.subtotal).padStart(10)}`,
    order.discount ? `${('Promo ' + (order.promo || '')).padEnd(53)} -Rs ${formatPrice(order.discount).padStart(9)}` : null,
    `${'Delivery'.padEnd(53)} Rs ${formatPrice(order.delivery).padStart(10)}`,
    `${'TOTAL'.padEnd(53)} Rs ${formatPrice(order.total).padStart(10)}`,
  ].filter(l => l !== null);
  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `invoice-${order.id}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

document.addEventListener('DOMContentLoaded', () => {
  const placed = new URLSearchParams(location.search).get('placed');
  if (placed) {
    const order = userOrders().find(o => o.id === placed);
    if (order) {
      document.getElementById('placedBanner').innerHTML = `
        <div class="placed-banner" role="status">
          <i class="fa-solid fa-circle-check"></i>
          <span>Order placed, thank you! Order #${esc(order.id)}, total ₹${formatPrice(order.total)}.</span>
        </div>`;
    }
  }

  document.getElementById('orderSearch').addEventListener('input', render);
  document.getElementById('statusFilter').addEventListener('change', render);

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-order]');
    if (!btn) return;
    const order = allOrders().find(o => o.id === btn.dataset.oid);
    switch (btn.dataset.order) {
      case 'again':
        Cart.add(Number(btn.dataset.id));
        break;
      case 'return':
        showToast('success', '<i class="fa-solid fa-rotate-left"></i>', 'Return requested. Pickup will be scheduled.');
        break;
      case 'copy':
        navigator.clipboard?.writeText(btn.dataset.oid)
          .then(() => showToast('info', '<i class="fa-solid fa-copy"></i>', 'Order number copied'))
          .catch(() => {});
        break;
      case 'invoice':
        if (order) downloadInvoice(order);
        break;
      case 'cancel': {
        const orders = Store.get('amazon_orders', []);
        const o = orders.find(x => x.id === btn.dataset.oid);
        if (o) {
          o.status = 'cancelled';
          Store.set('amazon_orders', orders);
          showToast('info', '<i class="fa-solid fa-circle-xmark"></i>', 'Order cancelled');
          render();
        }
        break;
      }
    }
  });

  render();
  // keep the simulated tracking moving while the page is open
  setInterval(render, 30000);
});
