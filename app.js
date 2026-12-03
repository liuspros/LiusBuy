/* ============ 1. SETTINGS ============ */
// Paste your Paystack TEST public key (starts with pk_test_). Never use the secret key (sk_) here.
const PAYSTACK_PUBLIC_KEY = 'pk_test_2cdae7f107e078aef34b0fad15af0a19aed0f3be';

/* ============ 2. PRODUCTS (price in naira) ============ */
// image = path to a PNG in the images folder. If the file is missing, a letter tile shows instead.
const products = [
  { id: 1, name: 'Canvas Tote Bag',    image: 'images/tote-bag.jpeg',     desc: 'Sturdy everyday carry.',    price: 8500,  more: 'Heavy cotton canvas with an inside pocket and reinforced handles. Holds up to 10kg and folds flat when empty.' },
  { id: 2, name: 'Steel Water Bottle', image: 'images/water-bottle.jpeg', desc: 'Keeps drinks cold 24h.',    price: 12000, more: 'Double-wall stainless steel, 750ml. Keeps drinks cold for 24 hours or hot for 12. Leak-proof lid.' },
  { id: 3, name: 'Wireless Earbuds',   image: 'images/earbuds.jpeg',      desc: 'Clear sound, 20h battery.', price: 25000, more: 'Bluetooth 5.3 earbuds with a charging case. 5 hours per charge, 20 hours with the case. Splash resistant.' },
  { id: 4, name: 'Desk Lamp',          image: 'images/desk-lamp.jpeg',    desc: 'Soft, adjustable light.',   price: 18500, more: 'LED lamp with three brightness levels and a bendable neck. USB powered, so it works with a power bank.' },
  { id: 5, name: 'Notebook Set',       image: 'images/notebooks.jpeg',    desc: 'Three lined notebooks.',    price: 4500,  more: 'Three A5 notebooks, 80 lined pages each, with thick paper that takes ink without bleeding through.' },
  { id: 6, name: 'Phone Stand',        image: 'images/phone-stand.jpeg',  desc: 'Folds flat, fits a bag.',   price: 6000,  more: 'Aluminium stand that fits any phone or small tablet. Three angles, non-slip pads, folds flat.' },
  { id: 7, name: 'Cotton Cap',         image: 'images/cap.jpeg',          desc: 'Adjustable, breathable.',   price: 7000,  more: '100% cotton cap with an adjustable strap. One size fits most. Washes well.' },
  { id: 8, name: 'Power Bank 10,000',  image: 'images/power-bank.jpeg',   desc: 'Two ports, fast charge.',   price: 21000, more: '10,000mAh battery with two USB ports and fast charging. Charges most phones about three times.' }
];

/* ============ 3. SMALL HELPERS ============ */
const $ = id => document.getElementById(id);
const naira = n => '₦' + n.toLocaleString('en-NG');
// esc() stops user-typed text (like a username) from being run as HTML
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
function toast(msg, ms = 5000) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms); }

// Product picture: letter tile first; when the PNG loads it takes over, if it fails it is removed
const art = p => `<div class="art"><span class="letter">${p.name[0]}</span><img src="${p.image}" alt="${p.name}" onload="this.parentNode.classList.add('loaded')" onerror="this.remove()"></div>`;

/* ============ 4. USERS IN LOCALSTORAGE ============ */
// zest_users = list of {username, email, passHash};  zest_session = email of the signed-in user
const getUsers = () => load('zest_users', []);
const currentUser = () => getUsers().find(u => u.email === localStorage.getItem('zest_session')) || null;

