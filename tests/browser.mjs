import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { witnesses } from './answers.mjs';

const url = process.argv[2] || pathToFileURL(resolve('docs/index.html')).href;
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/opt/google/chrome/chrome',
});
const errors = [];
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
page.setDefaultTimeout(7500);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
});
const button = (key) => page.locator('[data-do="' + key + '"]:visible').last();
const click = (key) => button(key).click();
const seek = async (seconds) =>
  page.locator('#seek').evaluate((el, n) => {
    el.value = String(Math.round(n * 60));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, seconds);
const layout = async (location) => {
  const broken = await page.evaluate(() => {
    const arr = Array.from(
      document.querySelectorAll('button,.content,#game,body,header,.actions,.controls,.headrow,.tail'),
    );
    return arr
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3)
      .map((el) => (el.className || el.id || el.tagName) + ':' + el.scrollWidth + '/' + el.clientWidth);
  });
  if (broken.length) errors.push(location + ' ' + broken.join(', '));
};
try {
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await click('help');
  await click('close');
  await click('settings');
  await click('set-music');
  await click('set-fx');
  await click('close');
  await click('start');
  await click('watch');
  await page.waitForTimeout(1100);
  await click('play');
  await click('rewind');
  await click('step');
  assert.equal(await page.inputValue('#seek'), '1');
  await click('stepBack');
  assert.equal(await page.inputValue('#seek'), '0');
  await click('speed');
  await click('speed');
  await click('zoomIn');
  await click('zoomFit');
  await click('pick-0');
  await click('option-1');
  await seek(3);
  await click('apply');
  await page.getByText('Предмет уже разбит.', { exact: false }).waitFor();
  await click('cancel');
  await click('hint');
  await click('close');
  for (const [i, [a, c, t]] of witnesses.entries()) {
    if (i !== 0) await click('plan');
    if (i === 1) await page.setViewportSize({ width: 390, height: 844 });
    if (i === 6) await page.setViewportSize({ width: 844, height: 390 });
    if (i === 9) await page.setViewportSize({ width: 320, height: 640 });
    if (i === 13) await page.setViewportSize({ width: 1280, height: 720 });
    await layout('case ' + i);
    await seek(t);
    await click('pick-' + a);
    await click('option-' + c);
    await layout('choice ' + i);
    await click('apply');
    await button('result').waitFor();
    await layout('branch ' + i);
    if (i === 0) {
      await seek(2.5);
      await click('overlay');
      await page.waitForTimeout(100);
      await click('compare');
      assert.equal(await page.inputValue('#seek'), '150');
      await click('compare');
      await click('retry');
      await click('apply');
    }
    await click('end');
    await page.locator('#modal[open]').waitFor();
    assert.equal(await page.locator('#modal .earned').count(), 3, 'gold in #' + (i + 1));
    await layout('result ' + i);
    console.log('✓', i + 1, await page.textContent('#caseName'));
    if (i !== 17) await click('next');
  }
  await click('final');
  await page.getByText(/54 из 54/).waitFor();
  await click('home');
  await page.reload();
  await page.getByText(/18 \/ 18/).waitFor();
  await click('archive');
  assert.equal(await page.locator('.room .earned').count(), 54);
  await click('case-0');
  await click('best');
  await click('end');
  await click('close');
  await page.goto(url + '#replay/18/1/1/90');
  await click('replay');
  await click('end');
  assert.equal(await page.locator('#modal .earned').count(), 3);
  assert.deepEqual(errors, []);
  console.log(
    'OK: 54 stars, rewind, timeline, retry, comparison, zoom, invalid intervention, settings, saves and replay link',
  );
} finally {
  if (errors.length) console.log(errors);
  await browser.close();
}
