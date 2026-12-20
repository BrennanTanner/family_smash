"use strict";

// Render labeled documentation from the current atlases. Never write to the originals.
const fs = require("node:fs");
const path = require("node:path");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
global.window = {};
require("../kits.js");
require("../sprites/menu/index.js");
require("../roster.js");
const root = path.resolve(__dirname, "..");
const output = path.join(root, "sprites", "reference");
const rows = {
  driftFinish:["360 Drift II","Down smash, frames 7–12"],
  jab:["Quick jab","First light hit"], follow:["Pop-up","Second light hit"],
  side:["Phase Shift","Side special"], down:["Rollback","Down special counter"],
  upper:["Uppercut","Up tilt, up air or up throw"], sweep:["Low sweep","Down tilt or down throw"],
  running:["Dash attack","Attack while running"], forwardSmash:["Force Quit","Forward smash"],
  upSmash:["Stack Overflow","Up smash"], downSmash:["Spin sweep","Down smash"],
  bair:["Back kick","Back air or back throw"], dair:["Stomp","Down air"],
  fair:["Flying kick","Forward or neutral air"], grab:["Grab","Reach for a rival"],
  idle:    ["Fight idle", "Standing still in battle"],
  hover:   ["Reserved", "Menu idle lives in sprites/menu"],
  pose:    ["Reserved", "Selection lives in sprites/menu"],
  run:     ["Run", "Moving on the ground"],
  jump:    ["Jump", "Rising or falling"],
  attack:  ["Attack", "Normals, smashes and grabs"],
  special: ["Special", "Neutral, side or down special"],
  hurt:    ["Hurt", "Hitstun or caught in a grab"],
  shield:  ["Shield", "Holding a block"],
  charge:  ["Charge", "Charging a heavy attack"],
  recover: ["Recover", "Up + Special"],
  dash:    ["Dash", "Roll, spot dodge or air dodge"]
};
const once = new Set(["pose","attack","special","hurt","recover"]);
const ink = "#0c1931", gold = "#ffda69", blue = "#7ddaff", dim = "#a7c0db";
const font = '"Segoe UI", sans-serif', mono = '"Consolas", monospace';
const pad = 28, left = 380, top = 190, cell = 128, width = left+cell*6+pad;
const number = n => String(n).padStart(2, "0");

function painter(canvas) {
  const ctx = canvas.getContext("2d");
  const rect = (x,y,w,h,color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  };
  function text(value,x,y,size,color,weight=600,family=font,align="left",maxWidth=1200) {
    ctx.fillStyle = color;
    ctx.font = weight+" "+size+"px "+family;
    ctx.textAlign = align;
    ctx.fillText(value,x,y,maxWidth);
  }
  function mark(x,y,color) {
    rect(x-6,y,13,1,color);
    rect(x,y-5,1,11,color);
  }
  return {ctx,rect,text,mark};
}

function header(g, fighter, file) {
  const {ctx,rect,text} = g;
  const gradient = ctx.createLinearGradient(0,0,width,0);
  gradient.addColorStop(0,"#1c3964");
  gradient.addColorStop(1,ink);
  rect(0,0,width,top-50,gradient);
  ctx.save();
  ctx.transform(1,0,-.32,1,0,0);
  rect(39,26,9,20,gold);
  rect(53,26,5,20,blue);
  ctx.restore();
  text("TANNER FAMILY FIGHT 2026  /  SPRITE REFERENCE",65,42,16,blue,700,mono,"left",460);
  text(fighter.name,pad,106,52,"#ffffff",800,font,"left",490);
  text(file,550,43,20,gold,700,mono);
  text("Read each row left to right. Face right in every frame.",550,78,20,"#ffffff");
  text("128 × 128 px cells     /     Ground anchor  (64, 108)",550,109,19,dim,600,mono);
}

function columns(g,y,caption,accent) {
  g.rect(pad,y-50,width-pad*2,50,"#203857");
  g.text(caption,pad+17,y-18,17,accent,700,mono);
  for (let i=0;i<6;i++) {
    g.text("FRAME "+number(i+1),left+cell*i+64,y-18,17,"#edf4ff",700,mono,"center");
  }
}

function drawRow(g, sprite, row, y, fighter) {
  const {ctx,rect,text,mark} = g;
  const {key,spec,index} = row;
  const [fallback,usage] = rows[key];
  const move = fighter.kit.moves[({attack:"tilt",special:"neutral"})[key] || key];
  const name = move?.name || fallback;
  const color = index<12 ? blue : gold;
  const loop = spec.loop ?? !once.has(key);
  let description = fighter.id==="jake" && key==="charge" ? "Heavy attack or Pan Shot" : usage;
  description = ({attack:"Forward tilt or forward throw",special:"Neutral special",recover:"Up special",downSmash:fighter.id==="bryce"?"Down smash, frames 1–6":"Down smash"})[key] || description;
  if (index>=12 && (key==="hover" || key==="pose")) description = "Spare";
  rect(pad,y,left-pad,cell,index%2 ? "#142740" : "#182f4c");
  rect(pad,y,4,cell-1,color);
  rect(pad,y+127,left-pad,1,"#395272");
  text(number(index+1),pad+17,y+44,27,color,700,mono);
  text(name,pad+66,y+44,26,"#ffffff",700,font,"left",270);
  text(description,pad+17,y+76,19,"#dfeaf9",500,font,"left",322);
  text((loop ? "LOOP" : "ONCE")+"   /   "+spec.fps+" FPS",pad+17,y+106,16,dim,700,mono);
  text("Y "+index*cell,left-18,y+106,16,dim,600,mono,"right");
  for (let i=0;i<6;i++) {
    const x = left+cell*i;
    rect(x,y,cell,cell,index%2 ? "#dbe5f1" : "#eef4fc");
    rect(x,y+spec.anchorY,cell,1,"#a6bdd6");
    rect(x,y,1,cell,"#afc1d6");
    rect(x,y+127,cell,1,"#9eafc6");
    rect(x+64,y+1,1,7,"#95a9c1");
    rect(x+64,y+120,1,7,"#95a9c1");
    mark(x+64,y+spec.anchorY,"#4977a5");
  }
  ctx.drawImage(sprite,0,index*cell,cell*6,cell,left,y,cell*6,cell);
}

