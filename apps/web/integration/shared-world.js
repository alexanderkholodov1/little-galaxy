import {getLang, setLang, t} from '../js/i18n.js';
import {galaxyVisits} from './galaxy-visits.js';
import {launchVoice} from './voice.js';
import {routeLaunch} from './launch-routing.js';
import {setupTimelapse} from './timelapse.js';
import {watchVersion} from './version.js';
import {timelineEntry} from './certified-timeline.js';
function say(key, vars){
  const page=document.documentElement?.lang==='es'?'es':'en';
  if(getLang()!==page)setLang(page);
  return t(key, vars);
}
// A refused launch is explained long enough to read on a phone, then the visitor throws again.
const LAUNCH_NOTICE_MS=9000;
export function startSharedWorld({world,store,S,loaded,normDesign,toast,updateCount,saveDraft}){
  const worker=new Worker(new URL('./replay-worker.js',import.meta.url),{type:'module'});
  const replayMode=location.pathname.replace(/\/$/,'').endsWith('/timelapse');
  let playback=null,lastLiveTick=0,seekKey=0,seekPending=false,momentTick=-1,momentMode=false,momentSpeed=0,shownTick=0;
  const MOMENT_SPEED=60;let momentsFailed=false;
  // a recorded moment, or a failure within 4 s (offline, a fetch that never answers)
  const moment=entry=>Promise.race([store.recordedMoment(entry),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Recorded moment timed out')),4000))])
    .then(value=>{momentsFailed=false;if(value)loadedMoments.set(entry.tick,value);return value;});
  // moments this visit already holds (the record's last one always): where a seek starts when the network fails
  const loadedMoments=new Map();
  if(loaded.timeline?.final)loadedMoments.set(loaded.timeline.index.at(-1).tick,loaded.timeline.final);
  function nearestLoaded(tick){
    let best=null;for(const [at,checkpoint] of loadedMoments)if(at<=tick&&(!best||at>best.tick))best={tick:at,checkpoint};
    return best;
  }
  const pending=new Map();let ready=false,lastTarget=-1,visible=!document.hidden;
  const snapshotHolder=crypto.randomUUID();let loadKey=0,verified=!loaded.provisional,snapshotBusy=false,verificationTimer,verificationStarted=false;
  let snapshotSequence=-1,snapshotTick=-1,needsSnapshot=true,unsettledTick=0;
  async function verifyHistory(key){
    if(key!==loadKey || verificationStarted)return;verificationStarted=true;
    try{const history=await store.history();if(key===loadKey)worker.postMessage({verify:history,loadKey:key});}
    catch{if(key===loadKey){verificationStarted=false;verificationTimer=setTimeout(()=>verifyHistory(key),5000);}}
  }
  function loadReplay(fresh){
    clearTimeout(verificationTimer);loadKey++;verified=!fresh.provisional;verificationStarted=false;
    snapshotSequence=-1;snapshotTick=-1;unsettledTick=0;needsSnapshot=true;
    worker.postMessage({load:{...fresh,trusted:Boolean(fresh.checkpoint),playback:replayMode},tick:target(),loadKey,seekKey});
    // Start history after the provisional frame, or immediately if that candidate fails.
  }
  async function snapshot(){
    if(snapshotBusy || !ready || !verified || !visible || replayMode || store.readOnly || !needsSnapshot)return;
    snapshotBusy=true;const key=loadKey;
    try{if(await store.claimSnapshot(snapshotHolder) && key===loadKey && visible){
      const tick=Math.floor((store.now()-S.galaxy.epoch-2000)*.12);
      if(tick>snapshotTick)worker.postMessage({snapshot:{tick,holder:snapshotHolder}});
    }}catch{ /* Optional acceleration must not interrupt launches. */ }
    finally{snapshotBusy=false;}
  }
  world.shared=true;world.replay=replayMode;
  // The verified opening prefix is already in memory. Paint it before starting any worker
  // turn, rather than exposing an empty fire while the worker module loads.
  if(loaded.checkpoint){
    try{const state=JSON.parse(loaded.checkpoint.state);world.applySharedState(state,normDesign,store.owner());updateCount();document.body.dataset.openingFrame='snapshot';
      document.body.dataset.skyReady='true';document.body.dataset.galaxy=store.galaxyId;document.body.dataset.sequence=String(state.sequence);document.body.dataset.tick=String(state.sim.steps);}
    catch{ /* The worker's verified replay/fallback remains authoritative. */ }
  }
  function target(){
    if(playback)return playback.tick();
    if(replayMode)return 0;
    const g=S.galaxy;
    const tick=g.status==='active'?Math.max(0,Math.floor((store.now()-g.epoch)*.12)):
      Math.max(loaded.head.effectiveTick,Math.ceil(((g.frozenAt??g.epoch)-g.epoch)*.12));
    // A refreshed server estimate may move slightly backwards. Live playback never scrubs back.
    if(g.status!=='active')return tick;
    lastLiveTick=Math.max(lastLiveTick,tick);return lastLiveTick;
  }
  function readonly(){
    const frozen=S.galaxy.status!=='active'||S.galaxy.writePolicy==='frozen';
    world.readOnly=frozen||store.readOnly;S.frozen=frozen;document.body.dataset.recorded=String(frozen);
    // A frozen galaxy keeps turning on the synchronized clock; its record does not change.
    world.frozenSky=frozen&&!replayMode;
    world.galacticClock=world.frozenSky?()=>(store.now()-S.galaxy.epoch)/1000:null;
    for(const id of ['btnCreate','btnToss','btnToPad']){
      const button=document.getElementById(id);button.disabled=world.readOnly;
      button.title=frozen?say('sky.resting.title'):'';
    }
    document.getElementById('sharedStatus')?.remove();
  }
  readonly();const visits=galaxyVisits({store,replayMode});
  const onLanguage=()=>{readonly();visits.render();};
  const languageObserver=new MutationObserver(onLanguage);
  languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  async function requestTick(tick,{seek=false}={}){
    if(!replayMode){worker.postMessage({tick});return;}
    if(seek){momentMode=false;const from=shownTick;shownTick=tick;
      const key=++seekKey,boundary=loadKey;seekPending=true;
      try{
        const entry=loaded.timeline?timelineEntry(loaded.timeline,tick):null;momentTick=entry?.tick??-1;
        const checkpoint=entry?await moment(entry):null;
        if(key!==seekKey||boundary!==loadKey)return;
        lastTarget=tick;
        worker.postMessage({seek:{checkpoint,tick},seekKey:key,loadKey});
      }catch{
        // no moment (offline, or a file that failed): forward, the worker goes on from where it is; backward it must
        // re-simulate from the start
        if(key===seekKey&&boundary===loadKey){
          const near=nearestLoaded(tick);
          if(tick>=from&&(!near||near.tick<=from)){seekPending=false;worker.postMessage({tick,seekKey:key,loadKey});}
          else worker.postMessage({seek:{checkpoint:near?.checkpoint??null,tick},seekKey:key,loadKey});
        }
      }finally{if(key===seekKey&&boundary===loadKey)seekPending=false;}
    }else if(!seekPending){
      // Fast playback of a recorded sky steps from one recorded moment (one every simulated minute) to the next instead
      // of re-simulating: late in the fair the worker managed 3,500 of the 28,800 ticks a second 240× needs, and the sky
      // moved once a second. Between moments the drawn orbits follow the playback clock (world.momentPlayback).
      // Only when the worker falls behind (or at the top speed): a whole fair watched through moments downloads about 1 MB,
      // twice the app, and Hosting's free transfer is 360 MB a day. Once behind at a speed, it stays on moments at it.
      const speed=playback?.playing?playback.speed:0;
      if(speed!==momentSpeed){momentSpeed=speed;momentMode=false;}
      if(!momentMode&&!momentsFailed&&loaded.timeline&&speed>=MOMENT_SPEED&&(speed>=4*MOMENT_SPEED||tick-shownTick>speed*120*0.5))momentMode=true;
      const fast=momentMode;
      world.momentPlayback=fast;
      if(!fast){worker.postMessage({tick,seekKey,loadKey});return;}
      const index=loaded.timeline.index,entry=timelineEntry(loaded.timeline,tick);
      // between moments the worker refines from the last one toward the clock; it restarts at each moment, so it never falls far behind
      // a moment only ahead of what is shown: an older one would step the sky back up to a simulated minute
      if(!entry||entry.tick<=momentTick||entry.tick<=shownTick){worker.postMessage({tick,seekKey,loadKey});return;}
      momentTick=entry.tick;
      const next=index[index.indexOf(entry)+1];if(next)void moment(next).catch(()=>null);
      const key=++seekKey,boundary=loadKey;
      try{const checkpoint=await moment(entry);
        if(key===seekKey&&boundary===loadKey)worker.postMessage({seek:{checkpoint,tick:entry.tick},seekKey:key,loadKey});}
      catch{
        // moments unreachable: keep simulating from the current state, slower but never stopped
        momentsFailed=true;momentMode=false;world.momentPlayback=false;
        if(key===seekKey&&boundary===loadKey)worker.postMessage({tick,seekKey:key,loadKey});
      }
    }
  }
  if(replayMode){
    playback=setupTimelapse({loaded,now:store.now,request:requestTick});
    // The renderer draws the playback moment at display rate, between the frames the worker publishes.
    world.replayClock=()=>({tick:playback.at(),speed:playback.playing?playback.speed:0});
  }
  worker.onmessage=({data})=>{
    if(data.loadKey!==undefined && data.loadKey!==loadKey)return;
    if(replayMode && (seekPending || (data.seekKey??0)!==seekKey))return;
    if(data.snapshot){
      const key=loadKey;
      if(verified)store.publishSnapshot(data.snapshot).then(saved=>{if(saved && key===loadKey){snapshotTick=data.snapshot.tick;snapshotSequence=data.snapshot.sequence;} }).catch(()=>false);
      return;
    }
    if(data.verificationNeeded){void verifyHistory(loadKey);return;}
    if(data.verificationError){verificationStarted=false;verificationTimer=setTimeout(()=>verifyHistory(loadKey),5000);return;}
    if(data.verification!==undefined){verified=true;return;}
    if(data.error){toast(data.error);return;}
    if(!data.ready)return;
    const entries=world.applySharedState(data.state,normDesign,store.owner());
    if(ready) for(const event of data.events||[]) {if(event.type==='reservation'&&entries.find(e=>e.id===event.id)?.mine)toast(say('sky.fire.full'));world.sim.emit(event.type,world.sim.byId(event.id),{...event.values,...Object.fromEntries(Object.entries(event.refs).map(([k,id])=>[k,world.sim.byId(id)]))});}
    if(!ready && loaded.provisional)void verifyHistory(loadKey);
    verified=data.verified??verified;
    if(data.state.sim.bodies.some(b=>!b.settled))unsettledTick=data.state.sim.steps;
    needsSnapshot=data.state.sequence!==snapshotSequence || snapshotTick<=unsettledTick;

    if(!ready)performance.mark?.('galaxy-worker');
    ready=data.ready;document.body.dataset.skyReady=String(ready);
    document.body.dataset.tick=String(data.state.sim.steps);document.body.dataset.sequence=String(data.state.sequence);
    document.body.dataset.galaxy=store.galaxyId;
    if(S.focus && S.focus!=='fire'&&!world.entries.includes(S.focus)){S.focus=null;document.getElementById('focusCard').hidden=true;}
    shownTick=data.state.sim.steps;updateCount();if(playback)playback.present(data.state.sim.steps);
    for(const [logical,res] of pending){
      const entry=entries.find(e=>e.logical===logical);
      if(entry){pending.delete(logical);world.completeSharedLaunch(entry,res);}
    }
  };
  loadReplay(loaded);
  world.requestLaunch=async raw=>{
    saveDraft();
    try{
      const {launch,rerouted,reserved}=routeLaunch(world,store.loaded().head,raw);
      const accepted=await store.launch(store.galaxyId,launch);
      if(rerouted)toast(say(reserved&&launch.system==='0'?'sky.fire.young':'sky.fire.other'));
      pending.set(accepted.intent.id,raw);
      worker.postMessage({actions:[accepted],tick:target()});
    }catch(error){world.failSharedLaunch();toast(launchVoice(error),undefined,LAUNCH_NOTICE_MS);}
  };
  const onActions=({detail})=>{worker.postMessage({actions:detail,tick:target()});};
  // In the timelapse a body that joins is told in words too: who launched what.
  world.on?.('arrive',e=>{
    if(!playback?.announce)return;
    if(e.nursery){playback.announce(say('replay.nursery'));return;}
    const type=e.design.type,noun=say(`type.${type}.noun`),who=e.maker&&!e.maker.anon&&e.maker.name?e.maker.name:say('replay.someone');
    const what=document.documentElement?.lang==='es'?say(`replay.a.${say(`type.${type}.g`)}`,{noun}):`${/^[aeiou]/iu.test(noun)?'an':'a'} ${noun}`;
    playback.announce(say('replay.launched',{who,what}));
  });
  const onManifest=({detail})=>{saveDraft();S.galaxy=detail;readonly();visits.render();worker.postMessage({tick:target()});};
  const onError=({detail})=>{console.warn('The live sky stopped answering.',detail);toast(say('sky.hear'));};
  const onNotice=({detail})=>toast(detail);
  const onSelection=()=>{saveDraft();location.reload();};
  addEventListener('galaxy:actions',onActions);addEventListener('galaxy:manifest',onManifest);
  addEventListener('galaxy:error',onError);addEventListener('galaxy:selection',onSelection);addEventListener('galaxy:notice',onNotice);
  const timer=setInterval(()=>{
    if(!visible||playback)return;
    const tick=target();if(tick!==lastTarget){lastTarget=tick;void requestTick(tick);}
  },100);
  const snapshotTimer=setInterval(snapshot,10000);
  const touch=setInterval(()=>{if(visible)store.touch();},5*60*1000);
  const visibility=async()=>{
    visible=!document.hidden;
    if(!visible){store.stop();saveDraft();return;}
    try{
      // Re-anchor to server time; reload a coherent boundary before reattaching the log.
      const backend=store.backend();backend.selection=await backend.driver.get('config/live');
      const fresh=await store.loadGalaxy();S.galaxy=fresh.galaxy;loaded=fresh;readonly();visits.render();
      ready=false;loadReplay(fresh);
    }catch(error){onError({detail:error});}
  };
  document.addEventListener('visibilitychange',visibility);
  const stopVersion=watchVersion(saveDraft);
  return ()=>{
    visits.dispose();clearInterval(timer);clearInterval(touch);clearInterval(snapshotTimer);clearTimeout(verificationTimer);loadKey++;seekKey++;playback?.dispose();languageObserver.disconnect();stopVersion();worker.terminate();store.stop();
    document.removeEventListener('visibilitychange',visibility);
    removeEventListener('galaxy:actions',onActions);removeEventListener('galaxy:manifest',onManifest);
    removeEventListener('galaxy:error',onError);removeEventListener('galaxy:selection',onSelection);removeEventListener('galaxy:notice',onNotice);
  };
}
