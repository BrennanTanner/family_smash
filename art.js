"use strict";

window.RumbleArt = (() => {
  const ink = "#271834";
  const playerColors = ["#ff817a", "#9bc0ff", "#ffd368", "#8be4a4"];
  const tau = Math.PI * 2;
  const sprites = new Map();
  // Slots 1 and 2 are costumes. Slots 3 and 4 are full material palettes.
  const wardrobe = {
    "brennan": [["Santa","#cc1730"],["Buccaneer","#f5e8bc"],["Ranch Hand","#327e9e"],["Freezer Burn","#395478"]],
    "wes": [["Conductor","#1a3771"],["Mushroom","#e52e2d"],["Railway Mint","#3ab59e"],["Signal Red","#e2372e"]],
    "anna-mae": [["Expecting","#d75b89"],["Zombie","#9bd56e"],["Bluebonnet","#4477d3"],["Autumn","#b84b32"]],
    "bryce": [["Patrol","#f1f5ff"],["Taxi","#ffba19"],["Rally Red","#ca142c"],["Night Run","#52278e"]],
    "blake": [["Groom","#ffcf14"],["Hawaiian","#13aca2"],["Ivy League","#136753"],["Plum Suit","#7e3268"]],
    "hailey": [["Bride","#fffdf6"],["Witch","#4a2164"],["Chalkboard","#286555"],["Berry","#ba2963"]],
    "mom": [["T-Rex","#4ea044"],["Queen Bee","#f8bf23"],["Lilac","#a664cb"],["Seaside","#248897"]],
    "dad": [["Vaquero","#bb2d21"],["Workday","#203968"],["Denim","#387cc9"],["Lodge","#93232c"]],
    "magnus": [["Rat Suit","#807991"],["Hot Dog","#ba4928"],["Panda","#fcf5dd"],["Fox","#d95326"]],
    "brant": [["Snowboard","#ff4127"],["Cyberpunk","#a81b68"],["Terminal","#134c39"],["Firewall","#c51d38"]],
    "jake": [["Beach Day","#101018"],["Royal Chef","#512686"],["Marinara","#bd221e"],["Mint Chip","#51cdb5"]],
    "cami": [["Backpacker","#ff8026"],["Tinkerer","#f7b73e"],["Cotton Candy","#f37ec0"],["Pottery","#c66739"]],
    "ava": [["Monster","#9f30ff"],["Pumpkin","#ff7212"],["Bubblegum","#ff6890"],["Bumble","#ffd738"]],
    "zia": [["Princess","#f478ba"],["Dragon Guard","#941e30"],["Moonlight","#608cde"],["Jade","#26b989"]]
  };
  function skinInfo(id,slot) {
    const [name,color]=wardrobe[id]?.[slot-1] ?? ["Classic","#fff"];
    return {name,color};
  }

  // Load only the outfits players browse, keeping the live GIF sheets independent.
  const looks=new Map();
  function costumeSheet(id,slot) {
    const src="sprites/costumes/"+id+"/"+slot+".webp";
    if (!looks.has(src)) {
      if (looks.size>=8) looks.delete(looks.keys().next().value);
      const image=new Image();
      image.src=src;
      looks.set(src,image);
    }
    const image=looks.get(src);
    return image.complete && image.naturalWidth ? image : null;
  }

  // Union of all idle frames per fighter [left, right, height above anchor].
  // Keep every costume at the same scale, including tails and held items.
  const previewBounds = {
    brennan:[44,88,78], wes:[48,89,60], "anna-mae":[47,90,69], bryce:[15,118,46],
    blake:[44,95,69], hailey:[38,97,80], mom:[32,90,56], dad:[45,93,70],
    magnus:[17,91,45], brant:[25,104,80], jake:[48,103,65], cami:[34,93,76],
    ava:[46,83,48], zia:[47,108,60]
  };
  function drawSkinPreview(canvas,fighter,slot,time) {
    const sheet=slot ? costumeSheet(fighter.id,slot) : bitmap(fighter.sprites.idle.src);
    const ctx=canvas.getContext("2d");
    ctx.clearRect(0,0,128,128);
    if (!sheet) return;
    ctx.imageSmoothingEnabled=false;
    const spec=fighter.sprites.idle;
    const frame=Math.floor(time*spec.fps)%spec.frames;
    const [left,right,height]=previewBounds[fighter.id];
    const scale=Math.min(108/height,118/(right-left));
    const x=64-(left+right)*scale/2, y=62-(spec.anchorY-height/2)*scale;
    ctx.drawImage(sheet,frame*128,0,128,128,x,y,128*scale,128*scale);
  }

  const backdrops = new Map();
  const locations = window.RumbleLocations({ oval, poly, line, star, gradient, seeded });

  const { stages, platformsAt } = locations;

  function oval(ctx, x, y, rx, ry, fill, stroke = ink, width = 2.6, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, tau);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function poly(ctx, points, fill, stroke = null, width = 2) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function line(ctx, points, color, width) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function star(ctx, x, y, radius, color, rotation = 0, spikes = 4) {
    const points = Array.from({ length: spikes * 2 }, (_, i) => {
      const a = i * Math.PI / spikes + rotation;
      const r = i % 2 ? radius * .32 : radius;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r];
    });
    poly(ctx, points, color);
  }

  function spriteImage(src) {
    if (!src) return null;
    if (!sprites.has(src)) {
      const image = new Image();
      image.src = src;
      sprites.set(src, image);
    }
    return sprites.get(src);
  }

  function readyStrip(spec) {
    const image = spriteImage(spec?.src);
    if (!image) return null;
    const frameWidth = spec.frameWidth ?? image.naturalWidth;
    const frameHeight = spec.frameHeight ?? image.naturalHeight;
    const row = spec.row ?? 0;
    if (!image.complete || !frameWidth || !frameHeight || frameWidth > image.naturalWidth
      || !Number.isInteger(row) || row < 0 || (row + 1) * frameHeight > image.naturalHeight) return null;
    const frames = Math.min(Math.floor(image.naturalWidth / frameWidth), spec.frames ?? 1);
    return frames > 0 ? { spec, image, frameWidth, frameHeight, frames, row } : null;
  }

  function bitmap(src) {
    const img = spriteImage(src);
    return img.complete && img.naturalWidth ? img : null;
  }

  function preload(fighters) {
    spriteImage("sprites/pointers/glove.png");
    playerColors.forEach((_,i)=>spriteImage("sprites/pointers/p"+(i+1)+".png"));
    for (const stage of stages) {
      const dir="sprites/stages/"+stage.id+"/";
      spriteImage(dir+"background.png");
      spriteImage(dir+"platforms.png");
      for(const index of Object.keys(stage.motion || {})) spriteImage(dir+"moving-"+(+index+1)+".png");
    }
    spriteImage("sprites/ava-strikes.png");
    spriteImage("sprites/mae.png");
    for (const fighter of fighters) {
      if (fighter.menu) spriteImage(fighter.menu.src);
      for (const strip of Object.values(fighter.sprites ?? {})) readyStrip(strip);
      spriteImage(fighter.damageIcon);
      spriteImage(fighter.stockIcon);
    }
  }

  function isReady(fighter, state) {
    const strip = fighter.sprites?.[state];
    return !strip || Boolean(readyStrip(strip));
  }

  function drawMenuPortrait(ctx,fighter,state,time,x=0,y=0,width=ctx.canvas.width,height=ctx.canvas.height) {
    const sheet=fighter.menu;
    if (!sheet) return false;
    const image=spriteImage(sheet.src);
    if (!image.complete || !image.naturalWidth) return false;
    if (state==="victory") {
      const duration=sheet.frames/sheet.fps;
      state=time<duration ? "pose" : "selected";
      if (state==="selected") time-=duration;
    }
    const row={hover:0,pose:1,selected:2}[state];
    const tick=Math.max(0,Math.floor(time*sheet.fps));
    const frame=state==="pose" ? Math.min(sheet.frames-1,tick) : tick%sheet.frames;
    const {frameWidth:w,frameHeight:h}=sheet;
    ctx.drawImage(image,frame*w,row*h,w,h,x,y,width,height);
    return true;
  }

  let flashLayer;
  function drawStrip(ctx, fighter, strip, state, time, flash) {
    const { spec, frameWidth, frameHeight, frames, row } = strip;
    const image=(fighter.skin && costumeSheet(fighter.id,fighter.skin)) || strip.image;
    const playOnce = ["pose", "attack", "special", "recover", "hurt"].includes(state);
    const step = Math.floor(Math.max(0, time) * (spec.fps ?? 12));
    const loop = spec.loop ?? !playOnce;
    const frame = loop ? step % frames : Math.min(step, frames - 1);
    const baseHeight = spec.drawHeight ?? fighter.height;
    const drawHeight = baseHeight * (spec.referenceHeight ? fighter.height / spec.referenceHeight : 1);
    const drawWidth = (spec.drawWidth ?? baseHeight * frameWidth / frameHeight)
      * (spec.referenceWidth ? fighter.width / spec.referenceWidth : 1);
    const anchor = (spec.anchorY ?? frameHeight) * drawHeight / frameHeight;
    if (fighter.id==="ava" && fighter.skin===1) { ctx.shadowColor="#e032ff"; ctx.shadowBlur=9; }
    if (flash>0) {
      // Composite on a separate canvas so transparent pixels never tint the stage.
      flashLayer ??= document.createElement("canvas");
      if (flashLayer.width!==frameWidth || flashLayer.height!==frameHeight) {
        flashLayer.width=frameWidth;
        flashLayer.height=frameHeight;
      }
      const mask=flashLayer.getContext("2d");
      mask.clearRect(0,0,frameWidth,frameHeight);
      mask.drawImage(image,frame*frameWidth,row*frameHeight,frameWidth,frameHeight,0,0,frameWidth,frameHeight);
      mask.save();
      mask.globalCompositeOperation="source-atop";
      mask.globalAlpha=flash;
      mask.fillStyle="#ff172b";
      mask.fillRect(0,0,frameWidth,frameHeight);
      mask.restore();
      ctx.drawImage(flashLayer,-drawWidth/2,-anchor,drawWidth,drawHeight);
      return;
    }
    ctx.drawImage(image, frame * frameWidth, row * frameHeight, frameWidth, frameHeight,
      -drawWidth / 2, -anchor, drawWidth, drawHeight);
  }

  function drawFighter(ctx, fighter, x, y, scale, facing, state, time, away = false, flash = 0) {
    const { width, height, body, shape } = fighter;
    const strip = readyStrip(fighter.sprites?.[away ? "away-" + state : state]) ?? readyStrip(fighter.sprites?.[state]);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * facing, scale);
    if (strip) {
      // Pull the cut out over the shoulder during windup. The match owns it after release.
      if (fighter.id==="brennan" && (state==="side" || state==="down") &&
          Math.floor(time*strip.spec.fps)===1) {
        drawItem(ctx,"beef",-13,-63,0,time);
      }
      drawStrip(ctx, fighter, strip, state, time, flash);
      ctx.restore();
      return;
    }

    let lift = 0;
    let tilt = 0;
    let stretchX = 1;
    let stretchY = 1;
    if (state === "hover") {
      lift = Math.abs(Math.sin(time * 6.5)) * 10;
      tilt = Math.sin(time * 6.5) * .16;
    } else if (state === "pose") {
      lift = Math.sin(Math.min(1, time / .24) * Math.PI) * 12;
      tilt = -.22 * Math.min(1, time / .24);
      stretchY = 1.05;
    } else if (state === "run" || state === "dash") {
      lift = Math.abs(Math.sin(time * 13)) * 4;
      tilt = .16;
    } else if (state === "jump" || state === "recover") {
      tilt = .12;
      stretchY = 1.09;
    } else if (state === "attack" || state === "special" || state === "hurt") {
      tilt = state === "hurt" ? -.28 : .24;
      stretchX = 1.13;
    } else if (state === "charge" || state === "shield") {
      stretchX = 1.08;
      stretchY = .81;
    }
    ctx.translate(0, -height * stretchY / 2 - lift);
    ctx.rotate(tilt);
    ctx.scale(stretchX, stretchY);
    const idle = readyStrip(fighter.sprites?.idle);
    if (idle) {
      ctx.translate(0, height / 2);
      drawStrip(ctx, fighter, idle, "idle", time);
    } else if (shape === "circle") {
      oval(ctx, 0, 0, width / 2, height / 2, body, "#080f21", 2.8);
    } else if (shape === "diamond") {
      poly(ctx, [[0, -height / 2], [width / 2, 0], [0, height / 2], [-width / 2, 0]], body, "#080f21", 2.8);
    } else {
      ctx.beginPath();
      ctx.roundRect(-width / 2, -height / 2, width, height, shape === "capsule" ? Math.min(width, height) / 2 : 1);
      ctx.fillStyle = body;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = "#080f21";
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHudIcon(canvas, fighter, kind, facing) {
    const ctx = canvas.getContext("2d");
    const idle = fighter.sprites?.idle;
    const custom = spriteImage(kind === "stock" ? fighter.stockIcon : fighter.damageIcon);
    const idleImage = spriteImage(idle?.src);
    const size = canvas.width;
    const paint = () => {
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(size / 2, size / 2);
      if (custom?.naturalWidth) {
        ctx.imageSmoothingEnabled=false;
        const fit = size / Math.max(custom.naturalWidth, custom.naturalHeight);
        const w = custom.naturalWidth * fit;
        const h = custom.naturalHeight * fit;
        ctx.drawImage(custom, -w / 2, -h / 2, w, h);
      } else {
        ctx.scale(facing, 1);
        const strip = readyStrip(idle);
        if (strip && idle.referenceHeight && idle.referenceWidth) {
          const low = idle.referenceHeight <= 48;
          const w = Math.min(strip.frameWidth, low ? idle.referenceWidth + 12 : 51);
          const h = Math.min(strip.frameHeight, low ? idle.referenceHeight + 9 : 46);
          const x = Math.floor((strip.frameWidth - w) / 2);
          const y = Math.min(strip.frameHeight - h, Math.max(0, (idle.anchorY ?? strip.frameHeight) - idle.referenceHeight - 5));
          const fit = size * .98 / Math.max(w, h);
          ctx.drawImage(strip.image, x, strip.row * strip.frameHeight + y, w, h,
            -w * fit / 2, -h * fit / 2, w * fit, h * fit);
        } else {
          drawFighter(ctx, fighter, 0, size * .42, size * .8 / Math.max(fighter.width, fighter.height), 1, "idle", 0);
        }
      }
      ctx.restore();
    };
    for (const image of new Set([custom, idleImage])) {
      if (image && !image.complete) image.addEventListener("load", paint, { once: true });
    }
    paint();
  }

  function gradient(ctx, x, y, height, colors) {
    const brush = ctx.createLinearGradient(x, y, x, y + height);
    colors.forEach((color, i) => brush.addColorStop(i / (colors.length - 1), color));
    return brush;
  }

  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function getBackdrop(stage) {
    if (backdrops.has(stage.id)) return backdrops.get(stage.id);
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext("2d");
    const random = seeded(947);
    ctx.fillStyle = gradient(ctx, 0, 0, 675, stage.sky);
    ctx.fillRect(0, 0, 1200, 675);
    locations.paintBackdrop(ctx, stage, random);
    for (let i = 0; i < 3800; i++) {
      const x = random() * 1200;
      const y = random() * 675;
      ctx.fillStyle = i % 2 ? "#301b3519" : "#fff5d118";
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    backdrops.set(stage.id, canvas);
    return canvas;
  }

  function drawBackdrop(ctx,stage) {
    ctx.drawImage(bitmap("sprites/stages/"+stage.id+"/background.png") || getBackdrop(stage),0,0,1200,675);
  }

  function drawStage(ctx, stage, time = 0, platforms = platformsAt(stage,time)) {
    const dir="sprites/stages/"+stage.id+"/";
    drawBackdrop(ctx,stage);
    locations.paintAmbient(ctx, stage, time);
    const fixed=bitmap(dir+"platforms.png");
    if (fixed) ctx.drawImage(fixed,0,0,1200,675);
    platforms.forEach((platform,index)=>{
      const moving=stage.motion?.[index];
      const layer=moving && bitmap(dir+"moving-"+(index+1)+".png");
      if (layer) {
        const [x,y]=stage.platforms[index];
        ctx.drawImage(layer,platform[0]-x,platform[1]-y,1200,675);
      } else if (moving || !fixed) locations.paintDeck(ctx,stage,platform,index,time);
      locations.paintDetails(ctx,stage,platform,index,time);
    });
    const car = locations.trafficAt(stage, Math.round(time*60));
    if (car) locations.drawTraffic(ctx, car);
  }

  function drawMenuDiagram(ctx, mode) {
    ctx.fillStyle = "#08162e";
    ctx.fillRect(0, 0, 520, 312);
    for (let x = 0; x <= 520; x += 24) line(ctx, [[x, 0], [x, 312]], "#29476a", 1);
    for (let y = 0; y <= 312; y += 24) line(ctx, [[0, y], [520, y]], "#29476a", 1);
    for (const r of [76, 105, 134]) oval(ctx, 260, 156, r, r, null, "#325681", 1);
    line(ctx, [[50, 156], [470, 156]], "#4d7dab", 1);
    line(ctx, [[260, 30], [260, 282]], "#4d7dab", 1);

    function plate(x, y, w, h, fill, stroke) {
      poly(ctx, [[x + 7, y], [x + w, y], [x + w, y + h - 7], [x + w - 7, y + h], [x, y + h], [x, y + 7]], fill, stroke, 2);
    }

    if (mode === "controls") {
      plate(102, 109, 316, 111, "#152c50", "#76beea");
      const keys = [[132, 139], [171, 139], [210, 139], [286, 139], [325, 139], [364, 139]];
      keys.forEach(([x, y], i) => plate(x, y, 27, 25, i < 3 ? "#608ed5" : "#cd9f54", "#b6deff"));
      plate(191, 176, 138, 19, "#253f67", "#76beea");
    } else if (mode === "versus") {
      plate(88, 207, 344, 19, "#255581", "#91d8ff");
      playerColors.forEach((color, i) => {
        const x = 133 + i * 85;
        plate(x - 26, 125, 52, 77, "#142b49", "#6496c1");
        oval(ctx, x, 151, 11, 11, color, null);
        plate(x - 14, 166, 28, 24, color, color);
      });
    } else {
      const row = mode === "training" ? [138, 344] : [126, 351];
      plate(104, 200, 312, 20, "#255581", "#91d8ff");
      plate(217, 115, 86, 12, "#25496e", "#70b5ec");
      line(ctx, [[row[0] + 18, 174], [260, 134], [row[1] - 18, 174]], "#659ac5", 1.4);
      plate(row[0], 153, 47, 47, "#fa8279", "#ffd2bf");
      if (mode === "training") {
        for (const r of [8, 21, 34]) oval(ctx, row[1], 167, r, r, null, "#87dac3", 2);
        line(ctx, [[row[1] - 41, 167], [row[1] + 41, 167]], "#87dac3", 1);
        line(ctx, [[row[1], 126], [row[1], 208]], "#87dac3", 1);
      } else {
        oval(ctx, row[1], 177, 23, 23, "#ffd163", "#dae9fa", 2);
      }
    }
    for (const [x, y, sx, sy] of [[23, 23, 1, 1], [497, 23, -1, 1], [23, 289, 1, -1], [497, 289, -1, -1]]) {
      line(ctx, [[x, y + sy * 14], [x, y], [x + sx * 21, y]], "#7ed5ff", 2);
    }
  }


  function drawMarker(ctx,side,x,y) {
    const marker=bitmap("sprites/pointers/p"+(side+1)+".png");
    if (marker) ctx.drawImage(marker,x-11,y-24,22,17);
    else poly(ctx,[[x-6,y-18],[x+6,y-18],[x,y-11]],playerColors[side],"#211530",1.2);
  }

  function drawShield(ctx,f,y,color,still) {
    const energy=f.shielding ? Math.max(0,f.shield/100) : 1;
    const perfect=f.shielding && f.shieldAge<=3;
    const low=energy<.28;
    const radius=Math.max(f.width*.57,f.height*.55,25)+5+energy*9;
    const wave=still ? 0 : Math.sin(f.shieldAge*(low ? .58 : .11));
    const edge=perfect ? "#fff98c" : low ? "#ff6747" : color;
    ctx.save();
    ctx.translate(f.x,y);
    ctx.scale(1+wave*.012,1-wave*.012);
    const glass=ctx.createRadialGradient(-radius*.16,-radius*.21,radius*.04,0,0,radius);
    glass.addColorStop(0,"#ffffff18");
    glass.addColorStop(.44,edge+"13");
    glass.addColorStop(.76,edge+"42");
    glass.addColorStop(.93,edge+"9e");
    glass.addColorStop(1,"#ffffffbc");
    oval(ctx,0,0,radius,radius,glass,"#09102dc9",3.8);
    ctx.lineCap="round";
    const arc=(r,start,end,tint,weight)=>{
      ctx.strokeStyle=tint;ctx.lineWidth=weight;
      ctx.beginPath();ctx.arc(0,0,radius*r,start,end);ctx.stroke();
    };
    arc(.975,0,tau,"#f7ffffba",1.6);
    arc(.84,3.68,4.54,"#ffffffec",3.2);
    arc(.86,.32,1.34,edge,3.6);
    arc(.89,.61,1.14,"#ffffffce",1.5);
    oval(ctx,-radius*.43,-radius*.57,radius*.2,radius*.068,"#ffffffd9",null,0,-.6);
    oval(ctx,-radius*.67,-radius*.27,2.1,2.1,"#fff",null);
    // The lower arc drains with the shield. A perfect block has a gold rim.
    arc(1.06,.2,Math.PI-.2,"#070d24db",5);
    arc(1.06,.2,.2+energy*(Math.PI-.4),edge,3);
    if (perfect) arc(1.12,0,tau,edge,2);
    ctx.restore();
  }

  function drawGlove(ctx, label, color) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.save();
    ctx.scale(2, 2);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const glove=bitmap("sprites/pointers/glove.png");
    if (glove) ctx.drawImage(glove,0,0,64,64);
    else drawDefaultGlove(ctx);
    if (label) {
      ctx.font = "900 14px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#141d40";
      ctx.strokeText(label, 32, 55);
      ctx.fillStyle = color;
      ctx.fillText(label, 32, 55);
    }
    ctx.restore();
    return !!glove;
  }

  function drawDefaultGlove(ctx) {
    const fabric = ctx.createLinearGradient(18, 14, 44, 56);
    fabric.addColorStop(0, "#ffffff");
    fabric.addColorStop(.56, "#e9f1ff");
    fabric.addColorStop(1, "#8b9aca");
    ctx.beginPath();
    ctx.moveTo(20, 54);
    ctx.bezierCurveTo(15, 50, 12, 43, 10, 37);
    ctx.bezierCurveTo(8, 32, 9, 28, 13, 28);
    ctx.quadraticCurveTo(17, 28, 21, 34);
    ctx.bezierCurveTo(21, 28, 23, 25, 28, 25);
    ctx.lineTo(43, 7);
    ctx.bezierCurveTo(47, 2, 54, 6, 51, 12);
    ctx.lineTo(39, 31);
    ctx.bezierCurveTo(44, 25, 51, 28, 48, 34);
    ctx.bezierCurveTo(53, 32, 57, 35, 54, 41);
    ctx.bezierCurveTo(58, 42, 56, 48, 52, 52);
    ctx.bezierCurveTo(46, 60, 35, 60, 29, 58);
    ctx.closePath();
    ctx.fillStyle = fabric;
    ctx.fill();
    ctx.strokeStyle = "#141d40";
    ctx.lineWidth = 2.8;
    ctx.stroke();
    line(ctx, [[37, 32], [30, 39], [29, 43]], "#8593bd", 1.5);
    line(ctx, [[46, 35], [41, 41]], "#8593bd", 1.5);
    line(ctx, [[52, 42], [48, 47]], "#8593bd", 1.5);
    line(ctx, [[46, 10], [34, 25]], "#ffffff", 2);
    oval(ctx, 32, 54, 15, 6, "#4d62a0", "#141d40", 2, .23);
  }

  function drawRifle(ctx,f,x,y) {
    const aim=f.attack.aim, frame=f.moveFrame;
    const draw=Math.min(1,(frame+1)/8,(f.move.time-frame)/9);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(aim.y,aim.x));
    if (aim.x<0) ctx.scale(1,-1);
    ctx.translate(12,0);
    if (!f.fired && frame>=5) {
      ctx.save();
      ctx.setLineDash([9,5]);
      line(ctx,[[48,0],[1800,0]],"#321639aa",3);
      line(ctx,[[48,0],[1800,0]],"#ff767e",1.6);
      ctx.restore();
      oval(ctx,128,0,12,12,null,"#521932",3);
      oval(ctx,128,0,12,12,null,"#ffb0a1",1.6);
      for (const s of [-1,1]) {
        line(ctx,[[128,s*7],[128,s*17]],"#ff424f",2.5);
        line(ctx,[[128+s*7,0],[128+s*17,0]],"#ff424f",2.5);
      }
    }
    ctx.scale(draw,draw);
    if (f.fired) ctx.translate(-9*Math.max(0,1-(frame-f.move.start)/9),0);
    line(ctx,[[20,0],[59,0]],ink,7);
    line(ctx,[[20,-1],[59,-1]],"#91a6bb",2);
    line(ctx,[[52,0],[61,0]],ink,10);
    line(ctx,[[53,-2],[60,-2]],"#738899",2);
    poly(ctx,[[-13,-5],[31,-5],[33,4],[15,5],[11,13],[5,12],[5,4],[-14,9]],"#49675c",ink,2.6);
    line(ctx,[[-9,-2],[21,-2]],"#baca83",2.5);
    line(ctx,[[24,-4],[24,-10]],ink,6);
    line(ctx,[[15,-10],[36,-10]],ink,7);
    oval(ctx,36,-10,4,5,"#45ddff",ink,2);
    oval(ctx,1,5,5,4,"#fff4dc",ink,1.6);
    oval(ctx,25,5,5,4,"#fff4dc",ink,1.6);
    ctx.restore();
  }

  function drawTracer(ctx,t) {
    ctx.save();
    ctx.translate(t.x,t.y);
    ctx.rotate(Math.atan2(t.dy,t.dx));
    const fade=1-t.age/10, start=t.reflected ? 0 : Math.min(68,t.end);
    ctx.globalAlpha=fade*fade;
    const ray=[[start,0],[t.end,0]];
    line(ctx,ray,t.reflected ? "#10eaffaa" : "#ff4e1aaa",13*fade);
    line(ctx,ray,"#ffdd54",6*fade);
    line(ctx,ray,"white",2.8*fade);
    star(ctx,start,0,27*fade,"#fffcb4",.15,7);
    ctx.restore();
  }

  // Use local coordinates so the fist, boot and trail follow the attack facing.
  function drawBrawler(ctx,f,box,time) {
    const image=bitmap("sprites/ava-strikes.png");
    if (!image) return;
    const m=f.move, key=m?.key ?? f.charging;
    const frame=m ? f.moveFrame-m.start : -1;
    const duration=m ? m.end-m.start+1 : 1;
    if (frame>=duration+4 || (frame<0 && !f.charging && frame<-4)) return;
    const monster=f.character.skin===1;
    const kick=m?.kick || key==="downSmash";
    const rising=["upper","upSmash","uair","recover"].includes(key);
    const heavy=m?.special || m?.smash;
    const progress=Math.min(1,Math.max(0,frame/duration));
    const fade=Math.min(1,(duration+4-frame)/5);
    const charge=f.charging ? f.charge/60 : f.bonus;
    const size=frame<0 ? 19+charge*16 : (heavy ? (kick ? 40 : 48) : key==="jab" ? 27 : 36)+charge*12;
    ctx.save();
    ctx.translate(f.x,f.y);
    ctx.scale(f.facing,1);
    ctx.imageSmoothingEnabled=false;
    function strike(x,y,angle,side=1) {
      ctx.save();
      ctx.scale(side,1);
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.globalAlpha=fade;
      const d=size*(.85+.15*fade);
      if (frame>=0) {
        const trail=ctx.createLinearGradient(-d*1.5,0,0,0);
        trail.addColorStop(0,"#8200ff00");
        trail.addColorStop(.55,kick ? "#ea62ffb0" : "#9228ffe5");
        trail.addColorStop(1,"#fccaff");
        for (let i=-1;i<=1;i++) {
          const h=i*d*.24;
          poly(ctx,[[-d*(i ? 1 : 1.6),h*1.05],[0,h-d*.14],[0,h+d*.14]],trail,null);
        }
        line(ctx,[[-d,-d*.33],[-d*.3,-d*.23]],"#ffdbff",1.5);
      }
      if (key==="dair" && frame>=0) ctx.rotate(-1.48);
      ctx.shadowColor=monster ? "#ef74ff" : "#a020ff";
      ctx.shadowBlur=heavy || charge ? 13 : 6;
      ctx.drawImage(image,kick ? 32 : monster ? 64 : 0,0,32,32,-d*.5,-d*.5,d,d);
      if (!kick && (heavy || charge)) {
        // A broken arc follows the knuckles without covering the fingers.
        const flicker=Math.sin(time*30)*.05;
        ctx.scale(d,d);
        const arc=[[-.25,-.32],[-.08,-.45+flicker],[-.11,-.35],[.25,-.47-flicker],[.18,-.38],[.45,-.29]];
        line(ctx,arc,"#a934ff",.066);
        line(ctx,arc,"#ffe2ff",.024);
        ctx.scale(1/d,1/d);
      }
      if ((frame<0 && charge) || (heavy && frame<3))
        star(ctx,d*.34,-d*.22,4+charge*6,"#fff1ff",time*6);
      ctx.restore();
    }
    if (frame<0) {
      strike(19,kick ? -11 : -24,rising ? -1 : -.28);
    } else {
      const reach=box.w+(box.x-f.x)*f.facing;
      const y=box.y-f.y;
      const tip=Math.max(19,reach-size*.4);
      if (rising) strike(22-9*progress,y-box.h*.44-9*progress,-1.04-.65*progress);
      else if (key==="dair") strike(5,y+12,1.48);
      else if (key==="down") {
        for (const side of [-1,1]) strike(24+(tip-24)*Math.min(1,progress*3),-16,.5,side);
      } else if (key==="nair" || key==="downSmash") {
        for (const side of [-1,1]) strike(tip,Math.min(-10,y+side*Math.sin(progress*tau)*5),.08,side);
      } else if (key==="bair") strike(-m.back-size*.4,y,-.18,-1);
      else if (key==="follow") strike(tip,y+8-18*progress,.1-.84*progress);
      else strike(tip,key==="sweep" ? -10 : y,key==="fair" ? -.38 : key==="sweep" ? .12 : -.07);
    }
    ctx.restore();
  }

  function drawFangs(ctx,f,box) {
    ctx.save();
    ctx.translate(box.x,box.y);
    ctx.scale(f.facing,1);
    ctx.translate(box.w*.67,0);
    ctx.scale(.84,.84);
    const t=(f.moveFrame-f.move.start)/(f.move.end-f.move.start+1);
    ctx.globalAlpha=1-t*t;
    if (f.move.bite) {
      for (const s of [-1,1]) for (let i=-1;i<=1;i++) {
        const x=6+i*10,y=s*(16-11*t);
        poly(ctx,[[x-5,y],[x+5,y],[x,y-s*(i ? 12 : 8)]],"#fffceb","#ae3953",1.7);
      }
    } else {
      for (let i=-1;i<=1;i++) {
        const x=i*9+6;
        poly(ctx,[[x+13,-20],[x+3,4],[x-15,18],[x-4,1]],"#fffad8","#f96c35",1.6);
      }
    }
    ctx.restore();
  }

  function drawCode(ctx,f,m,still) {
    const t=f.moveFrame, step=still ? 0 : t;
    ctx.save();
    ctx.translate(f.x,f.y);
    ctx.font="bold 11px monospace";
    ctx.textAlign="center";
    const fade=Math.min(1,t/4,(m.time-t)/8);
    for (let i=0;i<7;i++) {
      const x=m.phase ? -f.facing*i*13 : (i-3)*12;
      const y=(step*4+i*37)%89-74+(m.boost ? 18 : 0);
      for (let j=0;j<4;j++) {
        ctx.globalAlpha=Math.max(0,fade*(1-j*.24));
        ctx.fillStyle=j ? "#22ff91" : "#ecfff4";
        ctx.fillText("10<>01{}"[(i*3+j+(step>>2))%8],x,y-j*10);
      }
    }
    ctx.restore();
  }

  // Local coordinates follow the attack's facing. These particles never collide.
  function drawFlourish(ctx,theme,move,size,progress,still) {
    const {motif,color}=theme;
    const up=move.boost || ["upper","upSmash","uair"].includes(move.key);
    const ground=["downSmash","sweep","down"].includes(move.key);
    const count=still ? 1 : move.smash || move.boost ? 5 : 3;
    const radius=Math.min(85,size*.42);
    for (let i=0;i<count;i++) {
      const side=count===1 ? 0 : 2*i/(count-1)-1;
      const t=still ? .48 : progress;
      const spread=side*radius*(.26+.72*t);
      const lift=radius*(.25+1.4*t-1.15*t*t)*(1-.55*Math.abs(side));
      ctx.save();
      ctx.translate(up || ground ? spread : lift,up ? -lift : ground ? -lift*.44 : spread);
      const scale=(move.smash || move.boost ? .88 : .62)*(.85+.15*Math.cos(i*4));
      ctx.scale(scale,scale);
      if (motif==="bits") {
        ctx.font="bold 14px monospace";
        ctx.textAlign="center";
        for (let j=0;j<4;j++) {
          ctx.fillStyle=j===0 ? "#eafff4" : color;
          ctx.fillText("01{}<>"[(i+j+Math.floor(t*8))%6],0,24*t-j*11);
        }
      } else {
        ctx.rotate(side*.55+(motif==="beef" || motif==="tire" ? t*tau : 0));
        if (motif==="paw") {
          oval(ctx,0,3,7,6,color,ink,1.5);
          for (const dx of [-9,-3,3,9]) oval(ctx,dx,-9+Math.abs(dx)*.55,2.8,3.6,color,ink,1);
        } else if (motif==="heart") {
          poly(ctx,[[0,10],[-11,-1],[-10,-7],[-5,-10],[0,-6],[5,-10],[10,-7],[11,-1]],color,"white",1.5);
        } else if (motif==="tire") {
          oval(ctx,0,0,10,10,"#202338",color,2);
          for (let n=0;n<5;n++) { ctx.rotate(tau/5); line(ctx,[[0,0],[0,7]],"#ceddfc",2); }
        } else if (motif==="steel") {
          poly(ctx,[[0,-21],[4,3],[0,12],[-4,3]],"white","#81eaff",1.5);
          line(ctx,[[-7,7],[7,7]],color,3);
        } else if (motif==="fist") {
          poly(ctx,[[-10,3],[2,-14],[1,-3],[10,-4],[-3,13],[-1,2]],"#fff8a7",color,2);
        } else drawItem(ctx,motif,0,0,0,t*.45+i*.14);
      }
      ctx.restore();
    }
  }

  function drawItem(ctx, item, x, y, velocity, time, fuse) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Math.sign(velocity) || 1, 1);
    const mae=item==="mae" && spriteImage("sprites/mae.png");
    if (mae && mae.complete && mae.naturalWidth===768 && mae.naturalHeight===128) {
      const frame=Math.floor(time*12)%6;
      ctx.drawImage(mae,128*frame,0,128,128,-22,-22,44,44);
    } else if (item === "code") {
      ctx.font="bold 15px monospace";
      ctx.textAlign="center";
      for(let i=4;i>0;i--){
        ctx.globalAlpha=1-i*.19;
        ctx.fillStyle="#49ffa4";
        ctx.fillText((i+Math.floor(time*14))%2,-9*i,5);
      }
      ctx.globalAlpha=1;
      oval(ctx,0,0,13,11,"#012a26","#41ff96",2);
      ctx.fillStyle="#eefff8";
      ctx.fillText("<>",0,5);
    } else if (item === "mae") {
      ctx.rotate(Math.sin(time * 10) * .22);
      oval(ctx, 2, 3, 9, 13, "#bb9feb", ink, 2);
      oval(ctx, 3, -5, 6, 5, "#f5be92", ink, 1.3);
      oval(ctx, 5, -5, 1.5, 1.25, ink, null);
      line(ctx, [[-5, 1], [7, 8]], "#f3ddff", 1.8);
    } else if (item === "grenade") {
      if (velocity) ctx.rotate(time*9);
      const flash=fuse<20 && (fuse%6)<3;
      oval(ctx,0,0,10,11,flash ? "#ff6952" : "#68843c",ink,2.4);
      for (const s of [-1,1]) {
        line(ctx,[[s*3,-9],[s*3,9]],"#28373a",1.6);
        line(ctx,[[-9,s*3],[9,s*3]],"#28373a",1.6);
      }
      line(ctx,[[-5,-11],[6,-11],[11,-4]],ink,5);
      oval(ctx,-5,-13,4,4,null,"#fff3bc",1.7);
      star(ctx,3,-12,flash ? 11 : 5,"#ffc53c",time*6);
    } else if (item === "train") {
      poly(ctx, [[-15, -6], [0, -6], [0, -12], [8, -12], [8, -5], [14, -5], [16, 4], [-15, 4]], "#eb7770", ink);
      for (const wheel of [-9, 1, 11]) oval(ctx, wheel, 5, 4, 4, "#aee5da", ink, 1.7);
      line(ctx, [[4, -11], [4, -5]], "#ffedc8", 2);
    } else if (item==="pulse") {
      oval(ctx,0,0,18,7,"#34aaff","#a8ffff",2);
      line(ctx,[[-22,0],[10,0]],"white",4);
      star(ctx,9,0,8,"#ffffd4",time*10);
    } else if (item==="beef") {
      if (velocity) ctx.rotate(time*9);
      // A thick cut with a fat cap, marbling and a bone.
      const steak=[[-13,-2],[-9,-8],[-2,-10],[9,-8],[13,-4],[12,3],[7,7],[0,6],[-6,9],[-12,6]];
      poly(ctx,steak.map(([x,y])=>[x,y+2]),"#8d2443",ink,2);
      poly(ctx,steak,"#fa3852","#fff1c1",1.7);
      line(ctx,[[-10,-4],[-6,-6],[-2,-4],[0,2],[5,5]],"#ffbfa8",1.5);
      line(ctx,[[0,1],[5,-2],[9,-2]],"#fff2cd",1.6);
      oval(ctx,-6,2,2.9,2.7,"#fff6d9","#b02946",1.1);
      star(ctx,8,-6,4,"#b4ffff",time*4);
    } else if (item === "scanner" || item === "card" || item === "chalk") {
      ctx.rotate(item === "chalk" ? -.28 : Math.sin(time * 11) * .38);
      const tint = item === "scanner" ? "#e29481" : "#f9edd2";
      const h = item === "chalk" ? 3.5 : 8;
      poly(ctx, [[-12, -h], [12, -h], [12, h], [-12, h]], tint, ink);
      if (item !== "chalk") line(ctx, [[-6, -2], [7, -2], [7, 2], [0, 2]], "#6177aa", 1.5);
    } else if (item === "beacon") {
      poly(ctx,[[-9,5],[-5,-8],[5,-8],[9,5]],"#ef4141",ink,1.8);
      line(ctx,[[-11,6],[11,6]],ink,4);
      line(ctx,[[-4,1],[4,1]],"#ffeb75",2);
      star(ctx,0,-7,4+Math.sin(time*18)*2,"#fff6ce");
    } else if (item === "book") {
      poly(ctx,[[-10,-7],[10,-7],[10,7],[-10,7]],"#935aaa",ink,2);
      line(ctx,[[-8,4],[8,4]],"#fffae0",3);
      star(ctx,0,-2,4,"#fce876");
    } else if (item === "nail") {
      line(ctx,[[-11,-6],[-11,6]],ink,4);
      poly(ctx,[[-10,-3],[10,-3],[17,0],[10,3],[-10,3]],"#cedbe6",ink,2);
    } else if (item === "flame") {
      poly(ctx,[[-17,-9],[-7,-5],[-12,-15],[4,-9],[12,0],[6,9],[-14,8],[-6,0]],"#fe6521",ink,1.7);
      star(ctx,1,0,9,"#fff090",time*8);
    } else if (item === "pot") {
      poly(ctx,[[-11,-4],[11,-4],[8,6],[-8,6]],"#4e6388",ink,1.7);
      line(ctx,[[-14,-4],[14,-4]],"#eef5ff",3);
      line(ctx,[[0,-5],[0,-9]],ink,4);
      star(ctx,0,-12,5+Math.sin(time*26)*2,"#ff8c4a");
    } else if (item === "yarn") {
      line(ctx,[[-33,5],[-23,Math.sin(time*24)*6],[-15,6],[0,2]],"#ff408e",3);
      ctx.rotate(time*12);
      oval(ctx,0,0,11,11,"#d82864",ink,1.7);
      for (let i=-1;i<=1;i++) {
        oval(ctx,0,0,9,3+i,null,"#ff94c7",1.4,.75+i*.36);
        line(ctx,[[-6,-4+3*i],[0,1+3*i],[6,4+3*i]],"#ffcedb",1.25);
      }
    } else if (item === "hook") {
      line(ctx,[[-20,2],[4,2],[9,-1],[10,-6],[7,-9],[3,-7]],ink,7);
      line(ctx,[[-20,2],[4,2],[9,-1],[10,-6],[7,-9],[3,-7]],"#ffdc6a",4);
      line(ctx,[[-22,2],[-10,2]],"#6cfbff",6);
    } else if (item === "paint") {
      const tone=["#ff368e","#1eeed8","#ffd236"][Math.floor(time*9)%3];
      poly(ctx,[[-20,-3],[3,-9],[9,-1],[4,8],[-6,6]],tone,ink,1.5);
      oval(ctx,1,0,9,8,tone,null);
      oval(ctx,-4,-3,4,1.5,"#fffddd",null,1,-.3);
      oval(ctx,-21,5,3,3,tone,null);
    } else if (item === "prism") {
      poly(ctx,[[-16,-20],[7,-11],[11,0],[7,11],[-16,20],[-2,0]],"#fd64fc","#fff2fc",2);
      poly(ctx,[[-16,-20],[1,0],[-16,20],[6,0]],"#62faff");
      star(ctx,-3,0,6,"white",time*4);
    } else if (item === "pan") {
      ctx.rotate(time * 10);
      line(ctx, [[-15, 0], [-5, 0]], "#a1c4e6", 4);
      oval(ctx, 3, 0, 11, 8, "#7189a8", ink, 2);
      oval(ctx, 3, 0, 6, 4, "#415473", null);
    } else if (item === "glue") {
      oval(ctx, 1, 0, 12, 8, "#b5efd2", ink, 2, -.28);
      oval(ctx, -9, 2, 5, 4, "#b5efd2", ink, 1.5);
      oval(ctx, 5, -3, 3, 1.5, "#eafff2", null);
    }
    ctx.restore();
  }

  return { stages, platformsAt, groundY: locations.groundY, trafficAt: locations.trafficAt, playerColors, skinInfo, skinCount:id=>wardrobe[id].length+1, drawSkinPreview, drawFighter, drawBackdrop, drawStage, drawMenuDiagram, drawMenuPortrait, drawGlove, drawShield, drawMarker, drawItem, drawFlourish, drawCode, drawRifle, drawTracer, drawBrawler, drawFangs, drawHudIcon, preload, isReady, oval, line, star };
})();