function overlay(entries) {
  const canvas = createCanvas(cell*6, cell*entries.length);
  const {rect,text,mark} = painter(canvas);
  for (const {key,index,spec} of entries) {
    const y = index*cell, color = index<12 ? blue : gold;
    for (let i=0;i<6;i++) {
      const x = cell*i;
      rect(x,y,1,cell,"#378cd5b0");
      rect(x,y,cell,1,"#378cd5b0");
      rect(x+106,y+1,21,18,"#0c1931e6");
      text(String(i+1),x+116,y+15,13,color,700,mono,"center");
      if (!i) {
        rect(x+1,y+1,102,18,"#0c1931e6");
        text(number(index+1)+" "+rows[key][0].toUpperCase(),x+6,y+15,13,color,700,mono);
      }
      for (let j=2;j<cell;j+=8) rect(x+j,y+spec.anchorY,4,1,"#1087cda8");
      mark(x+64,y+spec.anchorY,"#ec417d");
    }
  }
  return canvas;
}

function save(name,canvas) {
  fs.writeFileSync(path.join(output,name),canvas.toBuffer("image/png"));
}

async function main() {
  fs.mkdirSync(output,{recursive:true});
  const menu = createCanvas(width, 140 + cell*window.FAMILY_FIGHTERS.length);
  const guide = painter(menu);
  guide.rect(0,0,width,menu.height,ink);
  guide.text("FIGHTER SELECT",pad,40,26,gold,800);
  guide.text("sprites/menu     /     320 × 448 per frame     /     6 FPS     /     1 second per row",pad,75,21,"white");
  guide.text("TILES",pad,121,18,blue,700,mono);
  guide.text("FILE",pad+150,121,18,blue,700,mono);
  ["01  IDLE  /  LOOP","02  SELECT  /  ONCE","03  SELECTED  /  LOOP"].forEach((txt,i)=>guide.text(txt,left+i*256,121,16,blue,700,mono));
  let offset = 140;
  for (const fighter of window.FAMILY_FIGHTERS) {
    if (process.argv[2] && fighter.id!==process.argv[2]) continue;
    const file = fighter.id+".png";
    guide.text(file,pad+150,offset+69,20,"white",700,mono);
    if(fighter.menu) {
      const tile=await loadImage(path.join(root,fighter.tile));
      const strip=await loadImage(path.join(root,fighter.menu.src));
      guide.rect(pad,offset,cell,cell-1,"#8ea6c6");
      guide.ctx.drawImage(tile,pad,offset+14,128,100);
      for(let r=0;r<3;r++){
        const x=left+r*256;
        guide.rect(x,offset,254,cell-1,r===1 ? "#bbcee6" : "#94abc7");
        for(let j=0;j<3;j++)guide.ctx.drawImage(strip,[0,2,5][j]*320,r*448,320,448,x+j*84,offset+5,84,118);
      }
    } else guide.text("Awaiting GIF",left,offset+69,18,dim);
    offset += cell;
    const sprite = await loadImage(path.join(root,"sprites",file));
    const n = sprite.height/cell;
    const entries = Object.entries(fighter.sprites)
      .filter(([,s]) => s.src==="sprites/"+file)
      .map(([key,spec]) => ({key:key.replace(/^away-/,""),spec,index:spec.row}))
      .sort((a,b) => a.index-b.index);
    if (sprite.width!==cell*6 || n!==(fighter.id==="anna-mae"?48:fighter.id==="bryce"?25:24) || entries.length!==n ||
        entries.some(({key,spec,index},i) => !rows[key] || index!==i || spec.frames!==6 ||
          spec.frameWidth!==cell || spec.frameHeight!==cell)) throw Error("Unexpected sheet layout in "+file);
    const canvas = createCanvas(width,top+n*cell+50*Math.floor((n-1)/12)+70);
    const g = painter(canvas);
    g.rect(0,0,width,canvas.height,ink);
    header(g,fighter,file);
    let y = top;
    columns(g,y,"01–12   /   CORE MOVES",blue);
    for (const entry of entries) {
      if (entry.index && entry.index%12===0) {
        y+=50;
        const title=entry.index===12?"13–24   /   DIRECTIONAL MOVES":fighter.id==="bryce"?"25   /   DRIFT CONTINUED":entry.index===24?"25–36   /   MAE IN FLIGHT":"37–48   /   MAE IN FLIGHT";
        columns(g,y,title,gold);
      }
      drawRow(g,sprite,entry,y,fighter);
      y+=cell;
    }
    g.text("Y = row top in pixels.    Code index = row number − 1.",pad,y+41,17,dim,600,mono);
    g.text("EDIT  sprites/"+file,width-pad,y+41,18,gold,700,mono,"right");
    save(fighter.id+"-reference.png",canvas);
    if (fighter.id==="brennan") save("overlay.png",overlay(entries));
    if (n!==24 || fighter.id==="brant") save("overlay-"+file,overlay(entries));
  }
  if (!process.argv[2]) save("fighter-select.png",menu);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