// We store a SHA-256 hash, not the raw password. Still only suitable for a demo:
// real accounts need a server, because localStorage can be read by anyone using this browser.
async function hash(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ============ 5. CART IN LOCALSTORAGE ============ */
// zest_cart = list of {id, qty}
const getCart = () => load('zest_cart', []);
const cartCount = () => getCart().reduce((n, i) => n + i.qty, 0);
function addToCart(id) {
  const cart = getCart(), item = cart.find(i => i.id === id);
  item ? item.qty++ : cart.push({ id, qty: 1 });
  save('zest_cart', cart); renderNav();
}
function changeQty(id, delta) {
  let cart = getCart();
  const item = cart.find(i => i.id === id);
  if (item) item.qty += delta;
  save('zest_cart', cart.filter(i => i.qty > 0)); renderNav(); cartPage();
}
function removeItem(id) { save('zest_cart', getCart().filter(i => i.id !== id)); renderNav(); cartPage(); }
const cartLines = () => getCart().map(i => ({ p: products.find(x => x.id === i.id), qty: i.qty })).filter(l => l.p);
const cartTotal = lines => lines.reduce((s, l) => s + l.p.price * l.qty, 0);

/* ============ 6. ROUTER ============ */
// The URL hash decides the screen: #/  #/product/3  #/cart  #/auth  #/checkout
let timer;
function route() {
  clearInterval(timer);
  const [, page, id] = location.hash.slice(1).split('/');
  renderNav();
  if (page === 'product') productPage(Number(id));
  else if (page === 'cart') cartPage();
  else if (page === 'checkout') checkoutPage();
  else if (page === 'auth') authPage('in');
  else homePage();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

function renderNav() {
  const u = currentUser(), n = cartCount();
  $('nav').innerHTML = `<a href="#/">Shop</a><a class="cartlink" href="#/cart">Cart${n ? `<b>${n}</b>` : ''}</a>` +
    (u ? `<span class="user">Hi, ${esc(u.username)}</span><button class="btn" id="out">Sign out</button>`
       : `<a class="btn" href="#/auth">Sign in</a>`);
  if (u) $('out').onclick = () => { localStorage.removeItem('zest_session'); location.hash = '#/'; route(); };
}

/* ============ 7. HOME: BANNER + PRODUCT CARDS ============ */
function homePage() {
  const slide = (cls, text, img) => `<div class="slide ${cls}"><div class="text"><h2>${text}</h2><button class="btn" data-scroll="1">Shop now</button></div><img src="images/${img}" alt="" onerror="this.remove()"></div>`;
  $('app').innerHTML = `
    <section class="banner" aria-label="Featured offers">
      <div class="track" id="track">
        ${slide('s1', 'New arrivals<br>just dropped', 'banner-1.png')}
        ${slide('s2', 'Free delivery<br>on orders over ₦50,000', 'banner-2.png')}
        ${slide('s3', 'Fresh picks,<br>fair prices', 'banner-3.png')}
      </div>
      <div class="dots" id="dots"></div>
    </section>
    <section class="page">
      <h2 class="section-title">Products</h2>
      <div class="grid" id="grid">${products.map(p => `
        <article class="card">
          <a href="#/product/${p.id}">${art(p)}</a>
          <div class="info">
            <a href="#/product/${p.id}"><h3>${p.name}</h3></a>
            <p class="desc">${p.desc}</p>
            <p class="price">${naira(p.price)}</p>
            <button class="btn dark" data-add="${p.id}">+ Add to cart</button>
            <a class="btn" href="#/product/${p.id}">Buy</a>
          </div>
        </article>`).join('')}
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

/* ============ 8. SINGLE PRODUCT PAGE (full details) ============ */
function productPage(id) {
  const p = products.find(x => x.id === id);
  if (!p) return homePage();
  $('app').innerHTML = `
    <section class="page">
      <a class="back" href="#/">← All products</a>
      <div class="detail">
        ${art(p)}
        <div class="body">
          <h2>${p.name}</h2>
          <p class="price">${naira(p.price)}</p>
          <p class="more">${p.more}</p>
          <button class="btn dark" data-add="${p.id}">+ Add to cart</button>
          <button class="btn" id="buy">Buy now</button>
          ${currentUser() ? '' : '<p class="hint">You will be asked to sign in before paying.</p>'}
        </div>
      </div>
    </section>`;
  // Buy now = make sure it is in the cart, then go straight to checkout
  $('buy').onclick = () => { if (!getCart().some(i => i.id === id)) addToCart(id); location.hash = '#/checkout'; };
}

/* ============ 9. CART PAGE ============ */
function cartPage() {
  const lines = cartLines();
  if (!lines.length) {
    $('app').innerHTML = `<section class="page"><div class="panel"><h2>Your cart</h2><p class="hint">Your cart is empty.</p><a class="btn" href="#/">Start shopping</a></div></section>`;
    return;
  }
  $('app').innerHTML = `
    <section class="page">
      <div class="cart">
        <a class="back" href="#/">← Keep shopping</a>
        ${lines.map(l => `
          <div class="line">
            ${art(l.p)}
            <div class="meta"><h3>${l.p.name}</h3><p>${naira(l.p.price)}</p></div>
            <div class="qty"><button data-dec="${l.p.id}" aria-label="Less">−</button><span>${l.qty}</span><button data-inc="${l.p.id}" aria-label="More">+</button></div>
            <button class="rm" data-rm="${l.p.id}" aria-label="Remove">✕</button>
          </div>`).join('')}
        <div class="line total"><span>Total</span><strong>${naira(cartTotal(lines))}</strong></div>
        <button class="btn" id="go">Checkout</button>
      </div>
    </section>`;
  $('go').onclick = () => { location.hash = '#/checkout'; };
}

/* ============ 10. SIGN IN / SIGN UP ============ */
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

/* ============ 11. CHECKOUT + PAYSTACK ============ */
function checkoutPage() {
  const lines = cartLines(), user = currentUser();
  if (!lines.length) return cartPage();
  if (!user) {                        // not signed in: remember the target, send to sign in
    sessionStorage.setItem('zest_next', '#/checkout');
    return authPage('in');
  }
  $('app').innerHTML = `
    <section class="page">
      <div class="panel" id="box">
        <h2>Checkout</h2>
        ${lines.map(l => `<div class="row"><span>${l.p.name} × ${l.qty}</span><span>${naira(l.p.price * l.qty)}</span></div>`).join('')}
        <div class="row"><span>Name</span><span>${esc(user.username)}</span></div>
        <div class="row"><span>Email</span><span>${esc(user.email)}</span></div>
        <div class="row total"><span>Total</span><span>${naira(cartTotal(lines))}</span></div>
        <p class="error" id="err" hidden></p>
        <button class="btn" id="pay">Pay with Paystack</button>
        <a class="btn ghost" href="#/cart">Back to cart</a>
      </div>
    </section>`;
  $('pay').onclick = () => pay(lines, user);
}

// 1) We open Paystack's popup with our public key, the user's email and the total in kobo.
// 2) The customer pays inside the popup (we never see card details).
// 3) Paystack calls onSuccess with a reference, the payment's unique ID.
function pay(lines, user) {
  if (PAYSTACK_PUBLIC_KEY.includes('PASTE_YOUR_KEY')) {
    $('err').textContent = 'Add your Paystack test public key in app.js first.';
    $('err').hidden = false;
    return;
  }
  const total = cartTotal(lines);
  new PaystackPop().newTransaction({
    key: PAYSTACK_PUBLIC_KEY,
    email: user.email,
    amount: total * 100,              // naira -> kobo
    currency: 'NGN',
    firstName: user.username,
    metadata: { items: lines.map(l => `${l.p.name} x${l.qty}`).join(', ') },
    onSuccess: tx => {
      const orders = load('zest_orders', []);
      orders.push({ ref: tx.reference, items: lines.map(l => ({ id: l.p.id, qty: l.qty })), amount: total, email: user.email, date: new Date().toISOString() });
      save('zest_orders', orders);
      save('zest_cart', []); renderNav();
      $('box').innerHTML = `<h2>Payment successful</h2>
        <div class="row"><span>Amount</span><span>${naira(total)}</span></div>
        <div class="row"><span>Reference</span><span>${esc(tx.reference)}</span></div>
        <a class="btn" href="#/">Keep shopping</a>`;
      // For a live shop, a server should verify this reference with Paystack (secret key) before shipping.
    },
    onCancel: () => toast('Payment cancelled.')
  });
}

/* ============ 12. BUTTON CLICKS (one listener for the whole page) ============ */
$('app').addEventListener('click', e => {
  const d = (e.target.closest('button') || {}).dataset;
  if (!d) return;
  if (d.add) { addToCart(Number(d.add)); toast('Added to cart', 2000); }
  else if (d.inc) changeQty(Number(d.inc), 1);
  else if (d.dec) changeQty(Number(d.dec), -1);
  else if (d.rm) removeItem(Number(d.rm));
  else if (d.scroll) $('grid').scrollIntoView({ behavior: 'smooth' });
});

route();
