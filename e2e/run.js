'use strict';
// Browser check with two separate profiles (grandparent and child), the
// pretend Sarvam server and an in-memory share store. No real Sarvam calls.
//
//   npm run e2e            the two-phone journey, with layout checks
//   npm run e2e -- --shots also screenshots of every screen at 320, 390,
//                          768 and 1280 px, in English and Hindi (e2e/shots/)

const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startApp, startFakeSarvam } = require('../test/helpers');
const { createMemoryShares } = require('../db');

const SHOTS = process.argv.includes('--shots');
const WIDTHS = [320, 390, 768, 1280];
const HEIGHT = { 320: 568, 390: 844, 768: 1024, 1280: 800 };
const OUT = path.join(__dirname, 'shots');
const problems = [];

async function audit(page, label) {
  const found = await page.evaluate(() => {
    const out = [];
    const doc = document.scrollingElement;
    if (doc.scrollWidth > window.innerWidth + 1) out.push(`sideways scroll (${doc.scrollWidth} > ${window.innerWidth})`);
    const bars = [...document.querySelectorAll('.bottombar, .lesson-nav')].filter((b) => getComputedStyle(b).display !== 'none' && b.offsetParent !== null || getComputedStyle(b).position === 'fixed' && getComputedStyle(b).display !== 'none');
    const visible = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
    for (const e of document.querySelectorAll('button, a.btn, input, select, .answer')) {
      if (!visible(e) || e.closest('.bottombar, .lesson-nav, dialog')) continue;
      const r = e.getBoundingClientRect();
      if (r.height < 55.5 && !e.matches('input[type=radio]')) out.push(`small target ${Math.round(r.height)}px: ${(e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 30)}`);
      if (r.right > window.innerWidth + 1 || r.left < -1) out.push(`off screen: ${(e.textContent || e.tagName).trim().slice(0, 30)}`);
    }
    // At the very bottom of the page nothing may hide behind a fixed bar.
    window.scrollTo(0, doc.scrollHeight);
    for (const bar of bars) {
      const br = bar.getBoundingClientRect();
      if (getComputedStyle(bar).display === 'none' || br.height === 0) continue;
      for (const e of document.querySelectorAll('main button, main a, main input, main select, main p, main h1')) {
        if (!visible(e) || bar.contains(e)) continue;
        const r = e.getBoundingClientRect();
        if (r.bottom > br.top + 1 && r.top < br.bottom) out.push(`behind bar: ${(e.textContent || e.tagName).trim().slice(0, 30)}`);
      }
    }
    for (const e of document.querySelectorAll('h1, h2, p, .btn-label, .answer-text, label')) {
      if (!visible(e) || e.closest('.sr-only')) continue;
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') out.push(`cut text: ${e.textContent.trim().slice(0, 30)}`);
    }
    for (const d of document.querySelectorAll('dialog[open]')) {
      const r = d.getBoundingClientRect();
      if (r.bottom > window.innerHeight + 1 && d.scrollHeight <= d.clientHeight) out.push('dialog taller than screen');
    }
    window.scrollTo(0, 0);
    return out;
  });
  for (const f of found) problems.push(`${label}: ${f}`);
}

async function snap(page, name, lang) {
  await page.waitForTimeout(300);
  if (!SHOTS) { await audit(page, `${name} ${lang} ${page.viewportSize().width}`); return; }
  const start = page.viewportSize();
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: HEIGHT[w] });
    await page.waitForTimeout(300);
    await audit(page, `${name} ${lang} ${w}`);
    // Grow the window to the page height so fixed bars sit at the true bottom.
    if (!(await page.$('dialog[open]'))) {
      const h = await page.evaluate(() => document.scrollingElement.scrollHeight);
      if (h > HEIGHT[w]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(150); }
    }
    await page.screenshot({ path: path.join(OUT, `${lang}-${name}-${w}.png`) });
  }
  await page.setViewportSize(start);
}

