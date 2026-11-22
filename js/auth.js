// Sign in / register. Still 100% client-side (there's no backend), but
// passwords are no longer stored in plain text: each user gets a random
// salt and we keep SHA-256(salt + password). Not real security - anyone
// with devtools owns localStorage anyway - but it's the right habit.

const Auth = (() => {
  const USERS_KEY = 'amazon_users';
  const SESSION_KEY = 'amazon_user';
  let currentUser = Store.get(SESSION_KEY, null);

  function randomSalt() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }

  async function hash(salt, password) {
    const data = new TextEncoder().encode(salt + ':' + password);
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
    }
    // crypto.subtle is missing on plain http:// origins other than localhost.
    // FNV-1a fallback so the demo still works there.
    let h = 0x811c9dc5;
    data.forEach(b => { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; });
    return 'fnv-' + h.toString(16);
  }

  function users() { return Store.get(USERS_KEY, []); }

  // The README promises a demo account, but it never existed. Create it once.
  async function seedDemoUser() {
    const list = users();
    if (list.some(u => u.email === 'test@amazon.in')) return;
    const salt = randomSalt();
    list.push({ name: 'Test User', email: 'test@amazon.in', salt, hash: await hash(salt, 'test123') });
    Store.set(USERS_KEY, list);
  }

  async function login(email, password) {
    email = email.trim().toLowerCase();
    const list = users();
    const user = list.find(u => u.email.toLowerCase() === email);
    if (!user) return { success: false, error: 'No account found with that email.' };

    let ok = false;
    if (user.hash) {
      ok = (await hash(user.salt, password)) === user.hash;
    } else if (user.password !== undefined) {
      // account created by the old version - upgrade it in place
      ok = user.password === password;
      if (ok) {
        user.salt = randomSalt();
        user.hash = await hash(user.salt, password);
        delete user.password;
        Store.set(USERS_KEY, list);
      }
    }
    if (!ok) return { success: false, error: 'Incorrect password.' };
    setSession({ name: user.name, email: user.email });
    return { success: true };
  }

  async function register(name, email, password) {
    name = name.trim();
    email = email.trim().toLowerCase();
    if (name.length < 2) return { success: false, error: 'Please enter your full name.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { success: false, error: 'Please enter a valid email.' };
    if (password.length < 6) return { success: false, error: 'Password must be at least 6 characters.' };
    const list = users();
    if (list.some(u => u.email.toLowerCase() === email)) return { success: false, error: 'An account with this email already exists.' };
    const salt = randomSalt();
    list.push({ name, email, salt, hash: await hash(salt, password) });
    Store.set(USERS_KEY, list);
    setSession({ name, email });
    return { success: true };
  }

  function setSession(user) {
    currentUser = user;
    if (user) Store.set(SESSION_KEY, user); else Store.remove(SESSION_KEY);
    updateUI();
  }

  function logout() {
    setSession(null);
    showToast('info', '<i class="fa-solid fa-right-from-bracket"></i>', 'You have been signed out.');
  }

  function updateUI() {
    const firstName = currentUser ? currentUser.name.split(' ')[0] : null;
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('navUsername', firstName || 'Sign in');
    set('megaMenuUsername', firstName ? `Hello, ${firstName}` : 'Hello, Sign in');
    const banner = document.getElementById('signinBanner');
    if (banner) banner.hidden = !!currentUser;
    document.querySelectorAll('[data-auth="guest"]').forEach(el => { el.hidden = !!currentUser; });
    document.querySelectorAll('[data-auth="user"]').forEach(el => { el.hidden = !currentUser; });
    set('accountEmail', currentUser ? currentUser.email : '');
  }

  seedDemoUser();

  return { login, register, logout, isLoggedIn: () => !!currentUser, getUser: () => currentUser, updateUI };
})();

// ----- modal -----

function openAuthModal(mode) {
  const modal = document.getElementById('authModal');
  if (!modal) { window.location.href = '../index.html#signin'; return; }
  modal.hidden = false;
  document.getElementById('authModalOverlay').hidden = false;
  document.body.style.overflow = 'hidden';
  showAuthForm(mode || 'login');
}

function showAuthForm(mode) {
  document.getElementById('loginForm').hidden = mode !== 'login';
  document.getElementById('registerForm').hidden = mode !== 'register';
  document.getElementById('authError').hidden = true;
  const first = document.querySelector(mode === 'login' ? '#emailInput' : '#regName');
  setTimeout(() => first && first.focus(), 50);
}

function closeAuthModal() {
  const modal = document.getElementById('authModal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.getElementById('authModalOverlay').hidden = true;
  document.body.style.overflow = '';
}

function showAuthError(msg) {
  const el = document.getElementById('authError');
  el.textContent = msg;
  el.hidden = false;
}

document.addEventListener('DOMContentLoaded', () => {
  Auth.updateUI();
  if (!document.getElementById('authModal')) return;

  const on = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);
  on('signInBtn', () => openAuthModal('login'));
  on('signinBannerBtn', () => openAuthModal('login'));
  on('signOutBtn', e => { e.preventDefault(); Auth.logout(); });
  on('authModalClose', closeAuthModal);
  on('authModalOverlay', closeAuthModal);
  on('createAccountBtn', e => { e.preventDefault(); openAuthModal('register'); });
  on('switchToRegister', e => { e.preventDefault(); showAuthForm('register'); });
  on('switchToLogin', e => { e.preventDefault(); showAuthForm('login'); });

  document.getElementById('passwordToggle')?.addEventListener('click', e => {
    const input = document.getElementById('passwordInput');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    e.currentTarget.textContent = show ? 'Hide' : 'Show';
  });

  // real <form>s now, so Enter submits
  document.getElementById('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = document.getElementById('emailInput').value;
    const password = document.getElementById('passwordInput').value;
    if (!email.trim() || !password) return showAuthError('Please fill in both fields.');
    const res = await Auth.login(email, password);
    if (!res.success) return showAuthError(res.error);
    closeAuthModal();
    e.target.reset();
    showToast('success', '<i class="fa-solid fa-check"></i>', `Welcome back, ${esc(Auth.getUser().name.split(' ')[0])}!`);
    document.dispatchEvent(new CustomEvent('auth:login'));
  });

  document.getElementById('registerForm').addEventListener('submit', async e => {
    e.preventDefault();
    const get = id => document.getElementById(id).value;
    if (get('regPassword') !== get('regPassword2')) return showAuthError('Passwords do not match.');
    const res = await Auth.register(get('regName'), get('regEmail'), get('regPassword'));
    if (!res.success) return showAuthError(res.error);
    closeAuthModal();
    e.target.reset();
    showToast('success', '<i class="fa-solid fa-check"></i>', `Account created. Welcome, ${esc(Auth.getUser().name.split(' ')[0])}!`);
    document.dispatchEvent(new CustomEvent('auth:login'));
  });

  if (location.hash === '#signin') openAuthModal('login');
});
