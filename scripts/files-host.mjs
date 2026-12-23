/**
 * Puts a built client's heavy files (scripts, sky, fonts) on Cloudflare, whose static files are free and unlimited, and
 * points the game's page there. The page, its styles, its worker and its data stay where they are.
 *
 * Usage: node scripts/files-host.mjs <built client> release <tag>    the stable address, with the last releases' files
 *        node scripts/files-host.mjs <built client> preview <name>   an address of its own, that Cloudflare may delete
 *                                                                    after 30 days
 *
 * The page changes only after every file is confirmed there. Without a token, or if anything fails, it is left as it
 * was built and the whole game is served from its own site. A visitor whose browser cannot reach the files gets the
 * site's own copies too.
 */
import {appendFile,cp,mkdir,mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

const WORKER='little-galaxy-files',ACCOUNT_HOST='ak-caspian.workers.dev';
export const HOST=`https://${WORKER}.${ACCOUNT_HOST}`;
const WRANGLER='wrangler@4.177.0',MOUNT='/little-galaxy/assets/',PROBE='ok.txt',RELEASES='releases.json',KEPT=5;
const HEADERS=`/*
  Access-Control-Allow-Origin: *
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`;
const CONFIG={name:WORKER,compatibility_date:'2026-12-17',workers_dev:true,preview_urls:true,
 assets:{directory:'files',html_handling:'none',not_found_handling:'404-page'}};

/** The files as they are uploaded. A missing one answers 404, never another page. */
export async function prepareFiles(dist,out){
 await cp(join(dist,'assets'),join(out,'assets'),{recursive:true});
 await cp(join(dist,'licenses'),join(out,'licenses'),{recursive:true});
 await writeFile(join(out,PROBE),'ok\n');
 await writeFile(join(out,'_headers'),HEADERS);
 await writeFile(join(out,'404.html'),'<!doctype html><title>Not found</title>Not found\n');
 return readdir(join(out,'assets'));
}

/** Starts the game from the files host if it answers, and from the page's own site if it does not. */
export function pointPage(html,host){
 const entry=[...html.matchAll(/[ \t]*<script type="module" crossorigin src="\/little-galaxy\/assets\/([^"]+\.js)"><\/script>/gu)];
 if(entry.length!==1)throw new Error('The built page must have exactly one entry script');
 const [tag,name]=entry[0],files=`${host}/assets/`;
 const start=`  <link rel="modulepreload" crossorigin href="${files}${name}">
  <script type="module">
    // The origin is chosen before anything runs, so a late answer never starts a second game.
    const site='${MOUNT}${name}',files='${files}${name}';
    const answers=new Promise(done=>{setTimeout(done,4000,false);fetch('${host}/${PROBE}',{cache:'no-store'}).then(r=>done(r.ok),()=>done(false));});
    const notStarted=()=>window.__FOG_OK===undefined;
    answers.then(ok=>ok?import(files).catch(error=>{if(!notStarted())throw error;return import(site);}):import(site))
      .catch(error=>{console.error(error);window.__FOG_FAIL?.(notStarted()?'cdn':'boot');});
  </script>`;
 return html.replace(tag,()=>start).replaceAll(`<link rel="modulepreload" crossorigin href="${MOUNT}`,()=>`<link rel="modulepreload" crossorigin href="${files}`);
}

/** Fonts come from the files host first; the site's own copy is next in the list a browser tries. */
export const pointFonts=(css,host)=>css.replace(/url\(\/little-galaxy\/assets\/([^)]+\.woff2)\)(\s*format\([^)]*\))/gu,
 (own,name,format)=>`url(${host}/assets/${name})${format},${own}`);

export async function pointClient(dist,host){
 const page=join(dist,'index.html');
 const html=pointPage(await readFile(page,'utf8'),host);
 for(const name of (await readdir(join(dist,'assets'))).filter(n=>n.endsWith('.css'))){
  const file=join(dist,'assets',name);await writeFile(file,pointFonts(await readFile(file,'utf8'),host));
 }
 await writeFile(page,html);
}

