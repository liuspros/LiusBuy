/* ============ 1. SETTINGS ============ */
// Paste your Paystack TEST public key (starts with pk_test_). Never use the secret key (sk_) here.
const PAYSTACK_PUBLIC_KEY = 'pk_test_PASTE_YOUR_KEY_HERE';

/* ============ 2. PRODUCTS (price in naira) ============ */
const products = [
  { id: 1, name: 'Canvas Tote Bag',    desc: 'Sturdy everyday carry.',    price: 8500,  more: 'Heavy cotton canvas with an inside pocket and reinforced handles. Holds up to 10kg and folds flat when empty.' },
  { id: 2, name: 'Steel Water Bottle', desc: 'Keeps drinks cold 24h.',    price: 12000, more: 'Double-wall stainless steel, 750ml. Keeps drinks cold for 24 hours or hot for 12. Leak-proof lid.' },
  { id: 3, name: 'Wireless Earbuds',   desc: 'Clear sound, 20h battery.', price: 25000, more: 'Bluetooth 5.3 earbuds with a charging case. 5 hours per charge, 20 hours with the case. Splash resistant.' },
  { id: 4, name: 'Desk Lamp',          desc: 'Soft, adjustable light.',   price: 18500, more: 'LED lamp with three brightness levels and a bendable neck. USB powered, so it works with a power bank.' },
  { id: 5, name: 'Notebook Set',       desc: 'Three lined notebooks.',    price: 4500,  more: 'Three A5 notebooks, 80 lined pages each, with thick paper that takes ink without bleeding through.' },
  { id: 6, name: 'Phone Stand',        desc: 'Folds flat, fits a bag.',   price: 6000,  more: 'Aluminium stand that fits any phone or small tablet. Three angles, non-slip pads, folds flat.' },
  { id: 7, name: 'Cotton Cap',         desc: 'Adjustable, breathable.',   price: 7000,  more: '100% cotton cap with an adjustable strap. One size fits most. Washes well.' },
  { id: 8, name: 'Power Bank 10,000',  desc: 'Two ports, fast charge.',   price: 21000, more: '10,000mAh battery with two USB ports and fast charging. Charges most phones about three times.' }
];

/* ============ 3. SMALL HELPERS ============ */
const $ = id => document.getElementById(id);
const naira = n => '₦' + n.toLocaleString('en-NG');
// esc() stops user-typed text (like a username) from being run as HTML
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; setTimeout(() => t.hidden = true, 6000); }

/* ============ 4. USERS IN LOCALSTORAGE ============ */
// zest_users   = list of {username, email, passHash}
// zest_session = email of whoever is signed in
const getUsers = () => load('zest_users', []);
const currentUser = () => getUsers().find(u => u.email === localStorage.getItem('zest_session')) || null;

