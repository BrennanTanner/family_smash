"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
global.window=global;
global.Image=class {complete=true;naturalWidth=1920};
for(const name of ["sprites/menu/index","kits","roster","stages","art","fighter-select"]) require("../"+name+".js");
const fighters=new Map(FAMILY_FIGHTERS.map(f=>[f.id,f]));
let frame=null;
const ctx={canvas:{width:320,height:448},clearRect(){frame=null},drawImage(img,x,y,w,h){
  assert.equal(w,320);assert.equal(h,448);
  frame=[img.src,y/h*6+x/w+1];
}};
const slot={puck:{style:{}},kind:"player",label:"P1",pick:null,side:0,actor:{}};
const menu=Object.assign(Object.create(RumbleSelect.prototype),{slots:[slot],characters:fighters,art:RumbleArt,sound(){},reducedMotion:()=>false});
const element=(_,cls,text)=>({textContent:text,dataset:{},style:{setProperty(){}},append(){}});
Object.assign(menu,{roster:FAMILY_FIGHTERS,element,canvas:()=>({getContext:()=>ctx}),cells:new Map(),
  layer:{replaceChildren(){}},grid:{replaceChildren(){}},panels:{replaceChildren(){}},update(){}});
menu.render();
assert.equal(slot.puck.textContent,"P1");
assert.equal(menu.badge(slot.actor)[0],"P1");
for(const fighter of fighters.values()){
  slot.pick=null;
  slot.owner={target:{closest:()=>({dataset:{fighterCell:fighter.id}})}};
  menu.paint(0);
  assert(slot.description.textContent && slot.description.textContent===fighter.description);
  if(!fighter.menu){assert.equal(frame,null);assert.equal(fighter.tile,null);continue}
  const src=fighter.menu.src;
  const png=fs.readFileSync(path.join(__dirname,"..",src));
  assert.equal(png.readUInt32BE(16),1920);assert.equal(png.readUInt32BE(20),1344);
  assert(fs.existsSync(path.join(__dirname,"..",fighter.tile)));
  for(let i=0;i<12;i++){menu.paint(i*1000/6+1);assert.deepEqual(frame,[src,1+i%6]);}
  Object.assign(slot,{owner:null,pick:fighter.id,poseAt:2500});
  for(let i=0;i<24;i++){
    menu.paint(2500+i*1000/6+1);
    const expected=[src,i<6 ? i+7 : 13+i%6];
    assert.deepEqual(frame,expected);
    frame=null;
    RumbleArt.drawMenuPortrait(ctx,fighter,"victory",(i+.01)/6);
    assert.deepEqual(frame,expected);
  }
}
console.log(FAMILY_MENU.length,"GIF sheets verified, including idle, one-shot, loop and missing art");
const strip=fs.readFileSync(path.join(__dirname,"../sprites/mae.png"));
const maeCtx={save(){},restore(){},translate(){},scale(){},drawImage(image,x,y,w,h){
  assert.equal(image.src,"sprites/mae.png");
  frame=x/w;
}};
global.Image=class {complete=true;naturalWidth=strip.readUInt32BE(16);naturalHeight=strip.readUInt32BE(20)};
for(let i=0;i<12;i++){
  RumbleArt.drawItem(maeCtx,"mae",0,0,1,i/12);
  assert.equal(frame,i%6);
}
console.log("Mae's six-frame throw strip loops correctly");
