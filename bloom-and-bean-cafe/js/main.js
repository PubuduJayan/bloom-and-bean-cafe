import { menu, money } from './data.js';

const STORAGE = 'bloombean-demo-cart-v1';
const MAX_QUANTITY = 99;
const productIds = new Set(menu.map(item => item.id));
let memoryCart = {};
let storageAvailable = true;
let processing = false;

function validateCart(value) {
  const cart = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return cart;
  for (const [id, qty] of Object.entries(value)) {
    if (productIds.has(id) && Number.isSafeInteger(qty) && qty > 0 && qty <= MAX_QUANTITY) cart[id] = qty;
  }
  return cart;
}

function storageWarning() {
  let notice = document.querySelector('#cart-storage-feedback');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'cart-storage-feedback';
    notice.className = 'container notice';
    notice.setAttribute('role', 'status');
    document.querySelector('.header').after(notice);
  }
  notice.textContent = 'Cart saving is unavailable. You can continue on this page, but your cart may be lost when you reload or visit another page.';
}

function getCart() {
  if (storageAvailable && !processing) {
    let saved;
    try { saved = localStorage.getItem(STORAGE); }
    catch {
      storageAvailable = false;
      storageWarning();
      return { ...memoryCart };
    }
    // Malformed data is an empty cart, not a storage access failure.
    try { memoryCart = validateCart(JSON.parse(saved || '{}')); }
    catch { memoryCart = {}; }
  }
  return { ...memoryCart };
}

function saveCart(cart) {
  memoryCart = validateCart(cart);
  if (storageAvailable) {
    try { localStorage.setItem(STORAGE, JSON.stringify(memoryCart)); }
    catch { storageAvailable = false; storageWarning(); }
  }
  refreshCount();
}

function refreshCount() {
  const el = document.querySelector('#cart-count');
  if (el) el.textContent = Object.values(getCart()).reduce((sum, qty) => sum + qty, 0);
}

const toggle = document.querySelector('#nav-toggle');
const nav = document.querySelector('#primary-nav');
toggle?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
});
nav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('open');
  toggle?.setAttribute('aria-expanded', 'false');
}));
refreshCount();

// One persistent live region avoids announcing the entire re-rendered cart.
const cartFeedback = document.createElement('p');
cartFeedback.id = 'cart-feedback';
cartFeedback.className = 'visually-hidden';
cartFeedback.setAttribute('role', 'status');
cartFeedback.setAttribute('aria-live', 'polite');
cartFeedback.setAttribute('aria-atomic', 'true');
document.querySelector('.header').after(cartFeedback);
let announcementTimer;
function announceCart(action) {
  const rows = cartRows();
  const count = rows.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = rows.reduce((sum, item) => sum + item.qty * item.price, 0);
  const delivery = rows.length && document.querySelector('[name="orderType"]:checked')?.value === 'delivery' ? 10 : 0;
  clearTimeout(announcementTimer);
  cartFeedback.textContent = '';
  announcementTimer = setTimeout(() => {
    cartFeedback.textContent = `${action} ${count ? `${count} ${count === 1 ? 'item' : 'items'} in cart.` : 'Your cart is empty.'} Total ${money(subtotal + delivery)}.`;
  }, 50);
}

function card(item) {
  const article = document.createElement('article');
  article.className = 'card';
  article.innerHTML = `<img class="product-photo" src="${item.image}" alt="${item.name} served at Bloom & Bean café (AI-generated demonstration image)" loading="lazy" decoding="async" width="480" height="320"><div class="card-body"><p class="eyebrow">${item.category}</p><h3>${item.name}</h3><p>${item.desc}</p><div class="product-row"><span class="price">${money(item.price)}</span><button class="btn small" data-add="${item.id}" aria-label="Add to cart: ${item.name}">Add to cart</button></div></div>`;
  return article;
}

function renderMenu(filter = 'All') {
  document.querySelector('#menu-grid')?.replaceChildren(...menu.filter(item => filter === 'All' || item.category === filter).map(card));
}
renderMenu();
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-filter]').forEach(other => {
    other.classList.toggle('active', other === button);
    other.setAttribute('aria-pressed', String(other === button));
  });
  renderMenu(button.dataset.filter);
}));