// We store a SHA-256 hash, not the raw password. Still only suitable for a demo:
// real accounts need a server, because localStorage can be read by anyone using this browser.
async function hash(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ============ 5. ROUTER ============ */
// The URL hash decides the screen: #/  #/product/3  #/auth  #/checkout/3
let timer;
function route() {
  clearInterval(timer);
  const [, page, id] = location.hash.slice(1).split('/');
  renderNav();
  if (page === 'product') productPage(Number(id));
  else if (page === 'checkout') checkoutPage(Number(id));
  else if (page === 'auth') authPage('in');
  else homePage();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

function renderNav() {
  const u = currentUser();
  $('nav').innerHTML = u
    ? `<a href="#/">Shop</a><span class="user">Hi, ${esc(u.username)}</span><button class="btn" id="out">Sign out</button>`
    : `<a href="#/">Shop</a><a class="btn" href="#/auth">Sign in</a>`;
  if (u) $('out').onclick = () => { localStorage.removeItem('zest_session'); location.hash = '#/'; route(); };
}

/* ============ 6. HOME: BANNER + PRODUCT CARDS ============ */
function homePage() {
  $('app').innerHTML = `
    <section class="banner" aria-label="Featured offers">
      <div class="track" id="track">
        <div class="slide s1"><h2>New arrivals<br>just dropped</h2><a class="btn" href="#grid">Shop now</a></div>
        <div class="slide s2"><h2>Free delivery<br>on orders over ₦50,000</h2><a class="btn" href="#grid">See products</a></div>
        <div class="slide s3"><h2>Fresh picks,<br>fair prices</h2><a class="btn" href="#grid">Browse</a></div>
      </div>
      <div class="dots" id="dots"></div>
    </section>
    <section class="page">
      <h2 class="section-title">Products</h2>
      <div class="grid" id="grid">${products.map(p => `
        <a class="card" href="#/product/${p.id}">
          <div class="art">${p.name[0]}</div>
          <div class="info">
            <h3>${p.name}</h3><p class="desc">${p.desc}</p>
            <p class="price">${naira(p.price)}</p>
            <span class="btn">View details</span>
          </div>
        </a>`).join('')}
      </div>
    </section>`;
  startBanner();
}

// Slides sit side by side in the track; we shift it left 100% per slide every 4 seconds
function startBanner() {
  const track = $('track'), dots = $('dots'), total = track.children.length;
  let i = 0;
  const show = n => {
    i = (n + total) % total;
    track.style.transform = `translateX(-${i * 100}%)`;
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
  };
  const restart = () => { clearInterval(timer); timer = setInterval(() => show(i + 1), 4000); };
  for (let k = 0; k < total; k++) {
    const d = document.createElement('button');
    d.setAttribute('aria-label', 'Go to slide ' + (k + 1));
    d.onclick = () => { show(k); restart(); };
    dots.appendChild(d);
  }
  show(0); restart();
}

/* ============ 7. SINGLE PRODUCT PAGE ============ */
function productPage(id) {
  const p = products.find(x => x.id === id);
  if (!p) return homePage();
  $('app').innerHTML = `
    <section class="page">
      <a class="back" href="#/">← All products</a>
      <div class="detail">
        <div class="art">${p.name[0]}</div>
        <div class="body">
          <h2>${p.name}</h2>
          <p class="price">${naira(p.price)}</p>
          <p class="more">${p.more}</p>
          <button class="btn" id="buy">Buy now</button>
          ${currentUser() ? '' : '<p class="hint">You will be asked to sign in before paying.</p>'}
        </div>
      </div>
    </section>`;
  $('buy').onclick = () => { location.hash = '#/checkout/' + id; };
}

/* ============ 8. SIGN IN / SIGN UP ============ */
function authPage(mode) {
  const up = mode === 'up';
  $('app').innerHTML = `
    <section class="page">
      <form class="panel" id="authForm">
        <h2>${up ? 'Create account' : 'Sign in'}</h2>
        ${up ? '<label>Username<input id="u" required minlength="3" autocomplete="username"></label>' : ''}
        <label>Email<input id="e" type="email" required autocomplete="email"></label>
        <label>Password<input id="p" type="password" required minlength="6" autocomplete="${up ? 'new-password' : 'current-password'}"></label>
        <p class="error" id="err" hidden></p>
        <button class="btn" type="submit">${up ? 'Create account' : 'Sign in'}</button>
        <button class="btn ghost" type="button" id="swap">${up ? 'Have an account? Sign in' : 'New here? Create account'}</button>
      </form>
    </section>`;
  $('swap').onclick = () => authPage(up ? 'in' : 'up');

  $('authForm').onsubmit = async ev => {
    ev.preventDefault();
    const fail = msg => { $('err').textContent = msg; $('err').hidden = false; };
    if (!window.crypto || !crypto.subtle) return fail('Open this page with a browser on localhost or https to sign in.');
    const email = $('e').value.trim().toLowerCase();
    const passHash = await hash($('p').value);
    const users = getUsers();
    if (up) {
      if (users.some(u => u.email === email)) return fail('That email already has an account. Sign in instead.');
      users.push({ username: $('u').value.trim(), email, passHash });
      save('zest_users', users);
    } else if (!users.some(u => u.email === email && u.passHash === passHash)) {
      return fail('Wrong email or password.');
    }
    localStorage.setItem('zest_session', email);
    // Go back to where they were headed (e.g. checkout), otherwise home
    const next = sessionStorage.getItem('zest_next') || '#/';
    sessionStorage.removeItem('zest_next');
    location.hash = next; route();
  };
}

/* ============ 9. CHECKOUT + PAYSTACK ============ */
function checkoutPage(id) {
  const p = products.find(x => x.id === id), user = currentUser();
  if (!p) return homePage();
  if (!user) {                        // not signed in: remember the target, send to sign in
    sessionStorage.setItem('zest_next', '#/checkout/' + id);
    return authPage('in');
  }
  $('app').innerHTML = `
    <section class="page">
      <div class="panel" id="box">
        <h2>Checkout</h2>
        <div class="row"><span>Item</span><span>${p.name}</span></div>
        <div class="row"><span>Name</span><span>${esc(user.username)}</span></div>
        <div class="row"><span>Email</span><span>${esc(user.email)}</span></div>
        <div class="row total"><span>Total</span><span>${naira(p.price)}</span></div>
        <p class="error" id="err" hidden></p>
        <button class="btn" id="pay">Pay with Paystack</button>
        <a class="btn ghost" style="text-align:center" href="#/product/${p.id}">Back</a>
      </div>
    </section>`;
  $('pay').onclick = () => pay(p, user);
}

// 1) We open Paystack's popup with our public key, the user's email and the amount in kobo.
// 2) The customer pays inside the popup (we never see card details).
// 3) Paystack calls onSuccess with a reference, the payment's unique ID.
function pay(p, user) {
  if (PAYSTACK_PUBLIC_KEY.includes('PASTE_YOUR_KEY')) {
    $('err').textContent = 'Add your Paystack test public key in app.js first.';
    $('err').hidden = false;
    return;
  }
  new PaystackPop().newTransaction({
    key: PAYSTACK_PUBLIC_KEY,
    email: user.email,
    amount: p.price * 100,            // naira -> kobo
    currency: 'NGN',
    firstName: user.username,
    metadata: { product: p.name },
    onSuccess: tx => {
      const orders = load('zest_orders', []);
      orders.push({ ref: tx.reference, product: p.name, amount: p.price, email: user.email, date: new Date().toISOString() });
      save('zest_orders', orders);
      $('box').innerHTML = `<h2>Payment successful</h2>
        <div class="row"><span>Item</span><span>${p.name}</span></div>
        <div class="row"><span>Reference</span><span>${esc(tx.reference)}</span></div>
        <a class="btn" style="text-align:center" href="#/">Keep shopping</a>`;
      // For a live shop, a server should verify this reference with Paystack (secret key) before shipping.
    },
    onCancel: () => toast('Payment cancelled.')
  });
}

route();