async function journey(browser, base, lang, fake) {
  const t = (en, hi) => (lang === 'hi' ? hi : en);
  const settingsInit = (uiLang) => {
    const k = 'nani-kahani-settings';
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ uiLang }));
  };
  const opts = { viewport: { width: 390, height: 844 }, permissions: ['microphone', 'clipboard-read', 'clipboard-write'], reducedMotion: 'no-preference' };
  // Two separate profiles: nothing is shared between them but the link.
  const elder = await browser.newContext(opts);
  const child = await browser.newContext(opts);
  await elder.addInitScript(settingsInit, lang);
  await child.addInitScript(settingsInit, lang);
  const errors = [];
  const A = await elder.newPage();
  const B = await child.newPage();
  for (const p of [A, B]) {
    p.on('pageerror', (e) => errors.push(`${lang} page error: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${lang} console: ${m.text()}`); });
  }

  // Grandparent: empty home.
  await A.goto(base + '/');
  await A.getByText(t('Your first story goes here', 'आपकी पहली कहानी यहाँ आएगी')).waitFor();
  await snap(A, '01-home-empty', lang);

  // Family: set the child's nickname.
  await A.locator('.bottombar [data-nav="family"]').click();
  await A.getByLabel(t("Child's name", 'बच्चे का नाम')).fill('Aarav');
  await A.getByText(t('Dadi', 'दादी'), { exact: true }).click();
  await A.getByText(t('Nani', 'नानी'), { exact: true }).click();
  await snap(A, '02-family', lang);
  await A.getByRole('button', { name: t('Save', 'सहेजें') }).click();

  // Recording.
  await A.locator('.bottombar [data-nav="record"]').click();
  await A.getByRole('button', { name: t('Start recording', 'रिकॉर्डिंग शुरू करें') }).waitFor();
  await snap(A, '03-record-ideas', lang);
  await A.getByRole('button', { name: t('Start recording', 'रिकॉर्डिंग शुरू करें') }).click();
  await A.waitForTimeout(6500);
  await snap(A, '04-recording', lang);
  fake.state.delay = 1500;
  await A.getByRole('button', { name: t('Stop recording', 'रिकॉर्डिंग रोकें') }).click();
  await A.locator('.step-now').first().waitFor();
  await snap(A, '05-making', lang);
  await A.getByText(t('Your lesson is ready!', 'आपका पाठ तैयार है!')).waitFor({ timeout: 15000 });
  fake.state.delay = 0;
  await snap(A, '06-lesson-cover', lang);

  // Send to child.
  await A.getByRole('button', { name: t('Send to child', 'बच्चे को भेजें') }).click();
  await A.locator('dialog[open] .consent').waitFor();
  await snap(A, '07-send-consent', lang);
  await A.locator('dialog[open]').getByRole('button', { name: t('Send', 'भेजें'), exact: true }).click();
  await A.getByRole('link', { name: t('Send on WhatsApp', 'WhatsApp पर भेजें') }).waitFor();
  const link = await A.locator('#share-link').inputValue();
  const wa = await A.getByRole('link', { name: t('Send on WhatsApp', 'WhatsApp पर भेजें') }).getAttribute('href');
  if (!wa.startsWith('https://wa.me/?text=') || !decodeURIComponent(wa).includes(link)) errors.push('WhatsApp link is wrong');
  await A.getByRole('button', { name: t('Copy link', 'लिंक कॉपी करें') }).click();
  await A.locator('dialog[open]').getByRole('button', { name: t('Copied', 'कॉपी हो गया') }).waitFor();
  await snap(A, '08-send-ready', lang);
  const copied = await A.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  if (copied !== link) errors.push('copied link does not match');
  await A.waitForTimeout(2100);
  if (!(await A.getByRole('button', { name: t('Copy link', 'लिंक कॉपी करें') }).isVisible())) errors.push('Copied did not change back after 2 s');
  // Escape closes the dialog and gives focus back to the Send button.
  await A.keyboard.press('Escape');
  await A.locator('dialog[open]').waitFor({ state: 'detached' });
  const focused = await A.evaluate(() => document.activeElement && document.activeElement.textContent);
  if (!/Send to child|बच्चे को भेजें/.test(focused || '')) errors.push(`focus did not return to Send button (${focused})`);

  // Child's phone: gift, no sound before the tap.
  const before = { ...fake.calls };
  await B.goto(link);
  await B.getByRole('button', { name: t('Open', 'खोलो') }).waitFor();
  const playingEarly = await B.evaluate(() => [...document.querySelectorAll('audio')].some((a) => !a.paused));
  if (playingEarly) errors.push('sound before tap');
  await snap(B, '09-gift', lang);
  await B.getByRole('button', { name: t('Open', 'खोलो') }).click();
  await B.locator('.lesson-cover').waitFor();
  await snap(B, '10-child-cover', lang);
  await B.getByRole('button', { name: t('Next', 'आगे') }).click();
  await snap(B, '11-child-page', lang);
  // Pages.
  while (await B.locator('.lesson-page').count()) await B.getByRole('button', { name: t('Next', 'आगे') }).click();
  // Words: hear the first two.
  let w = 0;
  while (await B.locator('.lesson-word').count()) {
    if (w < 2) { await B.getByRole('button', { name: t('Hear it', 'सुनो') }).click(); await B.getByRole('button', { name: t('Heard', 'सुन लिया') }).waitFor(); }
    if (w === 0) await snap(B, '12-word', lang);
    w++;
    await B.getByRole('button', { name: t('Next', 'आगे') }).click();
  }
  // Questions: answers are 0, 1, 2 in the pretend lesson. Q1 wrong first.
  const answers = B.locator('.answer');
  await answers.nth(2).click();
  await B.getByText(t('Nice try! Think once more.', 'अच्छी कोशिश! एक बार और सोचो।')).waitFor();
  await snap(B, '13-question-try-again', lang);
  await answers.nth(0).click();
  await B.getByText(t('Well done! You got a star.', 'शाबाश! तुम्हें एक तारा मिला।')).waitFor();
  await snap(B, '14-question-right', lang);
  await B.getByRole('button', { name: t('Next', 'आगे') }).click();
  await B.locator('.answer').nth(1).click();
  await B.getByRole('button', { name: t('Next', 'आगे') }).click();
  await B.locator('.answer').nth(0).click(); // wrong
  await B.locator('.answer').nth(1).click(); // wrong again: answer shown
  await B.getByText(t('The answer is:', 'जवाब है:'), { exact: false }).waitFor();
  await B.getByRole('button', { name: t('Next', 'आगे') }).click();
  await B.locator('.lesson-finish').waitFor();
  await B.waitForTimeout(800);
  await snap(B, '15-finish', lang);
  await B.getByRole('button', { name: t('Tell Nani', 'नानी को बताओ') }).click();
  await B.getByText(t('Done! Nani will see your stars.', 'हो गया! तारे नानी को भेज दिए।')).waitFor();
  await snap(B, '16-told', lang);
  const after = fake.calls;
  if (after.chat !== before.chat || after.stt !== before.stt || after.translate !== before.translate) errors.push('opening the link called the lesson API');

  // Grandparent sees the result when the tab is visible again.
  await A.locator('.lesson-close').click();
  await A.getByText(t('Finished by Aarav', 'Aarav ने पूरी की')).waitFor({ timeout: 10000 });
  await snap(A, '17-home-finished', lang);

  // A wrong link.
  await B.goto(base + '/s/AAAAAAAAAAAAAAAAAAAAAA');
  await B.getByRole('button', { name: t('Read a sample story', 'नमूना कहानी पढ़ें') }).waitFor();
  await snap(B, '18-link-ended', lang);
  await B.getByRole('button', { name: t('Read a sample story', 'नमूना कहानी पढ़ें') }).click();
  await B.locator('.lesson-cover').waitFor();
  await snap(B, '19-sample', lang);

  // Stop sharing, then the link shows the friendly message.
  await A.locator('.patch-btn').first().click();
  await A.getByRole('button', { name: t('Stop sharing', 'भेजना बंद करें') }).click();
  await A.locator('dialog[open]').waitFor();
  await snap(A, '20-stop-confirm', lang);
  await A.locator('dialog[open]').getByRole('button', { name: t('Stop sharing', 'भेजना बंद करें') }).click();
  await A.getByText(t('Sharing stopped.', 'भेजना बंद हो गया।')).waitFor();
  await B.goto(link);
  await B.getByText(t('This story link has ended.', 'इस कहानी का लिंक बंद हो गया है।')).waitFor();

  // Offline on the grandparent's phone.
  await elder.setOffline(true);
  await A.locator('.lesson-close').click();
  await A.locator('.bottombar [data-nav="record"]').click();
  await A.getByRole('button', { name: t('Start recording', 'रिकॉर्डिंग शुरू करें') }).click();
  await A.waitForTimeout(5600);
  await A.getByRole('button', { name: t('Stop recording', 'रिकॉर्डिंग रोकें') }).click();
  await A.getByText(t('No internet', 'इंटरनेट नहीं है'), { exact: true }).first().waitFor();
  await snap(A, '21-offline', lang);
  await elder.setOffline(false);

  // Delete the story.
  await A.getByRole('button', { name: t('Go to quilt', 'रज़ाई पर जाएँ') }).click();
  await A.locator('.patch-btn').first().click();
  await A.getByRole('button', { name: t('Delete story', 'कहानी हटाएँ') }).click();
  await A.locator('dialog[open]').getByRole('button', { name: t('Delete', 'हटाएँ'), exact: true }).click();
  await A.getByText(t('Your first story goes here', 'आपकी पहली कहानी यहाँ आएगी')).waitFor();

  await elder.close();
  await child.close();
  return errors;
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const fake = await startFakeSarvam();
  const shares = createMemoryShares();
  const app = await startApp({ shares, fake });
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=user-gesture-required'] });
  let errors = [];
  try {
    for (const lang of ['en', 'hi']) errors = errors.concat(await journey(browser, app.base, lang, fake));
  } catch (err) {
    errors.push(`stopped: ${err.message.split('\n')[0]} at ${(err.stack.match(/run\.js:(\d+)/) || [])[1]}`);
  } finally {
    await browser.close();
    await app.close();
  }
  const unique = [...new Set(problems)];
  console.log(`Sarvam calls (pretend server): ${JSON.stringify(fake.calls)}`);
  if (unique.length) { console.log(`\nLayout problems (${unique.length}):`); unique.forEach((p) => console.log('  ' + p)); }
  if (errors.length) { console.log(`\nJourney problems (${errors.length}):`); errors.forEach((e) => console.log('  ' + e)); }
  if (!unique.length && !errors.length) console.log('Two-phone journey passed in English and Hindi, with no layout problems.');
  if (SHOTS) console.log(`Screenshots: ${OUT}`);
  process.exit(unique.length || errors.length ? 1 : 0);
})();
