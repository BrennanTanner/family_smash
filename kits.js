"use strict";

// All times are 60 Hz simulation frames. Angles point up from the facing direction.
// The hitbox spans back..reach horizontally, with y/top measured from the feet.
window.RumbleKits = (() => {
  const strike = (name, start, end, time, damage, base, growth, angle, reach, y, top, fx, extra = {}) =>
    ({ name, start, end, time, damage, base, growth, angle, reach, y, top, fx, back:-6, ...extra });
  const common = {
    jab: strike("Jab",3,5,13,4,3.6,.038,20,41,-31,17,"thrust"),
    follow: strike("One-two",4,7,17,6,5.2,.065,46,51,-32,21,"kick",{step:4}),
    tilt: strike("Forward tilt",6,10,23,8,6,.073,33,59,-30,21,"kick"),
    upper: strike("Up tilt",5,10,22,7,6.6,.067,81,36,-59,34,"slash",{back:-30}),
    sweep: strike("Down tilt",5,9,20,6,5.1,.06,67,54,-10,12,"thrust"),
    running: strike("Dash attack",5,13,28,9,7,.077,48,48,-28,20,"rush",{step:8.3}),
    forwardSmash: strike("Forward smash",11,15,39,16,9,.137,34,75,-32,27,"blast",{step:3,smash:true}),
    upSmash: strike("Up smash",9,15,36,14,10,.148,83,41,-67,40,"pillar",{back:-35,smash:true}),
    downSmash: strike("Down smash",8,15,37,13,8,.126,27,64,-12,19,"shock",{back:-64,smash:true}),
    nair: strike("Neutral air",4,15,24,8,5.8,.079,51,43,-32,33,"wind",{back:-43,land:9}),
    fair: strike("Forward air",7,12,28,11,7.6,.095,35,62,-30,24,"kick",{land:13}),
    bair: strike("Back air",5,10,26,12,8,.106,29,-3,-34,22,"rush",{back:-59,land:12}),
    uair: strike("Up air",5,11,23,8,6,.084,78,37,-65,27,"slash",{back:-30,land:10}),
    dair: strike("Down air",8,15,32,11,8,.096,-69,33,3,25,"kick",{back:-26,land:16}),
    grab: strike("Grab",6,8,28,0,0,0,0,36,-31,23,"throwit",{back:4}),
    throwF: strike("Forward throw",1,1,16,8,7.6,.084,32,0,0,0,"throwit",{throw:true}),
    throwB: strike("Back throw",1,1,19,10,8,.10,40,0,0,0,"throwit",{throw:true}),
    throwU: strike("Up throw",1,1,17,7,8,.073,86,0,0,0,"throwit",{throw:true}),
    throwD: strike("Down throw",1,1,15,6,6,.05,63,0,0,0,"shock",{throw:true})
  };
  const shot = (name,fx,item,speed,damage,start,extra={}) =>
    strike(name,start,start,start+19,damage,5.4,.072,33,0,-32,0,fx,
      {shot:true,item,speed,life:65,radius:10,...extra});
  const rush = (name,fx,step,damage,start,extra={}) =>
    strike(name,start,start+10,start+24,damage,7.1,.098,36,47,-30,24,fx,{step,...extra});
  const ring = (name,fx,reach,damage,start,extra={}) =>
    strike(name,start,start+5,start+22,damage,6.8,.092,57,reach,-23,34,fx,{back:-reach,...extra});
  const rise = (route,name,fx,boost,steer,extra={}) =>
    strike(name,2,15,32,8,6.6,.082,77,40,-56,36,fx,{back:-36,route,boost,steer,...extra});
  const guard = (name,fx,kind,damage,extra={}) =>
    ring(name,fx,77,damage,4,{end:18,time:37,guard:kind,...extra});
  const slam = (name,fx,reach,damage,start,extra={}) =>
    ring(name,fx,reach,damage,start,{dive:true,y:-10,top:26,base:8,growth:.115,time:start+30,...extra});

  // The four entries per kit are neutral, side, up, down. Attack overrides below
  // modify individual normals after applying each fighter's timing and range.
  const kits = {};
  function kit(id, style, physics, skills, changes, tips) {
    const [gravity,airSpeed,airAccel,traction,airJumps,squat,tempo,range] = physics;
    const moves = {};
    for (const [key, base] of Object.entries(common)) {
      const m = {...base};
      if (!base.throw) {
        for (const field of ["start","end","time","land"]) if (m[field]) m[field] = Math.round(m[field]*tempo);
        m.reach = Math.round(m.reach*range);
        m.back = Math.round(m.back*range);
      }
      moves[key] = Object.assign(m,changes[key]);
    }
    ["neutral","side","recover","down"].forEach((key,i) => {
      moves[key] = {...skills[i], special:true, hint:tips[i]};
    });
    for (const [key,m] of Object.entries(moves)) m.key = key;
    kits[id] = {style,gravity,airSpeed,airAccel,traction,airJumps,squat,moves};
  }

  kit("brennan","Beef Tech", [.64,5.65,.105,.28,1,4,1,1.12], [
    shot("Gamepad Blaster","shot","pulse",17,6,5,{life:42,radius:8,time:20,angle:20}),
    shot("Steak Toss","ice","beef",11.5,14,8,{vy:-3.5,gravity:.24,life:43,radius:17,angle:34,base:7.1,growth:.098,time:35,armor:6}),
    rise("reboot","Server Reboot","thunder",16,6.1,{pulse:6}),
    shot("Cold Storage","ice","beef",3.4,11,12,{vy:-3,gravity:.48,trap:true,life:165,radius:17,angle:78,slow:54})
  ],{
    tilt:{name:"Controller swipe",tip:1.3,fx:"ice"},fair:{tip:1.28,reach:78,fx:"ice"},
    forwardSmash:{name:"System crash",damage:18,tip:1.34,fx:"thunder",reach:87},
    downSmash:{name:"Factory reset",fx:"slash2",angle:40},uair:{pulse:4,end:13}
  },["Fire a quick shot from the controller.","Hurl a frozen steak in a shallow arc.","Two boosts. Steer again for the second launch.","Drop a frozen cut that slows and launches."]);

  kit("wes","Toddler Tornado", [.72,7.65,.225,.56,1,3,.78,.92], [
    shot("Toy Train","steam","train",10.5,7,4,{roll:true,radius:16,pierce:true,life:68,angle:55,time:20}),
    rush("Express Line","rush",16,10,3,{pulse:5,angle:30,end:11,time:24}),
    rise("rail","Steam Stack","steam",17.5,8,{back:-45,reach:45}),
    shot("Switch Track","smoke","train",5,10,9,{vy:-5.4,gravity:.39,radius:16,bounces:2,life:77,angle:66})
  ],{
    running:{name:"All aboard",step:11,pulse:5},upper:{step:3,angle:87},
    forwardSmash:{name:"Full steam",step:7,reach:57,fx:"steam"},
    nair:{pulse:4,end:14},dair:{bounce:10,angle:-82},downSmash:{fx:"smoke",angle:21}
  },["Send a low train through a crowd.","A quick two-stage rush.","Hold a direction to ride a diagonal steam rail.","Lob a train that skips twice."]);
  kits.wes.dashBurst=1.23;
  kits.wes.dashFrames=5;

  kit("anna-mae","Sleepy Beauty", [.53,6.3,.145,.31,1,4,.87,1.15], [
    shot("Mae Toss","charm","mae",10,12,6,{vy:-4.4,gravity:.48,bounces:2,returnAt:50,life:116,radius:13,angle:42,growth:.093}),
    rush("Stroller Glide","petal",10.5,12,4,{hop:4,angle:43,reach:58}),
    rise("parasol","Blanket Lift","petal",16.6,6.5,{float:52,time:53}),
    guard("Nap Time","charm","reflect",0,{heal:4})
  ],{
    forwardSmash:{name:"Bedtime",reach:88,damage:18,step:6,growth:.153,angle:29},tilt:{damage:10,reach:74},dair:{damage:13,angle:-78},running:{damage:11,step:10},nair:{name:"Lullaby",fx:"petal",pulse:5,end:17},fair:{name:"Diaper bag",damage:14,start:7,angle:26},
    upSmash:{name:"Toss Up",pulse:5,fx:"charm"},downSmash:{pulse:4,end:17,fx:"petal"},
    bair:{step:-3},throwU:{angle:89,base:9}
  },["Mae bounces twice or returns on hit.","Glide over low attacks.","Glide at the top. Hold Down to drop.","Send shots back and heal on reflect."]);

  kit("bryce","Subaru Psycho", [.78,5.8,.067,.12,1,6,1.19,1.04], [
    rush("Bumper Rush","smoke",15,13,7,{armor:10,angle:22}),
    rush("Turbo Boost","fire",18,11,4,{hop:4.5,time:34,end:14}),
    rise("ramp","Ramp Jump","fire2",21,8.1,{reach:54}),
    slam("Parking Brake","crack",74,15,8,{armor:7,angle:33})
  ],{
    running:{name:"Fender bender",step:13,damage:13,time:35},jab:{reach:49},
    forwardSmash:{name:"Crash test",armor:7,step:8,damage:17,fx:"boom"},
    downSmash:{name:"360 Drift",pulse:5,end:20,fx:"smoke"},upSmash:{name:"Sunroof",reach:54,back:-54},
    bair:{name:"Reverse",step:-7,damage:14},dair:{angle:-80,damage:14,land:21}
  },["Power through light hits.","Leap ahead at full throttle.","Build speed sideways on the rising ramp.","Drop hard and stop on impact."]);

  kit("blake","Studying Marriage", [.60,5.45,.113,.3,1,4,.99,1], [
    shot("Conversation Card","throwit","card",9.6,9,5,{slow:55,radius:13,angle:69}),
    rush("Meet Halfway","light",7.8,9,5,{reach:72,pull:true,time:23}),
    rise("guide","Breakthrough","buff",19.2,6.8,{armor:7}),
    guard("Active Listening","counter","counter",13,{growth:.126})
  ],{
    grab:{name:"Group session",reach:58,start:5},throwD:{base:7.6,angle:82,time:11},
    throwB:{damage:12,growth:.123},tilt:{name:"Open palm",reach:68,damage:10,angle:49},fair:{reach:75,damage:13},upSmash:{name:"New perspective",start:8,fx:"light"},
    forwardSmash:{name:"Tough love",growth:.145,fx:"charm",reach:85,step:6,angle:32,damage:17},bair:{angle:18}
  },["A card slows the target.","Pull nearby rivals in for a grab.","Armor through a hit and curve toward the nearest ledge.","Catch one strike and answer it."]);

  kit("hailey","Studying Teaching", [.57,5.8,.114,.27,1,4,.96,1.04], [
    shot("Chalk Toss","shot","chalk",16,7,4,{life:37,time:17,radius:9}),
    shot("Pop Quiz","volley","chalk",12,8,7,{spread:3,life:38,radius:10,angle:45,time:31}),
    rise("bell","Recess Bell","light",14.5,6.7,{pulse:6,damage:10,end:21}),
    shot("Detention","seal","book",4,13,11,{gravity:.6,vy:-2,trap:true,life:207,angle:80,radius:19})
  ],{
    tilt:{name:"Yardstick",damage:10,reach:80,tip:1.32,fx:"thrust"},sweep:{reach:73,damage:8},jab:{reach:51},fair:{reach:75,damage:13},
    forwardSmash:{name:"Final exam",damage:17,start:9,reach:92,tip:1.27,fx:"bigslash"},
    uair:{name:"Hand raised",reach:25,back:-20,y:-82},dair:{angle:-52,pulse:5},running:{angle:76}
  },["Fast, straight chalk shot.","Cover three angles at once.","Ride two extra bell chimes upward.","Leave a book trap on a platform."]);

  kit("mom","Crochet Specialist", [.53,6.1,.17,.36,2,3,.87,.81], [
    shot("Yarn Ball","charm","yarn",8.4,6,5,{roll:true,radius:15,life:56,slow:62,angle:52}),
    shot("Hook and Pull","thrust","hook",13,7,6,{pull:true,life:14,radius:9,time:32}),
    rise("tether","Chain Stitch","wind2",16.2,6.1,{pulse:5,reach:36}),
    slam("Yarn Bomb","shock",63,13,6,{bounce:11,slow:36})
  ],{
    jab:{name:"Hook jab",start:2,time:9},follow:{name:"Double stitch",step:6,fx:"slash"},
    tilt:{name:"Slip stitch",reach:51,pull:true,fx:"thrust"},grab:{name:"Snag",reach:44},
    nair:{name:"Spin cycle",end:17,pulse:4,fx:"wind2"},
    forwardSmash:{name:"Double hook",reach:59,tip:1.22,fx:"slash2"},
    upSmash:{name:"Loop stitch",step:4,angle:90,fx:"wind2"},downSmash:{name:"Tangled",angle:67,slow:46},
    dair:{bounce:10,end:12,damage:9,land:18},fair:{angle:-42,damage:12}
  },["Roll a slowing ball of yarn along the floor.","Snag a rival and pull them into reach.","Hook the nearest ledge and reel yourself up.","Bounce off a hit and tangle nearby rivals."]);

  kit("dad","Arizona Nomad", [.71,4.6,.086,.35,1,6,1.21,1.19], [
    slam("Cane Drop","crack2",94,16,12,{armor:10}),
    rush("Quick Draw","bigslash",9.6,11,8,{reach:77,tip:1.22,angle:21,end:14,time:33}),
    rise("vault","Rising Blade","slash2",21,6.3,{damage:12,armor:8}),
    ring("Sheath Sweep","shock",89,14,14,{angle:84,armor:10,growth:.123})
  ],{
    jab:{name:"Cane tap",step:2},tilt:{name:"Sword point",tip:1.32,fx:"thrust"},
    forwardSmash:{name:"Hidden blade",start:16,end:20,damage:19,armor:9,fx:"bigslash"},
    downSmash:{name:"Demolition",reach:93,back:-93,fx:"crack"},fair:{angle:-54,damage:15,fx:"rock"},
    dair:{damage:14,angle:-88},throwF:{damage:12,base:10}
  },["Plant the cane for a wide shockwave.","Lunge with the sword. The tip hits harder.","Vault straight up, then lunge toward the stick.","Armor up, then launch both sides."]);

  kit("magnus","Miscreant of Misery", [.61,7.05,.186,.37,2,3,.8,.85], [
    shot("Long Shot","shot","rifle",0,16,14,{time:50,radius:3,base:6.9,growth:.087,angle:25,aimFrames:150}),
    rush("Fang Pounce","rush",11,12,5,{hop:5.8,bounce:9,bite:true}),
    rise("bound","Couch Hop","dust",16,8,{hop:0,angle:55}),
    shot("Fetch Grenade","throwit","grenade",6.4,17,9,{vy:-6.6,gravity:.48,bounces:2,fuse:62,life:66,blast:81,radius:14,angle:62,base:8.3,growth:.115,time:39})
  ],{
    jab:{name:"Bite",time:9,damage:5,bite:true},follow:{name:"Double scratch",pulse:3,end:7,fx:"slash2",claw:true},
    tilt:{name:"Scratch",reach:56,fx:"slash",claw:true},upper:{name:"Raking claws",fx:"slash",claw:true},
    sweep:{name:"Low bite",bite:true},running:{name:"Ankle biter",step:12,angle:72,bite:true},
    forwardSmash:{name:"Chomp",step:8,damage:17,reach:76,fx:"rush",bite:true},upSmash:{name:"Wild claws",y:-85,top:50,step:3,claw:true,fx:"slash2"},
    nair:{name:"Tailspin",pulse:4,end:14},fair:{name:"Air bite",damage:13,bite:true},bair:{step:-6},
    dair:{name:"Claw dive",damage:12,angle:-62,bounce:9,claw:true,fx:"slash"}
  },["Hold Special, aim with movement, release to fire.","Leap in, bite and bounce off a hit.","Spring upward, then pounce sideways.","Toss a bouncing grenade with a short fuse."]);

  kit("brant","Vibe Hacker", [.65,5.96,.128,.31,1,4,.96,1.03], [
    shot("Lag Spike","shot","code",14,8,6,{life:39,radius:11,slow:50,angle:24,time:26}),
    rush("Phase Shift","rush",13,12,5,{phase:4,angle:50,reach:51,time:31}),
    rise("upload","Upload","pillar",17,6,{damage:11,angle:74,phase:5,start:1}),
    guard("Rollback","counter","counter",13,{step:6,angle:29,start:2,end:12,time:29})
  ],{
    jab:{time:10},follow:{name:"Pop-up",angle:79,time:13,base:6.4},
    upper:{pulse:4,end:10},running:{angle:75},nair:{time:19,land:6},
    forwardSmash:{name:"Force Quit",start:9,step:6,fx:"kick",reach:86,damage:18},upSmash:{name:"Stack Overflow",angle:89,base:11.8},
    throwD:{time:10,angle:84}
  },["Fire code that slows a rival.","Phase past a hit and rush forward.","Phase upward in a fast diagonal blink.","Counter a strike with a short timing window."]);

  kit("jake","Corporate Cooker", [.56,5.6,.12,.26,1,4,1.02,1.1], [
    shot("Pan Shot","fire","pan",9.7,12,6,{chargeable:true,growth:.109,base:7,radius:16}),
    shot("Flambé","fire2","flame",8.4,11,9,{vy:-5,gravity:.38,bounces:2,life:66,angle:51}),
    rise("pressure","Pressure Cooker","steam",18.2,6.7,{pulse:5,reach:47,back:-47}),
    shot("Lunch Rush","boom","pot",2.2,13,10,{vy:-3.5,gravity:.5,trap:true,fuse:65,radius:16,blast:83})
  ],{
    tilt:{name:"Pan handle",reach:74,damage:11,fx:"fire",angle:22},sweep:{angle:79,reach:61},
    forwardSmash:{name:"Well done",fx:"fire2",reach:87,damage:18},
    upSmash:{name:"Order up",fx:"steam",pulse:4,end:20},bair:{damage:15,fx:"fire"},
    fair:{pulse:5,end:17,fx:"fire",reach:72}
  },["Hold to charge a larger, faster pan.","Lob a bouncing flame.","Hold Special to keep the steam jet firing.","A pot explodes after a short delay."]);

  kit("cami","Master Crafter", [.59,5.8,.129,.3,1,4,.98,.98], [
    shot("Glue Blob","water","glue",13,10,5,{vy:-1.4,gravity:.085,radius:13,slow:78}),
    shot("Paint Flick","water","paint",13,6,6,{spread:true,vy:-1,gravity:.095,life:27,radius:11,angle:38}),
    rise("spring","Glue Spring","water",16,6.5,{pulse:8,end:19}),
    shot("Sticky Spot","seal","glue",2,8,8,{gravity:.51,trap:true,life:240,radius:20,slow:116,angle:76})
  ],{
    jab:{name:"Brush dab",fx:"water"},follow:{name:"Double coat",fx:"slash"},
    grab:{reach:51},tilt:{name:"Brush stroke",reach:69,tip:1.25,fx:"slash"},
    forwardSmash:{name:"Broad stroke",start:9,tip:1.36,fx:"bigslash",reach:84,damage:17},downSmash:{name:"Glue puddle",slow:58,fx:"water"},
    fair:{name:"Paint swipe",reach:76,damage:13,tip:1.28,fx:"slash"},dair:{slow:49},throwD:{slow:65}
  },["Glue slows movement on contact.","Flick three drops of paint in a fan.","Bounce off a second glue pad in midair.","Stick a slowing trap to the floor."]);

  kit("ava","The Destroyer", [.72,4.65,.097,.32,1,5,1.22,1.05], [
    strike("Eclipse Fist",25,30,62,22,10,.143,32,92,-34,31,"blast",{chargeable:true,step:5,armor:7}),
    rush("Battering Ram","rush",9.6,14,12,{reach:55,armor:5,time:48,angle:29}),
    rise("uppercut","Skybreaker","thunder",21,6.5,{damage:14,angle:77,back:-20,reach:45,start:3,end:16,time:35}),
    slam("Canvas Crusher","crack2",76,16,13,{angle:64,base:8.6,growth:.13,time:49})
  ],{
    jab:{name:"Lead jab",start:3,end:5,time:13,damage:5,fx:"thrust"},
    follow:{name:"Right hook",damage:9,fx:"rush",step:5,angle:48},
    tilt:{name:"Push kick",kick:true,damage:11,fx:"kick",reach:61,angle:24},
    upper:{name:"Chin check",damage:10,fx:"thrust",back:-13,reach:40},
    sweep:{name:"Ankle clip",kick:true,angle:76,damage:8,fx:"kick"},
    running:{name:"Liver shot",step:8,damage:11,fx:"rush"},
    forwardSmash:{name:"Haymaker",damage:19,fx:"blast",time:52,start:16,end:20,armor:6,step:5},
    upSmash:{name:"Prizefighter",damage:17,y:-83,top:42,reach:42,back:-19,fx:"thrust"},
    downSmash:{name:"Spinning heel",kick:true,fx:"wind",damage:14,reach:65,back:-65},
    dair:{name:"Stomp",kick:true,angle:-86,damage:15,land:19,fx:"kick"},
    fair:{name:"Flying knee",kick:true,angle:29,fx:"kick",damage:13,tip:1.36},
    nair:{name:"Jump kick",kick:true,fx:"kick"},bair:{name:"Mule kick",kick:true,fx:"kick",damage:13},
    uair:{name:"Sky hook",fx:"rush"}
  },["Hold to charge an enormous armored cross.","Burst forward with a body blow.","Lunge diagonally, then drive the uppercut straight up.","Drop both fists and send shockwaves along the floor."]);

  kit("zia","Pink Fury", [.63,6.86,.155,.25,1,3,.91,1.21], [
    shot("Prism Arc","slash2","prism",14,11,6,{life:29,radius:15,pierce:true,angle:48}),
    rush("Stage Dive","bigslash",15,12,4,{reach:78,end:10,time:27,tip:1.39,angle:28}),
    rise("encore","High Note","slash",16,7.4,{reach:56,pulse:6,end:18}),
    guard("Encore","guard2","reflect",0,{end:15,time:26})
  ],{
    jab:{fx:"slash"},tilt:{name:"Verse",damage:10,tip:1.36,fx:"slash"},upper:{fx:"slash2",back:-44},
    forwardSmash:{name:"Finale",growth:.146,tip:1.42,fx:"bigslash",damage:17,start:9},
    downSmash:{name:"Record spin",pulse:5,end:15,fx:"slash2"},upSmash:{tip:1.27,fx:"thrust"},
    fair:{damage:13,tip:1.36,angle:28,fx:"slash"},bair:{tip:1.31,fx:"slash"},nair:{fx:"slash2",pulse:5},
    dair:{tip:1.4,fx:"thrust",damage:13,angle:-70}
  },["Send a crystal wave through a line of rivals.","Space the last part of the blade.","Reverse direction for a second rising slash.","Reflect shots back at extra speed."]);
  // The charge arc, rising strike, recovery and debris are independent of hit data.
  const themes = {
    brennan:  ["#80f5ff","ice","thunder","beef"],
    wes:      ["#ffcf43","rush","steam","train"],
    "anna-mae":["#ff9fde","charm","petal","heart"],
    bryce:    ["#ff973f","smoke","fire2","tire"],
    blake:    ["#74fdd6","buff","light","card"],
    hailey:   ["#ffeb74","volley","buff","chalk"],
    mom:      ["#ff65af","wind2","charm","yarn"],
    dad:      ["#ffeac4","slash2","bigslash","steel"],
    magnus:   ["#ffac62","crack","dust","paw"],
    brant:    ["#47ff94","warp","warp","bits"],
    jake:     ["#ff7138","fire","steam","pan"],
    cami:     ["#27ffdf","water","water","paint"],
    ava:      ["#cb76ff","thrust","thunder","fist"],
    zia:      ["#df67ff","bigslash","slash","prism"]
  };
  for (const [id,[color,rising,recovery,motif]] of Object.entries(themes)) {
    const kit=kits[id];
    kit.theme={color,motif};
    kit.moves.upSmash.fx=rising;
    kit.moves.recover.fx=recovery;
    kit.moves.upper.fx=rising;
  }
  return kits;
})();
