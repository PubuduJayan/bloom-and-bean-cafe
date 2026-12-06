// Dependency-free browser regression checks. Run: node tests/frontend.test.cjs
// Requires Node.js 22+ and an installed Chromium browser (BLOOM_BROWSER overrides).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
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


  const previousScreenshots = JSON.parse(fs.readFileSync(path.join(root, 'docs/screenshots/manifest.json'), 'utf8')).screenshots;
  const changedScreenshots = new Set(['contact-form', 'checkout-delivery', 'checkout-mobile', 'contact-keyboard-focus']);
  const evidence = { timestamp: new Date().toISOString(), browser: await send('Browser.getVersion'), keyboard: {}, labels: {}, responsive: [], interactions: [], screenshots: [] };
  const saveEvidence = () => fs.writeFileSync(path.join(__dirname, 'evidence/browser-assessment.json'), JSON.stringify(evidence, null, 2));
  async function keypress(key, modifiers = 0) {
    const spec = { key, code: key, windowsVirtualKeyCode: {Tab:9,Enter:13,ArrowDown:40,ArrowRight:39,Escape:27}[key], modifiers };
    if (key === 'Enter') { spec.text = '\r'; spec.unmodifiedText = '\r'; }
    await send('Input.dispatchKeyEvent', {type:'keyDown', ...spec});
    await send('Input.dispatchKeyEvent', {type:'keyUp', ...spec});
    await sleep(20);
  }
  async function tabTo(selector, limit = 90) {
    for (let n = 0; n < limit; n++) {
      if (await evaluate('document.activeElement.matches(' + JSON.stringify(selector) + ')')) return;
      await keypress('Tab');
    }
    throw Error('Keyboard did not reach ' + selector);
  }
  async function screen(name, width, height, selector) {
    if (!changedScreenshots.has(name)) {
      evidence.screenshots.push({ ...previousScreenshots.find(shot => shot.file.endsWith('/' + name + '.png')), retainedFromEarlierAssessment: true });
      return;
    }
    await send('Emulation.setDeviceMetricsOverride', {width,height,deviceScaleFactor:1,mobile:width<768});
    await evaluate("Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>{})}))");
    await evaluate('window.scrollTo(0,0)');
    if (selector) await evaluate("window.scrollTo(0,document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect().top + scrollY - 110)");
    await sleep(200);
    const shot=await send('Page.captureScreenshot',{format:'png'});
    const file=path.join(root,'docs/screenshots',name+'.png');
    fs.writeFileSync(file,Buffer.from(shot.data,'base64'));
    evidence.screenshots.push({file:'docs/screenshots/'+name+'.png',page:await evaluate('location.pathname'),width,height,scrollY:await evaluate('scrollY'),capturedAt:new Date().toISOString(),sha256:require('crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
  }
  for (const page of pages) {
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await navigate(page);
    if(page==='checkout') { await seed(); }
    evidence.labels[page] = await evaluate("[...document.querySelectorAll('input,select,textarea')].map(e=>({id:e.id,type:e.type,name:e.name,labels:[...e.labels].map(l=>l.textContent.trim()),required:e.required,disabled:e.matches(':disabled')}))");
    const trace=[];
    for(let n=0;n<90;n++) {
      await keypress('Tab');
      const state=await evaluate("(()=>{const e=document.activeElement,r=e.getBoundingClientRect(),s=getComputedStyle(e),hit=document.elementFromPoint(Math.min(innerWidth-1,Math.max(0,r.x+r.width/2)),Math.min(innerHeight-1,Math.max(0,r.y+r.height/2)));return {tag:e.tagName,id:e.id,name:e.getAttribute('aria-label')||e.labels?.[0]?.textContent.trim()||e.textContent.trim().slice(0,90),href:e.getAttribute('href'),focusVisible:e.matches(':focus-visible'),outline:s.outlineStyle,outlineWidth:s.outlineWidth,outlineColor:s.outlineColor,rect:r.toJSON(),centerUnobscured:hit===e||e.contains(hit),disabled:e.matches(':disabled')}})()");
      if(state.tag==='BODY') break;
      if(trace.length && state.href==='#main') break;
      trace.push(state);
    }
    evidence.keyboard[page]={trace,focusOutlineFailures:trace.filter(e=>!e.focusVisible||e.outline==='none'||parseFloat(e.outlineWidth)<1),obscured:trace.filter(e=>!e.centerUnobscured)};
    await navigate(page);
    for(const width of [360,390,768,1440]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<768});
      evidence.responsive.push({page,width,...await evaluate("({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,gridColumns:getComputedStyle(document.querySelector('#menu-grid,.gallery-grid,.checkout-grid,.split,.hero')||document.body).gridTemplateColumns,navVisible:getComputedStyle(document.querySelector('#primary-nav')).display!=='none'})")});
    }
    saveEvidence();
    console.log('Collected keyboard, labels and layout: '+page);
  }
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await navigate('index');
  await tabTo('.skip'); await keypress('Enter');
  evidence.interactions.push({test:'skip-link-enter',...await evaluate("({hash:location.hash,active:document.activeElement.id})")});
  await keypress('Tab');
  evidence.interactions.push({test:'skip-link-next-tab',...await evaluate("({text:document.activeElement.textContent,insideMain:!!document.activeElement.closest('main')})")});
  await navigate('index');
  await tabTo('#nav-toggle'); await keypress('Enter');
  evidence.interactions.push({test:'mobile-nav-enter',expanded:await evaluate("document.querySelector('#nav-toggle').getAttribute('aria-expanded')")});
  await keypress('Tab');
  evidence.interactions.push({test:'mobile-nav-first-link',...await evaluate("({text:document.activeElement.textContent,href:document.activeElement.getAttribute('href'),focus:document.activeElement.matches(':focus-visible')})")});
  await keypress('Tab',8);
  evidence.interactions.push({test:'mobile-nav-shift-tab',active:await evaluate('document.activeElement.id')});
  await keypress('Enter');
  evidence.interactions.push({test:'mobile-nav-close-enter',expanded:await evaluate("document.querySelector('#nav-toggle').getAttribute('aria-expanded')")});
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await navigate('menu'); await tabTo('[data-filter=Tea]'); await keypress('Enter');
  evidence.interactions.push({test:'keyboard-menu-filter',count:await evaluate("document.querySelectorAll('[data-add]').length"),pressed:await evaluate("document.querySelector('[data-filter=Tea]').getAttribute('aria-pressed')")});
  await tabTo('[data-add=matcha]'); await keypress('Enter');
  evidence.interactions.push({test:'keyboard-add-cart',badge:await evaluate("document.querySelector('#cart-count').textContent")});
  await navigate('contact'); await tabTo('#contact-name'); await send('Input.insertText',{text:'Demo Visitor'});
  await keypress('Tab'); await send('Input.insertText',{text:'demo@example.test'});
  await keypress('Tab'); await send('Input.insertText',{text:'A fictional enquiry for assessment testing.'});
  await keypress('Tab'); await keypress('Enter');
  evidence.interactions.push({test:'keyboard-contact-submit',feedback:await evaluate("document.querySelector('#contact-feedback').textContent"),query:await evaluate('location.search')});
  await seed(); await validCheckout('takeaway');
  await tabTo('#checkout-button'); await keypress('Enter'); await sleep(800);
  evidence.interactions.push({test:'keyboard-checkout-submit',feedback:await status(),query:await evaluate('location.search')});
  await seed(); await navigate('checkout'); await tabTo('[name=orderType][value=takeaway]'); await keypress('ArrowRight');
  evidence.interactions.push({test:'keyboard-order-radio-arrow',selected:await evaluate("document.querySelector('[name=orderType]:checked').value"),deliveryShown:await evaluate("!document.querySelector('#delivery-fields').hidden")});
  await tabTo('#delivery-area'); await keypress('ArrowDown');
  evidence.interactions.push({test:'keyboard-delivery-select-arrow',value:await evaluate("document.querySelector('#delivery-area').value")});
  await seed(); await tabTo('[data-qty=espresso][data-delta="1"]'); await keypress('Enter');
  evidence.interactions.push({test:'keyboard-quantity-focus-after-update',...await evaluate("({activeTag:document.activeElement.tagName,activeId:document.activeElement.id,total:document.querySelector('#grand-total').textContent})")});
  await seed('{"espresso":1}'); await tabTo('[data-qty=espresso][data-delta="-1"]'); await keypress('Enter');
  evidence.interactions.push({test:'keyboard-last-removal-focus',...await evaluate("({activeTag:document.activeElement.tagName,activeId:document.activeElement.id,total:document.querySelector('#grand-total').textContent})")});
  await navigate('index'); await evaluate('localStorage.clear()'); await navigate('index');
  await screen('home-desktop',1440,1000);
  await screen('home-mobile',390,844);
  await navigate('menu'); await screen('menu-desktop',1440,1100,'#menu-grid');
  await navigate('gallery'); await screen('gallery-desktop',1440,1100,'.gallery-grid');
  await navigate('contact'); await screen('contact-form',1440,1000,'#contact-form');
  await seed(); await validCheckout('delivery'); await screen('checkout-delivery',1440,1200,'#checkout-form');
  await screen('checkout-mobile',390,844,'#checkout-form');
  await screen('checkout-mobile-cart',390,844,'.summary');
  // Capture the genuine focus ring for assessment evidence.
  await navigate('contact'); await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await tabTo('#contact-name');
  await screen('contact-keyboard-focus',390,844,'#contact-form');
  evidence.consoleExceptions=events.filter(e=>e.method==='Runtime.exceptionThrown');
  evidence.consoleErrors=events.filter(e=>e.method==='Log.entryAdded'&&e.params.entry.level==='error');
  evidence.finishedAt=new Date().toISOString();saveEvidence();
  console.log(JSON.stringify({keyboard:Object.fromEntries(Object.entries(evidence.keyboard).map(([p,v])=>[p,{stops:v.trace.length,focusFailures:v.focusOutlineFailures.length,obscured:v.obscured.length}])),interactions:evidence.interactions,screenshots:evidence.screenshots.length},null,2));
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
