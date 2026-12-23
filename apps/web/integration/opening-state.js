import {verifyTail,SUPERSEDED_KERNELS} from '@little-galaxy/shared';
import {KERNEL} from './replay.js';
/**
 * The open galaxy's state at build time, shipped with the release (scripts/accept/records.mjs), so a visit draws its
 * bodies at once instead of re-simulating the whole log first. Like a live snapshot it is only a provisional opening: it
 * must match the accepted log's hash, and the worker re-simulates the log in the background and replaces it on any
 * difference. It is computed by the current kernel, so it also serves a galaxy still recorded under a superseded one.
 */
export async function bundledOpening(loaded,{base=import.meta.env.BASE_URL,fetcher=fetch}={}){
  const g=loaded.galaxy;
  if(g.status!=='active'||loaded.checkpoint||(g.kernel!==KERNEL&&!SUPERSEDED_KERNELS.includes(g.kernel)))return null;
  try{
    const response=await fetcher(`${base}recorded/opening/${encodeURIComponent(g.id)}.json`);if(!response.ok)return null;
    const b=await response.json();
    if(b.schemaVersion!==1||b.kernel!==KERNEL||b.galaxyId!==g.id||b.generation!==g.generation||
      !Number.isSafeInteger(b.sequence)||b.sequence<1||b.sequence>loaded.head.sequence||typeof b.state!=='string')return null;
    const covered=loaded.actions.filter(a=>a.sequence<=b.sequence),rest=loaded.actions.filter(a=>a.sequence>b.sequence);
    if(covered.length!==b.sequence||await verifyTail(covered,0,'',false)!==b.logHash)return null;
    // A later accepted fact before the bundled moment must be replayed, never skipped.
    if(rest.some(a=>a.intent.effectiveTick<=b.tick))return null;
    return {...loaded,galaxy:{...g,kernel:KERNEL},actions:rest,provisional:true,
      checkpoint:{sequence:b.sequence,tick:b.tick,state:b.state,replayHash:b.replayHash,logHash:b.logHash}};
  }catch{return null;}
}
