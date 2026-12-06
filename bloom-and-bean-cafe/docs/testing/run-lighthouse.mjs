// Run with: node docs/testing/run-lighthouse.mjs <temporary-tools-directory>
// Expects Lighthouse installed outside the project; never installs project packages.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tools = process.argv[2];
if (!tools) throw Error('Pass the external temporary tools directory containing node_modules/lighthouse.');
const { default: lighthouse } = await import(pathToFileURL(path.resolve(tools, 'node_modules/lighthouse/core/index.js')));
const evidenceDir = path.join(root, 'docs/testing/evidence');
const outDir = path.join(evidenceDir, 'lighthouse');
fs.mkdirSync(outDir, { recursive: true });
const browserPath = process.env.BLOOM_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bloom-lighthouse-'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp'}[path.extname(file)] || 'application/octet-stream');
  res.end(fs.readFileSync(file));
});
let browser;
const summary = { startedAt: new Date().toISOString(), runs: [] };
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  browser = spawn(browserPath, ['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], {windowsHide:true,stdio:'ignore'});
  let launchError;
  browser.on('error', error => { launchError = error; });
  const portFile = path.join(profile,'DevToolsActivePort');
  for(let i=0;i<100&&!fs.existsSync(portFile)&&!launchError;i++) await sleep(100);
  if(launchError) throw launchError;
  if(!fs.existsSync(portFile)) throw Error('Chromium did not start');
  const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);
  for(const page of ['index','menu','gallery','contact','checkout']) {
    const url = `http://127.0.0.1:${server.address().port}/${page}.html`;
    console.log('Auditing '+page+' (default mobile simulation, four categories)...');
    const result = await lighthouse(url, {port,output:['json','html'],logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo']});
    fs.writeFileSync(path.join(outDir,page+'.report.json'),result.report[0]);
    fs.writeFileSync(path.join(outDir,page+'.report.html'),result.report[1]);
    const lhr = result.lhr;
    summary.runs.push({page,url,fetchTime:lhr.fetchTime,lighthouseVersion:lhr.lighthouseVersion,userAgent:lhr.userAgent,configSettings:lhr.configSettings,environment:lhr.environment,runWarnings:lhr.runWarnings,runtimeError:lhr.runtimeError||null,scores:Object.fromEntries(Object.entries(lhr.categories).map(([id,c])=>[id,c.score===null?null:Math.round(c.score*100)])),metrics:Object.fromEntries(['first-contentful-paint','largest-contentful-paint','cumulative-layout-shift','total-blocking-time','speed-index','interactive'].filter(id=>lhr.audits[id]).map(id=>[id,{value:lhr.audits[id].numericValue,unit:lhr.audits[id].numericUnit,display:lhr.audits[id].displayValue,score:lhr.audits[id].score}])),failedAudits:Object.values(lhr.audits).filter(a=>a.score!==null&&a.score<1).map(a=>({id:a.id,title:a.title,score:a.score,displayValue:a.displayValue,description:a.description,details:a.details})),manualAudits:Object.values(lhr.audits).filter(a=>a.scoreDisplayMode==='manual').map(a=>({id:a.id,title:a.title}))});
    fs.writeFileSync(path.join(evidenceDir,'lighthouse-summary.json'),JSON.stringify(summary,null,2));
    console.log(JSON.stringify({page,scores:summary.runs.at(-1).scores,metrics:summary.runs.at(-1).metrics,runtimeError:summary.runs.at(-1).runtimeError}));
  }
  summary.finishedAt=new Date().toISOString();
  fs.writeFileSync(path.join(evidenceDir,'lighthouse-summary.json'),JSON.stringify(summary,null,2));
} catch(error) { console.error(error);process.exitCode=1; }
finally {
  browser?.kill();server.close();
  if(path.dirname(profile)===path.resolve(os.tmpdir())&&path.basename(profile).startsWith('bloom-lighthouse-')){
    for(let i=0;i<5;i++){try{fs.rmSync(profile,{recursive:true,force:true});break;}catch{await sleep(100);}}
  }
}
