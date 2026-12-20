"use strict";
// Run with node tools/import-menu.cjs [folder] [fighter-id ...]
const fs=require("node:fs"), path=require("node:path"), os=require("node:os");
const {execFileSync}=require("node:child_process");
const {createCanvas,ImageData}=require("@napi-rs/canvas");
global.window=global;
require("../kits.js");
require("../roster.js");
const folder=process.argv[2] || path.join(os.homedir(),"Documents","rock_collector","OTHER","gifs");
const out=path.join(__dirname,"../sprites/menu");
fs.mkdirSync(out,{recursive:true});
fs.mkdirSync(path.join(out,"tiles"),{recursive:true});
const ids=FAMILY_FIGHTERS.map(f=>f.id);
const only=process.argv.slice(3);
const width=320,height=448;
const saturation=1.32, contrast=1.12;
const opts={maxBuffer:200*1024*1024,windowsHide:true};
let count=0;
for (const file of fs.readdirSync(folder).filter(f=>/\.gif$/i.test(f))) {
  const stem=file.slice(0,-4).toLowerCase().replace(/\([^)]*\)/g,"").trim().replace(/[^a-z0-9]+/g,"-");
  const id=({bren:"brennan",anna:"anna-mae"})[stem] ?? stem;
  if (!ids.includes(id) || (only.length && !only.includes(id))) continue;
  const src=path.join(folder,file);
  const info=JSON.parse(execFileSync("ffprobe",["-v","error","-select_streams","v:0","-show_entries","stream=width,height","-of","json",src],opts));
  const {width:w,height:h}=info.streams[0];
  const data=execFileSync("ffmpeg",["-v","error","-i",src,"-fps_mode","passthrough","-pix_fmt","rgba","-f","rawvideo","pipe:1"],opts);
  const frameBytes=w*h*4;
  if (data.length!==frameBytes*18) throw Error(file+" needs exactly 18 frames");
  // Grade only visible RGB. Keep the supplied cutout and its alpha intact.
  for(let p=0;p<data.length;p+=4){
    if (!data[p+3]) continue;
    const gray=.2126*data[p]+.7152*data[p+1]+.0722*data[p+2];
    for(let c=p;c<p+3;c++){
      const value=gray+(data[c]-gray)*saturation;
      data[c]=Math.max(0,Math.min(255,Math.round((value-114)*contrast+114)));
    }
  }
  // Fixed bounds within each looping row. Ease the framing through the six pose
  // frames, keeping each individual frame's props inside the panel.
  const boxes=Array.from({length:18},()=>[w,h,-1,-1]);
  for(let i=3;i<data.length;i+=4) if(data[i]>0) {
    const p=(i-3)/4,x=p%w,y=Math.floor(p/w)%h;
    const b=boxes[Math.floor(i/frameBytes)];
    b[0]=Math.min(b[0],x);b[2]=Math.max(b[2],x);b[1]=Math.min(b[1],y);b[3]=Math.max(b[3],y);
  }
  if(boxes.some(b=>b[2]<0)) throw Error(file+" has an empty frame");
  const group=i=>boxes.slice(i,i+6).reduce((a,b)=>a.map((v,j)=>j<2?Math.min(v,b[j]):Math.max(v,b[j])));
  const fit=([l,t,r,b])=>Math.min((width-12)/(r-l+1),(height-16)/(b-t+1));
  const idle=group(0),selected=group(12);
  const frames=boxes.map((box,i)=>i<6?idle:i>=12?selected:box);
  const scales=frames.map(fit);
  for(let i=1;i<18;i++) scales[i]=Math.min(scales[i],scales[i-1]*1.14);
  for(let i=16;i>=0;i--) scales[i]=Math.min(scales[i],scales[i+1]*1.14);
  scales.fill(scales[5],0,6);scales.fill(scales[12],12);
  const sheet=createCanvas(width*6,height*3),ctx=sheet.getContext("2d");
  const input=createCanvas(w,h),g=input.getContext("2d");
  ctx.imageSmoothingQuality="high";
  for(let i=0;i<18;i++){
    const pixels=new Uint8ClampedArray(data.buffer,data.byteOffset+i*frameBytes,frameBytes);
    g.putImageData(new ImageData(pixels,w,h),0,0);
    const [l,t,r,b]=frames[i],cw=r-l+1,ch=b-t+1;
    const dw=Math.round(cw*scales[i]),dh=Math.round(ch*scales[i]);
    ctx.drawImage(input,l,t,cw,ch,width*(i%6)+Math.round((width-dw)/2),height*Math.floor(i/6)+Math.round((height-dh)/2),dw,dh);
  }
  fs.writeFileSync(path.join(out,id+".png"),sheet.toBuffer("image/png"));
  const tile=createCanvas(256,200),thumb=tile.getContext("2d");
  const first=ctx.getImageData(0,0,width,height).data;
  let x1=width,y1=height,x2=0,y2=0;
  for (let p=0;p<width*height;p++) if(first[p*4+3]>100) {
    const x=p%width,y=Math.floor(p/width);
    x1=Math.min(x1,x); x2=Math.max(x2,x); y1=Math.min(y1,y); y2=Math.max(y2,y);
  }
  const zoom=Math.min(246/(x2-x1+1),324/(y2-y1+1));
  thumb.drawImage(sheet,0,0,width,height,128-(x1+x2)/2*zoom,6-y1*zoom,width*zoom,height*zoom);
  fs.writeFileSync(path.join(out,"tiles",id+".png"),tile.toBuffer("image/png"));
  console.log(id,"18 frames");
  count++;
}
if(!count) throw Error("No matching fighter GIFs in "+folder);
const available=ids.filter(id=>fs.existsSync(path.join(out,id+".png")) && fs.existsSync(path.join(out,"tiles",id+".png")));
fs.writeFileSync(path.join(out,"index.js"),"window.FAMILY_MENU = "+JSON.stringify(available)+";\n");
