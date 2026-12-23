// @vitest-environment node
import {expect,it} from 'vitest';
import {canonicalHash,verifyTail,SUPERSEDED_KERNELS} from '@little-galaxy/shared';
import {Replay,KERNEL} from './replay.js';
import {canonicalState} from './checkpoint.js';
import {bundledOpening} from './opening-state.js';
import {fairCopyActions} from './fair-intents.js';
const actions=fairCopyActions.slice(0,4);
async function bundle(galaxy,upTo=actions.length){
 const r=new Replay({galaxy:{...galaxy,kernel:KERNEL},actions:actions.slice(0,upTo)});r.advanceTo(actions[upTo-1].intent.effectiveTick+1200);
 const state=canonicalState(r.state());
 return {schemaVersion:1,galaxyId:galaxy.id,generation:galaxy.generation,kernel:KERNEL,sequence:r.sequence,tick:r.sim.steps,
  logHash:await verifyTail(actions.slice(0,upTo),0,'',false),state,replayHash:await canonicalHash(JSON.parse(state))};
}
const fetcher=b=>async()=>({ok:true,json:async()=>b});
it('opens an open galaxy from the state shipped with the build, also when it is recorded under a superseded kernel',async()=>{
 const galaxy={id:'open',generation:1,epoch:0,status:'active',kernel:SUPERSEDED_KERNELS[0]};
 const b=await bundle(galaxy,3),loaded={galaxy,head:{sequence:4},checkpoint:null,actions};
 const opened=await bundledOpening(loaded,{base:'/',fetcher:fetcher(b)});
 expect(opened).toMatchObject({provisional:true,galaxy:{kernel:KERNEL},checkpoint:{sequence:3,tick:b.tick}});
 expect(opened.actions.map(a=>a.sequence)).toEqual([4]);
});
it('refuses a shipped state that does not match the accepted log, another galaxy, or a moment a later launch precedes',async()=>{
 const galaxy={id:'open',generation:1,epoch:0,status:'active',kernel:KERNEL},loaded={galaxy,head:{sequence:4},checkpoint:null,actions};
 const b=await bundle(galaxy,3);
 expect(await bundledOpening(loaded,{base:'/',fetcher:fetcher({...b,logHash:'x'})})).toBeNull();
 expect(await bundledOpening(loaded,{base:'/',fetcher:fetcher({...b,galaxyId:'other'})})).toBeNull();
 expect(await bundledOpening(loaded,{base:'/',fetcher:fetcher({...b,tick:actions[3].intent.effectiveTick})})).toBeNull();
 expect(await bundledOpening({...loaded,checkpoint:{sequence:4}},{base:'/',fetcher:fetcher(b)})).toBeNull();
 expect(await bundledOpening(loaded,{base:'/',fetcher:async()=>({ok:false})})).toBeNull();
});
