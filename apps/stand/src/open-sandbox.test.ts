import {expect,it} from 'vitest';
import {initialGalaxy,PROTOTYPE_KERNEL,SUPERSEDED_KERNELS} from '@little-galaxy/shared';
import type {Firestore} from 'firebase-admin/firestore';
import {ensureOpenSandbox} from './open-sandbox.js';
it('provisions one open current-kernel sandbox, preserves the frozen original and repairs closed flags',async()=>{
 const docs=new Map<string,Record<string,unknown>>();const memory={seed:async(p:string,v:Record<string,unknown>)=>{docs.set(p,v);},get:async(p:string)=>docs.get(p)};const fair={...initialGalaxy('fair','operator','Fair',0,'old'),status:'frozen',writePolicy:'frozen'};
 await memory.seed('galaxies/fair',fair);await memory.seed('config/live',{activePublicGalaxyId:'fair',boothGalaxyId:'fair',seasonOpen:false,launches:false});
 const set=(p:string,v:Record<string,unknown>)=>docs.set(p,v);
 const db={doc:(p:string)=>p,runTransaction:(run:(tx:unknown)=>Promise<unknown>)=>run({get:async(p:string)=>({data:()=>docs.get(p)}),create:set,delete:(p:string)=>docs.delete(p),update:(p:string,v:object)=>set(p,{...docs.get(p),...v})})} as unknown as Firestore;
 const id=await ensureOpenSandbox(db,1000);expect(await ensureOpenSandbox(db,2000)).toBe(id);
 expect(await memory.get('galaxies/'+id)).toMatchObject({name:'Open Galaxy',kernel:PROTOTYPE_KERNEL,generation:1,status:'active',writePolicy:'public',epoch:1000});
 expect(await memory.get('config/live')).toMatchObject({activePublicGalaxyId:id,boothGalaxyId:'fair',seasonOpen:true,launches:true});
 await memory.seed('galaxies/'+id,{...await memory.get('galaxies/'+id),name:'Sandbox'});
 expect(await ensureOpenSandbox(db,3000)).toBe(id);expect((await memory.get('galaxies/'+id))?.name).toBe('Open Galaxy');
 expect(await memory.get('galaxies/fair')).toEqual(fair);
});
it('moves the open galaxy of an earlier live kernel to the current one, keeping its id, log and bodies',async()=>{
 const docs=new Map<string,Record<string,unknown>>(),set=(p:string,v:Record<string,unknown>)=>docs.set(p,v);
 const db={doc:(p:string)=>p,runTransaction:(run:(tx:unknown)=>Promise<unknown>)=>run({get:async(p:string)=>({data:()=>docs.get(p)}),create:set,delete:(p:string)=>docs.delete(p),update:(p:string,v:object)=>set(p,{...docs.get(p),...v})})} as unknown as Firestore;
 const open={...initialGalaxy('open','operator','Open Galaxy',0,SUPERSEDED_KERNELS[0])};
 set('galaxies/open',open);set('config/live',{activePublicGalaxyId:'open',seasonOpen:true,launches:true});
 const head={sequence:17,hash:'h'},page={entries:[{sequence:1}]};set('galaxies/open/control/head',head);set('galaxies/open/logPages/0',page);
 for(const p of ['liveSnapshots/latest','checkpoints/latest','control/certified'])set('galaxies/open/'+p,{kernel:SUPERSEDED_KERNELS[0]});
 expect(await ensureOpenSandbox(db,5000)).toBe('open');expect(await ensureOpenSandbox(db,6000)).toBe('open');
 expect(docs.get('galaxies/open')).toEqual({...open,kernel:PROTOTYPE_KERNEL});
 expect(docs.get('galaxies/open/control/head')).toBe(head);expect(docs.get('galaxies/open/logPages/0')).toBe(page);
 for(const p of ['liveSnapshots/latest','checkpoints/latest','control/certified'])expect(docs.has('galaxies/open/'+p)).toBe(false);
 expect(docs.get('config/live')).toMatchObject({activePublicGalaxyId:'open'});
});