const addTimers = new WeakMap();
document.addEventListener('click', event => {
  const button = event.target.closest('[data-add]');
  if (!button || processing || !productIds.has(button.dataset.add)) return;
  const cart = getCart();
  const id = button.dataset.add;
  const name = menu.find(item => item.id === id).name;
  const atLimit = (cart[id] || 0) >= MAX_QUANTITY;
  if (!atLimit) {
    cart[id] = (cart[id] || 0) + 1;
    saveCart(cart);
  }
  clearTimeout(addTimers.get(button));
  button.textContent = atLimit ? 'Maximum 99' : 'Added ✓';
  button.setAttribute('aria-label', `${button.textContent}: ${name}`);
  announceCart(atLimit ? `Maximum quantity of 99 reached for ${name}.` : `${name} added.`);
  addTimers.set(button, setTimeout(() => {
    button.textContent = 'Add to cart';
    button.setAttribute('aria-label', `Add to cart: ${name}`);
  }, 1000));
});

// method="dialog" prevents native network submission. Forms stay disabled until
// every handler is installed, including when modules are unavailable.
const contact = document.querySelector('#contact-form');
contact?.addEventListener('submit', event => {
  event.preventDefault();
  const name = document.querySelector('#contact-name');
  const message = document.querySelector('#contact-message');
  name.value = name.value.trim();
  message.value = message.value.trim();
  name.setCustomValidity(name.value ? '' : 'Enter a fictional name.');
  message.setCustomValidity(message.value.length >= 10 ? '' : 'Enter a fictional message of at least 10 meaningful characters.');
  if (!contact.reportValidity()) return;
  const feedback = document.querySelector('#contact-feedback');
  feedback.textContent = 'Demo validation passed. No enquiry was sent or stored.';
  feedback.className = 'success';
  contact.reset();
});

function cartRows() {
  const cart = getCart();
  return menu.filter(item => cart[item.id]).map(item => ({ ...item, qty: cart[item.id] }));
}

function renderCart() {
  const root = document.querySelector('#cart-items');
  if (!root) return;
  const rows = cartRows();
  root.replaceChildren();
  if (!rows.length) root.innerHTML = '<p class="muted">Your cart is empty. Explore the menu to add something delicious.</p>';
  for (const item of rows) {
    const row = document.createElement('div');
    row.className = 'cart-item';
    row.innerHTML = `<div><div class="item-title">${item.name}</div><small>${money(item.price)} each</small></div><div class="qty-controls"><button type="button" aria-label="Remove one ${item.name}" data-qty="${item.id}" data-delta="-1">−</button><span>${item.qty}</span><button type="button" aria-label="Add one ${item.name}" data-qty="${item.id}" data-delta="1">+</button></div>`;
    row.querySelectorAll('button').forEach(button => {
      button.disabled = processing || (button.dataset.delta === '1' && item.qty >= MAX_QUANTITY);
    });
    root.append(row);
  }
  const subtotal = rows.reduce((sum, item) => sum + item.qty * item.price, 0);
  const mode = document.querySelector('input[name="orderType"]:checked')?.value;
  const delivery = mode === 'delivery' && rows.length ? 10 : 0;
  document.querySelector('#subtotal').textContent = money(subtotal);
  document.querySelector('#delivery-fee').textContent = money(delivery);
  document.querySelector('#grand-total').textContent = money(subtotal + delivery);
  document.querySelector('#checkout-button').disabled = processing || !rows.length;
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-qty]');
  if (!button || button.disabled || processing || !productIds.has(button.dataset.qty)) return;
  const delta = Number(button.dataset.delta);
  if (delta !== 1 && delta !== -1) return;
  const cart = getCart();
  const id = button.dataset.qty;
  const before = cartRows();
  const index = before.findIndex(item => item.id === id);
  const restoreFocus = document.activeElement === button;
  const qty = Math.min(MAX_QUANTITY, Math.max(0, (cart[id] || 0) + delta));
  if (qty) cart[id] = qty;
  else delete cart[id];
  saveCart(cart);
  renderCart();
  if (restoreFocus) {
    const nextId = qty ? id : (before[index + 1]?.id || before[index - 1]?.id);
    const controls = [...document.querySelectorAll('[data-qty]')].filter(control => control.dataset.qty === nextId && !control.disabled);
    // At the maximum, the + button is disabled; keep focus on the available −.
    const replacement = controls.find(control => control.dataset.delta === button.dataset.delta) || controls[0];
    (replacement || document.querySelector('#cart-heading')).focus();
  }
  const name = before[index]?.name || 'Item';
  announceCart(qty ? `${name} quantity ${qty}.` : `${name} removed.`);
});

