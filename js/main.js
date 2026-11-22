// Homepage wiring. Data lives in data.js, ranking in search.js and
// recommend.js, and shared widgets in ui.js - this file just connects them.

document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const searchIndex = new ProductSearch.SearchIndex(PRODUCTS, CATEGORIES);
  const recs = getRecommender();
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- hero carousel ----------
  const slides = document.querySelectorAll('.hero-slide');
  const dots = document.querySelectorAll('.hero-dot');
  let heroIdx = 0, heroTimer = null;

  function goToSlide(i) {
    heroIdx = (i + slides.length) % slides.length;
    $('heroCarousel').style.transform = `translateX(-${heroIdx * 100}%)`;
    slides.forEach((s, n) => { s.classList.toggle('active', n === heroIdx); s.setAttribute('aria-hidden', n !== heroIdx); });
    dots.forEach((d, n) => { d.classList.toggle('active', n === heroIdx); d.setAttribute('aria-current', n === heroIdx); });
  }
  const startHero = () => { if (!reduceMotion) { clearInterval(heroTimer); heroTimer = setInterval(() => goToSlide(heroIdx + 1), 6000); } };
  const stopHero = () => clearInterval(heroTimer);

  $('heroPrev').addEventListener('click', () => goToSlide(heroIdx - 1));
  $('heroNext').addEventListener('click', () => goToSlide(heroIdx + 1));
  dots.forEach(d => d.addEventListener('click', () => goToSlide(Number(d.dataset.idx))));
  $('heroSection').addEventListener('mouseenter', stopHero);
  $('heroSection').addEventListener('mouseleave', startHero);
  $('heroSection').addEventListener('focusin', stopHero);
  document.addEventListener('visibilitychange', () => (document.hidden ? stopHero() : startHero()));
  goToSlide(0);
  startHero();

  // ---------- countdowns (both end at midnight, as the banner says) ----------
  function tickClocks() {
    const [h, m, s] = splitHMS(msUntilMidnight());
    $('c1h').textContent = h; $('c1m').textContent = m; $('c1s').textContent = s;
    $('dealsTime').textContent = `${h}:${m}:${s}`;
  }
  tickClocks();
  setInterval(tickClocks, 1000);

  // ---------- categories + deals ----------
  $('categoriesGrid').innerHTML = CATEGORIES.map(c => `
    <button class="category-card reveal" data-cat="${c.id}">
      <img src="${c.img}" alt="" class="category-card-img" loading="lazy" />
      <span class="category-card-badge">${esc(c.badge)}</span>
      <span class="category-card-body">
        <span class="category-card-title">${esc(c.name)}</span>
        <span class="category-card-link">See all deals →</span>
      </span>
    </button>`).join('');

  $('dealsSlider').innerHTML = DEALS.map(buildDealCard).join('');

  // ---------- featured products ----------
  let currentCategory = 'all';
  let shownCount = 8;

  function renderProducts() {
    const list = currentCategory === 'all' ? PRODUCTS : PRODUCTS.filter(p => p.category === currentCategory);
    $('productsGrid').innerHTML = list.length
      ? list.slice(0, shownCount).map(p => buildProductCard(p)).join('')
      : `<div class="search-no-results"><h3>Nothing here yet</h3><p>We're still stocking this department.</p></div>`;
    $('loadMoreBtn').hidden = shownCount >= list.length;
    document.querySelectorAll('.filter-tab').forEach(t => {
      const on = t.dataset.cat === currentCategory;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on);
    });
  }

  function filterByCategory(cat) {
    currentCategory = cat;
    shownCount = 8;
    renderProducts();
    closeMegaMenu();
    $('featured-products').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-cat]');
    if (!el || el.tagName === 'OPTION') return;
    e.preventDefault();
    if (el.classList.contains('filter-tab')) { currentCategory = el.dataset.cat; shownCount = 8; renderProducts(); }
    else filterByCategory(el.dataset.cat);
  });
  $('loadMoreBtn').addEventListener('click', () => { shownCount += 8; renderProducts(); });
  renderProducts();

  // ---------- reviews ----------
  $('reviewsGrid').innerHTML = REVIEWS.map(r => `
    <figure class="review-card reveal">
      <div class="review-header">
        <div class="review-avatar" aria-hidden="true">${esc(r.initials)}</div>
        <div class="review-meta">
          <div class="review-name">${esc(r.name)}</div>
          <div class="review-product">Reviewed: ${esc(r.product)}</div>
          ${renderStars(r.rating)}
        </div>
      </div>
      <blockquote class="review-text">${esc(r.text)}</blockquote>
      <figcaption class="review-date">${esc(r.date)}</figcaption>
    </figure>`).join('');

  // ---------- search ----------
  const input = $('searchInput');
  const box = $('searchSuggestions');
  const catSelect = $('searchCategory');
  let lastResults = null;
  let lastQuery = '';
  let activeSuggestion = -1;

  function hideSuggestions() {
    box.classList.remove('visible');
    input.setAttribute('aria-expanded', 'false');
    activeSuggestion = -1;
  }

  function showSuggestions() {
    const q = input.value.trim();
    if (!q) return hideSuggestions();
    const names = searchIndex.suggest(q, 5);
    const ql = q.toLowerCase();
    const popular = SEARCH_SUGGESTIONS.filter(s => s.toLowerCase().startsWith(ql) && !names.includes(s)).slice(0, 3);
    const items = [...popular, ...names].slice(0, 8);
    if (!items.length) return hideSuggestions();
    box.innerHTML = items.map((s, i) => `
      <div class="suggestion-item" role="option" id="sugg-${i}" data-query="${esc(s)}">
        <i class="fa-solid fa-magnifying-glass"></i><span>${esc(s)}</span>
      </div>`).join('');
    box.classList.add('visible');
    input.setAttribute('aria-expanded', 'true');
    activeSuggestion = -1;
  }

  function moveSuggestion(step) {
    const items = box.querySelectorAll('.suggestion-item');
    if (!items.length) return;
    activeSuggestion = (activeSuggestion + step + items.length) % items.length;
    items.forEach((el, i) => el.classList.toggle('active', i === activeSuggestion));
    input.value = items[activeSuggestion].dataset.query;
    input.setAttribute('aria-activedescendant', items[activeSuggestion].id);
  }

  let debounce;
  input.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(showSuggestions, 80); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveSuggestion(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSuggestion(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); doSearch(input.value); }
    else if (e.key === 'Escape') hideSuggestions();
  });
  box.addEventListener('mousedown', e => {
    const item = e.target.closest('.suggestion-item');
    if (!item) return;
    e.preventDefault();
    input.value = item.dataset.query;
    doSearch(item.dataset.query);
  });
  $('searchBtn').addEventListener('click', () => doSearch(input.value));
  catSelect.addEventListener('change', () => { if (lastQuery) doSearch(lastQuery); });
  document.addEventListener('click', e => { if (!e.target.closest('.nav-search')) hideSuggestions(); });

  function doSearch(raw) {
    const query = raw.trim();
    hideSuggestions();
    if (!query) return;
    lastQuery = query;
    lastResults = searchIndex.search(query, { category: catSelect.value });
    $('sortFilter').value = 'relevance';
    $('sortFilter').hidden = false;
    renderResults();
    $('searchResultsSection').hidden = false;
    $('searchResultsSection').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function renderResults() {
    const r = lastResults;
    let list = r.results.slice();
    const sort = $('sortFilter').value;
    const bayes = p => ProductRecs.bayesianRating(p, 4.5, 5000);
    if (sort === 'price-asc') list.sort((a, b) => a.product.price - b.product.price);
    else if (sort === 'price-desc') list.sort((a, b) => b.product.price - a.product.price);
    else if (sort === 'rating') list.sort((a, b) => bayes(b.product) - bayes(a.product));
    else if (sort === 'discount') list.sort((a, b) => b.product.discount - a.product.discount);

    const n = list.length;
    $('searchResultsTitle').textContent = `${n} result${n === 1 ? '' : 's'} for "${lastQuery}"`;

    const notes = [];
    if (r.corrections.length) {
      notes.push(`Showing results for <strong>${r.corrections.map(c => esc(c.to)).join(', ')}</strong> (you typed ${r.corrections.map(c => `"${esc(c.from)}"`).join(', ')})`);
    }
    if (r.price.min != null || r.price.max != null) {
      const parts = [];
      if (r.price.min != null) parts.push(`over ₹${formatPrice(r.price.min)}`);
      if (r.price.max != null) parts.push(`under ₹${formatPrice(r.price.max)}`);
      notes.push(`Price filter: ${parts.join(' and ')}`);
    }
    if (catSelect.value !== 'all') notes.push(`In ${esc(catSelect.options[catSelect.selectedIndex].text)}`);
    $('searchNotes').innerHTML = notes.map(t => `<span class="search-note">${t}</span>`).join('');
    $('searchNotes').hidden = notes.length === 0;

    $('searchResultsGrid').innerHTML = n
      ? list.map(x => buildProductCard(x.product, { terms: x.matchedTerms })).join('')
      : `<div class="search-no-results">
           <i class="fa-solid fa-magnifying-glass"></i>
           <h3>No results for "${esc(lastQuery)}"</h3>
           <p>Check the spelling, use fewer words, or try one of the categories above.</p>
         </div>`;
  }

  $('sortFilter').addEventListener('change', () => { if (lastResults) renderResults(); });
  $('clearSearchBtn').addEventListener('click', () => {
    $('searchResultsSection').hidden = true;
    input.value = '';
    lastQuery = '';
    lastResults = null;
  });

  function showWishlist() {
    const items = Wishlist.products();
    lastResults = null;
    $('searchResultsTitle').textContent = `Your Wish List (${items.length})`;
    $('sortFilter').hidden = true;
    $('searchNotes').hidden = true;
    $('searchResultsGrid').innerHTML = items.length
      ? items.map(p => buildProductCard(p)).join('')
      : '<div class="search-no-results"><h3>Your wish list is empty</h3><p>Tap the heart on any product to save it here.</p></div>';
    $('searchResultsSection').hidden = false;
    $('searchResultsSection').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  document.querySelectorAll('[data-show="wishlist"]').forEach(el => el.addEventListener('click', e => {
    e.preventDefault();
    closeMegaMenu();
    showWishlist();
  }));

  // ---------- recommendations ----------
  function renderRecommendations() {
    const events = Activity.all();
    const inCart = Cart.lines().map(l => l.id);
    const list = recs.forUser(events, 8, { exclude: inCart });
    const personal = events.length > 0;
    $('recsTitle').textContent = personal ? 'Recommended for you' : 'Popular right now';
    $('recsSubtitle').textContent = personal
      ? 'Based on what you viewed, saved and added to cart in this browser.'
      : 'Open a few products and this row will start adapting to you.';
    $('recsGrid').innerHTML = list.map(r => buildProductCard(r.product, { because: r.because })).join('');
  }

  function renderRecentlyViewed() {
    const products = Store.get('amazon_recent', []).map(getProduct).filter(Boolean);
    $('recentlyViewedSection').hidden = products.length === 0;
    $('recentlyViewedGrid').innerHTML = products.map(p => buildProductCard(p)).join('');
  }

  $('clearHistoryBtn').addEventListener('click', () => {
    Store.remove('amazon_recent');
    Store.remove(Activity.KEY);
    renderRecentlyViewed();
    renderRecommendations();
    showToast('info', '<i class="fa-solid fa-broom"></i>', 'Browsing history cleared');
  });

  renderRecommendations();
  renderRecentlyViewed();

  // Re-rank after every view / cart change, but not while the modal or the
  // cart drawer is open - the page shouldn't reshuffle underneath them.
  let pendingRefresh = false;
  function requestRefresh() {
    const busy = !$('productModal').hidden || !$('cartSidebar').hidden;
    if (busy) { pendingRefresh = true; return; }
    pendingRefresh = false;
    renderRecommendations();
    renderRecentlyViewed();
  }
  document.addEventListener('product:viewed', requestRefresh);
  document.addEventListener('overlay:closed', () => { if (pendingRefresh) requestRefresh(); });
  Cart.onChange(requestRefresh);

  // ---------- cart sidebar / checkout ----------
  $('cartBtn').addEventListener('click', () => Cart.open());
  $('cartClose').addEventListener('click', () => Cart.close());
  $('cartOverlay').addEventListener('click', () => Cart.close());
  $('cartContinueBtn').addEventListener('click', () => Cart.close());
  $('cartShopBtn').addEventListener('click', e => {
    e.preventDefault();
    Cart.close();
    $('featured-products').scrollIntoView({ behavior: 'smooth' });
  });

  function checkout() {
    if (!Auth.isLoggedIn()) {
      Cart.close();
      openAuthModal('login');
      showToast('info', '<i class="fa-solid fa-user"></i>', 'Please sign in to checkout');
      return;
    }
    const order = Cart.checkout(Auth.getUser());
    if (order) window.location.href = `pages/orders.html?placed=${encodeURIComponent(order.id)}`;
  }
  $('checkoutBtn').addEventListener('click', checkout);

  // ---------- mega menu ----------
  function openMegaMenu() {
    $('megaMenu').hidden = false;
    $('megaMenuOverlay').hidden = false;
    requestAnimationFrame(() => $('megaMenu').classList.add('open'));
    document.body.style.overflow = 'hidden';
    $('megaMenuClose').focus();
  }
  function closeMegaMenu() {
    const menu = $('megaMenu');
    if (menu.hidden) return;
    menu.classList.remove('open');
    $('megaMenuOverlay').hidden = true;
    setTimeout(() => { menu.hidden = true; }, 300);
    document.body.style.overflow = '';
  }
  $('allMenuBtn').addEventListener('click', openMegaMenu);
  $('megaMenuClose').addEventListener('click', closeMegaMenu);
  $('megaMenuOverlay').addEventListener('click', closeMegaMenu);

  // ---------- modals ----------
  $('productModalClose').addEventListener('click', closeProductModal);
  $('productModalOverlay').addEventListener('click', closeProductModal);

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    closeProductModal();
    closeAuthModal();
    Cart.close();
    closeMegaMenu();
  });

  document.addEventListener('auth:login', () => {
    // they tried to check out before signing in - pick up where they left off
    if (Cart.lines().length) showToast('info', '<i class="fa-solid fa-cart-shopping"></i>', 'Your cart is saved. Open it to check out.');
  });

  $('announcementClose').addEventListener('click', () => $('announcementBar').remove());

  // ---------- scroll ----------
  const navbar = $('navbar');
  const fab = $('floatingWishlist');
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
    fab.classList.toggle('show', window.scrollY > 300);
  }, { passive: true });

  // deep links: index.html?q=... (search box on sub-pages) and #product-12
  const params = new URLSearchParams(location.search);
  if (params.get('q')) {
    input.value = params.get('q');
    doSearch(params.get('q'));
  }
  const m = location.hash.match(/^#product-(\d+)$/);
  if (m) openProductModal(Number(m[1]));

  initScrollReveal();
});
