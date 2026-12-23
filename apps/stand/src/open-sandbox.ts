import {randomUUID} from 'node:crypto';
import {initialGalaxy,initialHead,PROTOTYPE_KERNEL,SUPERSEDED_KERNELS} from '@little-galaxy/shared';
import type {Firestore} from 'firebase-admin/firestore';
/** Release provisioning is idempotent and never relabels, unfreezes or edits a historical galaxy. The open galaxy keeps its
 * id, its log and its bodies across a kernel change: it moves to the current kernel, which re-simulates that log, and the
 * states stored under the earlier kernel are deleted. It runs after the matching client is live (release.yml). */
export async function ensureOpenSandbox(db:Firestore,now=Date.now()){
 return db.runTransaction(async tx=>{
  const ref=db.doc('config/live'),live=(await tx.get(ref)).data();
  if(!live)throw new Error('Missing live selection');
  const old=live.activePublicGalaxyId ? (await tx.get(db.doc(`galaxies/${live.activePublicGalaxyId}`))).data() : null;
  const open=old?.status==='active'&&old.writePolicy==='public'&&old.visibility==='public';
  if(open&&SUPERSEDED_KERNELS.includes(old.kernel)){
   const g=`galaxies/${old.id}`;
   tx.update(db.doc(g),{kernel:PROTOTYPE_KERNEL});
   for(const p of ['liveSnapshots/latest','checkpoints/latest','control/certified'])tx.delete(db.doc(`${g}/${p}`));
   if(!live.seasonOpen||!live.launches)tx.update(ref,{seasonOpen:true,launches:true});
   return old.id as string;
  }
  if(open&&old.kernel===PROTOTYPE_KERNEL){
   if(old.name==='Sandbox')tx.update(db.doc(`galaxies/${old.id}`),{name:'Open Galaxy'});
   if(!live.seasonOpen||!live.launches)tx.update(ref,{seasonOpen:true,launches:true});
   return old.id as string;
  }
  const id='g-'+randomUUID(),galaxy=initialGalaxy(id,'operator','Open Galaxy',now,PROTOTYPE_KERNEL);
  tx.create(db.doc(`galaxies/${id}`),galaxy);
  tx.create(db.doc(`galaxies/${id}/control/head`),initialHead(now));
  tx.update(ref,{activePublicGalaxyId:id,seasonOpen:true,launches:true});
  return id;
 });
}
