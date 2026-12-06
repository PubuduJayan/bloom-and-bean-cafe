// Dependency-free browser regression checks. Run: node tests/frontend.test.cjs
// Requires Node.js 22+ and an installed Chromium browser (BLOOM_BROWSER overrides).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const pages = ['index', 'about', 'menu', 'gallery', 'contact', 'checkout'];
const key = 'bloombean-demo-cart-v1';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bloom-tests-'));
const events = [];
let browser, socket, send, evaluate, origin;
let passed = 0;

const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.setHeader('Content-Type', {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.webp': 'image/webp'
  }[path.extname(file)] || 'application/octet-stream');
  response.end(fs.readFileSync(file));
});

async function test(name, action) {
  await action();
  passed++;
  console.log('PASS ' + name);
}

async function navigate(page, scripts = true) {
  await send('Page.navigate', { url: `${origin}/${page}.html` });
  for (let i = 0; i < 100; i++) {
    await sleep(30);
    if (await evaluate(`location.pathname === '/${page}.html' && document.readyState === 'complete' && ${scripts ? "(!document.querySelector('#menu-grid') || document.querySelectorAll('[data-add]').length === 16) && (!document.querySelector('[data-form-unavailable]') || document.querySelector('[data-form-unavailable]').hidden)" : 'true'}`)) return;
  }
  throw Error('Page did not initialize: ' + page);
}

async function fill(selector, value) {
  await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
}
const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const submit = () => evaluate(`document.querySelector('#checkout-form').requestSubmit()`);
const status = () => evaluate(`document.querySelector('#checkout-status').textContent`);
const totals = () => evaluate(`({ count: document.querySelector('#cart-count').textContent, subtotal: document.querySelector('#subtotal').textContent, total: document.querySelector('#grand-total').textContent, disabled: document.querySelector('#checkout-button').disabled })`);

async function seed(raw = '{"espresso":2,"latte":1}') {
  await evaluate(`localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(raw)})`);
  await navigate('checkout');
}
async function validCheckout(mode = 'takeaway') {
  await fill('#checkout-name', 'Demo Guest');
  await click(`[name=orderType][value=${mode}]`);
  if (mode === 'dinein') await fill('#table-number', 'Table 01');
  if (mode === 'takeaway') await fill('#pickup-time', 'In 15 minutes');
  if (mode === 'delivery') {
    await fill('#delivery-area', 'Business Bay');
    await fill('#delivery-address', 'Example Building, Demo Street');
  }
}
function submissionRequests(since) {
  return events.slice(since).filter(event => event.method === 'Network.requestWillBeSent' &&
    (['Document', 'Fetch', 'XHR'].includes(event.params.type) || event.params.request.method !== 'GET'));
}