const checkout = document.querySelector('#checkout-form');
const checkoutFields = checkout?.querySelector('.demo-form-fields');
const orderTypes = ['dinein', 'takeaway', 'delivery'];
const options = {
  'table-number': ['Table 01', 'Table 02', 'Table 03', 'Table 04'],
  'pickup-time': ['In 15 minutes', 'In 30 minutes', 'In 45 minutes'],
  'delivery-area': ['Business Bay', 'Downtown Dubai', 'Jumeirah']
};

function updateMode() {
  if (processing) return;
  const mode = document.querySelector('input[name="orderType"]:checked')?.value;
  for (const type of orderTypes) {
    const panel = document.querySelector(`#${type}-fields`);
    if (!panel) continue;
    panel.hidden = type !== mode;
    panel.querySelectorAll('input,select,textarea').forEach(control => {
      control.disabled = type !== mode;
      control.required = type === mode;
      control.setCustomValidity('');
    });
  }
  renderCart();
}
document.querySelectorAll('input[name="orderType"]').forEach(input => input.addEventListener('change', () => {
  updateMode();
  announceCart('Order type updated.');
}));
document.querySelectorAll('#contact-form input, #contact-form textarea, #checkout-form input, #checkout-form select').forEach(control => {
  control.addEventListener('input', () => control.setCustomValidity(''));
  control.addEventListener('change', () => control.setCustomValidity(''));
});

function validateCheckout() {
  updateMode();
  const mode = document.querySelector('input[name="orderType"]:checked')?.value;
  const scenario = document.querySelector('input[name="paymentScenario"]:checked')?.value;
  const status = document.querySelector('#checkout-status');
  if (!orderTypes.includes(mode) || !['approved', 'declined'].includes(scenario)) {
    status.textContent = 'Choose a valid order type and payment simulation result.';
    status.className = 'error';
    return null;
  }
  const name = document.querySelector('#checkout-name');
  name.value = name.value.trim();
  const letters = name.value.match(/\p{L}/gu) || [];
  const validName = letters.length >= 2 && name.value.length <= 40 && /^[\p{L}\p{M}\s.'’\-]+$/u.test(name.value);
  name.setCustomValidity(validName ? '' : 'Enter a fictional name with at least two letters (maximum 40 characters).');
  const selectId = { dinein: 'table-number', takeaway: 'pickup-time', delivery: 'delivery-area' }[mode];
  const select = document.getElementById(selectId);
  select.setCustomValidity(options[selectId].includes(select.value) ? '' : 'Choose one of the listed options.');
  if (mode === 'delivery') {
    const address = document.querySelector('#delivery-address');
    address.value = address.value.trim();
    const meaningful = address.value.length >= 10 && address.value.length <= 120 && address.value.split(/\s+/).length >= 2 && (address.value.match(/\p{L}/gu) || []).length >= 3;
    address.setCustomValidity(meaningful ? '' : 'Enter a fictional address of 10–120 characters, including at least two words.');
  }
  if (!checkout.reportValidity() || !cartRows().length) return null;
  return { mode, scenario };
}

checkout?.addEventListener('submit', event => {
  event.preventDefault();
  if (processing) return;
  const transaction = validateCheckout();
  if (!transaction) return;
  processing = true;
  checkoutFields.disabled = true;
  checkout.setAttribute('aria-busy', 'true');
  renderCart();
  const status = document.querySelector('#checkout-status');
  status.textContent = 'Processing simulated payment…';
  status.className = 'muted';
  setTimeout(() => {
    try {
      if (transaction.scenario === 'declined') {
        status.textContent = 'Simulated payment declined. No money was charged. Try the approved demo option.';
        status.className = 'error';
      } else {
        const ref = 'DEMO-' + Date.now().toString(36).toUpperCase();
        saveCart({});
        checkout.reset();
        status.textContent = `Simulated payment successful. Demo order ${ref} confirmed. No real payment, order fulfilment or delivery took place. No personal or card data was transmitted.`;
        status.className = 'success';
      }
    } finally {
      processing = false;
      checkoutFields.disabled = false;
      checkout.removeAttribute('aria-busy');
      updateMode();
    }
  }, 650);
});

window.addEventListener('storage', event => {
  if (!processing && storageAvailable && (event.key === STORAGE || event.key === null)) {
    refreshCount();
    renderCart();
  }
});

// Last initialization step: privacy defaults remain if setup fails earlier.
for (const form of [contact, checkout]) {
  if (!form) continue;
  form.querySelector('.demo-form-fields').disabled = false;
  form.querySelector('[data-form-unavailable]').hidden = true;
}
updateMode();
