// End-to-end checks in a real Chrome/Chromium (no browser download needed).
// Usage: npm run build && npm run test:e2e   (set CHROME_PATH if Chrome is not found)
// Starts two local servers: one without an API key, one with the test-only fake provider.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = (f) => path.join(root, 'tests', 'fixtures', f);
const PORT_PLAIN = 8791;
const PORT_FAKE = 8792;

if (!existsSync(path.join(root, 'dist', 'index.html'))) {
  console.error('Chưa có bản build. Chạy: npm run build');
  process.exit(1);
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  return candidates.find((c) => existsSync(c));
}

function startServer(port, extraEnv) {
  const child = spawn(process.execPath, [path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'server/index.ts'], {
    cwd: root,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ANTHROPIC_API_KEY: '', ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  return {
    child,
    log: () => out,
    ready: (async () => {
      for (let i = 0; i < 100; i++) {
        try {
          if ((await fetch(`http://127.0.0.1:${port}/api/status`)).ok) return;
        } catch {}
        await new Promise((r) => setTimeout(r, 150));
      }
      throw new Error(`server ${port} did not start:\n${out}`);
    })(),
  };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const results = [];
async function check(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false, error: e.message });
    console.log(`✗ ${name}\n    ${e.message.split('\n').slice(0, 6).join('\n    ')}`);
  }
}

const plain = startServer(PORT_PLAIN, {});
const fake = startServer(PORT_FAKE, { TIEN_VAN_FAKE_PROVIDER: '1', CLAUDE_TIMEOUT_MS: '1500' });
await Promise.all([plain.ready, fake.ready]);

const executablePath = findChrome();
const browser = await chromium.launch(executablePath ? { executablePath, args: ['--no-sandbox'] } : { channel: 'chrome' });

// No Mandarin voice on this "device", to test the audio fallback deterministically.
const noVoices = () => {
  if ('speechSynthesis' in window) {
    Object.defineProperty(window.speechSynthesis, 'getVoices', { value: () => [] });
  }
};

const BASE = `http://127.0.0.1:${PORT_PLAIN}`;
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, locale: 'vi-VN' });
await ctx.addInitScript(noVoices);
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));

const tok = (text) => page.locator('[data-testid=reader] .tok.w', { has: page.locator('.hz', { hasText: new RegExp(`^${text}$`) }) }).first();
const highlighted = async () => (await page.locator('[data-testid=reader] .tok.hl .hz, [data-testid=reader] .tok.pinned .hz').allInnerTexts()).join('|');

