"use strict";

window.RumbleAudio = (() => {
  const foley = window.RumbleFoley;
  const cache = new Map(), last = new Map(), variants = new Map();
  const playing = new Set();
  let output, level=1;

  // Clip choices, gain, minimum interval in seconds, playback rate.
  const cues = {
    hover:["sci_fi_hover",.42,.065], preview:["sci_fi_hover_high",.34,.08],
    tap:["sci_fi_select",.43], select:["sci_fi_confirm",.56], back:["sci_fi_cancel",.28],
    pickup:["chips_gather",.38], place:["chips_place_1 chips_place_2 chips_place_3",.53],
    slot:["slide_and_click",.38], ready:["sci_fi_select_big",.36], stage:["synth_confirmation",.34],
    pause:["toggle_off",.46], resume:["toggle_on",.46], applause:["applause",.24],
    count:["synth_warning",.36,.2,1.25], go:["brass_chime_quick",.43], finish:["metal-plate-hit",.47],
    second:["clock_tick_only",.36], charge:["power_up",.26,.16,1.15],
    spawn:["psx-twinkle",.29], ko:["fall_quick",.46],
    horn:["synth_warning",.57,.14,.78], traffic:["driveby",.53,.4,1.3],
    jump:["jump_short",.21,.07,1.15], airJump:["air_burst",.24,.08,1.3],
    dodge:["sweep_quick_1 swipe",.27,.065], grab:["push_fabric",.41],
    throwit:["throw",.34], counter:["sword_clash_2",.48], guard2:["glass_ping_small",.45],
    block:["metal_blunt_tap wood_small_hollow",.42], break:["glass-break",.5],
    punch:["punch_2 punch_3",.66,.05], boot:["kick",.68,.05],
    haymaker:["wallop impact_heavy_dull",.84,.06,.86],
    hit:["smack punch_2 punch_3 smack kick",.59,.046],
    impact:["slam wallop smack",.74,.055],
    drift:["drift",.52,.23], rev:["rev boost",.44,.19],
    magic:["spell curse",.49,.12], paw:["growl",.43,.16], dogFall:["whimper",.47,.35],
    crash:["metal_clang",.65], boom2:["explosion_large",.46],
    swing:["swish whoosh_1 whoosh_2 swipe",.31,.055], smash:["air_burst swish",.44,.08,.8],
    blade:["bladeArc saber swish",.48], clang:["sword_clash sword_clash_2",.5],
    thump:["impact_heavy_dull impact_heavy_dull_2",.56],
    ice:["ice_in_water",.27,.21], splash:["water_splashing",.48,.3], skid:["concrete_scrape",.21,.19,1.45],
    lift:["hydraulic_down",.16,.75], pier:["wood_creak_1",.16,.9],
    tickWood:["wood_on_wood",.27], tickGrass:["land_in_grass",.3], tickRock:["land_in_sand",.28],
    tickSteel:["metal_blunt_tap",.28], tickOffice:["impact_heavy_dull",.25],
    tickSnow:["snow1 snow2 snow3",.38]
  };
  const ground = {
    arizona:["gravel","tickRock"], cabin:["wood","tickWood"], arkansas:["grass","tickGrass"],
    headquarters:["vinyl","tickOffice"], westport:["wood","tickWood"],
    plant:["concrete","tickSteel"], rexburg:["snow","tickSnow"]
  };
  for (const [surface] of Object.values(ground)) {
    cues[surface]=[surface+"1 "+surface+"2 "+surface+"3",.135,.105];
  }

  // Specials in neutral, side, recovery, down order.
  const specials = {
    brennan:["slide_and_click explosion_quick","impact_heavy_dull","electricity","ice_in_water"],
    wes:["metal_blunt_tap","whoosh_2","hydraulic_up","metal_clang"],
    "anna-mae":["heart_collect","push_fabric","wind-gust","music_box_chime_quick"],
    bryce:["engine","launch","turbo","skrrt"],
    blake:["card_draw_1 card_draw_2","card_fan","psx-twinkle","glass_ping_small"],
    hailey:["pencil_scribble","page_turn","jingle_bells_1","book_close"],
    mom:["push_fabric grass_shuffle","elastic_twang","wind-gust","tennis_ball_bounce"],
    dad:["wood_on_wood brick_on_brick","sword_unsheath","sword_slice drill_whizz","metal_blunt_tap bricks_drop"],
    magnus:["explosion_quick","growl","howl","throw"],
    brant:["impact_heavy_dull","kick","air_burst","swipe"],
    jake:["pan-hit","sizzle fire_lighting","water_splashing","metal_clang"],
    cami:["plop_quick","splash_quick","plop_quick","paste"],
    ava:["air_burst","whoosh_2","sweep_quick_1","wallop"],
    zia:["prismArc","bladeArc","saber","sword_clash"]
  };
  const picks={
    brennan:"pickBren",wes:"pickWes","anna-mae":"pickAnna",bryce:"pickBryce",
    blake:"pickBlake",hailey:"pickHailey",mom:"pickMom",dad:"steel",
    magnus:"bark",brant:"pickBrant",jake:"pickJake",cami:"pickCami",ava:"pickAva",zia:"prismArc"
  };
  for (const [id,key] of Object.entries(picks)) cues["pick."+id]=[key,.6,.09];
  for (const [id,clips] of Object.entries(specials)) {
    ["neutral","side","recover","down"].forEach((key,i) => {
      cues[id+"."+key]=[clips[i],.42,.09];
    });
  }

  function clip(ctx,key) {
    if (cache.has(key)) return cache.get(key);
    const raw = atob(foley.clips[key]);
    const buffer = ctx.createBuffer(1,raw.length/2,foley.rate);
    const channel = buffer.getChannelData(0);
    for (let i=0; i<channel.length; i++) {
      const n = raw.charCodeAt(2*i) | (raw.charCodeAt(2*i+1)<<8);
      channel[i] = (n>=32768 ? n-65536 : n)/32768;
    }
    cache.set(key,buffer);
    return buffer;
  }

  function play(ctx,name,options={}) {
    if (!ctx || !level || document.hidden) return;
    const [choices,volume,limit=.05,rate=1] = cues[name] || [name,.25];
    const now=ctx.currentTime;
    if (now-(last.get(name) ?? -10)<limit) return;
    const list=choices.split(" ");
    const index=variants.get(name) || 0;
    const key=list[index];
    if (!Object.hasOwn(foley.clips,key)) return;
    variants.set(name,(index+1)%list.length);
    last.set(name,now);
    if (!output) {
      output=ctx.createDynamicsCompressor();
      output.threshold.value=-13;
      output.ratio.value=5;
      output.connect(ctx.destination);
    }
    const src=ctx.createBufferSource();
    const gain=ctx.createGain();
    gain.gain.value=level*volume*(options.gain ?? 1);
    src.buffer=clip(ctx,key);
    src.playbackRate.value=rate;
    src.connect(gain);
    if (ctx.createStereoPanner && Number.isFinite(options.x)) {
      const pan=ctx.createStereoPanner();
      pan.pan.value=Math.max(-.7,Math.min(.7,(options.x-600)/900));
      if (name==="traffic") pan.pan.linearRampToValueAtTime(-pan.pan.value,now+.7);
      gain.connect(pan).connect(output);
    } else gain.connect(output);
    src.onended=()=>playing.delete(src);
    if (playing.size>=20) {
      const oldest=playing.values().next().value;
      oldest.stop();
      playing.delete(oldest);
    }
    playing.add(src);
    src.start();
  }

  function stop() {
    for (const src of playing) src.stop();
    playing.clear();
    last.clear();
  }
  function event(ctx,name,options={}) {
    const {stage,move,id}=options;
    if (move) {
      if (move.special) name=id+"."+move.key;
      else if (move.key==="grab") name="swipe";
      else if (id==="bryce") name=move.key==="downSmash" ? "drift" : "rev";
      else if (id==="ava") name=move.kick ? "dodge" : move.smash ? "smash" : "swing";
      else if (move.bite) name="paw";
      else if (id==="brennan") name=move.smash ? "impact" : "thump";
      else if (move.claw || id==="zia" || id==="dad") name="blade";
      else name=move.smash ? "smash" : "swing";
    }
    if (name==="step" || name==="land") name=ground[stage][name==="step"?0:1];
    play(ctx,name,options);
  }

  return {play:event,stop,setLevel(value) {level=value; if (!value) stop();}};
})();
