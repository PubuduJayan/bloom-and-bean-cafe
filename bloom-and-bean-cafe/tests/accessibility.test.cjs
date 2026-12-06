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


  async function keypress(key) {
    const spec={key,code:key,windowsVirtualKeyCode:key==='Tab'?9:13};
    if(key==='Enter') { spec.text=String.fromCharCode(13); spec.unmodifiedText=spec.text; }
    await send('Input.dispatchKeyEvent',{type:'keyDown',...spec});
    await send('Input.dispatchKeyEvent',{type:'keyUp',...spec});await sleep(20);
  }
  async function tabTo(selector) {
    for(let i=0;i<100;i++) { if(await evaluate('document.activeElement.matches('+JSON.stringify(selector)+')'))return;await keypress('Tab'); }
    throw Error('Keyboard could not reach '+selector);
  }
  async function axName(selector) {
    const object=await send('Runtime.evaluate',{expression:'document.querySelector('+JSON.stringify(selector)+')'});
    const result=await send('Accessibility.getPartialAXTree',{objectId:object.result.objectId,fetchRelatives:false});
    return result.nodes[0].name?.value;
  }
  const focused=()=>evaluate("({id:document.activeElement.dataset.qty,delta:document.activeElement.dataset.delta,heading:document.activeElement.id,focusVisible:document.activeElement.matches(':focus-visible')})");
  const announcement=()=>evaluate("document.querySelector('#cart-feedback').textContent");
  function ratio(a,b) { const lum=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0); const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }
  await test('all six pages: accessible header names and a successful favicon request',async()=>{
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    for(const page of pages) {
      await navigate(page);
      assert.match(await axName('a.brand'), /Bloom & Bean.*CAF\u00c9.*DUBAI/i);
      assert.match(await axName('#nav-toggle'),/Menu/);
      assert.equal(await evaluate("fetch(document.querySelector('link[rel=icon]').href).then(r=>r.status)"),200);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  });
  await test('menu heading order and unique product-specific Add names',async()=>{
    await navigate('menu');
    assert.deepEqual(await evaluate("[...document.querySelectorAll('main h1,main h2,main h3')].slice(0,3).map(e=>e.tagName)"),['H1','H2','H3']);
    assert.equal(await evaluate("new Set([...document.querySelectorAll('[data-add]')].map(b=>b.getAttribute('aria-label'))).size"),16);
    assert.equal(await evaluate("[...document.querySelectorAll('[data-add]')].every(b=>b.getAttribute('aria-label')==='Add to cart: '+b.closest('article').querySelector('h3').textContent)"),true);
  });
  await test('add feedback preserves label-in-name and announces item/count/total',async()=>{
    await evaluate('localStorage.clear()');await navigate('menu');await tabTo('[data-add=espresso]');await keypress('Enter');await sleep(80);
    assert.match(await announcement(),/Classic Espresso added\. 1 item in cart\. Total AED 14\.00/);
    assert.equal(await evaluate("document.querySelector('[data-add=espresso]').getAttribute('aria-label').startsWith(document.querySelector('[data-add=espresso]').textContent)"),true);
    await sleep(1100);
    assert.equal(await axName('[data-add=espresso]'),'Add to cart: Classic Espresso');
  });
  await test('increment/decrement retain keyboard focus and update persistent polite status',async()=>{
    await seed();await tabTo('[data-qty=espresso][data-delta="1"]');
    await evaluate("document.querySelector('#cart-feedback').dataset.testMarker='persistent'");
    await keypress('Enter');await sleep(80);
    assert.deepEqual(await focused(),{id:'espresso',delta:'1',heading:'',focusVisible:true});
    assert.equal((await totals()).total,'AED 66.00');assert.match(await announcement(),/quantity 3.*4 items.*AED 66\.00/);
    assert.equal(await evaluate("document.querySelector('#cart-feedback').dataset.testMarker"),'persistent');
    await tabTo('[data-qty=espresso][data-delta="-1"]');await keypress('Enter');await sleep(80);
    assert.equal((await focused()).delta,'-1');assert.equal((await focused()).id,'espresso');
    assert.equal(await evaluate("document.querySelector('#cart-feedback').getAttribute('role')"),'status');
    assert.equal(await evaluate("document.querySelector('#cart-feedback').getAttribute('aria-live')"),'polite');
    assert.equal(await evaluate("document.querySelector('#cart-feedback').getAttribute('aria-atomic')"),'true');
  });
  await test('maximum quantity transfers focus from disabled plus to available minus',async()=>{
    await seed('{"espresso":98}');await tabTo('[data-qty=espresso][data-delta="1"]');await keypress('Enter');
    assert.equal((await focused()).id,'espresso');assert.equal((await focused()).delta,'-1');
    assert.equal(await evaluate("document.querySelector('[data-qty=espresso][data-delta=\"1\"]').disabled"),true);
  });
  await test('removal focuses next item, previous item and finally the empty-cart heading',async()=>{
    await seed('{"espresso":1,"latte":1,"matcha":1}');
    await tabTo('[data-qty=latte][data-delta="-1"]');await keypress('Enter');assert.equal((await focused()).id,'matcha');
    await keypress('Enter');assert.equal((await focused()).id,'espresso');
    await keypress('Enter');await sleep(80);
    assert.equal((await focused()).heading,'cart-heading');assert.equal((await focused()).focusVisible,true);
    assert.match(await announcement(),/removed\. Your cart is empty\. Total AED 0\.00/);
    assert.equal((await totals()).disabled,true);
  });
  await test('non-focused cart updates do not steal focus from the customer field',async()=>{
    await seed();await tabTo('#checkout-name');await click('[data-qty=espresso][data-delta="1"]');
    assert.equal(await evaluate('document.activeElement.id'),'checkout-name');
  });
  await test('order-mode fee changes are announced',async()=>{
    await seed();await click('[name=orderType][value=delivery]');await sleep(80);
    assert.match(await announcement(),/Order type updated\. 3 items in cart\. Total AED 62\.00/);
  });
  await test('payment radios share a named native fieldset and keep individual names',async()=>{
    await seed();
    assert.equal(await evaluate("document.querySelector('fieldset.demo-payment > legend').textContent"),'Payment simulation');
    assert.equal(await axName('fieldset.demo-payment'),'Payment simulation');
    assert.match(await axName('[name=paymentScenario][value=approved]'),/4242.*simulated approval/);
    assert.match(await axName('[name=paymentScenario][value=declined]'),/0002.*simulated decline/);
    assert.equal(await evaluate("document.querySelector('.cart-link').getAttribute('aria-current')"),'page');
  });
  await test('text/select/textarea borders exceed 3:1 against both adjacent backgrounds',async()=>{
    for(const page of ['contact','checkout']) {
      await navigate(page);
      const colours=await evaluate("[...document.querySelectorAll('input:not([type=radio]),select,textarea')].map(e=>({border:getComputedStyle(e).borderTopColor,inside:getComputedStyle(e).backgroundColor,outside:getComputedStyle(e.closest('.form-card')).backgroundColor}))");
      for(const colour of colours) {
        const rgb=value=>value.match(/\\d+/g).map(Number).slice(0,3);
        // Literal RegExp avoids escaping through the generated source template.
        const parse=value=>value.slice(value.indexOf('(')+1,value.indexOf(')')).split(',').map(Number).slice(0,3);
        assert.ok(ratio(parse(colour.border),parse(colour.inside))>=3);
        assert.ok(ratio(parse(colour.border),parse(colour.outside))>=3);
      }
    }
    assert.deepEqual(events.filter(e=>e.method==='Runtime.exceptionThrown'),[]);
    assert.deepEqual(events.filter(e=>e.method==='Network.responseReceived'&&e.params.response.status>=400),[]);
  });
  console.log('\n'+passed+' targeted accessibility groups passed.');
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
