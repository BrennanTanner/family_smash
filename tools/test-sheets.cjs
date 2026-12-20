"use strict";
const assert=require("node:assert/strict");
const {createCanvas,loadImage}=require("@napi-rs/canvas");
const path=require("node:path");
const images=new Map();
global.window=global;
global.document={createElement:()=>{
  const canvas=createCanvas(128,128),g=canvas.getContext("2d");
  const draw=g.drawImage.bind(g);
  g.drawImage=(img,...args)=>draw(img.image||img,...args);
  return canvas;
}};
global.Image=class {
  set src(name){
    const image=images.get(name);
    if(image) Object.assign(this,{image,complete:true,naturalWidth:image.width,naturalHeight:image.height});
  }
};
for(const file of ["kits","roster","stages","art","game"])require("../"+file+".js");
(async()=>{
  let count=0;
  const ctx=createCanvas(128,128).getContext("2d");
  const draw=ctx.drawImage.bind(ctx);
  let cell;
  ctx.drawImage=(img,...args)=>{
    if(img.image)cell=args[1]/128*6+args[0]/128;
    draw(img.image||img,...args);
  };
  const game=Object.assign(Object.create(RumbleMatch.prototype),{ctx,config:{reduceMotion:false},tickNumber:0,projectiles:[],fighters:[]});
  for(const f of FAMILY_FIGHTERS){
    const stock=await loadImage(path.resolve(__dirname,"..",f.stockIcon));
    assert.equal(stock.width,48);
    assert.equal(stock.height,48);
    assert.equal(f.stockIcon,f.damageIcon);
    const src=f.sprites.idle.src;
    const sheet=await loadImage(path.resolve(__dirname,"..",src));
    images.set(src,sheet);
    assert.equal(sheet.width,768);
    assert.equal(sheet.height,128*Object.keys(f.sprites).length);
    for(const [key,spec] of Object.entries(f.sprites)){
      for(let k=0;k<6;k++){
        ctx.clearRect(0,0,128,128);
        RumbleArt.drawFighter(ctx,f,64,108,1,1,key.replace(/^away-/,""),(k+.01)/spec.fps,key.startsWith("away-"));
        assert.equal(cell,6*spec.row+k,f.id+" "+key);
        const pixels=ctx.getImageData(0,0,128,128).data;
        let area=0;
        for(let i=3;i<pixels.length;i+=4)if(pixels[i]){
          area++;
          const pt=i>>2;
          assert(pt%128>0&&pt%128<127&&pt>=128&&pt<127*128,f.id+" clipped "+key+" "+k);
        }
        assert(area>120,f.id+" empty "+key+" "+k);
        count++;
      }
    }
    const fighter={side:0,character:f,facing:1,ground:null,x:64,y:108,width:f.width,height:f.height,animationStart:0,attack:{aim:{x:1,y:0}},hit:new Set()};
    for(const m of Object.values(f.kit.moves)){
      const spec=f.sprites[f.moveSprites[m.key]??m.key];
      assert(spec,f.id+" missing "+m.key);
      if(f.id==="bryce"&&m.key==="downSmash"){
        const drift=new Set();
        for(let t=0;t<m.time;t++){
          game.drawPlayer({...fighter,move:m,moveFrame:t},.1);
          drift.add(cell);
        }
        assert.equal(drift.size,12);
      }else{
        game.drawPlayer({...fighter,move:m,moveFrame:m.start,fired:true},.1);
        assert.equal(cell,spec.row*6+2,f.id+" "+m.key);
      }
    }
    const sample=flash=>{
      ctx.clearRect(0,0,128,128);
      RumbleArt.drawFighter(ctx,f,64,108,1,1,"hurt",0,false,flash);
      return ctx.getImageData(0,0,128,128).data;
    };
    const before=sample(0),after=sample(.87);
    let red=0;
    for(let i=0;i<after.length;i+=4){
      assert(Math.abs(before[i+3]-after[i+3])<3);
      if(after[i+3]===255&&after[i]>210&&after[i+1]<65)red++;
    }
    assert(red>120,f.id+" missing red flash");
  }
  const height=id=>{
    const f=FAMILY_FIGHTERS.find(f=>f.id===id);
    ctx.clearRect(0,0,128,128);
    RumbleArt.drawFighter(ctx,f,64,108,1,1,"idle",0);
    const data=ctx.getImageData(0,0,128,128).data;
    return 108-Math.floor(data.findIndex((n,i)=>i%4===3&&n>128)/512);
  };
  assert(height("ava")<height("wes")&&height("wes")<height("zia"));
  console.log("Idle heights",["ava","wes","zia"].map(height));
  console.log(count+" frames checked, all move mappings, 12 drift frames and sprite-only red flashes passed");
})().catch(e=>{console.error(e);process.exitCode=1});
