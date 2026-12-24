/* global window */
import {expect,test} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {enter} from './galaxy-fixture.js';
import {localOnly} from './admin-helper.js';
import {seedRecordedSky} from './recorded-fixture.js';
let fixture;
// The fixture simulates the six hours of the fair: 25 s on GitHub's machine, over 90 s on the laptop.
test.beforeAll(async()=>{test.setTimeout(240000);fixture=await seedRecordedSky();});
for(const profile of [{name:'laptop',width:1280,height:800,rate:1},{name:'phone-proxy',width:390,height:844,rate:4}]){
 test(`a certified six-hour fair opens and seeks on ${profile.name}`,async({browser},info)=>{
  const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},isMobile:profile.rate>1,hasTouch:profile.rate>1});
  const timings={profile:profile.name,cpuSlowdown:profile.rate,seeks:[],launches:[]},errors=[];
  try{
   await localOnly(context);const page=await context.newPage(),cdp=await context.newCDPSession(page);
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.rate});page.on('pageerror',e=>errors.push(e.message));
   const navigation=performance.now();await page.goto(`/little-galaxy/?galaxy=${fixture.id}&lang=en`);
   await expect(page.locator('#welcome')).toBeVisible();let start=performance.now();await enter(page);
   await expect(page.locator('#countN')).toHaveText('21',{timeout:2000});timings.homeEnterMs=performance.now()-start;timings.homeNavigationMs=performance.now()-navigation;
   await expect.poll(()=>page.evaluate(()=>window.__fog.world.entries.filter(e=>!e.toy).length)).toBe(21);
   // The resting view is close by his decision (2026-12-21): most bodies are on screen, and zooming out reaches them all.
   const onScreen=()=>page.evaluate(()=>{const w=window.__fog.world,all=w.entries.filter(e=>!e.toy);return all.filter(e=>{const p=w.project(e.body.root.position);return !p.behind&&p.x>=0&&p.x<=window.innerWidth&&p.y>=0&&p.y<=window.innerHeight;}).length;});
   // A phone rests on one system seen up close (2026-12-24); its button shows the whole galaxy.
   if(profile.width<600)await page.locator('#btnWhole').click();
   await expect.poll(onScreen).toBeGreaterThanOrEqual(11);
   await page.mouse.move(profile.width/2,profile.height*.4);
   await expect.poll(async()=>{await page.mouse.wheel(0,600);return onScreen();}).toBe(21);
   const timeNavigation=performance.now();await page.locator('#openTimelapse').click();await expect(page.locator('body')).toHaveAttribute('data-replay','true');start=performance.now();await enter(page);
   await expect(page.locator('#countN')).toHaveText('21',{timeout:2000});timings.timelapseEnterMs=performance.now()-start;timings.timelapseNavigationMs=performance.now()-timeNavigation;
   const scrub=page.locator('#replayScrub');
   // 5 s, as below: GitHub's machine once paused past 2 s in a seek that takes 0.2 s, and finished it (2026-12-23).
   async function key(name,tick,count){const time=performance.now();await scrub.focus();await page.keyboard.press(name);await expect(page.locator('body')).toHaveAttribute('data-tick',String(tick),{timeout:5000});await expect(page.locator('#countN')).toHaveText(String(count));timings.seeks.push({input:name,ms:performance.now()-time});}
   await key('Home',0,0);await key('ArrowRight',120,0);await key('End',fixture.end,21);
   // A real pointer seek must reach the middle of the ruler, not merely change its label.
   const box=await scrub.boundingBox();start=performance.now();await page.mouse.click(box.x+box.width*.5,box.y+box.height*.5);
   await expect.poll(async()=>Number(await page.locator('body').getAttribute('data-tick'))).toBeGreaterThan(fixture.end*.45);
   await expect.poll(async()=>Number(await page.locator('body').getAttribute('data-tick'))).toBeLessThan(fixture.end*.55);
   timings.seeks.push({input:'pointer',ms:performance.now()-start});
   for(const speed of ['0.25','1','4','16','60']){
    const tick=fixture.actions[0].intent.effectiveTick;
    // Place the playhead just before the launch, then let the real playback clock cross it.
    await scrub.evaluate((el,value)=>{el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));},tick-12);
    await expect(page.locator('body')).toHaveAttribute('data-tick',String(tick-12));await expect(page.locator('#countN')).toHaveText('0');
    await page.locator(`#replaySpeed [data-speed="${speed}"]`).click();start=performance.now();await page.locator('#replayPlay').click();
    // GitHub draws without a graphics card, and the poll looks again only about once a second: with 2 s the same playback
    // code passed and failed by chance (2026-12-22). showcase-timings.json keeps the time of each run.
    await expect.poll(async()=>Number(await page.locator('body').getAttribute('data-sequence')),{timeout:5000}).toBeGreaterThanOrEqual(1);
    timings.launches.push({speed,ms:performance.now()-start});await page.locator('#replayPlay').click();
   }
   expect(errors).toEqual([]);await expect(page.locator('#toasts')).toHaveText('');
  }finally{await writeFile(info.outputPath('showcase-timings.json'),JSON.stringify(timings,null,2));await context.close();}
 });
}
