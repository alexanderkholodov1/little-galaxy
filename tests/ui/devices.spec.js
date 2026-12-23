import {expect, test} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {enter, seedGalaxy} from './galaxy-fixture.js';
import {seedRecordedSky} from './recorded-fixture.js';
import {localOnly} from './admin-helper.js';
import {expectLayout, settleLayout} from './layout-geometry.js';

const engine = process.env.GALAXY_ENGINE || 'chromium';
const sizes = [[320, 568], [360, 740], [390, 844], [844, 390], [768, 1024], [1024, 768], [1366, 657], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160]];
let recorded;
test.beforeAll(async () => { recorded = await seedRecordedSky(); });

for (const [index, [width, height]] of sizes.entries()) {
  // Phones carry the longest texts in the least room: both languages. Elsewhere language and theme alternate.
  const variants = width < 400 ? [['es', 'light'], ['en', 'dark']] : [index % 2 ? ['es', 'dark'] : ['en', 'light']];
  for (const [lang, theme] of variants) {
    test(`${engine} ${width}x${height} ${lang} ${theme}`, async ({browser}) => {
      const id = await seedGalaxy(), touch = Math.min(width, height) < 800;
      const context = await browser.newContext({viewport: {width, height}, reducedMotion: 'reduce', hasTouch: touch,
        ...(touch && engine !== 'firefox' ? {isMobile: true} : {})});
      const errors = [];
      try {
        await localOnly(context);
        await context.addInitScript(value => localStorage.setItem('little-galaxy.ui-theme', value), theme);
        const page = await context.newPage();
        // WebKit reports as a page error each open connection that it closes itself when the page changes.
        page.on('pageerror', error => {
          if (!(engine === 'webkit' && /Firestore\/Listen\/channel\S* due to access control checks\.$/u.test(error.message))) errors.push(error.message);
        });
        await mkdir('.tmp/devices/shots', {recursive: true});
        const look = async state => {
          await settleLayout(page);
          await page.screenshot({path: `.tmp/devices/shots/${engine}-${width}x${height}-${lang}-${state}.jpg`, type: 'jpeg', quality: 70, timeout: 60000});
          await test.step(state, () => expectLayout(page, state)).catch(error => expect.soft(error.message, state).toBe(''));
        };
        await page.goto(`/little-galaxy/?galaxy=${id}&lang=${lang}`);
        await expect(page.locator('body')).toHaveAttribute('data-sky-ready', 'true', {timeout: 90000});
        await expect(page.locator('#veil')).toHaveClass(/is-done/, {timeout: 90000});
        await look('title');
        await enter(page);
        await look('home');
        await page.locator('#btnPrefs').click();
        await expect(page.locator('.pu-panel')).toBeVisible();
        await look('settings');
        await page.locator('.pu-panel .x-btn').click();
        await page.locator('#btnCredits').click();
        await look('about');
        await page.locator('#creditsClose').click();
        await page.locator('#btnCreate').click();
        await expect(page.locator('body')).toHaveAttribute('data-mode', 'workshop');
        await look('workshop');
        await page.locator('#btnToPad').click();
        await expect(page.locator('.pu-in')).toBeVisible();
        await look('name');
        await page.locator('.pu-sec').click();
        await expect(page.locator('body')).toHaveAttribute('data-bench-state', 'pad', {timeout: 40000});
        await look('pad');
        await page.goto(`/little-galaxy/?galaxy=${recorded.id}&lang=${lang}`);
        await expect(page.locator('body')).toHaveAttribute('data-sky-ready', 'true', {timeout: 90000});
        await expect(page.locator('#veil')).toHaveClass(/is-done/, {timeout: 90000});
        await enter(page);
        await look('fair');
        await page.locator('#openTimelapse').click();
        await expect(page.locator('body')).toHaveAttribute('data-replay', 'true');
        await expect(page.locator('body')).toHaveAttribute('data-sky-ready', 'true', {timeout: 90000});
        await expect(page.locator('#veil')).toHaveClass(/is-done/, {timeout: 90000});
        await enter(page);
        await look('timelapse');
        expect(errors).toEqual([]);
      } finally { await context.close(); }
    });
  }
}
