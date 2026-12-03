// Headless end-to-end QA of the local demo build. Usage: node qa/e2e.mjs [baseUrl]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:4173';
const OUT = new URL('../qa-screenshots/', import.meta.url).pathname;
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function run(label, viewport, mobile) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', (d) => d.dismiss());
  const shot = (n) => page.screenshot({ path: `${OUT}${label}-${n}.png` });
  const tap = async (sel) => (mobile ? page.tap(sel) : page.click(sel));

  await page.goto(`${BASE}/splash.html?reset=1`);
  await page.waitForSelector('[data-testid=splash] .mini-city');
  await page.waitForTimeout(700);
  await shot('00-splash');
  check(`${label}: splash loads with event + mini city`, await page.locator('.mini-city .mlot').count() === 36);
  await tap('[data-testid=splash-play]');
  await page.waitForURL(/game\.html/);

  await page.waitForSelector('[data-testid=tutorial]', { timeout: 8000 });
  await page.waitForTimeout(500);
  await shot('01-tutorial');
  check(`${label}: tutorial shows on first visit`, true);
  for (let i = 0; i < 4; i++) {
    await tap('[data-testid=tut-next]');
    await page.waitForTimeout(250);
  }
  check(`${label}: tutorial completes`, (await page.locator('[data-testid=tutorial]').count()) === 0);
  await page.waitForTimeout(600);
  await shot('02-dispatch');

  const fit = await page.evaluate(() => {
    const b = document.querySelector('.board').getBoundingClientRect();
    const a = document.querySelector('[data-testid=actions]').getBoundingClientRect();
    return { scrollH: document.documentElement.scrollHeight, h: innerHeight, boardBottom: b.bottom, actionsTop: a.top, actionsBottom: a.bottom, boardW: b.width };
  });
  check(`${label}: fits viewport without scrolling`, fit.scrollH <= fit.h + 1 && fit.actionsBottom <= fit.h + 1, JSON.stringify(fit));
  check(`${label}: board does not overlap action bar`, fit.boardBottom <= fit.actionsTop + 1);
  check(`${label}: board is a usable size`, fit.boardW >= 250, `${Math.round(fit.boardW)}px`);

  // pick the three hottest lots from aria labels
  const troubles = await page.$$eval('.lot', (els) => els.map((e) => Number((e.getAttribute('aria-label').match(/trouble (\d)/) || [0, 0])[1])));
  const order = troubles.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const pick = [order[0], order.find((i) => Math.abs(i - order[0]) > 7), order.find((i) => Math.abs(i - order[0]) > 14 && i % 6 !== order[0] % 6)].filter((x) => x !== undefined);
  while (pick.length < 3) pick.push(order.find((i) => !pick.includes(i)));
  check(`${label}: lock disabled before 3 crews`, await page.locator('[data-testid=lock-in]').isDisabled());
  for (const i of pick) await tap(`[data-testid=lot-${i}]`);
  await page.waitForTimeout(500);
  const live = Number(await page.textContent('[data-testid=live-score]'));
  check(`${label}: live score updates as crews are placed`, live > 0, `live=${live}`);
  // tap a 4th lot -> rejected with toast
  const extra = order.find((i) => !pick.includes(i));
  await tap(`[data-testid=lot-${extra}]`);
  await page.waitForTimeout(300);
  check(`${label}: 4th crew rejected with feedback`, (await page.locator('.toast.show').count()) === 1 && (await page.locator('.crew').count()) === 3);
  // recall and re-place to test toggle
  await tap(`[data-testid=lot-${pick[2]}]`);
  check(`${label}: tapping a crew recalls it`, (await page.locator('.crew').count()) === 2);
  await tap(`[data-testid=lot-${pick[2]}]`);
  await page.waitForTimeout(300);
  await shot('03-crews-placed');

  await tap('[data-testid=lock-in]');
  await page.waitForSelector('.lot.cleared', { timeout: 5000 });
  await page.waitForTimeout(500);
  await shot('04-reveal');
  await page.waitForSelector('[data-testid=result]', { timeout: 6000 });
  await page.waitForTimeout(1600);
  await shot('05-result');
  const resScore = Number(await page.textContent('[data-testid=result-score]'));
  check(`${label}: server score matches live preview`, resScore === live, `result=${resScore} live=${live}`);
  await tap('[data-testid=result-close]');
  await page.waitForTimeout(400);

  // build
  await tap('[data-testid=kind-park]');
  await page.waitForTimeout(300);
  const buildable = await page.$$eval('.lot.buildable', (els) => els.map((e) => Number(e.dataset.testid.split('-')[1])));
  check(`${label}: buildable lots highlighted`, buildable.length > 0, `${buildable.length} lots`);
  const target = buildable.find((i) => (troubles[i] ?? 0) >= 0);
  await tap(`[data-testid=lot-${target}]`);
  await page.waitForTimeout(200);
  await shot('06-build-select');
  await tap('[data-testid=confirm-build]');
  await page.waitForSelector('[data-testid=done-bar]', { timeout: 5000 });
  await page.waitForTimeout(500);
  check(`${label}: building placed on shared map`, (await page.getAttribute(`[data-testid=lot-${target}]`, 'class')).includes('has-park'));
  await shot('07-done');

  // persistence
  await page.reload();
  await page.waitForSelector('[data-testid=done-bar]', { timeout: 6000 });
  check(`${label}: progress persists across reload`, (await page.getAttribute(`[data-testid=lot-${target}]`, 'class')).includes('has-park'));
  check(`${label}: streak shows 1 after first day`, (await page.textContent('[data-testid=streak]')).includes('1'));
  check(`${label}: tutorial not repeated`, (await page.locator('[data-testid=tutorial]').count()) === 0);

  // share
  await tap('[data-testid=share]');
  await page.waitForTimeout(600);
  check(`${label}: share posts result`, (await page.textContent('[data-testid=share]')).includes('Commented'));

  // ranks
  await tap('[data-testid=open-ranks]');
  await page.waitForSelector('[data-testid=ranks]');
  await page.waitForTimeout(500);
  await shot('08-leaderboard');
  check(`${label}: leaderboard lists player`, (await page.textContent('[data-testid=ranks]')).includes('u/demo_planner'));
  await page.click('.icon-btn');

  // practice
  await tap('[data-testid=practice]');
  await page.waitForTimeout(400);
  for (const i of [3, 15, 27]) await tap(`[data-testid=lot-${i}]`);
  await tap('[data-testid=practice-lock]');
  await page.waitForSelector('[data-testid=practice-result]');
  await page.waitForTimeout(400);
  await shot('09-practice');
  check(`${label}: practice mode works (unscored)`, true);

  // second player sees shared city
  const p2 = await ctx.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.goto(`${BASE}/game.html?user=second_player`);
  await p2.waitForSelector('.board');
  await p2.evaluate(() => localStorage.setItem('echocity_tutorial_v1', '1'));
  await p2.reload();
  await p2.waitForSelector('[data-testid=lock-in]');
  check(`${label}: second player sees first player's building`, (await p2.getAttribute(`[data-testid=lot-${target}]`, 'class')).includes('has-park'));
  const shieldBefore = Number(await p2.textContent('[data-testid=shield-value]'));
  for (const i of pick) await (mobile ? p2.tap(`[data-testid=lot-${i}]`) : p2.click(`[data-testid=lot-${i}]`));
  await (mobile ? p2.tap('[data-testid=lock-in]') : p2.click('[data-testid=lock-in]'));
  await p2.waitForSelector('[data-testid=result]', { timeout: 6000 });
  await p2.waitForTimeout(1200);
  const shieldAfter = Number(await p2.textContent('[data-testid=shield-value]'));
  check(`${label}: community shield accumulates across players`, shieldAfter === shieldBefore + live, `${shieldBefore} -> ${shieldAfter}`);
  await p2.close();

  // tomorrow
  await page.goto(`${BASE}/game.html?dayOffset=1`);
  await page.waitForSelector('[data-testid=lock-in]', { timeout: 6000 });
  await page.waitForTimeout(600);
  await shot('10-next-day');
  check(`${label}: next day resolves yesterday (report shown)`, (await page.locator('[data-testid=report]').count()) === 1);
  check(`${label}: next day has a fresh dispatch`, (await page.locator('.crew').count()) === 0);
  for (const i of [0, 17, 33]) await tap(`[data-testid=lot-${i}]`);
  await tap('[data-testid=lock-in]');
  await page.waitForSelector('[data-testid=result]', { timeout: 6000 });
  await page.waitForTimeout(1200);
  check(`${label}: streak increments on consecutive day`, (await page.textContent('[data-testid=result]')).includes('🔥 2'));

  // logged out + offline
  await page.goto(`${BASE}/game.html?anon=1`);
  await page.waitForSelector('[data-testid=actions]');
  await page.evaluate(() => localStorage.setItem('echocity_tutorial_v1', '1'));
  check(`${label}: logged-out users get a login button`, (await page.textContent('[data-testid=actions]')).includes('Log in'));
  await page.goto(`${BASE}/game.html?offline=1`);
  await page.waitForSelector('[data-testid=load-error]', { timeout: 20000 });
  await shot('11-error');
  check(`${label}: network error shows retry`, (await page.locator('text=Retry').count()) === 1);

  check(`${label}: no uncaught JS errors`, errors.filter((e) => !e.includes('503')).length === 0, errors.join(' | '));
  await ctx.close();
}

await run('mobile', { width: 390, height: 844 }, true);
await run('desktop', { width: 1280, height: 800 }, false);
await run('small', { width: 360, height: 640 }, true);
await browser.close();
fs.writeFileSync(new URL('../qa-screenshots/results.json', import.meta.url), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
