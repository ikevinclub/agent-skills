import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const puppeteer = require(process.env.PPT || 'puppeteer-core');

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('ERR ' + e.message.slice(0, 160)));
await page.setViewport({ width: 1280, height: 1000 });
await page.goto('http://localhost:8080/share.html', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 800));

async function idOf(label) {
  return page.$$eval('.el-form-item', (items, l) => {
    const it = items.find((x) => (x.querySelector('.el-form-item__label') || {}).textContent === l);
    const el = it && it.querySelector('input, textarea');
    return el ? el.id : null;
  }, label);
}
async function typeInto(label, text) {
  const id = await idOf(label);
  if (!id) throw new Error('field not found: ' + label);
  await page.click(`#${id}`);
  await page.type(`#${id}`, text);
}
async function valueOf(label) {
  const id = await idOf(label);
  return page.$eval(`#${id}`, (el) => el.value);
}

// 空提交：应出现 6 条校验提示
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('提交合并请求')).click());
await new Promise((r) => setTimeout(r, 700));
console.log('validation errors:', (await page.$$eval('.el-form-item__error', (els) => els.map((e) => e.innerText))).length);

await typeInto('名称', 'zip-demo');
await new Promise((r) => setTimeout(r, 400));
console.log('auto id:', await valueOf('编号（用于网址和目录）'));
await typeInto('原仓库地址', 'https://github.com/acme/zip-demo');
await typeInto('一句话介绍', '一个带压缩包的演示技能');
await typeInto('安装方式', 'git clone https://github.com/acme/zip-demo');
await typeInto('标签', '演示，压缩包');
await typeInto('分享者', 'tester');

// 分类下拉
await page.evaluate(() => document.querySelectorAll('.el-select__wrapper')[0].click());
await new Promise((r) => setTimeout(r, 500));
const picked = await page.evaluate(() => {
  const it = [...document.querySelectorAll('.el-select-dropdown__item')].find((x) => x.textContent.trim() === '代码编程');
  if (it) { it.click(); return true; }
  return false;
});
console.log('category picked:', picked);
await new Promise((r) => setTimeout(r, 400));

// 上传 zip
const zipPath = 'D:/Desktop/AgentTask/shots/demo-skill.zip';
fs.writeFileSync(zipPath, Buffer.from('PK\x03\x04 fake zip content for upload test'));
const fileInput = await page.$('input[type=file]');
await fileInput.uploadFile(zipPath);
await new Promise((r) => setTimeout(r, 600));
console.log('upload list:', await page.$$eval('.el-upload-list__item', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim())));
await page.screenshot({ path: 'D:/Desktop/AgentTask/shots/share-filled.png' });

await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('提交合并请求')).click());
await new Promise((r) => setTimeout(r, 1500));
const bodyText = await page.evaluate(() => document.body.innerText);
console.log('submitted:', bodyText.includes('已经提交'));
if (fs.existsSync('D:/Desktop/AgentTask/shots/last_submit.json')) {
  const sent = JSON.parse(fs.readFileSync('D:/Desktop/AgentTask/shots/last_submit.json', 'utf8'));
  console.log('payload entry:', JSON.stringify(sent.entry));
  console.log('payload files:', JSON.stringify((sent.files || []).map((f) => ({ name: f.name, len: (f.content || '').length, enc: f.encoding }))));
}
if (!bodyText.includes('已经提交')) console.log('page text tail:', bodyText.slice(-200).replace(/\n/g, ' | '));
await page.screenshot({ path: 'D:/Desktop/AgentTask/shots/share-success.png' });
console.log(errs.length ? errs.join('\n') : 'no page errors');
await browser.close().catch(() => {});