async function openSample() {
  await page.goto(BASE);
  await page.locator('[data-testid=book]', { hasText: 'truyện mẫu' }).getByRole('button', { name: /Bắt đầu đọc|Đọc tiếp/ }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
}

async function dragSelect(firstText, lastText, paraIndex) {
  const para = page.locator(`[data-testid=reader] .para[data-p="${paraIndex}"]`);
  const a = await para.locator('.hz', { hasText: new RegExp(`^${firstText}$`) }).first().boundingBox();
  const b = await para.locator('.hz', { hasText: new RegExp(`^${lastText}$`) }).first().boundingBox();
  await page.mouse.move(a.x + 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + 30, a.y + a.height / 2, { steps: 4 });
  await page.mouse.move(b.x + b.width - 1, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

await check('App starts and shows the sample on the bookshelf', async () => {
  await page.goto(BASE);
  await page.waitForSelector('[data-testid=book]');
  assert((await page.locator('[data-testid=book]').count()) >= 1, 'no books');
  assert(await page.getByText('Chế độ miễn phí (từ điển)').isVisible(), 'free-mode status not shown');
});

await check('Sample text renders with unchanged characters and punctuation', async () => {
  await openSample();
  const lines = readFileSync(path.join(root, 'sample', 'sample-chapter.txt'), 'utf8').trimEnd().split('\n').slice(1);
  for (let i = 0; i < lines.length; i++) {
    const got = (await page.locator(`[data-testid=reader] .para[data-p="${i}"] .hz`).allInnerTexts()).join('');
    assert(got === lines[i], `paragraph ${i} differs:\n${got}\n${lines[i]}`);
  }
  const punct = await page.locator('[data-testid=reader] .tok.punct .py').allInnerTexts();
  assert(punct.every((p) => p.trim() === ''), 'punctuation carries pinyin');
});

await check('Hovering 修 or 炼 highlights 修炼; hovering 里 highlights just 里 with its own gloss', async () => {
  const w = tok('修炼');
  const box = await w.locator('.hz').boundingBox();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
  await page.waitForSelector('[data-testid=hover-card]');
  const first = await highlighted();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2);
  await page.waitForTimeout(80);
  const second = await highlighted();
  assert(first === '修炼' && second === '修炼', `highlights: ${first} / ${second}`);
  const pinyinBox = await w.locator('.py').boundingBox();
  const hlBox = await w.boundingBox();
  assert(hlBox.y <= box.y && hlBox.y + hlBox.height >= pinyinBox.y + pinyinBox.height, 'highlight does not cover pinyin');
  assert((await page.locator('[data-testid=hover-card]').innerText()).includes('tu luyện'), 'gloss for 修炼 missing');
  const li = await tok('里').locator('.hz').boundingBox();
  await page.mouse.move(li.x + li.width / 2, li.y + li.height / 2);
  await page.waitForTimeout(100);
  assert((await highlighted()) === '里', `里 highlight: ${await highlighted()}`);
  const card = await page.locator('[data-testid=hover-card]').innerText();
  assert(card.includes('trong, bên trong') && card.includes('lǐ'), `里 card: ${card}`);
});

await check('Click pins the card; Escape closes it', async () => {
  await tok('山洞').click();
  await page.waitForSelector('[data-testid=reader] .tok.pinned');
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  assert(await page.locator('[data-testid=hover-card]').isVisible(), 'pinned card closed on mouse leave');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  assert((await page.locator('[data-testid=hover-card]').count()) === 0, 'card still open after Escape');
});

await check('Keyboard: focus a word, arrow to the next, Enter pins, Escape closes', async () => {
  await tok('林风').focus();
  await page.keyboard.press('ArrowRight');
  const focused = await page.evaluate(() => document.activeElement?.querySelector('.hz')?.textContent);
  assert(focused === '是', `focused ${focused}`);
  await page.waitForSelector('[data-testid=hover-card]');
  assert((await page.locator('[data-testid=hover-card] .term').innerText()) === '是', 'card not for focused word');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-testid=reader] .tok.pinned');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  assert((await page.locator('[data-testid=hover-card]').count()) === 0, 'card open after Escape');
});

await check('Drag selection opens the sentence panel for 天还没亮，他就出发了。 (还没…就 explained)', async () => {
  await dragSelect('天', '。', 2);
  await page.waitForSelector('[data-testid=sentence-panel]');
  const src = (await page.locator('[data-testid=panel-source] .hz').allInnerTexts()).join('');
  assert(src === '天还没亮，他就出发了。', `panel source: ${src}`);
  const py = (await page.locator('[data-testid=panel-source] .py').allInnerTexts()).join(' ');
  assert(py.includes('hái') && py.includes('chūfā'), `pinyin: ${py}`);
  const tr = await page.locator('[data-testid=translation]').innerText();
  assert(tr === 'Trời còn chưa sáng thì anh ấy đã lên đường.', `translation: ${tr}`);
  const panelText = await page.locator('[data-testid=sentence-panel]').innerText();
  assert(/还没 A，就 B/.test(panelText) && /sớm hơn/.test(panelText), 'grammar note missing');
  assert((await page.locator('[data-testid=hover-card]').count()) === 0, 'hover card shown during drag');
  // Hovering the discontinuous phrase highlights both pieces in the reader.
  await page.locator('[data-testid=phrase]', { hasText: '还没…就' }).hover();
  const marked = await page.locator('[data-testid=reader] .tok.phr .hz').allInnerTexts();
  assert(marked.join('') === '还没就', `phrase highlight in reader: ${marked}`);
  await page.locator('[data-testid=sentence-panel]').getByRole('button', { name: 'Đóng bảng phân tích' }).click();
});

await check('把 sentence analysis explains what is moved and where', async () => {
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await tok('把').click();
  await page.locator('[data-testid=hover-card]').getByRole('button', { name: 'Phân tích câu' }).click();
  await page.waitForSelector('[data-testid=translation]');
  const t = await page.locator('[data-testid=sentence-panel]').innerText();
  assert(t.includes('Anh ấy đặt linh thạch lên đài ngọc.') && t.includes('Câu chữ 把') && t.includes('玉台上'), `ba analysis incomplete: ${t.slice(0, 300)}`);
});

await check('Audio without a Mandarin voice shows a clear Vietnamese status', async () => {
  await page.locator('[data-testid=sentence-panel]').getByRole('button', { name: 'Nghe chậm' }).click();
  await page.getByText('Thiết bị chưa có giọng đọc tiếng Trung', { exact: false }).waitFor({ timeout: 4000 });
  await page.keyboard.press('Escape');
});

await check('Save a word from the reader, find it after reload, export CSV, review it in context', async () => {
  await page.keyboard.press('Escape');
  await tok('修炼').click();
  await page.locator('[data-testid=hover-card]').getByRole('button', { name: /^Lưu từ/ }).click();
  await page.getByText('Đã lưu “修炼” vào Sổ từ').waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Sổ từ' }).click();
  const entry = page.locator('[data-testid=vocab-entry]', { hasText: '修炼' });
  await entry.waitFor();
  const text = await entry.innerText();
  assert(text.includes('xiūliàn') && text.includes('tu luyện') && text.includes('他在山洞里修炼。'), `entry: ${text}`);
  for (const q of ['xiulian', 'tu luyen', '修']) {
    await page.getByLabel('Tìm trong sổ từ').fill(q);
    assert((await page.locator('[data-testid=vocab-entry]').count()) === 1, `search ${q}`);
  }
  await page.getByLabel('Tìm trong sổ từ').fill('');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất CSV' }).click()]);
  const csv = readFileSync(await dl.path(), 'utf8');
  assert(csv.charCodeAt(0) === 0xfeff && csv.includes('修炼,xiūliàn,tu luyện'), `csv: ${csv.slice(0, 200)}`);
  await page.getByRole('button', { name: 'Giá sách' }).click();
  await page.locator('[data-testid=book]', { hasText: 'truyện mẫu' }).getByRole('button', { name: /Đọc tiếp|Bắt đầu đọc/ }).click();
  await page.getByRole('button', { name: 'Ôn tập chương', exact: true }).click();
  const review = page.locator('[data-testid=review]');
  await review.waitFor();
  assert((await review.locator('mark').innerText()) === '修炼', 'term not marked in its sentence');
  await review.getByRole('button', { name: 'Hiện nghĩa' }).click();
  assert((await review.innerText()).includes('tu luyện'), 'gloss not revealed');
  await review.getByTestId('grade-3').click();
  await review.getByText('Xong lượt ôn').waitFor();
  await review.getByRole('button', { name: 'Đóng' }).click();
});

await check('Pinyin stays aligned under each word when text wraps (narrow screen)', async () => {
  await page.setViewportSize({ width: 380, height: 800 });
  await page.waitForTimeout(150);
  const bad = await page.evaluate(() => {
    const issues = [];
    for (const t of document.querySelectorAll('[data-testid=reader] .tok.w')) {
      const hz = t.querySelector('.hz').getBoundingClientRect();
      const py = t.querySelector('.py').getBoundingClientRect();
      const fs = parseFloat(getComputedStyle(t.querySelector('.hz')).fontSize);
      if (!t.querySelector('.py').textContent.trim()) issues.push('no pinyin ' + t.textContent);
      if (Math.abs(hz.left + hz.width / 2 - (py.left + py.width / 2)) > 1.5) issues.push('misaligned ' + t.textContent);
      if (py.top < hz.bottom - 2) issues.push('pinyin not below ' + t.textContent);
      if (hz.height > fs * 1.9) issues.push('word split across lines ' + t.textContent);
    }
    const lines = new Set([...document.querySelectorAll('[data-testid=reader] .tok')].map((t) => Math.round(t.getBoundingClientRect().top)));
    if (lines.size < 9) issues.push('text did not wrap: ' + lines.size + ' lines, width ' + document.querySelector('[data-testid=reader]').getBoundingClientRect().width);
    return issues;
  });
  assert(bad.length === 0, bad.slice(0, 5).join('; '));
  await page.setViewportSize({ width: 1280, height: 900 });
});

await check('Day/night button: switches theme, is remembered, and ignores the device setting', async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  const tp = await c.newPage();
  await tp.goto(BASE);
  await tp.locator('[data-testid=book]').first().waitFor();
  const theme = () => tp.evaluate(() => document.documentElement.dataset.theme);
  assert((await theme()) === 'dark', 'first visit should start in the device mode');
  await tp.getByTestId('theme-toggle').click();
  assert((await theme()) === 'light', 'button did not switch to day mode');
  const bg = await tp.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert(bg === 'rgb(246, 241, 231)', `day background not applied: ${bg}`);
  await tp.reload();
  await tp.locator('[data-testid=book]').first().waitFor();
  assert((await theme()) === 'light', 'choice not remembered over the dark device setting');
  // Phone layout: import box folded, reader tools on one scrolling row under back + chapter.
  assert(await tp.getByTestId('import-open').isVisible(), 'import box not folded on a phone');
  await tp.locator('[data-testid=book]', { hasText: 'truyện mẫu' }).getByRole('button', { name: /Bắt đầu đọc|Đọc tiếp/ }).click();
  await tp.getByTestId('display-menu').waitFor();
  const rows = await tp.evaluate(() => new Set([...document.querySelectorAll('.reader-tools .btn')].map((b) => Math.round(b.getBoundingClientRect().top))).size);
  assert(rows === 1, `reader tools on ${rows} rows`);
  assert(!(await tp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'page wider than the phone');
  await tp.getByRole('button', { name: 'Ẩn hướng dẫn' }).click();
  await tp.reload();
  await tp.getByTestId('display-menu').waitFor().catch(() => {});
  await c.close();
});

await check('Touch: a tap pins the card', async () => {
  const touch = await browser.newContext({ viewport: { width: 400, height: 820 }, hasTouch: true, isMobile: true });
  const tp = await touch.newPage();
  await tp.goto(BASE);
  await tp.locator('[data-testid=book]', { hasText: 'truyện mẫu' }).getByRole('button', { name: /Bắt đầu đọc|Đọc tiếp/ }).tap();
  const w = tp.locator('[data-testid=reader] .tok.w', { has: tp.locator('.hz', { hasText: /^灵气$/ }) }).first();
  await w.scrollIntoViewIfNeeded();
  await w.tap();
  await tp.waitForSelector('[data-testid=reader] .tok.pinned');
  assert((await tp.locator('[data-testid=hover-card] .term').innerText()) === '灵气', 'wrong card after tap');
  await touch.close();
});

let longBookTitle = 'long-single-chapter';
await check('Upload TXT (UTF-8 and UTF-16), EPUB and DOCX; reading order preserved', async () => {
  await page.goto(BASE);
  await page.locator('[data-testid=book]').first().waitFor();
  const before = await page.locator('[data-testid=book]').count();
  for (const f of ['story-utf8.txt', 'story-utf16le.txt', 'story.epub', 'story.docx', 'long-single-chapter.txt']) {
    await page.getByTestId('file-input').setInputFiles(fixture(f));
    await page.getByText(/Đã thêm/).waitFor();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(500);
  const names = await page.locator('[data-testid=book] h2').allInnerTexts();
  assert(names.length === before + 5, `not all books added: ${names.join(', ')}`);
  for (const name of ['story-utf8', 'story-utf16le', '测试小说 EPUB', 'story']) {
    const card = page.locator('[data-testid=book]').filter({ has: page.getByRole('heading', { name, exact: true }) });
    await card.getByRole('button', { name: 'Mục lục' }).click();
    const titles = (await card.locator('.chapter-list li').allInnerTexts()).map((t) => t.replace(/\s*\(.*\)$/, '').replace('▸ ', ''));
    assert(JSON.stringify(titles) === JSON.stringify(['第一章 入门', '第二章 修炼', '第三章 下山']), `${name}: ${titles}`);
  }
});

await check('Restore chapter and paragraph after reload (EPUB chapter 2, long single chapter paging)', async () => {
  const epub = page.locator('[data-testid=book]').filter({ has: page.getByRole('heading', { name: '测试小说 EPUB', exact: true }) });
  await epub.getByRole('button', { name: 'Mục lục' }).click();
  await epub.locator('.chapter-list li').nth(1).getByRole('button').click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
  assert((await page.locator('.chapter-title').innerText()) === '第二章 修炼', 'wrong chapter opened');
  await page.waitForTimeout(800);
  await page.reload();
  const epubAfter = page.locator('[data-testid=book]').filter({ has: page.getByRole('heading', { name: '测试小说 EPUB', exact: true }) });
  assert((await epubAfter.innerText()).includes('chương 2'), 'EPUB progress not shown');
  await epubAfter.getByRole('button', { name: 'Đọc tiếp' }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
  assert((await page.locator('.chapter-title').innerText()) === '第二章 修炼', 'chapter not restored');

  await page.getByRole('button', { name: '← Giá sách' }).click();
  const long = page.locator('[data-testid=book]').filter({ has: page.getByRole('heading', { name: longBookTitle, exact: true }) });
  await long.getByRole('button', { name: /Bắt đầu đọc/ }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
  const pager = await page.getByText(/^Trang 1\/\d+$/).innerText();
  assert(Number(pager.split('/')[1]) >= 2, 'long chapter not paged');
  await page.getByRole('button', { name: 'Trang sau →' }).click();
  await page.waitForTimeout(200);
  const target = await page.locator('[data-testid=reader] .para').nth(10).getAttribute('data-p');
  await page.locator(`[data-testid=reader] .para[data-p="${target}"]`).evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(1200);
  await page.reload();
  const longAfter = page.locator('[data-testid=book]').filter({ has: page.getByRole('heading', { name: longBookTitle, exact: true }) });
  const info = await longAfter.innerText();
  assert(info.includes(`đoạn ${Number(target) + 1}`), `saved position: ${info} (expected đoạn ${Number(target) + 1})`);
  await longAfter.getByRole('button', { name: 'Đọc tiếp' }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
  await page.waitForTimeout(300);
  assert(/^Trang 2\//.test(await page.getByText(/^Trang \d+\/\d+$/).innerText()), 'page not restored');
  const top = await page.locator(`[data-testid=reader] .para[data-p="${target}"]`).evaluate((el) => el.getBoundingClientRect().top);
  assert(top > 0 && top < 200, `restored paragraph not at top (top=${top})`);
  // supplementary-plane character kept intact
  assert((await page.locator('[data-testid=reader] .para').first().innerText()).includes('𠀾'), '𠀾 lost');
});

await check('Uploaded book without AI: pinyin, dictionary glosses, literal translation and grammar notes', async () => {
  await page.getByRole('button', { name: '← Giá sách' }).click();
  const b = page.locator('[data-testid=book]').filter({ has: page.getByRole('heading', { name: 'story-utf8', exact: true }) });
  await b.getByRole('button', { name: /Bắt đầu đọc|Đọc tiếp/ }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
  await tok('长老').hover();
  const card = page.locator('[data-testid=hover-card]');
  await card.waitFor();
  const t = await card.innerText();
  assert(t.includes('zhǎnglǎo') && t.includes('trưởng lão'), `card: ${t}`);
  await page.waitForFunction(() => document.querySelector('[data-testid=hover-card]')?.textContent?.includes('CVDICT'), null, { timeout: 15000 });
  const bd = await card.getByTestId('char-breakdown').innerText();
  assert(/Trưởng/.test(bd) && /Lão/.test(bd), `character breakdown: ${bd}`);
  await page.mouse.move(5, 5);
  await dragSelect('他', '。', 1);
  await page.waitForSelector('[data-testid=sentence-panel] [data-testid=literal]');
  const panelText = await page.locator('[data-testid=sentence-panel]').innerText();
  assert(/Dịch sát từng từ/i.test(panelText) && /Âm Hán Việt/.test(panelText), `literal view missing: ${panelText}`);
  await page.keyboard.press('Escape');
});

await check('Classic library: open 西游记 on demand, dictionary phrases, meanings under words, grammar notes', async () => {
  await page.getByRole('button', { name: '← Giá sách' }).click();
  const classic = page.locator('[data-testid=classic]').filter({ hasText: 'Tây Du Ký' });
  await classic.getByRole('button', { name: 'Mở truyện' }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
  const title = await page.locator('select[aria-label="Chọn chương"]').inputValue();
  assert(title === '0', 'did not open at chapter 1');
  assert((await page.locator('select[aria-label="Chọn chương"] option').count()) === 100, 'expected 100 chapters');
  // Dictionary pass keeps 盘古 / 混沌 etc. as words; meanings appear under words when toggled.
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=reader] .tok.w .hz')].some((e) => e.textContent === '混沌'), null, { timeout: 15000 });
  await page.getByTestId('toggle-vi').click();
  const vi = await page.locator('[data-testid=reader] .para[data-p="1"] .tok.w .vi').allInnerTexts();
  assert(vi.filter((v) => v.trim()).length >= 5, `few meanings under words: ${vi.join('|')}`);
  await page.getByTestId('toggle-vi').click();
  // Whole-sentence meaning under each paragraph (rough rule-based translation in this browser).
  await page.getByTestId('toggle-tr').click();
  await page.waitForSelector('[data-testid=para-translation]');
  assert((await page.locator('[data-testid=para-translation]').first().innerText()).trim().length > 10, 'empty paragraph translation');
  // Each translated sentence is tied to its source sentence: hovering it underlines that sentence.
  await page.locator('[data-testid=tr-sentence]').first().hover();
  assert((await page.locator('[data-testid=reader] .tok.sent-hover').count()) > 1, 'source sentence not marked from translation');
  await page.mouse.move(5, 5);
  await page.getByTestId('toggle-tr').click();
  // A sentence with classical particles gets rule-based notes.
  const t = page.locator('[data-testid=reader] .tok.w', { has: page.locator('.hz', { hasText: /^曰$/ }) }).first();
  await t.click();
  await page.getByRole('button', { name: 'Phân tích câu' }).click();
  await page.waitForSelector('[data-testid=grammar-note]');
  assert((await page.locator('[data-testid=sentence-panel] [data-testid=chunk]').count()) >= 2, 'structure view missing');
  const marked = (await page.locator('[data-testid=reader] .tok.sent .hz').allInnerTexts()).join('');
  assert(marked.includes('曰') && marked === (await page.getByTestId('panel-source').locator('.hz').allInnerTexts()).join(''), `analysed sentence not marked in the text: ${marked}`);
  assert((await page.locator('[data-testid=rough-translation]').innerText()).trim().length > 5, 'rough translation missing');
  assert(/văn cổ/i.test(await page.locator('[data-testid=grammar-note]').first().innerText()), 'classical note missing');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '← Giá sách' }).click();
  assert((await page.locator('[data-testid=classic]').filter({ hasText: 'Tây Du Ký' }).getByRole('button', { name: 'Mở truyện' }).count()) === 0, 'opened classic still offered for download');
  const shelved = page.locator('[data-testid=book]').filter({ hasText: '西游记' });
  assert((await shelved.count()) === 1, 'classic not on the shelf');
  await shelved.getByRole('button', { name: /Đọc tiếp|Bắt đầu đọc/ }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
});

await check('Library grouped by HSK level: real works and real news only, easiest shelf first, level shown after opening', async () => {
  await page.getByRole('button', { name: 'Giá sách', exact: true }).click();
  await page.getByTestId('band-intermediate').waitFor();
  const bands = await page.locator('[data-testid=library] .level-band h3').allInnerTexts();
  assert(bands[0].startsWith('Sơ cấp') && bands[bands.length - 1].startsWith('Văn cổ'), `bands: ${bands.join(' | ')}`);
  const headlines = await page.getByTestId('band-elementary').innerText();
  assert(headlines.includes('Tiêu đề tin tức') && headlines.includes('Wikinews') && headlines.includes('HSK 4'), 'news headlines not on the HSK 3–4 shelf');
  assert((await page.getByTestId('band-intermediate').innerText()).includes('Tin ngắn dễ đọc'), 'easy news not on the HSK 5–6 shelf');
  const first = page.getByTestId('band-intermediate').locator('[data-testid=classic]').filter({ hasText: 'Úc Đạt Phu' });
  assert((await first.innerText()).includes('Úc Đạt Phu') && (await first.innerText()).includes('HSK 6'), 'Yu Dafu not on the HSK 5–6 shelf');
  assert((await page.getByTestId('band-advanced').innerText()).includes('Lỗ Tấn'), 'Lu Xun not in the advanced band');
  await first.getByRole('button', { name: 'Mở truyện' }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
  assert((await page.locator('[data-testid=reader] .para').first().locator('.hz').allInnerTexts()).join('').includes('孤冷'), '沉沦 did not open');
  await page.getByRole('button', { name: '← Giá sách' }).click();
  const card = page.locator('[data-testid=book]').filter({ hasText: '沉沦' });
  assert((await card.locator('.hsk-badge').innerText()) === 'HSK 6', 'installed book without level');
  await card.getByRole('button', { name: /Đọc tiếp|Bắt đầu đọc/ }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
});

await check('Names and unknown words: Hán Việt names, per-character help, never a blank meaning', async () => {
  await page.getByRole('button', { name: '← Giá sách' }).click();
  await page.getByRole('tab', { name: 'Dán văn bản' }).click();
  await page.getByPlaceholder('Tên truyện (không bắt buộc)').fill('Thử tên riêng');
  await page.getByLabel('Văn bản tiếng Trung').fill('第一章 入门\n林风走进青云宗的山门。林风抬头一看，只见玉阶之上站着一位白发老者。\n张长老淡淡道：“你就是林风？”林风点头。青云宗的弟子都在后山修炼。');
  await page.getByRole('button', { name: 'Thêm vào giá sách' }).click();
  await page.locator('[data-testid=book]').filter({ hasText: 'Thử tên riêng' }).getByRole('button', { name: 'Bắt đầu đọc' }).click();
  await page.waitForSelector('[data-testid=reader] .tok.w');
  // Names stay whole even though no dictionary knows them.
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=reader] .tok.w .hz')].some((e) => e.textContent === '林风'), null, { timeout: 15000 });
  await page.getByTestId('toggle-vi').click();
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=reader] .tok.w .vi')].some((e) => e.textContent.includes('Lâm Phong')), null, { timeout: 15000 });
  const blank = await page.locator('[data-testid=reader] .tok.w').evaluateAll((els) => els.filter((e) => !e.querySelector('.vi')?.textContent.trim()).map((e) => e.querySelector('.hz').textContent));
  assert(blank.length === 0, `words with no meaning: ${blank.join('|')}`);
  await tok('林风').hover();
  const card = page.locator('[data-testid=hover-card]');
  await card.waitFor();
  assert(/Tên riêng/i.test(await card.innerText()) && (await card.innerText()).includes('Lâm Phong'), `name card: ${await card.innerText()}`);
  await page.mouse.move(5, 5);
  await tok('玉阶').hover();
  await page.getByTestId('unknown-word').waitFor();
  const u = await page.getByTestId('unknown-word').innerText();
  assert(u.includes('玉') && u.includes('Ngọc') && u.includes('阶'), `unknown-word card: ${u}`);
  assert((await card.locator('a[href*="thivien"]').count()) === 1, 'no external dictionary link');
  await page.mouse.move(5, 5);
  await page.getByTestId('toggle-tr').click();
  await page.waitForSelector('[data-testid=para-translation]');
  const tr = (await page.locator('[data-testid=para-translation]').allInnerTexts()).join(' ');
  assert(tr.includes('Trưởng lão Trương') && tr.includes('Lâm Phong') && tr.includes('Thanh Vân Tông'), `names missing from translation: ${tr}`);
  await page.getByTestId('toggle-tr').click();
  await page.getByTestId('toggle-vi').click();
});

await check('Learning tools: HSK level, known words, pinyin only for unknown words, tone colours, chapter statistics', async () => {
  await page.getByRole('button', { name: '← Giá sách' }).click();
  const b = page.locator('[data-testid=book]').filter({ has: page.getByRole('heading', { name: 'story-utf8', exact: true }) });
  await b.getByRole('button', { name: /Bắt đầu đọc|Đọc tiếp/ }).click();
  await page.selectOption('select[aria-label="Chọn chương"]', '0');
  await page.waitForSelector('[data-testid=chapter-stats]');
  assert(/Bạn đã biết \d+%|Chưa đánh dấu từ đã biết/.test(await page.getByTestId('chapter-stats').innerText()), 'no known-word share');
  await page.getByTestId('chapter-stats').locator('summary').click();
  const firstNew = page.getByTestId('top-new').locator('li').first();
  assert((await firstNew.locator('.tn-meaning').innerText()).trim().length > 0, 'new word without a meaning');
  await page.getByTestId('chapter-stats').locator('summary').click();
  await tok('他').click();
  const card = page.locator('[data-testid=hover-card]');
  await card.waitFor();
  assert((await card.getByTestId('hsk-badge').innerText()) === 'HSK 1', 'HSK badge missing');
  await card.getByTestId('toggle-known').click();
  await card.getByText('đã biết', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await tok('长老').click(); // save a new word for the daily review below
  await card.getByRole('button', { name: 'Lưu từ' }).click();
  await page.keyboard.press('Escape');
  await page.mouse.move(5, 5);
  await page.getByTestId('display-menu').click();
  await page.getByTestId('py-mode').selectOption('unknown');
  const vis = async (text) => tok(text).locator('.py').evaluate((e) => getComputedStyle(e).visibility);
  assert((await vis('他')) === 'hidden', 'pinyin still shown for a known word');
  assert((await vis('长老')) === 'visible', 'pinyin hidden for an unknown word');
  await page.getByTestId('tone-colors').check();
  assert((await tok('长老').locator('.py .tone3').count()) === 2, 'tone colours missing');
  await page.getByTestId('tone-colors').uncheck();
  await page.getByTestId('py-mode').selectOption('all');
  await page.getByTestId('display-menu').click();  // LingQ-style: mark the rest of the page as known, then undo.
  const pk = page.getByTestId('page-known');
  await pk.getByRole('button', { name: /Tôi biết hết/ }).click();
  await pk.getByRole('button', { name: 'Đồng ý' }).click();
  await pk.getByText(/Đã đánh dấu \d+ từ/).waitFor();
  assert((await vis('长老')) === 'visible', 'saved word changed by page-known');
  await pk.getByRole('button', { name: 'Hoàn tác' }).click();
  await pk.getByRole('button', { name: /Tôi biết hết/ }).waitFor();
});

await check('Stroke order: animation and writing practice open from the word card (data mocked)', async () => {
  // Hand-made one-stroke data in Hanzi Writer's format (the real data comes from jsDelivr).
  const fake = JSON.stringify({ strokes: ['M 100 500 L 900 500 L 900 560 L 100 560 Z'], medians: [[[100, 530], [900, 530]]], radStrokes: [] });
  await page.route('https://cdn.jsdelivr.net/npm/hanzi-writer-data@*/**', (r) =>
    r.request().url().includes(encodeURIComponent('老')) ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', body: fake }),
  );
  await tok('长老').click();
  await page.locator('[data-testid=hover-card]').getByTestId('open-strokes').click();
  const dlg = page.getByTestId('stroke-dialog');
  await dlg.waitFor();
  await dlg.locator('.stroke-box svg').waitFor();
  await dlg.getByRole('button', { name: 'Tập viết' }).click();
  await dlg.getByText(/Viết chữ vào ô/).waitFor();
  await dlg.getByRole('tab', { name: '老' }).click();
  await dlg.getByText(/cần kết nối mạng/).waitFor();
  await dlg.getByRole('button', { name: 'Đóng' }).click();
  await page.unroute('https://cdn.jsdelivr.net/npm/hanzi-writer-data@*/**');
  await page.keyboard.press('Escape');
});

await check('Notebook: daily FSRS review, Anki export, backup and restore', async () => {
  await page.getByRole('button', { name: 'Sổ từ' }).click();
  await page.getByTestId('known-words').getByText(/Từ đã biết \(\d+\)/).waitFor();
  const n = Number((await page.getByTestId('start-daily-review').innerText()).match(/\((\d+)\)/)[1]);
  assert(n >= 1, 'nothing to review');
  await page.getByTestId('start-daily-review').click();
  const review = page.locator('[data-testid=review]');
  await review.waitFor();
  for (let i = 0; i < n; i++) {
    await review.getByRole('button', { name: 'Hiện nghĩa' }).click();
    assert(/\d+ (phút|giờ|ngày)/.test(await review.getByTestId('grade-3').innerText()), 'no next-interval preview');
    await review.getByTestId('grade-3').click();
  }
  await review.getByText('Xong lượt ôn').waitFor();
  await review.getByRole('button', { name: 'Đóng' }).click();
  await page.locator('[data-testid=vocab-entry]', { hasText: 'ôn sau' }).first().waitFor({ timeout: 5000 });
  const [anki] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-anki').click()]);
  const tsv = readFileSync(await anki.path(), 'utf8');
  assert(tsv.startsWith('#separator:tab') && tsv.includes('修炼\t'), `anki: ${tsv.slice(0, 200)}`);
  await page.getByRole('button', { name: 'Giá sách' }).click();
  const [bk] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
  const file = await bk.path();
  assert(JSON.parse(readFileSync(file, 'utf8')).format === 'tien-van-backup', 'bad backup file');
  await page.getByTestId('backup-import').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: readFileSync(file) });
  await page.getByText(/Đã khôi phục \d+ truyện/).waitFor();
});

await check('Nhập môn: tones and words with real recordings, everyday words in lessons, sentence-building words, patterns with exercise, sentences from the Mandarin voice model', async () => {
  const audioRequests = [];
  const mockAudio = (r) => {
    audioRequests.push(decodeURIComponent(r.request().url()));
    return r.fulfill({ status: 404, body: '' });
  };
  await page.route('https://cdn.jsdelivr.net/gh/hugolpz/audio-cmn@*/**', mockAudio);
  await page.route('https://raw.githubusercontent.com/hugolpz/audio-cmn/**', mockAudio);
  await page.getByRole('button', { name: 'Nhập môn', exact: true }).click();
  await page.getByTestId('guide').waitFor();
  await page.getByTestId('tone').first().click();
  for (let i = 0; i < 40 && !audioRequests.length; i++) await page.waitForTimeout(100);
  assert(audioRequests.some((u) => u.endsWith('/24k-abr/syllabs/cmn-ma1.mp3')), `tone 1 not played from a recording: ${audioRequests.join(' ')}`);
  await page.getByTestId('tone-answer-1').click();
  await page.getByTestId('tone-result').waitFor();
  await page.getByRole('tab', { name: '2. Từ thông dụng' }).click();
  await page.getByRole('button', { name: 'Nghe 再见', exact: true }).click();
  for (let i = 0; i < 40 && !audioRequests.some((u) => u.includes('再见')); i++) await page.waitForTimeout(100);
  assert(audioRequests.some((u) => u.endsWith('/24k-abr/hsk/cmn-再见.mp3')), `word not played from a recording: ${audioRequests.join(' ')}`);
  await page.unroute('https://cdn.jsdelivr.net/gh/hugolpz/audio-cmn@*/**');
  await page.unroute('https://raw.githubusercontent.com/hugolpz/audio-cmn/**');

  await page.getByTestId('cx-phrases').waitFor();
  const lessons = await page.locator('.cx-group h2').allInnerTexts();
  assert(lessons[0].startsWith('Bài 1') && lessons.some((l) => l.includes('Số đếm')) && lessons.some((l) => l.includes('Ăn uống')), `lessons: ${lessons.join(' | ')}`);
  assert((await page.getByTestId('cx-family').innerText()).includes('妈妈'), 'family lesson missing');

  const card = page.locator('[data-testid=cx-word]').filter({ hasText: '谢谢' });
  await card.getByRole('button', { name: 'Lưu' }).click();
  await card.getByRole('button', { name: 'Đã lưu' }).waitFor();

  await page.getByRole('tab', { name: '3. Từ ghép câu' }).click();
  await page.getByTestId('cx-particles').waitFor();
  const de = page.getByTestId('cx-particles').locator('[data-testid=cx-word]').first();
  assert((await de.innerText()).includes('这是我的手机'), 'no example sentence for 的');
  const clip = (r) => /\/data\/audio\/sentences\/[0-9a-f]{8}\.mp3$/.test(r.url());
  const [exampleClip] = await Promise.all([page.waitForResponse(clip, { timeout: 5000 }), de.locator('.cx-example').click()]);
  assert(exampleClip.ok(), `example sentence clip failed: ${exampleClip.status()}`);

  await page.getByRole('tab', { name: '4. Cấu trúc câu' }).click();
  await page.getByTestId('pt-order').waitFor();
  const pattern = page.locator('[data-testid=pattern]').filter({ hasText: 'Thời gian và nơi chốn đứng trước động từ' });
  await pattern.locator('.pt-head').click();
  assert((await pattern.innerText()).includes('So với tiếng Việt'), 'no Vietnamese comparison');
  assert((await pattern.locator('.pt-py').allInnerTexts()).join(' ').includes('míng tiān'), 'no pinyin under the example');
  const [patternClip] = await Promise.all([
    page.waitForResponse(clip, { timeout: 5000 }),
    pattern.getByRole('button', { name: 'Nghe 我明天在公司开会。' }).click(),
  ]);
  assert(patternClip.ok(), `pattern sentence clip failed: ${patternClip.status()}`);
  const ex = pattern.getByTestId('exercise');
  for (const c of ['开会。', '我', '明天', '在', '公司']) await ex.getByTestId('piece').filter({ hasText: new RegExp(`^${c}$`) }).click();
  assert((await ex.getByTestId('exercise-result').innerText()).includes('Chưa đúng'), 'wrong order accepted');
  await ex.getByRole('button', { name: 'Thử lại' }).click();
  for (const c of ['我', '明天', '在', '公司', '开会。']) await ex.getByTestId('piece').filter({ hasText: new RegExp(`^${c}$`) }).click();
  assert((await ex.getByTestId('exercise-result').innerText()).includes('Đúng rồi'), 'right order not accepted');
});

await check('Invalid file is explained in Vietnamese and nothing is lost', async () => {
  await page.getByRole('button', { name: 'Giá sách', exact: true }).click();
  await page.locator('[data-testid=book]').first().waitFor();
  const before = await page.locator('[data-testid=book]').count();
  await page.getByTestId('file-input').setInputFiles(fixture('invalid.txt'));
  const alert = page.getByRole('alert');
  await alert.waitFor();
  const t = await alert.innerText();
  assert(/Cách khắc phục/.test(t), `alert: ${t}`);
  assert((await page.locator('[data-testid=book]').count()) === before, 'book count changed');
  assert(await page.getByRole('button', { name: 'Dán văn bản thay thế' }).isVisible(), 'no recovery action');
});

await check('Delete a book from the bookshelf', async () => {
  await page.locator('[data-testid=book]').first().waitFor();
  const before = await page.locator('[data-testid=book]').count();
  const b = page.locator('[data-testid=book]').filter({ has: page.getByRole('heading', { name: 'story-utf16le', exact: true }) });
  await b.getByRole('button', { name: 'Xóa', exact: true }).click();
  await b.getByRole('button', { name: 'Xóa hẳn' }).click();
  await page.waitForTimeout(300);
  assert((await page.locator('[data-testid=book]').count()) === before - 1, 'not deleted');
});

// ---------- with the fake provider (mocked Claude) ----------
const FBASE = `http://127.0.0.1:${PORT_FAKE}`;
const fctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const fp = await fctx.newPage();
fp.on('pageerror', (e) => pageErrors.push(e.message));

await check('Mocked Claude: contextual lookup, timeout and invalid data keep the book and position', async () => {
  await fp.goto(FBASE);
  await fp.getByText('Claude đã kết nối').waitFor();
  await fp.getByRole('tab', { name: 'Dán văn bản' }).click();
  await fp.getByPlaceholder('Tên truyện (không bắt buộc)').fill('Thử lỗi');
  await fp.getByLabel('Văn bản tiếng Trung').fill('第一章 测试\n他在洞府里修炼。\n这是超时的句子。\n乱码出现了。');
  await fp.getByRole('button', { name: 'Thêm vào giá sách' }).click();
  const b = fp.locator('[data-testid=book]').filter({ has: fp.getByRole('heading', { name: 'Thử lỗi', exact: true }) });
  await b.getByRole('button', { name: 'Bắt đầu đọc' }).click();
  await fp.waitForSelector('[data-testid=reader] .tok.w');
  const w = fp.locator('[data-testid=reader] .tok.w', { has: fp.locator('.hz', { hasText: /^洞府$/ }) }).first();
  await w.click();
  await fp.locator('[data-testid=hover-card]').getByText('[giả lập] nghĩa của 洞府').waitFor({ timeout: 5000 });
  assert((await fp.locator('[data-testid=hover-card] .src.claude').count()) === 1, 'contextual result not labelled as Claude');
  assert(/Từ điển (Tiên Văn|CVDICT)/i.test(await fp.locator('[data-testid=hover-card]').innerText()), 'offline gloss not distinguished');
  await fp.keyboard.press('Escape');

  // timeout
  const t = fp.locator('[data-testid=reader] .tok.w', { has: fp.locator('.hz', { hasText: /^句子$/ }) }).first();
  await t.click();
  await fp.locator('[data-testid=hover-card]').getByRole('button', { name: 'Phân tích câu' }).click();
  await fp.locator('[data-testid=sentence-panel]').getByText(/phản hồi quá lâu/).waitFor({ timeout: 15000 });
  await fp.keyboard.press('Escape');

  // invalid provider data
  const g = fp.locator('[data-testid=reader] .tok.w', { has: fp.locator('.hz', { hasText: /^出现$/ }) }).first();
  await g.click();
  await fp.locator('[data-testid=hover-card]').getByText(/không khớp với câu gốc/).waitFor({ timeout: 5000 });
  await fp.keyboard.press('Escape');

  await fp.waitForTimeout(700);
  await fp.reload();
  const after = fp.locator('[data-testid=book]').filter({ has: fp.getByRole('heading', { name: 'Thử lỗi', exact: true }) });
  await after.waitFor();
  assert((await after.count()) === 1 && (await after.innerText()).includes('đang đọc chương 1'), `book or position lost: ${await after.innerText()}`);
});

await check('Mocked Claude: analysis panel with refined segmentation keeps the source text exact', async () => {
  const b = fp.locator('[data-testid=book]').filter({ has: fp.getByRole('heading', { name: 'Thử lỗi', exact: true }) });
  await b.getByRole('button', { name: 'Đọc tiếp' }).click();
  await fp.waitForSelector('[data-testid=reader] .tok.w');
  const w = fp.locator('[data-testid=reader] .tok.w', { has: fp.locator('.hz', { hasText: /^修炼$/ }) }).first();
  await w.click();
  await fp.locator('[data-testid=hover-card]').getByRole('button', { name: 'Phân tích câu' }).click();
  await fp.locator('[data-testid=translation]').waitFor();
  const para = (await fp.locator('[data-testid=reader] .para[data-p="0"] .hz').allInnerTexts()).join('');
  assert(para === '他在洞府里修炼。', `reader text changed: ${para}`);
  // The fake provider segments per character; the reader follows the refined boundaries.
  const units = await fp.locator('[data-testid=reader] .para[data-p="0"] .tok.w .hz').allInnerTexts();
  assert(units.every((u) => [...u].length === 1), `refinement not applied: ${units}`);
});

await browser.close();
plain.child.kill();
fake.child.kill();

const logs = plain.log() + fake.log();
await check('Server logs contain no story text', async () => {
  assert(!/[\u4e00-\u9fff]/.test(logs), 'Chinese text found in server logs');
});
if (pageErrors.length) results.push({ name: 'No uncaught page errors', ok: false, error: pageErrors.join('\n') });

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