/** Every uploaded file must be there, whole, and readable from another site. */
export async function verifyFiles(dist,names,host,{request=fetch,sleep=delay,tries=12}={}){
 const check=async path=>{
  const response=await request(`${host}/${path}`,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error(`${path} answered HTTP ${response.status}`);
  if(response.headers.get('access-control-allow-origin')!=='*')throw new Error(`${path} cannot be read from another site`);
  return Buffer.from(await response.arrayBuffer());
 };
 const patiently=async path=>{for(let i=1;;i++){try{return await check(path);}catch(error){if(i>=tries)throw error;await sleep(3000);}}};
 await patiently(PROBE);
 await Promise.all(names.map(async name=>{
  if(!(await patiently('assets/'+name)).equals(await readFile(join(dist,'assets',name))))throw new Error(`${name} arrived changed`);
 }));
}

/** Adds the last releases' files, so a page still open and a rollback find theirs. Names carry their content's hash. */
export async function keepReleases(out,tag,names,{request=fetch}={}){
 const get=path=>request(`${HOST}/${path}`,{cache:'no-store',signal:AbortSignal.timeout(30000)});
 const answer=await get(RELEASES);
 if(!answer.ok&&answer.status!==404)throw new Error(`The published files cannot be listed: HTTP ${answer.status}`);
 const before=answer.ok?(await answer.json()).filter(release=>release.tag!==tag):[];
 const kept=[{tag,files:names},...before].slice(0,KEPT);
 const missing=[...new Set(kept.flatMap(release=>release.files))].filter(name=>!names.includes(name));
 for(const name of missing){
  if(!/^[\w.-]+$/u.test(name))throw new Error('Unexpected file name in the published list');
  const file=await get('assets/'+name);if(!file.ok)throw new Error(`${name} of an earlier release answered HTTP ${file.status}`);
  await writeFile(join(out,'assets',name),Buffer.from(await file.arrayBuffer()));
 }
 await writeFile(join(out,RELEASES),JSON.stringify(kept)+'\n');
 return kept;
}

const wrangler=(root,args)=>new Promise((done,fail)=>{
 const child=spawn('npx',['--yes',WRANGLER,...args],{cwd:root,stdio:'inherit',shell:process.platform==='win32',timeout:240000,
  env:{...process.env,WRANGLER_OUTPUT_FILE_PATH:join(root,'output.ndjson'),WRANGLER_HIDE_BANNER:'true'}});
 child.on('error',fail);child.on('exit',code=>code===0?done():fail(new Error(`The upload exited with ${code}`)));
});
/** The address of the uploaded version itself, not an alias that the next upload would move. */
export function versionHost(output){
 const url=output.trim().split('\n').map(line=>JSON.parse(line)).find(row=>row.type==='version-upload')?.preview_url;
 if(!new RegExp(`^https://[a-f0-9]{8}-${WORKER}\\.${ACCOUNT_HOST.replaceAll('.','\\.')}/?$`,'u').test(url??''))throw new Error(`Not a version's own address: ${url}`);
 return new URL(url).origin;
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [dist,mode,name]=process.argv.slice(2);
 if(!dist||!['release','preview'].includes(mode)||!/^[\w.-]+$/u.test(name??''))throw new Error('Usage: node scripts/files-host.mjs <built client> release|preview <name>');
 const say=async text=>{if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,text+'\n');};
 const root=await mkdtemp(join(tmpdir(),'galaxy-files-'));
 try{
  if(process.env.CI&&!process.env.CLOUDFLARE_API_TOKEN)throw new Error('this repository has no CLOUDFLARE_API_TOKEN');
  const out=join(root,'files');await mkdir(out);await writeFile(join(root,'wrangler.jsonc'),JSON.stringify(CONFIG));
  const names=await prepareFiles(dist,out);let host=HOST;
  if(mode==='release'){await keepReleases(out,name,names);await wrangler(root,['deploy']);}
  else{await wrangler(root,['versions','upload','--message',name]);host=versionHost(await readFile(join(root,'output.ndjson'),'utf8'));}
  await verifyFiles(dist,names,host);await pointClient(dist,host);
  console.log(`${names.length} files confirmed at ${host}; the page loads them from there.`);await say(`Heavy files served by ${host}.`);
 }catch(error){
  console.log(`::warning::The heavy files stay on the game's own site: ${error.message}`);await say(`Heavy files stay on the game's own site: ${error.message}`);
 }finally{await rm(root,{recursive:true,force:true});}
}
