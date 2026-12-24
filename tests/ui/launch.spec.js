/* global document, window, Event, requestAnimationFrame */
// From the title to a body in orbit, on the windows where it once could not be done: a low laptop window hid the way to
// the pad, and from the Campfire no throw could stay.
import {expect,test} from '@playwright/test';
import {ready,seedGalaxy} from './galaxy-fixture.js';

const SIZES={'a low laptop window':[1280,600],'a phone':[390,844],'a phone on its side':[844,390]};
for(const [name,[width,height]] of Object.entries(SIZES))test(`a visitor designs, launches and reaches an orbit on ${name}`,async({page})=>{
 await page.setViewportSize({width,height});
 const id=await seedGalaxy();
 await page.goto('/little-galaxy/?galaxy='+id);await page.locator('body[data-sky-ready="true"]').waitFor({timeout:60000});
 await page.locator('#welcome').waitFor();
 expect(await page.evaluate(()=>document.activeElement.classList.contains('welcome-go'))).toBe(false);
 await ready(page,id);
 await page.locator('#btnCreate').click();
 const button=page.locator('#btnToPad');await expect(button).toBeInViewport({ratio:1});
 await page.waitForFunction(()=>window.__fog?.world.benchBody);
 // a slider dragged for a second keeps the body's shape
 const stretch=await page.evaluate(async()=>{
  const input=document.querySelector('.ctl[data-key=size] input'),body=window.__fog.world.benchBody;let most=0;
  for(let k=0;k<40;k++){input.value=k/40;input.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(requestAnimationFrame);most=Math.max(most,Math.abs(body.sq.x));}
  return most;});
 expect(stretch).toBeLessThan(.35);
 await button.click();
 await page.locator('.pu-in').fill('Mi3rda');await page.locator('.pu-cta').click();await expect(page.locator('.pu-err')).toBeVisible();
 await page.locator('.pu-in').fill('Penélope');await page.locator('.pu-cta').click();
 await page.waitForFunction(()=>window.__fog?.world.benchState==='pad');await page.waitForTimeout(800);
 // pulls all around, as gentle as an orbit needs: one of them must be announced as an orbit
 const from=await page.evaluate(()=>{const w=window.__fog.world,p=w.project(w.benchBody.root.position);return {x:p.x,y:p.y};});
 await page.mouse.move(from.x,from.y);await page.mouse.down();
 let orbit=false;
 for(const angle of [0,180,30,150,210,330])for(const pull of [.1,.125,.15]){
  if(orbit)break;const L=Math.min(width,height)*pull,a=angle*Math.PI/180;
  await page.mouse.move(from.x+L*Math.cos(a),from.y+L*Math.sin(a));await page.waitForTimeout(160);
  orbit=/settle into|Quedará en/.test(await page.locator('#aimTitle').innerText());
 }
 expect(orbit).toBe(true);
 await page.mouse.up();
 await expect(page.locator('#result')).toBeVisible({timeout:40000});
 await expect(page.locator('#resultK')).toHaveText(/in orbit|en órbita/i);
});
