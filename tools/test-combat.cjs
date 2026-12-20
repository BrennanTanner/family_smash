"use strict";
// Run with node tools/test-combat.cjs. No DOM or dependencies required.
const assert = require("node:assert/strict");
let seed = 1011;
Math.random = () => (seed=(seed*1664525+1013904223)>>>0)/4294967296;
global.window = global;
global.Image = class {};
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};
for (const file of ["effects/bank","kits","roster","stages","art","game"]) require("../"+file+".js");
const roster = FAMILY_FIGHTERS;
const byID = id => roster.find(f => f.id===id);
const flat = RumbleArt.stages.find(stage => stage.id==="arizona");
function battle(first="brant", second="blake", config={}) {
  const inputs = [{},{},{},{}];
  const sounds = [];
  const game = new RumbleMatch({getContext(){}},{
    fighters:[byID(first),byID(second)],stage:flat,mode:"versus",minutes:0,stocks:3,difficulty:"hard",...config
  },{input:i=>inputs[i],call(){},hud(){},finish(){},sound:key=>sounds.push(key)});
  game.countdown = 0;
  const [a,b] = game.fighters;
  if (!config.stage) {
    a.x=500; b.x=548;
    for (const f of [a,b]) f.y = game.surfaceY(0,f.x);
  }
  function tick(n=1,p1={},p2={}) {
    inputs[a.side] = p1;
    inputs[b.side] = p2;
    while (n-- > 0) game.tick();
  }
  return {game,a,b,tick,sounds,inputs};
}
let tested = 0;
{
  const {game,a,b,tick}=battle("zia","bryce");
  b.shielding=true;
  game.hit(a,b,a.kit.moves.jab,1);
  assert.equal(b.flashUntil,0,"a shielded strike does not flash");
  b.shielding=false;
  game.hit(a,b,a.kit.moves.jab,1);
  assert.equal(b.flashUntil,game.tickNumber+7);
  assert.equal(a.flashUntil,0);
  tick(7);
  assert(game.tickNumber>=b.flashUntil);
}
const actions = {
  jab:{light:true}, tilt:{right:true,light:true}, upper:{up:true,light:true}, sweep:{down:true,light:true},
  forwardSmash:{heavy:true}, upSmash:{up:true,heavy:true}, downSmash:{down:true,heavy:true},
  nair:{light:true},fair:{light:true,right:true},bair:{light:true,left:true},uair:{light:true,up:true},dair:{light:true,down:true},
  neutral:{special:true},side:{special:true,right:true},recover:{special:true,up:true},down:{special:true,down:true},
  grab:{shield:true,light:true}
};
assert.equal(roster.length,14);
assert.equal(RumbleBank.strips.length,46);
assert.equal(RumbleBank.clips,undefined);
for (const fighter of roster) {
  for (const [key,move] of Object.entries(fighter.kit.moves)) {
    assert(move.start>0 && move.start<=move.end && move.end<move.time,fighter.id+" "+key);
    assert(RumbleBank.strips.includes(move.fx),move.fx);
  }
  for (const [key,input] of Object.entries(actions)) {
    const {game,a,b,tick,sounds} = battle(fighter.id);
    b.x=930;
    if (key.endsWith("air")) { a.ground=null; a.y-=190; }
    tick(1,input);
    tick(2);
    assert.equal(a.lastMove?.key,key,fighter.id+" "+key);
    tick(75);
    assert(sounds.includes(a.kit.moves[key].fx),fighter.id+" "+key+" sound");
    assert([a.x,a.y,b.x,b.y,a.damage,b.damage].every(Number.isFinite));
    assert(!a.move && !a.charging);
    tested++;
  }
  const {a,tick} = battle(fighter.id);
  tick(10,{left:true}); tick(1,{light:true,left:true});
  assert.equal(a.move.key,"running");
}
console.log(tested,"move inputs and 14 dash attacks passed");
{
  const {a,b,tick} = battle();
  tick(1,actions.jab); tick(4); tick(1,actions.jab); tick(20);
  assert.equal(a.lastMove.key,"follow"); assert(b.damage>7,"jab chain");
}
function jumpHeight(hold) {
  const {a,tick}=battle();
  const start=a.y;
  tick(1,{jump:true});
  let y=start;
  for (let i=0;i<45;i++) { tick(1,{jump:hold}); y=Math.min(a.y,y); }
  return start-y;
}
assert(jumpHeight(false)<jumpHeight(true)*.65);
{
  const {a,tick}=battle();
  tick(1,{jump:true,light:true,right:true});
  tick(6); assert.equal(a.move.key,"fair");assert.equal(a.ground,null);
}
{
  const {a,tick}=battle();
  tick(1,{stick:{x:0,y:-1}});assert.equal(a.move.key,"upSmash");assert(!a.charge);
}
{
  const {a,tick}=battle();
  tick(174,{shield:true});assert(a.stun>0 && !a.shielding);
}
function smash(hold,target,di={}) {
  const {b,tick}=battle("brant",target);
  tick(hold,{heavy:true}); tick(18,{},di);
  return b;
}
assert(smash(61,"dad").damage>smash(1,"dad").damage*1.3);
assert(smash(1,"dad").vx<smash(1,"magnus").vx);
assert(smash(1,"ava").vx<smash(1,"dad").vx);
assert(roster.every(c=>c.speed>=byID("ava").speed && c.weight<=byID("ava").weight));
{
  const fist=hold=>{
    const {a,b,tick}=battle("ava");
    tick(hold,actions.neutral);
    tick(25);
    assert.equal(b.damage,0,"Eclipse Fist has a punishable startup");
    tick();
    assert.equal(a.damage,0);
    return b.damage;
  };
  assert(fist(60)>fist(1)*1.35);
}
{
  const {a,b,tick}=battle("brant","dad");
  b.x=a.x+160;
  tick(1,actions.neutral); tick(20);
  assert(b.damage>0 && b.slow>0);
}
{
  const {a,b,tick}=battle("brant","dad");
  b.x=a.x+300;
  tick(1,actions.side); tick(5);
  assert(a.invulnerable>0);
  tick(5);
  assert.equal(a.invulnerable,0);
  assert(a.x>550);
}
const field=RumbleArt.stages.find(s=>s.id==="arkansas");
{
  const {a,tick}=battle("wes","dad",{stage:field});
  assert(roster.every(f=>f.speed<=a.character.speed));
  tick(1,{right:true});assert(a.vx>10,"Wes burst");
  tick(1,{left:true});assert(a.vx< -10,"Wes reversal");
  tick(3);assert(Math.abs(a.vx)<1,"Wes braking");
  tick(5,{right:true});tick(1,actions.tilt);assert.equal(a.move.key,"running");
}
{
  const {game,b,tick}=battle("brennan","dad",{stage:field});
  tick(1,actions.neutral);tick(6);
  assert.equal(game.projectiles[0].item,"pulse");
  tick(30);assert(b.damage>0);
}
{
  const {game,b,tick}=battle("brennan","dad",{stage:field});
  tick(1,actions.down);tick(46);
  const steak=game.projectiles[0];
  assert(steak.planted && steak.item==="beef");
  b.x=steak.x;tick();assert(b.slow && b.damage);
}
{
  const {game,a,b,tick}=battle("brennan","dad");
  b.x=a.x+190;
  tick(1,actions.side);tick(10);
  assert(game.projectiles.some(p=>p.item==="beef" && p.vx>0 && !p.move.trap));
  tick(16);assert(b.damage>0);
  assert(byID("ava").height<byID("wes").height && byID("wes").height<byID("zia").height);
}
{
  const {a,b,tick,game}=battle("magnus","blake",{stage:field});
  a.x=165; b.x=1010;
  tick(33,actions.neutral);
  assert.equal(b.damage,0);
  tick();
  assert(b.damage>12 && game.tracers.length===1,"long-range shot on release");
  const damage=b.damage;
  tick(12);
  assert.equal(b.damage,damage);
  assert.equal(game.tracers.length,0);
}
for (const aim of [{x:-.8,y:-.31},{x:0,y:-1},{x:.75,y:.4}]) {
  const {a,b,tick,game}=battle("magnus","blake",{stage:field});
  tick(20,actions.neutral);
  tick(2,{special:true,aim});
  a.ground=b.ground=null;
  a.y=315;
  b.x=a.x+aim.x*220;
  b.y=a.y+(b.height-a.height)/2+aim.y*220;
  tick();
  assert(b.damage>0);
  assert(Math.abs(game.tracers[0].dy-aim.y/Math.hypot(aim.x,aim.y))<1e-6);
}
{
  const {a,b,tick,game}=battle("magnus","blake",{stage:field});
  tick(20,actions.neutral);
  tick(2,{special:true,up:true,left:true});
  assert(a.attack.aim.x<-.7 && a.attack.aim.y<-.7,"keyboard diagonal aim");
  tick(1,{shield:true}); tick(20);
  assert(!a.move && !game.tracers.length && b.damage===0,"shield cancels scope");
}
{
  const {a,b,tick}=battle("magnus","zia",{stage:field});
  tick(1,actions.neutral,actions.down);tick(14);
  assert(a.damage>0 && !b.damage,"reflected rifle shot");
}
{
  const {a,b,tick,game}=battle("magnus","blake",{stage:field,fighters:["magnus","blake","wes","ava"].map(byID)});
  const [,,c,d]=game.fighters;
  [a,b,c,d].forEach((f,i)=>f.x=190+240*i);
  tick(14,actions.neutral,{shield:true});tick(1,{},{shield:true});
  assert(b.shield<90 && !c.damage && !d.damage,"shield stops the shot");
  tick(42);
  tick(1,actions.neutral);tick(14);
  assert(b.damage && c.damage && d.damage,"single shot hits everyone in line");
}
{
  const {a,b,tick,game}=battle("magnus");
  b.x=760;
  tick(1,actions.down);tick(55);
  const grenade=game.projectiles[0];
  assert(grenade.item==="grenade" && grenade.bounces<2 && !b.damage);
  tick(grenade.move.fuse-grenade.age);
  assert(!game.projectiles.length && b.damage>12 && !a.damage);
}
for(const key of ["jab","tilt","side"]) {
  const {a,b,tick}=battle("magnus");
  tick(1,actions[key]);tick(8);
  assert(b.damage && a.lastMove[key==="tilt" ? "claw":"bite"]);
}
console.log("Ava charge, Magnus aim, shields, reflections, piercing, grenade, bites and claws passed");
assert(smash(1,"dad",{up:true}).vy<smash(1,"dad",{down:true}).vy);
for (const [key,dir] of Object.entries({throwF:{right:true},throwB:{left:true},throwU:{up:true},throwD:{down:true}})) {
  const {a,b,tick}=battle();
  tick(10,actions.grab,{shield:true}); assert.equal(a.holding,b);
  tick(8,dir); assert.equal(a.lastMove.key,key); assert(!b.caught && b.damage>0);
}
{
  const {a,b,tick}=battle("brennan","zia");
  b.x=620;
  tick(1,actions.neutral,actions.down); tick(35);
  assert(a.damage>0 && b.damage===0,"reflection");
}
{
  const {a,b,tick}=battle("dad","blake");
  tick(1,actions.tilt,actions.down); tick(20);
  assert(a.damage>0 && b.damage===0,"counter");
}
{
  const {a,b,tick}=battle("brant","dad");
  tick(1,actions.jab,actions.forwardSmash); tick(8);
  assert(b.damage>0 && b.move?.smash && b.cue==="ARMOR");
}
{
  const {game,a,b,tick}=battle("anna-mae");
  b.x=630;
  tick(1,actions.neutral); tick(18);
  assert(b.damage>0 && game.projectiles[0]?.spent);
  tick(24); assert.equal(game.projectiles.length,0);
}
{
  const {game,b,tick}=battle("cami");
  b.x=770; tick(1,actions.down); tick(25);
  assert(game.projectiles[0]?.planted);
  b.x=game.projectiles[0].x; tick();
  assert(b.slow>0 && !game.projectiles.length);
}
{
  const {game,a,b,tick}=battle("mom");
  assert(a.height<byID("hailey").height && a.width/a.height>.8 && a.character.weight>=1);
  b.x=635;
  tick(1,actions.side); tick(7);
  assert.equal(game.projectiles[0]?.item,"hook");
  tick(8);
  assert(b.damage>0 && b.vx<0,"hook pulls its target back");
}
{
  const {b,tick}=battle("mom");
  b.x=598;
  tick(1,actions.neutral); tick(20);
  assert(b.damage>0 && b.slow>0,"yarn rolls and tangles");
}
{
  const {game,b,tick}=battle("cami");
  b.x=645;
  tick(1,actions.side); tick(9);
  assert.deepEqual(game.projectiles.map(p=>p.item),["paint","paint","paint"]);
  assert.equal(new Set(game.projectiles.map(p=>p.vy)).size,3);
  tick(15); assert(b.damage>0 && !b.slow);
}
{
  const {game,a,b,tick}=battle("zia");
  b.x=626; tick(1,actions.neutral); tick(21);
  assert(game.projectiles.some(p=>p.item==="prism" && p.x>b.x && p.owner===a));
  assert(b.damage>0,"prism pierces");
}
{
  const {game,a,b,tick}=battle("dad");
  b.x=600; tick(1,actions.side); tick(20);
  assert(a.x>500 && b.damage>0 && !game.projectiles.length,"cane sword lunge");
}
{
  const {game,a,b,tick}=battle("jake");
  b.x=660; tick(40,actions.neutral); tick(26); assert(b.damage>13);
  game.knockout(b); assert.equal(a.kos,1); assert.equal(b.stocks,2); tick(67); assert(b.invulnerable);
}
{
  const {a,tick}=battle();
  a.ground=null;a.y-=6;a.vy=6;
  tick(1,{shield:true,down:true,right:true});assert(a.slide && a.ground===0);
  assert.equal(a.cue,"SLIDE");
}
{
  const {game,a,tick}=battle();
  a.ground=null;a.y-=5;a.vy=6;
  game.startMove(a,"fair");a.moveFrame=a.move.start;
  tick(1,{shield:true}); assert.equal(a.lag,Math.floor(a.kit.moves.fair.land/2));assert.equal(a.cue,"L-CANCEL");
}
{
  const {game,a,tick}=battle();
  a.ground=null;a.y-=6;a.vy=8;a.stun=19;
  tick(1,{shield:true});assert.equal(a.stun,0);assert(a.invulnerable);assert.equal(a.cue,"TECH");
}
{
  const {game,a,b,tick}=battle("dad","wes",{mode:"training"});
  game.knockout(b);tick(70);assert.equal(b.stocks,3);
  game.dummyDamage=100;game.resetTraining();assert.equal(b.x-a.x,88);assert.equal(b.damage,100);
}
{
  const {game,a,tick}=battle("brant","dad",{fighters:[roster[0],roster[1],roster[2],roster[3]],stocks:1});
  game.fighters.forEach((f,i)=>{f.x=a.x+32*i;});
  tick(1,actions.forwardSmash);tick(17);
  assert(game.fighters.slice(1).every(f=>f.damage>0));
  assert.equal(a.stale.length,1);
  for (const f of game.fighters.slice(1)) { game.knockout(f); tick(); }
  assert.equal(game.outcome.winner,0);assert.equal(a.kos,3);
}
{
  const {game,tick}=battle("brant","dad",{fighters:[null,roster[0],null,roster[1]],stocks:1});
  game.knockout(game.fighters[0]);tick();assert.equal(game.outcome.winner,3);
}
console.log("Combat, projectiles, defenses, training, stocks and results passed");
for (const [i,character] of roster.entries()) {
  const {game,a,b,tick}=battle("brant",character.id,{mode:"solo",stage:RumbleArt.stages[i%RumbleArt.stages.length]});
  for (let j=0;j<3600 && !game.finished;j++) tick();
  assert(b.dealt>0,character.id+" CPU didn't attack");
  assert([a.x,a.y,b.x,b.y,a.damage,b.damage].every(Number.isFinite));
  console.log(character.id,"CPU",Math.round(b.dealt)+"%",b.kos,"KO",b.selfDestructs,"SD");
}
seed=1011;
let sd=0;
for (const fighter of roster) {
  for (const stage of RumbleArt.stages) {
    const {a,b,tick,game}=battle("brant",fighter.id,{mode:"solo",stage});
    for (let j=0;j<3300 && !game.finished;j++) tick();
    assert(b.dealt>0,fighter.id+" failed to engage at "+stage.name);
    sd+=b.selfDestructs;
  }
}
console.log("All fighter/stage CPU trials completed with",sd,"self-destructs against a stationary target.");
for (const stage of RumbleArt.stages) {
  const {game,a,b,tick}=battle("brant","dad",{stage, fighters:roster.slice(0,4)});
  for (const f of game.fighters) {
    const [x,y,w]=game.platforms[f.ground];
    assert(f.x>x && f.x<x+w && f.y===(stage.ridge ? RumbleArt.groundY(stage,f.x) : y));
  }
  const grounds = game.fighters.map(f=>f.ground);
  tick(1,{down:true},{down:true});
  assert.deepEqual(game.fighters.map(f=>f.ground),grounds);
  for (let i=0;i<game.baseCount;i++) {
    const [x,y,w]=game.platforms[i];
    Object.assign(a,{x:x+w+12,y:y+4,ground:null,ledgeUsed:false,ledge:null});
    game.grabLedge(a,y,-1);
    if (stage.walkOff) { assert.equal(a.ledge,null); continue; }
    assert.equal(a.ledge?.base,i,stage.name+" ledge "+i);
    game.elapsed+=14;
    game.advancePlatforms();
    assert(Math.abs(a.ledge.x-game.platforms[i][0]-w)<.001);
  }
  for (const index of Object.keys(stage.motion??{}).map(Number)) {
    const [x,y,w]=game.platforms[index];
    Object.assign(b,{ground:index,x:x+w/2,y});
    game.elapsed+=30;
    game.advancePlatforms();
    const [newX,newY]=game.platforms[index];
    assert(Math.abs(b.x-newX-w/2)<.001 && Math.abs(b.y-newY)<.001);
  }
  if (stage.ice !== undefined) {
    a.ledge=null;
    for (const [i,f] of [a,b].entries()) {
      const [x,y,w]=game.platforms[i];
      Object.assign(f,{ground:i,x:x+w/2,y,vx:6,kit:a.kit});
      game.physics(f,0);
    }
    assert(b.vx>a.vx);
  }
  if (!stage.bases) continue;
  for (const fighter of roster) {
    const reverse=battle(fighter.id,"dad",{stage,kinds:["cpu","player"]});
    reverse.tick(1500);
    assert(reverse.a.dealt>0,fighter.id+" failed to cross from the left at "+stage.id);
  }
}
console.log("Multi-level spawns, ledges, motion, ice and reverse CPU crossings passed");
{
  const stage = RumbleArt.stages.find(s=>s.id==="westport");
  for (const index of [0,2]) {
    const {game,a,b,tick}=battle("brant","dad",{mode:"solo",stage});
    assert.equal(a.ground,1);
    assert.equal(b.ground,1);
    const [x,y,w] = game.platforms[index];
    Object.assign(b,{x:x+w/2,y,ground:index});
    tick(500);
    assert(b.dealt>0 && b.falls===0,"Return from fishing boat "+index);
  }
}
{
  const {game,a,b,tick}=battle("wes","dad",{stage:flat});
  a.x=40;
  b.x=1170;
  a.y=game.surfaceY(0,a.x);
  b.y=game.surfaceY(0,b.x);
  let high=a.y, low=a.y;
  while(a.x<1110 && game.elapsed<240) {
    tick(1,{right:true});
    assert.equal(a.ground,0);
    assert.equal(a.y,RumbleArt.groundY(flat,a.x));
    high=Math.min(high,a.y);
    low=Math.max(low,a.y);
  }
  assert(a.x>=1110 && low-high>=120,"Run up and down both hills");
  const train={source:a,age:0,life:125,x:110,y:game.surfaceY(0,110)-9,vx:8,vy:0,ground:0,move:{roll:true}};
  for (let i=0;i<110;i++) {
    assert(game.travel(train));
    assert.equal(train.y+9,game.surfaceY(0,train.x));
  }
}
for (const stage of RumbleArt.stages.filter(s=>s.walkOff)) {
  const {a,b,tick}=battle("wes","dad",{stage});
  a.x=4;b.x=1196;
  tick(12,{left:true},{right:true});
  assert.equal(a.falls,1);
  assert.equal(b.falls,1);
}
{
  const stage = RumbleArt.stages.find(s=>s.id==="rexburg");
  const {interval,damage,speeds}=stage.traffic;
  for (let pass=0; pass<speeds.length; pass++) {
    const {game,a,b,tick,sounds}=battle("brant","blake",{stage});
    game.elapsed=pass*interval+240;
    tick(90);
    assert.equal(sounds.filter(s=>s==="horn").length,2);
    assert.equal(a.damage,0);
    let launched=false;
    for (let i=0;i<55;i++) {
      tick(1,{}, {shield:true});
      if (a.hitStop && a.vy<0 && Math.sign(a.vx)===(pass%2 ? -1 : 1)) launched=true;
    }
    assert(launched);
    assert.equal(a.damage,damage);
    assert.equal(b.damage,0);
    assert.equal(b.dealt,0);
    for (const fighter of roster) {
      const trial=battle(fighter.id,"dad",{stage});
      trial.game.elapsed=pass*interval+336;
      trial.a.x=600;
      Object.assign(trial.b,{ground:1,x:315,y:stage.platforms[1][1]});
      trial.tick(44,{jump:true});
      assert.equal(trial.a.damage,0,fighter.id+" clears traffic");
      assert.equal(trial.b.damage,0,"Ice shelf is safe");
    }
  }
}
console.log("Pier recovery, hillside traversal, walk-off KOs, car warnings, launches, shields and jumps passed");
