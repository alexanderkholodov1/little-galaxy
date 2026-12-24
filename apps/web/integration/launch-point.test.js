import {expect,it} from 'vitest';
import {Sim} from '../js/sim/index.js';
import {Sim as FairSim} from './kernels/fair-alpha8/sim/index.js';
import {launchRadius,roomAt,takesRoom} from './launch-point.js';

// A star (the fire) with a neighbour twice as heavy, as in the Open Galaxy where no throw could stay.
function galaxy(){
  const sim=new Sim({settling:true});
  const hole=sim.add({type:'blackhole',p:[26,0,0],v:[0,0,0],founded:true});
  return {sim,fire:sim.systems.find(s=>s.prim.includes(sim.central.id)),hole:sim.systems.find(s=>s.prim.includes(hole.id))};
}
const throwAt=(sim,s,r,a,turn)=>{const v=Math.sqrt(s.mu/r);
  return sim.classify([s.p[0]+r*Math.cos(a),0,s.p[2]+r*Math.sin(a)],[s.v[0]-turn*v*Math.sin(a),0,s.v[2]+turn*v*Math.cos(a)]);};
const around=[...Array(24)].map((_,k)=>k*Math.PI/12);

it('reproduces the fault: from the edge, throws beside the heavier neighbour never stay',()=>{
  const {sim,fire}=galaxy();
  expect(around.some(a=>throwAt(sim,fire,11,a,1).s?.id!==fire.id)).toBe(true);
});
it('starts every throw where an orbit is possible, all the way around and both ways',()=>{
  const {sim,fire,hole}=galaxy();
  for(const star of [fire,hole])for(const a of around){
    const r=launchRadius(sim,star,Math.cos(a),Math.sin(a),11,3.4);
    expect(r).toBeGreaterThanOrEqual(3.4);
    for(const turn of [1,-1])expect(throwAt(sim,star,r,a,turn)).toMatchObject({mode:'rail',s:{id:star.id}});
  }
});
it('keeps the distance asked for when it is already close enough',()=>{
  const {sim,fire}=galaxy();expect(launchRadius(sim,fire,-1,0,5,3.4)).toBe(5);
});
it('counts the places a star has left, and a body on its way takes one',()=>{
  const {sim,fire}=galaxy(),before=roomAt(sim,fire);
  expect(before).toBe(sim.capacity(fire));
  sim.add({type:'planet',p:[fire.p[0]-6,0,fire.p[2]],v:[fire.v[0],0,fire.v[2]+Math.sqrt(fire.mu/6)]},{launch:true});
  expect(roomAt(sim,sim.systems.find(s=>s.id===fire.id))).toBe(before-1);
});
it('has no places to count in a sky recorded with the simulation of the fair',()=>{
  const sim=new FairSim();expect(roomAt(sim,sim.systems[0])).toBe(0);
});
it('only bodies that settle around a star take a place',()=>{
  expect(['planet','giant','comet','asteroid'].every(takesRoom)).toBe(true);
  expect(['moon','star','pulsar','blackhole'].some(takesRoom)).toBe(false);
});
