"use strict";

// Width and height are stage pixels. See README.md for the editable atlas layout.
// Set damageIcon and stockIcon to use your own transparent PNGs.
window.FAMILY_FIGHTERS = (() => {
   const profiles = [
    { id: "brennan", name: "Brennan", width: 53, height: 76, accent: "#74424b", body: "#c65059", trim: "#f3c59a",
      description: "Killing Cows and Writing Code. Needs a break from both.",
      tagline: "Killing Cows and Writing Code", speed: 6.15, weight: 1.05, jump: 12.6, power: 1.03, item: "pulse" },
    { id: "wes", name: "Wes", width: 43, height: 50, accent: "#366273", body: "#4a95b6", trim: "#aff0e4",
      description: "Loves trains, sitting on his sister, and Learning new things!",
      tagline: "I am become train", speed: 9.05, weight: .81, jump: 13.85, power: .92, item: "train" },
    { id: "anna-mae", name: "Anna & Mae", width: 55, height: 74, accent: "#804c73", body: "#d381a9", trim: "#f7c1db",
      description: "Needs a nap, but loving wrangling these two rug rats.",
      tagline: "I guide others to a treasure I cannot possess", speed: 5.95, weight: 1, jump: 13.15, power: .97, item: "mae" },
    { id: "bryce", name: "Bryce", width: 80, height: 47, shape: "capsule", accent: "#33616a", body: "#4fb8b2", trim: "#ffb66e",
      description: "Really focused on cars of all sizes right now.",
      tagline: "No more granny shifting", speed: 7.15, weight: 1.23, jump: 11.55, power: 1.07 },
    { id: "blake", name: "Blake", width: 49, height: 75, accent: "#37586a", body: "#5cae9f", trim: "#d3efbe",
      description: "Family studies student so good he beat his brothers to marraige.",
      tagline: "Divorce? Never heard of her.", speed: 6.15, weight: .98, jump: 12.65, power: .98, item: "card" },
    { id: "hailey", name: "Hailey", width: 49, height: 66, accent: "#54517f", body: "#a290d9", trim: "#ddd4ff",
      description: "Studying to be a teacher and putting up with blake's antics.",
      tagline: "I'm gonna teach you a lesson", speed: 6.45, weight: .96, jump: 12.95, power: .98, item: "chalk" },
    { id: "mom", name: "Mom", width: 43, height: 50, accent: "#82264e", body: "#d33670", trim: "#ff93c2",
      description: "Missing her Grandbabies and not missing working on the cabin.",
      tagline: "I'm gonna knock your block off!", speed: 6.35, weight: 1.06, jump: 13.65, power: .99, item: "yarn" },
    { id: "dad", name: "Dad", width: 48, height: 77, accent: "#715735", body: "#304664", trim: "#a5c5d9",
      description: "Snow birds to escape his projects, but is addicted to making new projects anyway.",
      tagline: "Temu special Order!", speed: 5.45, weight: 1.2, jump: 11.95, power: 1.13 },
    { id: "magnus", name: "Magnus", width: 56, height: 35, shape: "capsule", accent: "#4b6380", body: "#fff1d6", trim: "#99d9f3",
      description: "Little white dog with crusty eyes.",
      tagline: "What a good boy am I", speed: 7.5, weight: .75, jump: 13.3, power: .84 },
    { id: "brant", name: "Brant", width: 51, height: 75, accent: "#127758", body: "#191d2a", trim: "#56ffb4",
      description: "Vibe coding and studying software. Schrodigers engaged, at any time he is both engaged and not.",
      tagline: "Chat, deal with this guy. Make no mistakes.", speed: 6.35, weight: 1.03, jump: 12.8, power: 1 },
    { id: "jake", name: "Jake", width: 55, height: 81, accent: "#3e5481", body: "#7081b8", trim: "#faf3e5",
      description: "Cooking in the corporate walmart world.",
      tagline: "Corporate chef", speed: 5.55, weight: 1.14, jump: 12.8, power: 1.1, item: "pan" },
    { id: "cami", name: "Cami", width: 49, height: 80, accent: "#665875", body: "#e18a88", trim: "#a4dfbb",
      description: "Crafting and creating for her crazy kids.",
      tagline: "You're done!", speed: 6.15, weight: .97, jump: 13, power: .99, item: "glue" },
    { id: "ava", name: "Ava", width: 46, height: 42, accent: "#743e61", body: "#f27796", trim: "#ffe68c",
      description: "growing up and getting into a lot of trouble!",
      tagline: "Da!", speed: 4.55, weight: 1.32, jump: 11.9, power: 1.19 },
    { id: "zia", name: "Zia", width: 44, height: 56, accent: "#4c488a", body: "#a28af3", trim: "#d7ff9a",
      description: "K-pop demon hunter in the making! Loves being silly!",
      tagline: "K-pop power!", speed: 7.2, weight: .84, jump: 13.9, power: .98 }
  ];

  // Order matches FamilyStudio/combat_rig.gd. Selection uses the live GIFs.
  const combatRows = [
    ["idle",7], ["jab",13], ["follow",13], ["run",16],
    ["jump",9], ["attack",13], ["special",13], ["hurt",14],
    ["shield",8], ["charge",11], ["recover",13], ["dash",16],
    ...["side","down","upper","sweep","running","forwardSmash","upSmash","downSmash",
      "bair","dair","fair","grab"].map(key => [key,13])
  ];
  return profiles.map(profile => {
    const rows = profile.id === "bryce" ? [...combatRows,["driftFinish",26]] : combatRows;
    const runFps = {wes:21,mom:19,ava:13,dad:14,magnus:19,bryce:18,zia:18};
    const strips = rows.map(([state, fps], row) => [state, {
      src: "sprites/" + profile.id + ".png", frameWidth: 128, frameHeight: 128, frames: 6,
      loop:["idle","run","jump","shield","charge","dash"].includes(state),
      row, fps:state==="run" ? runFps[profile.id] ?? fps : fps, drawWidth: 128, drawHeight: 128, anchorY: 108,
      referenceWidth: profile.width, referenceHeight: profile.height
    }]);
    profile.moveSprites = {
      tilt:"attack", neutral:"special", uair:"upper", nair:"fair",
      throwF:"attack", throwB:"bair", throwU:"upper", throwD:"sweep"
    };
    if (profile.id==="bryce") strips[19][1].fps=26;
    const away = profile.id === "anna-mae"
      ? strips.map(([state, spec]) => ["away-" + state, { ...spec, row: spec.row + combatRows.length }])
      : [];
    const stock = "sprites/stocks/" + profile.id + ".png";
    const menu = window.FAMILY_MENU?.includes(profile.id) ? {
      src:"sprites/menu/"+profile.id+".png",frameWidth:320,frameHeight:448,frames:6,fps:6
    } : null;
    return { shape: "box", damageIcon:stock, stockIcon:stock, ...profile, menu, tile: menu ? "sprites/menu/tiles/" + profile.id + ".png" : null, kit: window.RumbleKits[profile.id], sprites: Object.fromEntries([...strips, ...away]) };
  });
})();
