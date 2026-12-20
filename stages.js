"use strict";

window.RumbleLocations = ({ oval, poly, line, star, gradient, seeded }) => {
  const stages = [
    {
      id: "arizona", name: "Arizona Desert", description: "Run over sandstone hills. Both ends of the canyon are KO zones.",
      sky: ["#623e85", "#ee8070", "#ffcf77"], deck: ["#ffd175", "#c96144", "#753751"],
      surface: "rock", walkOff:true, platforms: [[0, 508, 1200]],
      ridge:[[0,485],[97,485],[225,399],[315,399],[464,508],[713,508],[811,458],[860,458],[965,379],[1020,379],[1146,460],[1200,460]]
    },
    {
      id: "cabin", name: "Mountain Cabin", description: "Leap from the low worksite across a ravine to the unfinished cabin.",
      sky: ["#5684ab", "#a8c5cb", "#e9dab6"], deck: ["#ffd49a", "#ad7256", "#634957"],
      surface: "timber", bases:2, platforms: [[108, 509, 351], [597, 414, 486], [245, 392, 155], [466, 291, 178], [862, 304, 170]]
    },
    {
      id: "arkansas", name: "Arkansas Meadow", description: "A wide meadow with twin grass banks and a high island over center.",
      sky: ["#6199b8", "#bde3d6", "#f3ecaf"], deck: ["#bae37f", "#5e9b64", "#426750"],
      surface: "grass", platforms: [[137, 506, 926], [257, 405, 207], [736, 405, 207], [494, 310, 212]]
    },
    {
      id: "headquarters", name: "Walmart Corporate HQ", description: "Three rooftops with open shafts. Ride the elevators or jump the gaps.",
      sky: ["#29588e", "#85c4e5", "#e0f7f5"], deck: ["#7feaff", "#3974b4", "#243964"],
      surface: "office", bases:3, platforms: [[84, 390, 211], [473, 495, 254], [905, 390, 211], [310, 381, 148], [742, 381, 148]],
      motion: {3:{dy:112, period:7.5, phase:.25}, 4:{dy:-112, period:7.5, phase:.25}}
    },
    {
      id: "westport", name: "Westport, Washington", description: "Brawl on the pier. Catch a fishing boat below to make it back.",
      sky: ["#414f76", "#8aabba", "#d2e3d3"], deck: ["#ffda96", "#986956", "#503e4d"],
      surface: "timber", bases:3, spawnBase:1, platforms: [[48, 508, 172], [261, 395, 678], [980, 508, 172]],
      motion: {0:{dx:21, dy:18, period:5.5}, 2:{dx:-21, dy:-18, period:6.5, phase:.22}}
    },
    {
      id: "plant", name: "Meat Packing Plant", description: "A loading shaft splits the floor. Cross on the pallet or use a double jump.",
      sky: ["#182d4a", "#487084", "#9cb9bb"], deck: ["#ffca48", "#526d81", "#203953"],
      surface: "steel", bases:2, platforms: [[115, 486, 368], [717, 486, 368], [493, 391, 214]],
      motion: {2:{dx:260, period:8}}
    },
    {
      id: "rexburg", name: "Rexburg, Idaho", description: "Watch for traffic! Jump, shield or take the ice shelf when the arrow flashes.",
      sky: ["#202b68", "#706ab0", "#f9b2b3"], deck: ["#f5fcff", "#85afdf", "#454789"],
      surface: "snow", walkOff:true, platforms: [[0, 510, 1200], [211, 408, 467], [650, 302, 263]], ice:1,
      traffic:{interval:390, warning:78, speeds:[30,34,28], damage:18}
    }
  ];
  const ink = "#252c40";

  // Seconds from the end of the countdown. Previews and matches share this path.
  function platformsAt(stage, time) {
    if (!stage.motion) return stage.platforms;
    return stage.platforms.map((platform,i) => {
      const path = stage.motion[i];
      if (!path) return platform;
      const [x,y,w] = platform;
      const phase = 2*Math.PI*(time/path.period+(path.phase || 0));
      return [x+(path.dx || 0)*Math.sin(phase), y+(path.dy || 0)*Math.sin(phase+(path.dx ? Math.PI/2 : 0)), w];
    });
  }

  function box(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }

  function clouds(ctx, bands, fill) {
    for (const [x, y, w, h] of bands) {
      oval(ctx, x, y, w, h, fill, null);
      oval(ctx, x - w * .28, y - h * .36, w * .48, h * .89, fill, null);
      oval(ctx, x + w * .31, y - h * .47, w * .42, h * .84, fill, null);
    }
  }

  function mountains(ctx, start, base, peaks, fill, snow) {
    for (const [offset, width, height] of peaks) {
      const x = start + offset;
      const summit = base - height;
      poly(ctx, [[x - width * .5, base], [x - width * .31, base - height * .28],
        [x - width * .1, summit + 33], [x + 8, summit], [x + width * .21, summit + height * .34],
        [x + width * .5, base]], fill);
      if (snow) poly(ctx, [[x - width * .1, summit + 33], [x + 8, summit],
        [x + width * .21, summit + height * .34], [x + width * .08, summit + height * .28],
        [x + width * .03, summit + height * .38], [x - width * .03, summit + height * .25],
        [x - width * .14, summit + height * .38]], snow);
    }
  }

  function pine(ctx, x, y, size, fill, frost) {
    box(ctx, x - size * .035, y - size * .21, size * .07, size * .21, "#625a63");
    for (const [level, width] of [[.35, .25], [.56, .21], [.76, .15]]) {
      poly(ctx, [[x, y - (level + .27) * size], [x + width * size, y - (level - .22) * size],
        [x - width * size, y - (level - .22) * size]], fill);
      if (frost) poly(ctx, [[x, y - (level + .26) * size], [x + width * size * .63, y - (level - .04) * size],
        [x + width * size * .18, y - (level + .05) * size], [x - width * size * .64, y - (level - .05) * size]], frost);
    }
  }

  function arizona(ctx, random) {
    const glow = ctx.createRadialGradient(849,161,65,849,161,247);
    glow.addColorStop(0,"#ffb04585");
    glow.addColorStop(1,"#ffab3100");
    box(ctx,595,0,520,424,glow);
    oval(ctx, 849, 161, 78, 78, "#ffe4a3", null);
    for (let i=0;i<4;i++) {
      const h = 27+i*13, span = Math.sqrt(78**2-h**2);
      line(ctx,[[849-span,161+h],[849+span,161+h]],"#ffb265",2+i);
    }
    clouds(ctx, [[298, 128, 155, 10], [1091, 221, 111, 9]], "#f2c1a5");
    for (const [base, color, shelf] of [[407, "#ad6870", "#d28a7b"], [489, "#975668", "#c17472"]]) {
      for (let x = -80; x < 1250; x += 228) {
        const top = base - 56 - random() * 106;
        const w = 122 + random() * 128;
        poly(ctx, [[x - 65, base], [x + 12, top + 34], [x + 44, top], [x + w - 32, top - 2],
          [x + w - 14, top + 30], [x + w + 45, base]], color);
        line(ctx, [[x + 16, top + 41], [x + w - 13, top + 40]], shelf, 3);
      }
    }
    poly(ctx, [[0, 487], [184, 446], [345, 461], [520, 516], [693, 462], [1020, 449],
      [1200, 473], [1200, 675], [0, 675]], "#9c5866");
    poly(ctx, [[0, 563], [232, 512], [464, 571], [734, 526], [976, 517], [1200, 558],
      [1200, 675], [0, 675]], "#bd7464");
    for (const [x, y, scale] of [[55, 490, 1.08], [133, 471, .68], [1076, 435, 1.03], [1149, 469, .56]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.lineCap = "round";
      line(ctx, [[0, 0], [0, -109]], "#4d665c", 13);
      line(ctx, [[0, -45], [-22, -57], [-22, -74]], "#4d665c", 10);
      line(ctx, [[0, -63], [18, -70], [18, -91]], "#4d665c", 9);
      line(ctx, [[-3, -16], [-3, -100]], "#719075", 2.2);
      ctx.restore();
    }
    for (let i = 0; i < 53; i++) {
      const x = random() * 1200, y = 525 + random() * 151;
      line(ctx, [[x, y], [x + 5 + random() * 22, y - 1]], i % 2 ? "#db9b7a" : "#9a5a64", 2);
    }
    for (const [x,y] of [[174,197],[219,186],[252,217]]) {
      line(ctx,[[x-14,y-5],[x-4,y-2],[x,y+2],[x+4,y-2],[x+14,y-5]],"#803e51",3);
    }
  }

  function cabin(ctx, random, stage) {
    clouds(ctx, [[155, 136, 166, 15], [930, 115, 193, 20]], "#d8e3e0");
    mountains(ctx, 0, 446, [[105, 343, 234], [310, 398, 270], [639, 479, 313],
      [1032, 453, 256], [1220, 260, 215]], "#71899e", "#e7e5d5");
    mountains(ctx, 0, 505, [[26, 290, 210], [320, 399, 216], [1021, 417, 205], [1184, 298, 185]], "#567986");
    for (let i = 0; i < 37; i++) pine(ctx, i * 34 - 10, 464 + random() * 36, 48 + random() * 80, i % 2 ? "#426b6d" : "#4e787c");
    poly(ctx, [[0, 524], [205, 487], [407, 502], [719, 526], [971, 492], [1200, 528],
      [1200, 675], [0, 675]], "#66705f");
    box(ctx, 429, 330, 341, 164, "#a47966a6");
    for (const x of [418, 481, 548, 650, 716, 774]) box(ctx, x, 326, 12, 177, "#765463");
    line(ctx, [[383, 337], [598, 199], [808, 337]], "#76505a", 13);
    for (const span of [48, 91, 140]) {
      const y = 202 + span * .61;
      line(ctx, [[598 - span, y], [598 + span, y]], "#c59876", 7);
    }
    line(ctx, [[487, 493], [546, 384]], "#deb18a", 7);
    line(ctx, [[679, 384], [735, 493]], "#deb18a", 7);
    box(ctx, 577, 365, 48, 128, "#514459");
    box(ctx, 925, 500, 122, 34, "#624d59");
    for (let i = 0; i < 5; i++) line(ctx, [[920, 501 + i * 6], [1045, 501 + i * 6]], "#ae836f", 3);
    // The scaffold frame sits behind the fighters. Only the bright planks are solid.
    for (const [x,y,w] of stage.platforms.slice(stage.bases)) {
      for (const post of [x+16,x+w-16]) {
        box(ctx,post-4,y-24,8,508-y+24,"#59495a");
        box(ctx,post-1,y-22,3,508-y+22,"#b3aaa1");
        box(ctx,post-6,y-18,12,9,"#ffa13e");
      }
      for (let top=y+8;top<474;top+=90) {
        const bottom = Math.min(508,top+90);
        line(ctx,[[x+16,top],[x+w-16,bottom]],"#665767",5);
        line(ctx,[[x+w-16,top],[x+16,bottom]],"#a48e80",4);
      }
    }
    for (let i=0;i<7;i++) {
      oval(ctx,116+i%3*27,500-Math.floor(i/3)*24,14,14,"#ca956e","#604552",3);
      oval(ctx,116+i%3*27,500-Math.floor(i/3)*24,7,7,null,"#935f53",2);
    }
  }

  function arkansas(ctx, random) {
    clouds(ctx, [[147, 143, 127, 15], [574, 112, 165, 20], [1020, 170, 127, 14]], "#edf5dc");
    poly(ctx, [[0, 391], [127, 346], [265, 309], [411, 331], [581, 366], [756, 297], [916, 319],
      [1096, 357], [1200, 326], [1200, 675], [0, 675]], "#8ab87e");
    poly(ctx, [[0, 416], [156, 389], [349, 408], [547, 368], [729, 400], [962, 383], [1200, 413],
      [1200, 675], [0, 675]], "#6ba078");
    // A farm in the distance and a split-rail fence mark the horizon.
    box(ctx,877,289,56,105,"#c3ccb7");
    oval(ctx,905,289,28,14,"#778e94",null);
    for (let y=303;y<380;y+=19) box(ctx,877,y,56,3,"#9eb3a8");
    box(ctx,932,313,116,81,"#b65543");
    poly(ctx,[[920,315],[947,273],[989,253],[1032,273],[1060,315]],"#be5649");
    line(ctx,[[920,315],[947,273],[989,253],[1032,273],[1060,315]],"#693d4e",10);
    box(ctx,976,280,27,21,"#f3deab");
    box(ctx,981,284,17,16,"#673f45");
    box(ctx,963,327,54,65,"#8c4540");
    line(ctx,[[963,327],[1017,392],[1017,327],[963,392],[963,327],[1017,327]],"#f9dcab",4);
    for (const x of [47, 99, 226, 1097, 1154]) {
      const y = 411 + random() * 66, size = 36 + random() * 35;
      box(ctx, x - 5, y - size * .85, 10, size, "#615e59");
      oval(ctx, x, y - size, size * .77, size * .52, "#47796d", null);
      oval(ctx, x - size * .31, y - size * 1.11, size * .54, size * .45, "#5e9272", null);
    }
    poly(ctx, [[0, 468], [210, 448], [445, 485], [694, 451], [935, 463], [1200, 456], [1200, 675], [0, 675]], "#75a662");
    for (let x=0;x<1200;x+=80) {
      const y = 440+Math.sin(x*.008)*9;
      for (const k of [0,14]) line(ctx,[[x,y+k],[x+80,440+k+Math.sin((x+80)*.008)*9]],"#bb9968",6);
      box(ctx,x-4,y-9,8,43,"#94775d");
    }
    poly(ctx, [[0, 540], [267, 507], [470, 553], [733, 518], [1034, 550], [1200, 521], [1200, 675], [0, 675]], "#87b36c");
    for (let i = 0; i < 114; i++) {
      const x = random() * 1200, y = 469 + random() * 193;
      line(ctx, [[x, y + 6], [x + 2, y], [x + 5, y + 2]], "#527c52", 1.5);
      if (i % 4 === 0) oval(ctx, x + 2, y, 3, 2, i % 8 ? "#ffe5a2" : "#efc5ba", null);
    }
  }

  function headquarters(ctx, random) {
    clouds(ctx, [[232, 106, 170, 15], [1033, 139, 161, 13]], "#d3e3e8");
    poly(ctx, [[130, 481], [130, 210], [198, 164], [198, 484]], "#5a7195");
    poly(ctx, [[976, 180], [1137, 254], [1137, 489], [976, 489]], "#5b789c");
    box(ctx, 198, 163, 781, 320, "#8ba4b8");
    box(ctx, 205, 172, 767, 36, "#3e618a");
    box(ctx, 205, 211, 767, 6, "#dfc274");
    for (let y = 231; y < 391; y += 43) {
      for (let x = 222; x < 960; x += 43) {
        box(ctx, x, y, 36, 35, random() > .6 ? "#a0becc" : "#567b9f");
        poly(ctx, [[x, y], [x + 26, y], [x, y + 30]], "#dae5ec44");
      }
    }
    box(ctx, 406, 383, 386, 112, "#394d6b");
    for (let x = 428; x < 778; x += 66) box(ctx, x, 395, 58, 101, "#6c91ac");
    ctx.textAlign = "center";
    ctx.font = "800 18px system-ui";
    ctx.fillStyle = "#f9e2a8";
    ctx.fillText("HOME OFFICE", 602, 197);
    box(ctx, 0, 497, 1200, 178, "#8197a5");
    for (let x = -420; x < 1600; x += 130) line(ctx, [[600 + (x - 600) * .52, 497], [x, 675]], "#566e88", 2);
    for (const y of [522, 562, 619]) line(ctx, [[0, y], [1200, y]], "#566e88", 2);
    for (const x of [91, 168, 1049, 1129]) {
      box(ctx, x - 31, 469, 62, 48, "#596b80");
      box(ctx, x - 3, 409, 6, 65, "#605563");
      oval(ctx, x, 410, 29, 32, "#567c79", null);
      oval(ctx, x - 8, 401, 19, 23, "#77a18b", null);
    }
    for (const x of [385,815]) {
      box(ctx,x-88,236,176,241,"#152f537d");
      for (const rail of [x-79,x+79]) {
        box(ctx,rail-5,226,10,251,"#2e4769");
        box(ctx,rail-1,226,3,251,"#b2dfef");
        for (let i=240;i<470;i+=22) box(ctx,rail-5,i,10,4,"#3c6485");
      }
      box(ctx,x-93,221,186,11,"#27395a");
      box(ctx,x-86,223,172,4,"#67ccf9");
    }
  }

  function westport(ctx, random) {
    clouds(ctx, [[108, 147, 224, 59], [426, 109, 310, 53], [863, 158, 335, 63]], "#7d91a5");
    clouds(ctx, [[50, 189, 163, 28], [432, 185, 243, 23], [1047, 209, 244, 32]], "#a6b5bc");
    box(ctx, 0, 310, 1200, 365, gradient(ctx, 0, 310, 365, ["#a5bac0", "#5f8792", "#3b677a"]));
    poly(ctx, [[0, 291], [129, 276], [250, 304], [378, 313], [0, 317]], "#6f8590");
    poly(ctx, [[803, 348], [905, 314], [1031, 307], [1200, 319], [1200, 363], [990, 348]], "#535f70");
    box(ctx, 1044, 239, 17, 70, "#cdd2c4");
    box(ctx, 1041, 230, 23, 17, "#677381");
    poly(ctx, [[1038, 231], [1053, 218], [1067, 231]], "#6c6379");
    oval(ctx, 1052, 238, 5, 4, "#f9da9c", null);
    box(ctx,1044,266,17,14,"#be6560");
    for (const [x,y] of [[157,282],[229,266],[297,282],[268,299]]) {
      line(ctx,[[x-15,y-5],[x-7,y-6],[x,y],[x+7,y-6],[x+15,y-5]],"#f2f5ed",3);
    }
    for (let i = 0; i < 154; i++) {
      const x = random() * 1200, y = 323 + random() * 352;
      line(ctx, [[x, y], [x + 16 + random() * 75, y - 1]], i % 3 ? "#e2ebde40" : "#30506861", 1 + i % 2);
    }
    poly(ctx, [[0, 611], [93, 574], [178, 591], [298, 665], [321, 675], [0, 675]], "#a19788");
    for (const [x, y] of [[20, 612], [83, 602], [151, 629], [218, 649], [132, 663]]) oval(ctx, x, y, 44, 14, "#6b6e75", "#526170", 2);
  }

  function plant(ctx, random) {
    box(ctx, 0, 84, 1200, 326, "#678a97");
    for (let y = 103; y < 434; y += 31) {
      box(ctx, 0, y, 1200, 2, "#afc6ca77");
      for (let x = y % 2 ? 24 : 0; x < 1200; x += 72) box(ctx, x, y, 2, 31, "#3757674b");
    }
    box(ctx, 0, 76, 1200, 17, "#293f54");
    line(ctx, [[26, 66], [26, 147], [1173, 147], [1173, 78]], "#395164", 13);
    line(ctx, [[27, 141], [1172, 141]], "#9ab2b9", 3);
    for (const x of [154, 444, 756, 1044]) {
      box(ctx, x - 58, 173, 116, 11, "#3d5566");
      box(ctx, x - 44, 184, 88, 6, "#f6e4b0");
      poly(ctx, [[x - 43, 190], [x + 43, 190], [x + 106, 433], [x - 106, 433]], "#fbe5ad23");
    }
    for (const [x, w, h] of [[37, 114, 158], [422, 84, 113], [693, 87, 135], [1048, 121, 154]]) {
      box(ctx, x, 483 - h, w, h, "#a1b4bc");
      box(ctx, x + 5, 492 - h, w - 10, h - 17, "#627f92");
      box(ctx, x + 13, 498 - h, w - 26, 21, "#405669");
      for (let i = 0; i < 3; i++) oval(ctx, x + 24 + i * 15, 509 - h, 3, 3, i ? "#e7be73" : "#a5deae", null);
    }
    box(ctx, 0, 489, 1200, 186, "#485f70");
    for (let x = -180; x < 1400; x += 92) line(ctx, [[600 + (x - 600) * .65, 491], [x, 675]], "#75919f", 2);
    for (let i = 0; i < 21; i++) {
      const x = random() * 1160;
      const y = random() * 100 + 506;
      if (x > 150 && x < 965 && y < 539) continue;
      poly(ctx, [[x, y], [x + 11, y - 6], [x + 38, y - 6], [x + 38, y + 17], [x, y + 17]], "#ab9b86", "#526477", 1.4);
      line(ctx, [[x + 10, y + 3], [x + 29, y + 3]], "#e2d0ac", 2);
    }
    box(ctx,146,117,908,26,"#263b50");
    box(ctx,146,124,908,6,"#93a9a9");
    for (let x=155;x<1054;x+=42) box(ctx,x,133,24,6,"#d89f48");
    for (const x of [49,1111]) {
      box(ctx,x-8,216,64,58,"#334b63");
      box(ctx,x-4,220,56,49,"#dfac59");
      ctx.fillStyle = "#314253";
      ctx.textAlign = "center";
      ctx.font = "900 30px system-ui";
      ctx.fillText(x<600 ? "01" : "02",x+24,256);
    }
  }

  function rexburg(ctx, random) {
    for (let i=0;i<63;i++) star(ctx,random()*1200,random()*260,random()*2+.7,"#fcf5ffb8");
    oval(ctx,245,128,59,59,"#fff5c9",null);
    oval(ctx,266,111,54,54,"#44458c",null);
    clouds(ctx, [[199, 172, 196, 22], [778, 121, 274, 21], [1090, 183, 128, 13]], "#c6b7dd8e");
    mountains(ctx, 0, 414, [[110, 332, 188], [371, 426, 234], [677, 384, 194], [980, 524, 217],
      [1184, 310, 174]], "#97a9c8", "#e6eafa");
    box(ctx, 406, 321, 378, 156, "#a68e9e");
    poly(ctx, [[383, 329], [475, 281], [718, 281], [808, 329]], "#faf1f5", "#aab6d4", 2);
    box(ctx, 560, 245, 79, 195, "#b39ba9");
    poly(ctx, [[548, 253], [600, 213], [650, 253]], "#e6e9f6", "#aab6d4", 2);
    oval(ctx, 599, 282, 15, 15, "#efe6de", "#6d7a9c", 3);
    line(ctx, [[599, 271], [599, 282], [606, 287]], "#69799b", 2);
    for (const y of [344, 394]) {
      for (const x of [436, 489, 541, 638, 691, 744]) {
        box(ctx, x, y, 27, 33, "#7589ad");
        box(ctx, x + 4, y + 5, 19, 19, "#ffe7bc");
      }
    }
    for (let i = 0; i < 19; i++) pine(ctx, 24 + i * 64, 467 + random() * 28,
      (i > 5 && i < 13 ? 42 : 80) + random() * 50, "#627a9c", "#e7e9f6");
    poly(ctx, [[0, 483], [163, 459], [379, 486], [569, 461], [808, 491], [1004, 456],
      [1200, 476], [1200, 675], [0, 675]], "#e0e7f4");
    poly(ctx, [[0, 551], [281, 518], [470, 544], [711, 514], [994, 546], [1200, 520],
      [1200, 675], [0, 675]], "#c7d5ee");
    for (let i = 0; i < 50; i++) {
      const x = random() * 1200, y = 516 + random() * 159;
      line(ctx, [[x, y], [x + random() * 32 + 4, y - 1]], "#a5badb99", 1.8);
    }
    for (const x of [134,1032]) {
      box(ctx,x-4,359,8,123,"#303762");
      oval(ctx,x,354,23,26,"#ffcd6f40",null);
      oval(ctx,x,354,13,18,"#fff3ae","#3e3b60",3);
      poly(ctx,[[x-20,342],[x,326],[x+20,342]],"#403c69");
    }
  }

  const scenes = { arizona, cabin, arkansas, headquarters, westport, plant, rexburg };

  function paintBackdrop(ctx, stage, random) {
    const scene = scenes[stage.id];
    if (!scene) return false;
    scene(ctx, random, stage);
    return true;
  }

  function boat(ctx,x,y,w,index) {
    ctx.save();
    ctx.translate(index===0 ? x : x+w,y);
    ctx.scale(index===0 ? 1 : -1,1);
    const hull = index===0 ? "#c84739" : "#2379af";
    oval(ctx,w*.5,42,w*.62,9,"#e0f7f48f",null);
    ctx.save();
    ctx.scale(.7,.7);
    // The wheelhouse and fishing rig are behind the playable deck.
    line(ctx,[[86,0],[86,-122],[155,-42],[86,-88]],"#3e5266",5);
    line(ctx,[[86,-122],[12,-11]],"#3e5266",2);
    for (let i=0;i<4;i++) {
      const x=124+i*10, y=-58+i*6;
      line(ctx,[[x,y],[x,y+21]],"#394f61",1.5);
      oval(ctx,x,y+22,4,6,i%2 ? "#fa9652" : "#fff4ca",ink,1);
    }
    ctx.save();
    ctx.scale(1.65,1.55);
    box(ctx,30,-63,4,64,"#233b55");
    poly(ctx,[[32,-63],[7,-55],[32,-47]],hull,ink,1.5);
    poly(ctx,[[14,2],[20,-30],[57,-30],[69,1]],"#f0e7c8",ink,3);
    box(ctx,13,-34,50,6,hull);
    for (const z of [25,42]) box(ctx,z,-24,13,15,"#2d5368");
    ctx.restore();
    ctx.restore();
    for (let i=0;i<2;i++) {
      const x=108+i*26;
      box(ctx,x,-19,3,19,"#354b5e");
      box(ctx,x,-19,26,3,"#354b5e");
    }
    poly(ctx,[[-4,0],[w+5,0],[w-17,35],[w-45,43],[15,43],[0,22]],hull,ink,3);
    line(ctx,[[5,19],[w-10,19]],"#fff2db",6);
    box(ctx,-4,-3,w+9,10,"#ffdb87");
    line(ctx,[[-4,7],[w+4,7]],ink,3);
    for (const z of [29,w-38]) oval(ctx,z,20,11,12,"#293650","#17253a",2);
    for (const z of [29,w-38]) oval(ctx,z,20,5,5,hull,null);
    ctx.restore();
  }

  // Heights are shared by rendering, movement, landing and rolling items.
  function groundY(stage, x) {
    const ridge = stage.ridge;
    if (!ridge) return stage.platforms[0][1];
    if (x <= ridge[0][0]) return ridge[0][1];
    for (let i=1; i<ridge.length; i++) {
      const [right, y] = ridge[i];
      if (x > right) continue;
      const [left, prev] = ridge[i-1];
      return prev + (y-prev)*(x-left)/(right-left);
    }
    return ridge[ridge.length-1][1];
  }

  function sandstone(ctx,stage) {
    const ridge = stage.ridge;
    ctx.save();
    ctx.lineJoin = "round";
    poly(ctx,[...ridge,[1200,680],[0,680]],"#df7049",ink,6);
    ctx.clip();
    const random = seeded(497);
    for (const [depth,c] of [[18,"#f69453"],[34,"#b75241"],[59,"#d2664d"],[88,"#953b44"],[134,"#ad4940"],[158,"#6b334c"]]) {
      const seam = [];
      for (let i=0;i<=1200;i+=60) seam.push([i, groundY(stage,i)+depth+random()*14-7]);
      poly(ctx,[...seam,[1200,820],[0,820]],c);
    }
    for (let i=0;i<1200;) {
      const w=38+random()*72, h=24+random()*67;
      const y=groundY(stage,i), end=groundY(stage,i+w);
      poly(ctx,[[i,y+4],[i+w,end+8],[i+w*.8,end+h*.78],[i+w*.3,y+h]],"#ffb86450");
      poly(ctx,[[i+w,end+8],[i+w*.85,end+h],[i+w*.5,y+h*1.22],[i+w*.78,end+h*.68]],"#72384c88");
      i+=w;
    }
    for (let i=0;i<90;i++) {
      const x=random()*1200, y=groundY(stage,x)+18+random()*122;
      box(ctx,x,y,random()*17+2,2,"#5e2f423d");
    }
    line(ctx,ridge,"#8b3e32",28);
    line(ctx,ridge,"#ffc465",21);
    line(ctx,ridge,"#fff2b4",6);
    ctx.restore();
  }

  function pier(ctx,x,y,w,time) {
    const edge = "#303249";
    for (const z of [x+30,x+w-30]) {
      box(ctx,z-8,y-62,16,65,"#534753");
      box(ctx,z-10,y-67,20,8,"#cfaa7b");
      box(ctx,z-5,y-52,5,49,"#98705e");
      for (let i=0;i<3;i++) box(ctx,z-10,y-38+i*6,20,4,"#d0b898");
    }
    for (let i=0;i<4;i++) {
      const z=x+30+i*(w-60)/4;
      line(ctx,[[z,y-30],[z+31,y-16],[z+78,y-10],[z+120,y-16],[z+(w-60)/4,y-30]],"#615055",3);
      if (i) box(ctx,z-5,y-42,10,42,"#5e5158");
    }
    for (const z of [x+76,x+w-76]) {
      oval(ctx,z,y+42,21,21,"#f85c36",edge,3);
      for (let d=0;d<4;d++) {
        const dx=Math.cos(d*Math.PI/2), dy=Math.sin(d*Math.PI/2);
        line(ctx,[[z+dx*9,y+42+dy*9],[z+dx*20,y+42+dy*20]],"#fff4e1",10);
      }
      oval(ctx,z,y+42,10,10,"#485869",edge,2);
    }
  }

  function reflection(ctx,x,y,w,time) {
    for (const z of [x+22,x+w*.28,x+w*.72,x+w-22]) {
      for (let j=0;j<9;j++) {
        const center = z+Math.sin(time*3+j*2)*6;
        box(ctx,center-10,y+168+j*8,22,6-j*.5,"#28274460");
      }
      oval(ctx,z,y+162,34,5,"#e2f8ef95",null);
      oval(ctx,z,y+169,22,2,"#e2f8ef95",null);
    }
  }

  // One deterministic clock for the preview, warning, AI and collision.
  function trafficAt(stage, frame) {
    if (!stage.traffic) return null;
    const {interval, warning, speeds} = stage.traffic;
    const pass = Math.floor(frame/interval);
    const age = frame%interval - (interval-60);
    const speed = speeds[pass%speeds.length];
    if (age < -warning || age*speed > 1380) return null;
    const dir = pass%2 ? -1 : 1;
    return {pass,age,dir,speed, x:600+dir*(age*speed-690), y:stage.platforms[0][1]};
  }

  function road(ctx,y) {
    box(ctx,0,y-4,1200,680-y,"#525877");
    box(ctx,0,y-4,1200,9,"#3a405d");
    box(ctx,0,y+7,1200,3,"#e7faff");
    for (let x=-10;x<1200;x+=110) box(ctx,x,y+32,66,6,"#ffc95e");
    box(ctx,0,y+58,1200,4,"#e0ecff");
    box(ctx,0,y+64,1200,130,"#939ec3");
    box(ctx,0,y+78,1200,120,"#455677");
    for (let i=0;i<16;i++) {
      const x=i*80;
      box(ctx,x,y+65,3,12,"#525877");
      oval(ctx,x,y+72,53,6+4*Math.sin(i*3.9),"#edf8ff",null);
      poly(ctx,[[x+7,y+74],[x+19,y+74],[x+11,y+84+(i%4)*5]],"#cdeaff");
    }
  }

  function drawTraffic(ctx,car) {
    const {x,y,age,dir,pass} = car;
    ctx.save();
    if (age < 0) {
      ctx.translate(dir>0 ? 58 : 1142,y-103);
      ctx.scale(dir,1);
      const flash = Math.floor(age/9)%2===0;
      const gold = flash ? "#fff594" : "#ffba30";
      poly(ctx,[[-52,-23],[21,-23],[21,-34],[59,0],[21,34],[21,23],[-52,23]],gold,ink,4);
      box(ctx,-44,-15,60,30,"#342337");
      for (const z of [-36,-17,2]) line(ctx,[[z,-10],[z+9,0],[z,10]],gold,6);
      box(ctx,30,-12,5,14,ink);
      box(ctx,30,6,5,5,ink);
      ctx.restore();
      return;
    }
    ctx.translate(x,y);
    ctx.scale(dir,1);
    const [body,shade] = [["#ff4947","#b72643"],["#ffd344","#d7792d"],["#35dfc1","#087eab"]][pass%3];
    const truck = pass%2;
    oval(ctx,0,0,82,8,"#181d41a3",null);
    const beam = ctx.createLinearGradient(64,0,195,0);
    beam.addColorStop(0,"#fffccfbf");
    beam.addColorStop(1,"#fff9ab00");
    poly(ctx,[[62,-29],[195,-40],[195,7],[62,-18]],beam);
    for (const [j,c] of [[-32,body],[-23,"#ffffffad"],[-8,"#9eddff"]]) {
      line(ctx,[[-156-j,j],[-59,j]],c,4);
    }
    const cab = truck ? -18 : -55;
    poly(ctx,[[-72,-11],[-72,-35],[cab,-35],[cab+9,-60],[15,-60],[39,-36],[68,-31],
      [76,-18],[73,-9],[-62,-7]],body,ink,4);
    poly(ctx,[[cab+7,-36],[cab+14,-54],[13,-54],[31,-36]],"#213657",ink,2);
    poly(ctx,[[4,-54],[13,-54],[30,-36],[18,-36]],"#87d6fb");
    if (!truck) box(ctx,-16,-56,5,22,body);
    box(ctx,-71,-21,144,11,shade);
    box(ctx,-75,-12,153,6,ink);
    box(ctx,-75,-33,10,12,"#ff1738");
    box(ctx,60,-29,13,8,"#fff8a2");
    box(ctx,-62,-25,108,4,"#fff0cf");
    box(ctx,-5,-32,10,3,ink);
    if (truck) box(ctx,-70,-39,51,6,"#eefaff");
    for (const z of [-46,47]) {
      oval(ctx,z,-12,15,15,"#1c1c34",ink,2);
      oval(ctx,z,-12,9,9,"#bcc7e0",null);
      oval(ctx,z,-12,5,5,"#5b6891",null);
    }
    for (let i=0;i<13;i++) {
      const p=(age*7+i*19)%70;
      oval(ctx,-57-p,-3-(i%4)*p*.13,2+i%3,2,"#e4faffbc",null);
    }
    ctx.restore();
  }

  function paintDeck(ctx, stage, [x, y, w], index, time) {
    const main = index < (stage.bases || 1);
    const [rim, fill, shadow] = stage.deck;
    const surface = stage.surface;
    const height = main ? 44 : 21;
    if (stage.id==="westport" && index!==stage.spawnBase) return boat(ctx,x,y,w,index);
    if (main && stage.traffic) return road(ctx,y);
    if (stage.ridge) return sandstone(ctx,stage);
    if (main && (surface==="steel" || surface==="office")) {
      box(ctx,x+10,y+20,w-20,675-y,shadow);
      for (let z=x+22;z<x+w-35;z+=38) {
        if (surface==="office") {
          for (let h=y+54;h<675;h+=44) {
            box(ctx,z,h,26,31,((z+h)%7<2) ? "#f7ca76" : "#4376a4");
            box(ctx,z,h+8,26,3,shadow);
          }
        } else {
          box(ctx,z,y+42,8,675-y,"#435a70");
        }
      }
    }
    if (!main && surface==="steel") {
      const center = x+w/2;
      for (const dx of [-33,33]) {
        oval(ctx,center+dx,126,14,14,"#1e3040",ink,2);
        oval(ctx,center+dx,126,7,7,rim,null);
        const end = center+dx*3;
        line(ctx,[[center+dx,140],[end,y]],ink,5);
        line(ctx,[[center+dx,140],[end,y]],"#9cacb3",2);
      }
      box(ctx,center-49,137,98,26,shadow);
      box(ctx,center-41,141,82,15,rim);

    }
    if (main && surface === "timber") {
      const bottom = stage.id==="westport" ? y+164 : 678;
      for (const z of [x + 22, x + w * .28, x + w * .72, x + w - 22]) {
        poly(ctx, [[z - 10, y + 19], [z + 10, y + 19], [z + 7, bottom], [z - 12, bottom]], shadow, ink, 3);
        line(ctx, [[z - 9, y + 52], [z - 4, bottom-1]], fill, 2.5);
      }
      line(ctx, [[x + 24, y + 38], [x + w * .28, y + 142]], shadow, 12);
      line(ctx, [[x + w - 26, y + 38], [x + w * .72, y + 142]], shadow, 12);
    }
    if (surface==="grass" || surface==="snow") {
      const depth = height + (main ? 39 : 7);
      poly(ctx, [[x - 7, y + 2], [x + w + 7, y + 2], [x + w - 10, y + height - 3],
        [x + w * .84, y + depth], [x + w * .42, y + depth - 7], [x + w * .16, y + depth],
        [x + 9, y + height + 2]], surface==="grass" ? "#9a634b" : fill, ink, 3.5);
      if (main && surface==="grass") {
        for (let j=0;j<17;j++) {
          const px=x+48+j*51;
          line(ctx,[[px,y+32],[px+12,y+32],[px+20,y+40]],"#784a46",4);
        }
      }
      poly(ctx, [[x + 5, y + 12], [x + w - 6, y + 11], [x + w - 10, y + 21],
        [x + w * .6, y + 18], [x + w * .33, y + 24], [x + 9, y + 22]], shadow);
    } else {
      poly(ctx, [[x - 7, y + 2], [x + w + 7, y + 2], [x + w - 6, y + height], [x + 6, y + height]], fill, ink, 3.4);
      line(ctx, [[x + 8, y + height - 7], [x + w - 8, y + height - 7]], shadow, 4);
    }
    box(ctx, x - 4, y - 3, w + 8, 11, rim);
    line(ctx, [[x - 5, y + 7], [x + w + 5, y + 7]], ink, 2.6);
    line(ctx, [[x, y - 2], [x + w, y - 2]], "#ffffff88", 1.7);
    if (index===stage.ice) {
      box(ctx,x-3,y-2,w+6,10,"#65efff");
      box(ctx,x+6,y+9,w-12,9,"#308ce1");
      for (let j=0;j<9;j++) {
        const z=x+18+j*50;
        line(ctx,[[z,y+7],[z+11,y-2]],"#d7ffff",5);
        line(ctx,[[z+9,y+7],[z+20,y-2]],"#d7ffff",2);
      }
    }
    if (surface==="office") {
      for (let z=x+10;z<x+w-25;z+=38) box(ctx,z,y+10,29,5,"#73f7ff");

    }
    if (surface==="steel" && main) {
      for (let z=x+20;z<x+w-15;z+=29) {
        oval(ctx,z,y+29,8,8,"#93a4ad",shadow,2);
        oval(ctx,z,y+29,3,3,shadow,null);
      }
    }
    if (stage.id==="westport") pier(ctx,x,y,w,time);
    for (let px = x + 14; px < x + w - 14; px += main ? 34 : 23) {
      if (surface === "grass") {
        poly(ctx, [[px - 4, y + 2], [px, y - 8], [px + 2, y - 2], [px + 7, y - 6], [px + 8, y + 2]], rim);
        if (px%5===0) oval(ctx,px+2,y-7,4,4,"#ffe690","#fff7eb",2);
      } else if (surface === "snow") {
        if (index!==stage.ice) poly(ctx, [[px - 7, y + 4], [px + 7, y + 4], [px + 4, y + 13 + px % 5]], rim);
      } else if (surface === "steel") {
        poly(ctx, [[px, y + 9], [px + 10, y + 9], [px + 5, y + 17], [px - 5, y + 17]], rim);
      } else if (surface==="timber") {
        line(ctx, [[px, y-2], [px, y+6]], "#996344", 2);
        oval(ctx,px+4,y+13,2,2,shadow,null);
      }
    }
  }

  // Direction lights and water animate above the hand-painted PNGs.
  function paintDetails(ctx,stage,[x,y,w],index,time) {
    const main=index < (stage.bases || 1);
    const shadow=stage.deck[2];
    if (stage.id==="westport" && index===stage.spawnBase) reflection(ctx,x,y,w,time);
    if (!main && stage.surface==="steel") {
      const center=x+w/2;
      const pulse = Math.cos(time*Math.PI/5);
      for (let i=-1;i<2;i++) {
        const z = center+i*19, sign = Math.sign(pulse);
        line(ctx,[[z-sign*4,143],[z+sign*3,148],[z-sign*4,153]],shadow,3);
      }
    }
    if (stage.surface==="office" && !main) {
        const up = stage.motion[index].dy*Math.sin(time*2*Math.PI/7.5)>0 ? 1 : -1;
        for (const z of [x+23,x+w-23]) {
          box(ctx,z-13,y+6,26,23,shadow);
          line(ctx,[[z-8,y+16+up*5],[z,y+16-up*3],[z+8,y+16+up*5]],"#ffdd59",4);
        }
    }
  }

  function paintAmbient(ctx, stage, time) {
    const random = seeded(102831);
    if (stage.id === "rexburg") {
      for (let i = 0; i < 37; i++) {
        const x = (random() * 1200 + time * (12 + i % 9)) % 1200;
        const y = (random() * 675 + time * (19 + i % 14)) % 675;
        if (i % 6 === 0) star(ctx, x, y, 3.5, "#f4f7ffca");
        else oval(ctx, x, y, 1.3 + i % 3 * .39, 1.3, "#f5f8ffad", null);
      }
    } else if (stage.id === "westport") {
      for (let i = 0; i < 22; i++) {
        const x = (random() * 1200 + time * (13 + i % 10)) % 1200;
        const y = 331 + random() * 332 + Math.sin(time * 1.9 + i) * 3;
        line(ctx, [[x, y], [x + 25 + i % 5 * 4, y - 1]], "#d1e6df78", 1.6);
      }
    }
  }

  return { stages, platformsAt, groundY, trafficAt, drawTraffic, paintBackdrop, paintDeck, paintDetails, paintAmbient };
};
