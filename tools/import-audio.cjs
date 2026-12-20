"use strict";
// Usage: node tools/import-audio.cjs "path to Music"   (requires FFmpeg)
const fs = require("node:fs");
const path = require("node:path");
const {execFile} = require("node:child_process");
const run = require("node:util").promisify(execFile);
const root = path.resolve(__dirname,"..");
const input = path.resolve(process.argv[2] || path.join(require("node:os").homedir(),"Music"));
const tracks = path.join(input,"melee soundtrack");
const effects = path.join(input,"sound fx");
const rate = 24000;
const sources = {};
function group(dir,names) {
  for (const name of names.split(/\s+/)) {
    if (sources[name]) throw Error("Duplicate clip " + name);
    sources[name] = [dir+"/"+name+".wav"];
  }
}
group("UI","sci_fi_hover sci_fi_hover_high sci_fi_confirm sci_fi_select sci_fi_select_big sci_fi_cancel toggle_on toggle_off synth_warning synth_confirmation");
group("Card and Board","chips_place_1 chips_place_2 chips_place_3 chips_gather card_draw_1 card_draw_2 card_fan");
group("Weapons","sword_light sword_clash sword_clash_2 sword_slice sword_unsheath harsh_thud");
group("Other","whoosh_1 whoosh_2 applause paste elastic_twang record_scratch slide_and_click");
group("Combat and Gore","swipe punch punch_2 punch_3 kick slap");
group("Environment","air_burst fire_lighting ice_in_water water_splashing clock_tick_only");
group("Items","book_close pencil_scribble heart_collect jingle_bells_1 page_turn");
group("96 Extra SFX","baseball_hit baseball_hit_2 impact_heavy_dull impact_heavy_dull_2 land_in_sand land_in_grass wood_on_wood wood_creak_1 grass_shuffle brick_on_brick bricks_drop sweep_quick_1 tennis_ball_bounce plop_quick splash_quick push_fabric");
group("Materials","metal_clang glass_ping_small wood_small_hollow metal_blunt_tap concrete_scrape");
group("Machines","hydraulic_up hydraulic_down drill_whizz");
group("Retro","explosion_large explosion_quick fall_quick jump_short power_up throw");
group("Bone Meal/pan","pan-hit sizzle");
group("Bone Meal/effects","electricity glass-break rocks wind-gust psx-twinkle metal-plate-hit");
group("Musical Effects","music_box_chime_quick brass_chime_quick");
for (const surface of ["grass","wood","snow","gravel","concrete","vinyl"]) {
  const hard = surface==="concrete" || surface==="vinyl";
  for (let i=1;i<=3;i++) sources[surface+i]=[(hard ? "Footsteps/foley_" : "Footsteps/digital/digital_")+"footstep_"+surface+"_"+i+".wav"];
}
sources.engine=["Machines/Exhaust sound.m4a",64.8,.9];
sources.turbo=["Machines/Turbo sounds (internal cabin).m4a",2.85,.82];
sources.driveby=["Machines/Exhaust sound.m4a",127.9,1.04];
const files=fs.readdirSync(tracks).filter(n=>/^[12]-\d\d.*\.mp3$/i.test(n)).sort();
for (const [file] of Object.values(sources)) fs.accessSync(path.join(effects,file));
if (files.length!==24) throw Error("Expected the 24 numbered soundtrack MP3s");
const musicDir=path.join(root,"music");
fs.mkdirSync(musicDir,{recursive:true});
async function decode(file,hz,start=0,length=0) {
  const args=["-nostdin","-loglevel","error","-ss",String(start),"-i",file,"-vn","-ac","1","-ar",String(hz)];
  if (length) args.push("-t",String(length));
  const {stdout}=await run("ffmpeg",[...args,"-f","s16le","-"],{encoding:"buffer",maxBuffer:24*1024*1024,windowsHide:true});
  if (stdout.length<32) throw Error("Empty sound "+file);
  return new Int16Array(stdout.buffer,stdout.byteOffset,stdout.length/2);
}
async function importFX(key) {
  const [file,start,length=key==="applause"?2.4:1.1]=sources[key];
  const samples = await decode(path.join(effects,file),rate,start,length+.18);
  let peak=0;
  for (const n of samples) peak=Math.max(peak,Math.abs(n));
  if (!peak) throw Error("Silent effect "+file);
  let a=0, b=samples.length;
  while(Math.abs(samples[a])<peak*.025) a++;
  while(Math.abs(samples[b-1])<peak*.004) b--;
  a=Math.max(0,a-120);
  b=Math.min(b+240,samples.length,a+Math.round(length*rate));
  let energy=0;
  for (let i=a;i<b;i++) energy+=samples[i]**2;
  // Match perceived levels without clipping sharp transients. Feather trimmed tails.
  const gain=Math.min(28500/peak,4600/Math.sqrt(energy/(b-a)));
  const tail=Math.min((b-a)*.22,rate*(start ? .18 : .065));
  for (let i=a;i<b;i++) {
    const env=Math.min(1,(i-a)/(start ? 1400 : 16),(b-i-1)/tail);
    samples[i]=Math.round(samples[i]*gain*env);
  }
  return Buffer.from(samples.buffer,samples.byteOffset+a*2,(b-a)*2).toString("base64");
}
async function importSong(file) {
  const from=path.join(tracks,file);
  const id=file.slice(0,4);
  const samples=await decode(from,12000);
  const levels=[];
  for (let i=0;i<samples.length;i+=1200) {
    let power=0;
    for (let j=i;j<Math.min(i+1200,samples.length);j++) power+=samples[j]**2;
    levels.push(Math.sqrt(power/1200));
  }
  const loud=levels.slice().sort((a,b)=>a-b)[Math.floor(levels.length*.85)];
  if (!loud) throw Error("Silent song "+file);
  const start=Math.max(0,(levels.findIndex(v=>v>loud*.018)-1)/10);
  const end=Math.min(samples.length/12000,(levels.findLastIndex(v=>v>loud*.022)+2)/10);
  fs.copyFileSync(from,path.join(musicDir,id+".mp3"));
  return {id,start,end:+end.toFixed(2),gain:+Math.min(.92,3000/loud).toFixed(3)};
}
async function main() {
  const keys=Object.keys(sources).sort();
  const list=[...files,...keys];
  const results=new Map();
  async function worker() {
    while(list.length) {
      const item=list.shift();
      results.set(item,await (sources[item]?importFX(item):importSong(item)));
    }
  }
  await Promise.all(Array.from({length:4},worker));
  const songs=Object.fromEntries(files.map(f=>[f.slice(0,4),results.get(f)]));
  const clips=Object.fromEntries(keys.map(k=>[k,results.get(k)]));
  // Embedded samples work when index.html is opened directly without an HTTP server.
  fs.writeFileSync(path.join(root,"effects","foley.js"),"window.RumbleFoley="+JSON.stringify({rate,songs,clips})+";\n");
  console.log(keys.length+" effects and "+files.length+" music tracks imported");
  console.table(songs);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
