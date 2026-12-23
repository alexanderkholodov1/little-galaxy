import {mkdir,mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,it} from 'vitest';
import {HOST,keepReleases,pointFonts,pointPage,verifyFiles,versionHost} from './files-host.mjs';
const host='https://0123abcd-little-galaxy-files.ak-caspian.workers.dev';
const html=`<head>
  <script type="module" crossorigin src="/little-galaxy/assets/game-1.js"></script>
  <link rel="modulepreload" crossorigin href="/little-galaxy/assets/uuid-1.js">
  <link rel="stylesheet" crossorigin href="/little-galaxy/assets/game-1.css">
</head>`;
it('asks the files host for the scripts and keeps the page\'s own copies and styles at hand',()=>{
 const page=pointPage(html,host);
 expect(page).toContain(`<link rel="modulepreload" crossorigin href="${host}/assets/uuid-1.js">`);
 expect(page).toContain("const site='/little-galaxy/assets/game-1.js'");
 expect(page).toContain('href="/little-galaxy/assets/game-1.css"');
 expect(page).not.toContain('crossorigin src=');
 expect(()=>pointPage('<head></head>',host)).toThrow('exactly one entry script');
});
it('lists the site\'s own font after the files host\'s',()=>{
 expect(pointFonts('src:url(/little-galaxy/assets/a.woff2)format("woff2-variations");',host))
  .toBe(`src:url(${host}/assets/a.woff2)format("woff2-variations"),url(/little-galaxy/assets/a.woff2)format("woff2-variations");`);
});
it('accepts only the address of one uploaded version',()=>{
 const output=url=>JSON.stringify({type:'wrangler-session'})+'\n'+JSON.stringify({type:'version-upload',preview_url:url})+'\n';
 expect(versionHost(output(host))).toBe(host);
 for(const url of [HOST,'https://pr-26-little-galaxy-files.ak-caspian.workers.dev','https://0123abcd-other.ak-caspian.workers.dev',undefined])expect(()=>versionHost(output(url))).toThrow();
});
it('keeps the files of the last five releases, and stops if one cannot be read',async()=>{
 const out=await mkdtemp(join(tmpdir(),'galaxy-files-test-'));
 try{
  await mkdir(join(out,'assets'));
  const before=['v5','v4','v3','v2','v1'].map(tag=>({tag,files:['shared.js',tag+'.js']}));
  const request=async url=>url.endsWith('releases.json')?new Response(JSON.stringify(before)):new Response('bytes');
  const kept=await keepReleases(out,'v6',['shared.js','v6.js'],{request});
  expect(kept.map(release=>release.tag)).toEqual(['v6','v5','v4','v3','v2']);
  expect((await readdir(join(out,'assets'))).sort()).toEqual(['v2.js','v3.js','v4.js','v5.js']);
  expect(await keepReleases(out,'v1',['a.js'],{request:async()=>new Response('',{status:404})})).toEqual([{tag:'v1',files:['a.js']}]);
  await expect(keepReleases(out,'v6',['a.js'],{request:async()=>new Response('',{status:500})})).rejects.toThrow('HTTP 500');
 }finally{await rm(out,{recursive:true,force:true});}
});
it('refuses a host whose files are missing, changed or closed to other sites',async()=>{
 const answer=(body,cors='*',status=200)=>new Response(body,{status,headers:cors?{'access-control-allow-origin':cors}:{}});
 const verify=file=>verifyFiles('unused',['x.js'],host,{tries:1,sleep:async()=>{},request:async url=>url.endsWith('ok.txt')?answer('ok'):file()});
 await expect(verify(()=>answer('',undefined,404))).rejects.toThrow('HTTP 404');
 await expect(verify(()=>answer('x',''))).rejects.toThrow('another site');
});
it('points the client before it is packed, and in the pull request preview',async()=>{
 const read=name=>readFile(new URL(`../.github/workflows/${name}`,import.meta.url),'utf8');
 const release=await read('release.yml'),ci=await read('ci.yml');
 expect(release.indexOf('files-host.mjs')).toBeGreaterThan(release.indexOf('run: pnpm run build'));
 expect(release.indexOf('files-host.mjs')).toBeLessThan(release.indexOf('tar -czf'));
 expect(ci.indexOf('files-host.mjs')).toBeLessThan(ci.indexOf('preview.mjs prepare'));
});
