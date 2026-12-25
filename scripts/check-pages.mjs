import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const puppeteer = require(process.env.PPT || 'puppeteer-core');
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--no-sandbox'],
});
const errors = [];
async function shot(name, url, w, h, full = false) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(name + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push(name + ' pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: `D:/Desktop/AgentTask/shots/${name}.png`, fullPage: full });
  const info = await page.evaluate(() => ({
    h: document.documentElement.scrollHeight,
    overflow: document.documentElement.scrollWidth > innerWidth,
    rows: document.querySelectorAll('.skill-row').length,
    hasVue: !!document.querySelector('#app').__vue_app__,
    title: document.title,
    text: document.body.innerText.slice(0, 80).replace(/\n/g, ' | '),
  }));
  console.log(name, JSON.stringify(info));
  await page.close();
}
await shot('list', 'http://localhost:8080/', 1440, 900);
await shot('list-mobile', 'http://localhost:8080/?cat=coding', 390, 844);
await shot('detail', 'http://localhost:8080/skill.html?id=hallmark', 1440, 900);
await shot('share', 'http://localhost:8080/share.html', 1280, 800);
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close().catch(() => {});