(async () => {
  const executable = [process.env.BLOOM_BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean).find(file => fs.existsSync(file));
  assert.ok(executable, 'Install nothing automatically: set BLOOM_BROWSER to an existing Chromium executable.');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
  browser = spawn(executable, ['--headless=new', '--no-sandbox', '--disable-gpu',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
  { windowsHide: true, stdio: 'ignore' });
  let launchError;
  browser.on('error', error => { launchError = error; });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !fs.existsSync(portFile) && !launchError; i++) await sleep(100);
  if (launchError) throw launchError;
  assert.ok(fs.existsSync(portFile), 'Browser debugging port did not start.');
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(5000) })).json();
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (!message.id) { events.push(message); return; }
    const promise = pending.get(message.id);
    if (!promise) return;
    pending.delete(message.id);
    clearTimeout(promise.timeout);
    if (message.error) promise.reject(Error(JSON.stringify(message.error)));
    else promise.resolve(message.result);
  });
  send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timeout = setTimeout(() => { pending.delete(id); reject(Error('Timed out: ' + method)); }, 10000);
    pending.set(id, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id, method, params }));
  });
  evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  for (const domain of ['Page', 'Runtime', 'Network', 'Log']) await send(domain + '.enable');
  console.log('Browser: ' + (await send('Browser.getVersion')).product);

  for (const page of pages) {
    await test(page + ': load, images and responsive layouts at 360/390/768/1440', async () => {
      await navigate(page);
      await evaluate(`Promise.all([...document.images].map(image => { image.loading = 'eager'; return image.decode().catch(() => {}); }))`);
      assert.equal(await evaluate(`[...document.images].filter(image => !image.naturalWidth).length`), 0);
      for (const width of [360, 390, 768, 1440]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 });
        assert.ok(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), page + ' overflows at ' + width);
      }
    });
  }
  await test('all 36 header navigation combinations', async () => {
    for (const source of pages) for (const destination of pages) {
      await navigate(source);
      await click(`#primary-nav a[href="${destination}.html"]`);
      for (let i = 0; i < 100; i++) {
        if (await evaluate(`location.pathname === '/${destination}.html' && document.readyState === 'complete'`)) break;
        await sleep(20);
      }
      assert.equal(await evaluate('location.pathname'), '/' + destination + '.html');
    }
  });
  await test('mobile navigation opens/closes and updates aria-expanded', async () => {
    await navigate('index');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 1, mobile: true });
    await click('#nav-toggle');
    assert.equal(await evaluate(`document.querySelector('#nav-toggle').getAttribute('aria-expanded')`), 'true');
    await click('#nav-toggle');
    assert.equal(await evaluate(`document.querySelector('#nav-toggle').getAttribute('aria-expanded')`), 'false');
  });
  await test('category counts and active states', async () => {
    await navigate('menu');
    for (const [category, count] of Object.entries({ Coffee: 6, Tea: 1, Bakery: 6, Food: 3, All: 16 })) {
      await click(`[data-filter=${category}]`);
      assert.equal(await evaluate(`document.querySelectorAll('[data-add]').length`), count);
      assert.equal(await evaluate(`document.querySelector('[data-filter=${category}]').getAttribute('aria-pressed')`), 'true');
    }
  });
  await test('add, reload, increment, remove, empty cart and AED totals', async () => {
    await evaluate('localStorage.clear()');
    await click('[data-add=espresso]'); await click('[data-add=espresso]'); await click('[data-add=latte]');
    await navigate('checkout');
    assert.deepEqual(await totals(), { count: '3', subtotal: 'AED 52.00', total: 'AED 52.00', disabled: false });
    await navigate('checkout');
    assert.equal((await totals()).total, 'AED 52.00');
    await click('[data-qty=espresso][data-delta="1"]');
    assert.equal((await totals()).total, 'AED 66.00');
    await click('[data-qty=latte][data-delta="-1"]');
    assert.equal((await totals()).total, 'AED 42.00');
    for (let i = 0; i < 3; i++) await click('[data-qty=espresso][data-delta="-1"]');
    assert.deepEqual(await totals(), { count: '0', subtotal: 'AED 0.00', total: 'AED 0.00', disabled: true });
    await click('[name=orderType][value=delivery]');
    assert.equal((await totals()).total, 'AED 0.00');
  });
  await test('corrupted and invalid storage; valid entries survive mixed data', async () => {
    for (const raw of ['{bad', 'null', '[]', '42', '"text"',
      '{"espresso":0}', '{"espresso":-2}', '{"espresso":1.5}', '{"espresso":100}',
      '{"espresso":9007199254740992}', '{"espresso":"NaN"}', '{"espresso":"Infinity"}',
      '{"espresso":1e999}', '{"espresso":null}', '{"espresso":true}', '{"espresso":"2"}',
      '{"unknown":3}', '{"__proto__":4}', '{"espresso":{"qty":2}}']) {
      await seed(raw);
      assert.deepEqual(await totals(), { count: '0', subtotal: 'AED 0.00', total: 'AED 0.00', disabled: true }, raw);
    }
    await seed('{"espresso":2,"latte":1.5,"unknown":99,"croissant":1}');
    assert.deepEqual(await totals(), { count: '3', subtotal: 'AED 43.00', total: 'AED 43.00', disabled: false });
  });
  await test('maximum 99 per product enforced when adding and incrementing', async () => {
    await seed('{"espresso":99}');
    assert.equal(await evaluate(`document.querySelector('[data-delta="1"]').disabled`), true);
    await navigate('menu');
    await click('[data-add=espresso]');
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('${key}')).espresso`), 99);
  });

  for (const mode of ['dinein', 'takeaway', 'delivery']) {
    await test(mode + ': required active fields, correct fee and successful payment', async () => {
      await seed();
      await fill('#checkout-name', 'Demo Guest');
      await click(`[name=orderType][value=${mode}]`);
      assert.equal(await evaluate(`document.querySelector('#checkout-form').checkValidity()`), false);
      await submit();
      assert.equal(await status(), '');
      assert.equal(await evaluate(`[...document.querySelectorAll('[id$="-fields"]')].every(panel => [...panel.querySelectorAll('input,select')].every(control => control.disabled === panel.hidden && control.required !== panel.hidden))`), true);
      await validCheckout(mode);
      assert.equal((await totals()).total, mode === 'delivery' ? 'AED 62.00' : 'AED 52.00');
      const since = events.length;
      await submit();
      assert.equal(await status(), 'Processing simulated payment…');
      await sleep(800);
      assert.match(await status(), /Simulated payment successful/);
      assert.equal((await totals()).count, '0');
      assert.deepEqual(submissionRequests(since), []);
    });
  }
  await test('invalid names and meaningless addresses rejected; Unicode names accepted', async () => {
    await seed(); await validCheckout('delivery');
    for (const name of ['  ', '1234', 'A', 'Demo <Guest>', 'x'.repeat(41)]) {
      await fill('#checkout-name', name); await submit();
      assert.equal(await evaluate(`document.querySelector('#checkout-form').getAttribute('aria-busy')`), null, name);
    }
    await fill('#checkout-name', 'ليلى حسن');
    for (const address of ['          ', 'short', '1234567890', 'DemoStreetOnly', 'x'.repeat(121)]) {
      await fill('#delivery-address', address); await submit();
      assert.equal(await evaluate(`document.querySelector('#checkout-form').getAttribute('aria-busy')`), null, address);
    }
    await fill('#delivery-address', 'Example Building, Demo Street'); await submit(); await sleep(800);
    assert.match(await status(), /successful/);
  });
  await test('tampered order mode, payment scenario and select options are revalidated', async () => {
    for (const scenario of ['mode', 'payment', 'table', 'pickup', 'area']) {
      await seed(); await validCheckout(scenario === 'table' ? 'dinein' : scenario === 'area' ? 'delivery' : 'takeaway');
      await evaluate(`(() => {
        const test = '${scenario}';
        if (test === 'mode') document.querySelector('[name=orderType]:checked').value = 'invalid';
        else if (test === 'payment') document.querySelector('[name=paymentScenario]:checked').value = 'invalid';
        else { const select = document.querySelector('#' + ({table:'table-number',pickup:'pickup-time',area:'delivery-area'}[test])); select.add(new Option('Forged', 'forged')); select.value = 'forged'; }
        document.querySelector('#checkout-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      })()`);
      assert.equal(await evaluate(`document.querySelector('#checkout-form').getAttribute('aria-busy')`), null, scenario);
      assert.equal((await totals()).count, '3');
    }
  });
  await test('decline retains cart and unlocks controls for retry', async () => {
    await seed(); await validCheckout(); await click('[name=paymentScenario][value=declined]');
    await submit(); await sleep(800);
    assert.match(await status(), /declined/);
    assert.equal((await totals()).total, 'AED 52.00');
    assert.equal((await totals()).disabled, false);
    assert.equal(await evaluate(`document.querySelector('.demo-form-fields').disabled`), false);
    await click('[name=paymentScenario][value=approved]'); await submit(); await sleep(800);
    assert.match(await status(), /successful/);
  });
  await test('duplicate clicks/events and cart changes generate exactly one confirmation', async () => {
    await seed(); await validCheckout('delivery');
    await evaluate(`window.confirmations = []; new MutationObserver(() => {
      const text = document.querySelector('#checkout-status').textContent;
      if (text.includes('successful')) window.confirmations.push(text);
    }).observe(document.querySelector('#checkout-status'), { childList: true });`);
    const since = events.length;
    await submit();
    assert.equal(await evaluate(`document.querySelector('.demo-form-fields').disabled`), true);
    assert.equal(await evaluate(`[...document.querySelectorAll('#checkout-form input,#checkout-form select,#checkout-form button,[data-qty]')].every(control => control.matches(':disabled'))`), true);
    await evaluate(`for (let i = 0; i < 10; i++) {
      document.querySelector('#checkout-button').click();
      document.querySelector('[data-qty=espresso][data-delta="1"]').click();
      document.querySelector('#checkout-form').requestSubmit();
      document.querySelector('#checkout-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }`);
    assert.equal((await totals()).total, 'AED 62.00');
    await sleep(800);
    assert.equal(await evaluate('window.confirmations.length'), 1);
    assert.equal((await totals()).count, '0');
    assert.deepEqual(submissionRequests(since), []);
  });

  await test('contact rejects blank, malformed email, short and whitespace messages', async () => {
    await navigate('contact');
    assert.equal(await evaluate(`document.querySelector('form').checkValidity()`), false);
    await fill('#contact-name', 'Demo Visitor'); await fill('#contact-email', 'bad'); await fill('#contact-message', 'Fictional enquiry');
    assert.equal(await evaluate(`document.querySelector('form').checkValidity()`), false);
    await fill('#contact-email', 'demo@example.test');
    for (const message of ['short', '          ']) {
      await fill('#contact-message', message);
      await evaluate(`document.querySelector('form').requestSubmit()`);
      assert.equal(await evaluate(`document.querySelector('#contact-feedback').textContent`), '');
    }
    await fill('#contact-message', 'A fictional enquiry for the demo');
    const since = events.length;
    await evaluate(`document.querySelector('form').requestSubmit()`);
    assert.match(await evaluate(`document.querySelector('#contact-feedback').textContent`), /No enquiry was sent or stored/);
    assert.equal(await evaluate(`[...document.querySelectorAll('input,textarea')].every(control => !control.value)`), true);
    assert.deepEqual(submissionRequests(since), []);
    assert.equal(await evaluate(`Object.keys(localStorage).every(key => key === '${key}')`), true);
  });

  for (const page of ['contact', 'checkout']) {
    await test(page + ': JavaScript disabled keeps controls disabled and prevents GET/POST', async () => {
      await send('Emulation.setScriptExecutionDisabled', { value: true });
      await navigate(page, false);
      assert.equal(await evaluate(`document.querySelector('[data-form-unavailable]').hidden`), false);
      assert.equal(await evaluate(`[...document.querySelectorAll('form input,form textarea,form select,form button')].every(control => control.matches(':disabled'))`), true);
      const since = events.length;
      // DevTools can force submission even when scripts on the page are disabled.
      // Exercise native submission with both the disabled default and controls force-enabled.
      await evaluate(`document.querySelector('form').requestSubmit(); document.querySelector('.demo-form-fields').disabled = false;
        for (const control of document.querySelectorAll('form input,form textarea')) if (control.type !== 'radio') control.value = control.type === 'email' ? 'demo@example.test' : 'Fictional Demo Text';
        document.querySelector('form').noValidate = true;
        document.querySelector('form').requestSubmit();
        HTMLFormElement.prototype.submit.call(document.querySelector('form'));`);
      await sleep(150);
      assert.equal(await evaluate('location.search'), '');
      assert.equal(await evaluate('location.pathname'), '/' + page + '.html');
      assert.deepEqual(submissionRequests(since), []);
      await send('Emulation.setScriptExecutionDisabled', { value: false });
    });
  }
  await test('failed module loading also leaves forms safely disabled', async () => {
    await send('Network.setBlockedURLs', { urls: ['*/js/main.js'] });
    for (const page of ['contact', 'checkout']) {
      await navigate(page, false);
      assert.equal(await evaluate(`document.querySelector('.demo-form-fields').disabled`), true);
      assert.equal(await evaluate(`document.querySelector('[data-form-unavailable]').hidden`), false);
    }
    await send('Network.setBlockedURLs', { urls: [] });
  });

  for (const method of ['getItem', 'setItem']) {
    await test('storage ' + method + ' failure: in-memory cart, warning and successful payment', async () => {
      const script = await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(Storage.prototype, '${method}', { value() { throw new DOMException('Storage unavailable', 'SecurityError'); } });` });
      await navigate('menu');
      await click('[data-add=espresso]'); await click('[data-add=espresso]');
      assert.match(await evaluate(`document.querySelector('#cart-storage-feedback').textContent`), /Cart saving is unavailable/);
      assert.equal(await evaluate(`document.querySelector('#cart-count').textContent`), '2');
      // In-memory fallback is deliberately page-local; seed checkout's memory via
      // its real delegated add handler, then exercise the normal checkout flow.
      await navigate('checkout');
      await evaluate(`const button = document.createElement('button'); button.dataset.add = 'espresso'; document.body.append(button); button.click(); button.remove();`);
      await validCheckout();
      assert.equal((await totals()).count, '1');
      await submit(); await sleep(800);
      assert.match(await status(), /successful/);
      assert.equal((await totals()).count, '0');
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
      await navigate('checkout'); // Restore native Storage methods in a fresh document.
    });
  }
  await test('write failure during confirmation is caught and clears fallback cart', async () => {
    await seed(); await validCheckout();
    await evaluate(`Storage.prototype.setItem = () => { throw new DOMException('Quota full', 'QuotaExceededError'); };`);
    await submit(); await sleep(800);
    assert.match(await status(), /successful/);
    assert.equal((await totals()).count, '0');
    assert.match(await evaluate(`document.querySelector('#cart-storage-feedback').textContent`), /Cart saving is unavailable/);
  });
  await test('rapid add feedback resets', async () => {
    await navigate('menu'); await click('[data-add=espresso]'); await click('[data-add=espresso]');
    await sleep(1100);
    assert.equal(await evaluate(`document.querySelector('[data-add=espresso]').textContent`), 'Add to cart');
  });
  await test('no uncaught JavaScript exceptions', async () => {
    assert.deepEqual(events.filter(event => event.method === 'Runtime.exceptionThrown'), []);
  });

  if (process.env.BLOOM_SCREENSHOTS) {
    fs.mkdirSync(process.env.BLOOM_SCREENSHOTS, { recursive: true });
    for (const page of ['contact', 'checkout']) for (const width of [390, 1440]) {
      await navigate(page);
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width === 390 });
      const metrics = await send('Page.getLayoutMetrics');
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: metrics.cssContentSize.width, height: metrics.cssContentSize.height, scale: 1 } });
      fs.writeFileSync(path.join(process.env.BLOOM_SCREENSHOTS, `${page}-${width}.png`), Buffer.from(shot.data, 'base64'));
    }
  }
  console.log(`\n${passed} regression groups passed. 24 page/viewport combinations checked.`);
  console.log('Full accessibility/Lighthouse and non-Chromium browsers are not covered by this regression runner.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  if (socket?.readyState === WebSocket.OPEN) {
    try { await send('Browser.close'); } catch { /* Browser may close before replying. */ }
    socket.close();
  }
  browser?.kill();
  server.close();
  // Only remove this run's generated profile, checked to be a direct temp child.
  if (path.dirname(profile) === path.resolve(os.tmpdir()) && path.basename(profile).startsWith('bloom-tests-')) {
    for (let i = 0; i < 5; i++) {
      try { fs.rmSync(profile, { recursive: true, force: true }); break; }
      catch { await sleep(100); }
    }
  }
});
