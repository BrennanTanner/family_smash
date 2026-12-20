"use strict";
// Local routing and PCM playback tests. No browser or audio hardware required.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
global.window=global;
global.document={hidden:false};
const decks=[];
let blockAutoplay=true;
global.Audio=class {
  constructor(src){this.src=src;this.currentTime=0;this.paused=true;decks.push(this);}
  play(){
    if (blockAutoplay) return Promise.reject({name:"NotAllowedError"});
    this.paused=false;
    return Promise.resolve();
  }
  pause(){this.paused=true;}
};
let started=0;
function unit(){return {connect(target){return target},threshold:{},ratio:{},gain:{},pan:{linearRampToValueAtTime(){}},playbackRate:{},
  start(){if(!this.buffer?.samples.some(v=>v!==0))throw Error("Missing sound data");started++}, stop(){this.onended?.()}}}
global.AudioContext=class {
  state="running";currentTime=0;
  createDynamicsCompressor=unit; createBufferSource=unit; createStereoPanner=unit; createGain=unit;
  createBuffer(_,length,rate){
    const samples=new Float32Array(length);
    return {samples,getChannelData(){return samples}}
  }
};

for(const file of ["effects/bank","effects/foley","kits","roster","stages","art","audio","music"]) require("../"+file+".js");
const audio = RumbleAudio, music = RumbleMusic, ctx=new AudioContext();
const used=new Set();
const source=RumbleFoley.clips;
RumbleFoley.clips=new Proxy(source,{get(target,key){ if (key in target) used.add(key);return target[key]; }});
function cue(key,opts) {
  const count=started;
  ctx.currentTime+=1;
  audio.play(ctx,key,opts);
  assert.equal(started,count+1,"Expected one imported sound for "+key);
}
for (const key of ["hover","preview","tap","select","back","pickup","slot","ready","stage","pause","resume",
  "applause","count","go","finish","second","charge","spawn","ko","horn","traffic","jump","airJump","grab",
  "throwit","counter","guard2","break","crash","boom2","ice","skid","splash","lift","pier"]) cue(key,{x:40});
for(const key of ["place","hit","impact","dodge","block","blade","clang","thump","swing","smash"]) {
  for(let n=0;n<5;n++) cue(key);
}
for (const stage of RumbleArt.stages) {
  for(let i=0;i<3;i++) cue("step",{stage:stage.id});
  cue("land",{stage:stage.id});
}
for(const f of FAMILY_FIGHTERS) {
  const count=started;
  for(const key of ["idle","atk","hurt","down"]) audio.play(ctx,f.id+"-"+key);
  assert.equal(started,count);
  for(const move of Object.values(f.kit.moves)) {
    cue(move.fx,{id:f.id,move,x:530});
    if (move.special) cue(move.fx,{id:f.id,move,x:210});
  }
}
assert.deepEqual(Object.keys(source).filter(k=>!used.has(k)),[]);
audio.setLevel(0);
const before=started;
audio.play(ctx,"select");
assert.equal(started,before);
console.log(used.size+" imported effects, fighter moves, and FX mute passed");

let now=0;
function step(count=5) {
  for(let i=0;i<count;i++) music.update(now+=100);
}
async function expectTrack(id) {
  await Promise.resolve();
  await Promise.resolve();
  step();
  const live=decks.filter(d=>!d.paused);
  assert.equal(live.length,1);
  assert.equal(live[0].src,"music/"+id+".mp3");
  assert(live[0].volume>0 && live[0].volume<=1);
  assert(fs.statSync(path.resolve(__dirname,"..",live[0].src)).size>1024);
  return live[0];
}
async function checkMusic() {
  music.scene("home");
  music.setVolume(.75);
  assert.equal(decks.length,0);
  music.unlock();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(decks.length,1);
  assert(decks[0].paused);
  blockAutoplay=false;
  music.unlock();
  assert.equal(decks.length,1);
  const menu=await expectTrack("1-03");
  menu.currentTime=RumbleFoley.songs["1-03"].end;
  step();
  assert.equal(menu.currentTime,0);
  await expectTrack("1-03");
  menu.currentTime=17.5;
  for (const screen of ["select","stages","select","home"]) {
    music.scene(screen);
    assert.equal(await expectTrack("1-03"),menu);
    assert.equal(menu.currentTime,17.5);
  }
  music.scene("controls"); await expectTrack("1-04");
  music.scene("select"); await expectTrack("1-03");
  for (const stage of RumbleArt.stages) {
    music.scene("arena",stage.id);
    const track=await expectTrack(music.themes[stage.id]);
    track.currentTime=8;
    music.pause(true);
    assert(track.paused);
    music.pause(false);
    await expectTrack(music.themes[stage.id]);
    assert.equal(track.currentTime,8);
    track.currentTime=RumbleFoley.songs[music.themes[stage.id]].end;
    step();
    assert(track.currentTime<1);
  }
  music.finish();step();
  assert(decks.every(d=>d.paused));
  for (const f of FAMILY_FIGHTERS) {
    music.scene("results",f.id);
    const song=await expectTrack(music.victories[f.id]);
    song.onended();
    await expectTrack("1-03");
  }
  music.scene("results",null);await expectTrack("1-03");
  music.setVolume(0);
  assert(decks.every(d=>d.paused));
  music.setVolume(1);await expectTrack("1-03");
  document.hidden=true;
  music.sync();
  assert(decks.every(d=>d.paused));
  assert.equal(new Set(decks.map(d=>d.src)).size,22);
  console.log("22 active music tracks, continuous menu playback, stage loops, fanfares, pause, mute and tab hiding passed");
}
checkMusic().catch(e=>{console.error(e);process.exitCode=1;});
