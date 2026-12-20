"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const art = window.RumbleArt;
  const roster = window.FAMILY_FIGHTERS;
  const modes = { solo: "Solo Brawl", versus: "Local Versus", training: "Training" };
  const menuDetails = {
    solo: [modes.solo, "Fight up to three CPUs or watch them battle."],
    versus: [modes.versus, "Two to four fighters. Mix players and CPUs."],
    training: [modes.training, "Practice against a dummy with unlimited stocks."],
    controls: ["Controls", "See keyboard and controller bindings."]
  };
  const bindings = [
    ["Move", ["A", "D"], ["←", "→"], ["F", "H"], ["Num 4", "Num 6"], "Left stick / D-pad"],
    ["Aim / Drop", ["W", "S"], ["↑", "↓"], ["T", "G"], ["Num 8", "Num 5"], "Left stick / D-pad"],
    ["Jump", ["Space"], ["Right Shift"], ["V"], ["Num 0"], "A / Cross"],
    ["Light", ["U"], ["J"], ["B"], ["Num 1"], "X / Square"],
    ["Smash (Heavy)", ["I"], ["K"], ["N"], ["Num 2"], "Y / Triangle or R stick"],
    ["Special", ["O"], ["L"], ["M"], ["Num 3"], "B / Circle"],
    ["Shield / Dodge", ["P"], [";"], ["R"], ["Num 7"], "LB / RB"],
    ["Grab", ["P + U"], ["; + J"], ["R + B"], ["7 + 1"], "Shield + Light"],
    ["Pause", ["Esc"], ["Esc"], ["Esc"], ["Esc"], "Start / Options"]
  ];
  const keyboard = [
    { left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS", jump: "Space", light: "KeyU", heavy: "KeyI", special: "KeyO", shield: "KeyP" },
    { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", jump: "ShiftRight", light: "KeyJ", heavy: "KeyK", special: "KeyL", shield: "Semicolon" },
    { left: "KeyF", right: "KeyH", up: "KeyT", down: "KeyG", jump: "KeyV", light: "KeyB", heavy: "KeyN", special: "KeyM", shield: "KeyR" },
    { left: "Numpad4", right: "Numpad6", up: "Numpad8", down: "Numpad5", jump: "Numpad0", light: "Numpad1", heavy: "Numpad2", special: "Numpad3", shield: "Numpad7" }
  ];
  const keyset = new Set(keyboard.flatMap(Object.values));
  const heldKeys = new Set();
  const touchPointers = new Map();
  const touchQuery = matchMedia("(any-pointer: coarse)");
  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const soundKey = "family-rumble.muted";
  let muted = readStorage(soundKey, false) === true;
  let screen = "home";
  let controlsOrigin = "home";
  let mode = "solo";
  let stageIndex = 0;
  let previewStart = 0;
  let previewFrame = 0;
  let match = null;
  let lastConfig = null;
  let soundContext = null;
  const mix = {music:75, effects:100};
  for (const key of Object.keys(mix)) {
    const value=readStorage("family-rumble."+key,mix[key]);
    if ([0,25,50,75,100].includes(value)) mix[key]=value;
  }
  let padMenu = new Map();
  let connectedPads = [];

  const menuChoices = [...$("menu-choices").querySelectorAll("button")];
  let currentChoice = menuChoices[0];
  const validMenu = () => screen !== "arena" || Boolean(match?.paused);
  const hand = new window.RumbleHand($("menu-hand"), {
    enabled: validMenu,
    scope: () => match?.paused ? $("pause-overlay") : document.body,
    initialTarget: () => {
      if (match?.paused) return $("resume");
      if (screen === "home") return currentChoice;
      if (screen === "select") return selection.initialTarget(hand);
      if (screen === "stages") return $("stage-grid").children[stageIndex];
      if (screen === "results") return $("rematch");
      return $(screen).querySelector("button");
    },
    badge: () => screen === "select" ? selection.badge(hand) : ["", null],
    activate: (actor, target) => screen === "select" && selection.activate(actor, target),
    onTarget: menuHover
  });
  const selection = new window.RumbleSelect({
    root: $("select"), roster, hand, layer: $("puck-layer"), element, canvas,
    sound, reducedMotion: () => motionQuery.matches
  });
  function extraHand(device) {
    const cursor = canvas(128, 128, "menu-hand");
    cursor.hidden = true;
    $("hand-layer").append(cursor);
    const actor = new window.RumbleHand(cursor, {
      enabled: () => screen === "select",
      scope: () => $("select"),
      initialTarget: () => selection.initialTarget(actor),
      badge: () => selection.badge(actor),
      onTarget: menuHover,
      activate: (controller, target) => selection.activate(controller, target)
    }, false);
    actor.device = device;
    return actor;
  }

  hand.device = "key0";
  const keyHands = keyboard.map((_, i) => i ? extraHand("key" + i) : hand);
  const controllerHands = new Map();

  function readStorage(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = value;
    return node;
  }

  function canvas(width, height, className = "") {
    const node = element("canvas", className);
    node.width = width;
    node.height = height;
    node.setAttribute("aria-hidden", "true");
    return node;
  }

  function menuHover(target) {
    if (!target) return;
    if (screen === "home" && menuChoices.includes(target)) highlightMenu(target);
    sound(target.matches("[data-fighter-cell]") ? "preview" : "hover");
  }

  function highlightMenu(button) {
    currentChoice = button;
    menuChoices.forEach(choice => choice.classList.toggle("is-current", choice === button));
    const key = button.dataset.mode ?? button.dataset.screen;
    const [title, description] = menuDetails[key];
    $("menu-detail-title").textContent = title;
    $("menu-detail").textContent = description;
    art.drawMenuDiagram($("menu-diagram").getContext("2d"), key);
  }

  function titleSlot(side) {
    const kind = lastConfig?.kinds[side];
    if (kind === "dummy") return "Dummy";
    return (kind === "cpu" ? "CPU " : "Player ") + (side + 1);
  }

  function paintSound() {
    $("sound").setAttribute("aria-pressed", muted);
    $("sound").setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    $("sound-label").textContent = muted ? "Sound off" : "Sound on";
  }

  function applyMix() {
    const musicLevel = muted ? 0 : mix.music;
    const effectsLevel = muted ? 0 : mix.effects;
    window.RumbleMusic.setVolume(musicLevel/100);
    window.RumbleAudio.setLevel(effectsLevel/100);
    for (const button of document.querySelectorAll("[data-volume]")) {
      const key=button.dataset.volume;
      const value=mix[key] ? mix[key]+"%" : "Off";
      button.textContent=(key==="music" ? "Music " : "FX ")+value;
      button.setAttribute("aria-label",(key==="music" ? "Music" : "Effects")+" volume "+value+", change level");
    }
    paintSound();
  }

  function unlockAudio() {
    if (muted) return;
    window.RumbleMusic.unlock();
    if (!mix.effects || !window.AudioContext) return;
    soundContext ??= new AudioContext();
    if (soundContext.state === "suspended") soundContext.resume().catch(() => {});
  }

  function sound(name,options) {
    if (name==="finish") window.RumbleMusic.finish();
    if ((name==="hover" || name==="preview") && soundContext?.state==="suspended") return;
    if (!muted) window.RumbleAudio.play(soundContext,name,options);
  }

  function clearInput() {
    heldKeys.clear();
    for (const actor of keyHands) actor.held.clear();
    for (const button of touchPointers.values()) button.classList.remove("is-held");
    touchPointers.clear();
  }

  function show(next, focus = true, winnerId = null) {
    if (screen === next && next !== "arena") return;
    if (next === "controls") controlsOrigin = screen === "arena" ? "select" : screen;
    if (screen === "select" && next !== "select") {
      selection.exit();
      for (const actor of [...keyHands.slice(1), ...controllerHands.values()]) actor.hide();
      clearInput();
    }
    if (screen === "arena" && next !== "arena") {
      match?.dispose();
      match = null;
      clearInput();
    }
    if (screen === "results") paintResults=null;
    screen = next;
    window.RumbleMusic.scene(screen, screen==="arena" ? lastConfig.stage.id : winnerId);
    document.querySelectorAll(".screen").forEach(section => { section.hidden = section.id !== screen; });
    if (screen === "select") {
      $("mode-name").textContent = modes[mode];
      // A gamepad uses the shared glove outside Fighter Select and its own glove here.
      if (hand.mode === "keys") hand.hide();
      selection.render();
    }
    if (screen === "stages") renderStages();
    if (focus) {
      window.scrollTo(0, 0);
      const header = $(screen).querySelector("h1");
      if (header) {
        header.tabIndex = -1;
        header.focus({ preventScroll: true });
      }
    }
    hand.screenChanged();
  }

  function startSelect(nextMode) {
    clearInput();
    mode = nextMode;
    selection.begin(mode);
    show("select");
  }


  function renderStages() {
    $("stage-mode").textContent = modes[mode];
    $("rules").hidden = mode === "training";
    $("difficulty-label").hidden = !selection.slots.some(s => s.kind === "cpu");
    $("training-rule").hidden = mode !== "training";
    $("stage-grid").replaceChildren(...art.stages.map((stage, index) => {
      const button = element("button", "stage-card");
      const preview = canvas(240, 135);
      paintStagePreview(preview, stage);
      button.append(preview, element("span", "stage-card-info", stage.name));
      button.addEventListener("click", () => {
        stageIndex = index;
        sound("stage");
        updateStagePreview();
      });
      return button;
    }));
    updateStagePreview();
  }

  function paintStagePreview(preview, stage, time = 0) {
    const ctx = preview.getContext("2d");
    ctx.save();
    ctx.scale(preview.width / 1200, preview.height / 675);
    const traffic = stage.traffic;
    // Start Rexburg's thumbnail with a car already in the scene.
    const offset = traffic ? (traffic.interval-60+Math.round(690/traffic.speeds[0]))/60 : 0;
    art.drawStage(ctx, stage, time+offset);
    ctx.restore();
  }

  function updateStagePreview() {
    const stage = art.stages[stageIndex];
    previewStart = performance.now();
    paintStagePreview($("stage-preview"), stage);
    $("stage-name").textContent = stage.name;
    $("stage-description").textContent = stage.description;
    [...$("stage-grid").children].forEach((card, i) => card.setAttribute("aria-pressed", i === stageIndex));
  }

  function renderControls() {
    const glyphs = {
      "Left stick / D-pad":["l_stick dpad","l_stick dpad"],
      "A / Cross":["a","cross"], "X / Square":["x","square"],
      "Y / Triangle or R stick":["y r_stick","triangle r_stick"], "B / Circle":["b","circle"],
      "LB / RB":["lb rb","l1 r1"], "Shield + Light":["lb a","l1 cross"],
      "Start / Options":["menu","options"]
    };
    $("bindings").replaceChildren(...bindings.map(([action, p1, p2, p3, p4, pad]) => {
      const row = element("tr");
      row.append(element("td", "", action));
      for (const keys of [p1, p2, p3, p4]) {
        const column = element("td");
        keys.forEach((key, index) => {
          if (index) column.append(" ");
          column.append(element("kbd", "", key));
        });
        row.append(column);
      }
      const column=element("td","pad-binding");
      glyphs[pad].forEach((keys,i)=>{
        const group=element("span","pad-icons");
        keys.split(" ").forEach((key,index)=>{
          if (index && action==="Grab") group.append("+");
          const icon=element("img");
          icon.src="sprites/controls/"+(i ? "ps5/" : "xboxseries/")+key+".png";
          icon.alt=(i ? "PlayStation " : "Xbox ")+key.replaceAll("_"," ");
          group.append(icon);
        });
        column.append(group);
      });
      column.append(element("small","",pad));
      row.append(column);
      return row;
    }));
  }

  function getPads() {
    try {
      return [...(navigator.getGamepads?.() ?? [])].filter(Boolean).slice(0, 4);
    } catch {
      return [];
    }
  }

  function padInput(pad) {
    const button = index => Boolean(pad?.buttons[index]?.pressed);
    const horizontal = pad?.axes[0] ?? 0;
    const vertical = pad?.axes[1] ?? 0;
    const rx = pad?.axes[2] ?? 0, ry = pad?.axes[3] ?? 0;
    const stick = Math.max(Math.abs(rx),Math.abs(ry)) < .72 ? null : Math.abs(rx)>Math.abs(ry)
      ? {x:Math.sign(rx),y:0} : {x:0,y:Math.sign(ry)};
    return {
      stick, aim: Math.hypot(horizontal,vertical)>.28 ? {x:horizontal,y:vertical} : null,
      walk: Math.abs(horizontal)>.35 && Math.abs(horizontal)<.75,
      left: horizontal < -.35 || button(14), right: horizontal > .35 || button(15),
      up: vertical < -.35 || button(12), down: vertical > .35 || button(13),
      jump: button(0), light: button(2), heavy: button(3), special: button(1),
      shield: button(4) || button(5) || button(6) || button(7), start: button(9),
      previousSkin:button(4), nextSkin:button(5)
    };
  }

  function input(side) {
    const device = lastConfig.devices[side];
    const pad = padInput(connectedPads.find(gamepad => "pad" + gamepad.index === device));
    const touches = device === "key0" ? [...touchPointers.values()].map(button => button.dataset.action) : [];
    const buttons = Object.fromEntries(Object.entries(keyboard[0]).map(([action]) =>
      [action, pad[action] || touches.includes(action) ||
        (device.startsWith("key") && heldKeys.has(keyboard[Number(device.slice(3))][action]))]));
    return {...buttons, stick:pad.stick, aim:pad.aim, walk:pad.walk};
  }

  function touchControls() {
    const groups = [
      [["left", "←"], ["right", "→"], ["up", "↑"], ["down", "↓"], ["jump", "Jump"]],
      [["light", "Light"], ["heavy", "Heavy"], ["special", "Special"], ["shield", "Shield"]]
    ].map(items => {
      const group = element("div", "touch-group");
      for (const [action, label] of items) {
        const button = element("button", "", label);
        button.dataset.action = action;
        button.setAttribute("aria-label", action);
        button.addEventListener("pointerdown", event => {
          event.preventDefault();
          unlockAudio();
          button.setPointerCapture(event.pointerId);
          touchPointers.set(event.pointerId, button);
          button.classList.add("is-held");
        });
        for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
          button.addEventListener(type, event => {
            touchPointers.delete(event.pointerId);
            if (![...touchPointers.values()].includes(button)) button.classList.remove("is-held");
          });
        }
        group.append(button);
      }
      return group;
    });
    $("touch-controls").replaceChildren(...groups);
  }

  function buildScore(config) {
    const training = config.mode === "training";
    const entries = config.fighters.flatMap((fighter, side) => {
      if (!fighter) return [];
      const score = element("div", "score");
      score.style.setProperty("--side", art.playerColors[side]);
      const facing = side % 2 ? -1 : 1;
      const damage = element("span", "score-value", "0");
      const lives = element("div", "score-stocks");
      const readout = element("div", "score-readout");
      const icon = canvas(112, 112, "score-emblem");
      art.drawHudIcon(icon, fighter, "damage", facing);
      const percentage = element("strong", "score-damage");
      percentage.append(damage, element("span", "score-percent", "%"));
      readout.append(icon, percentage);
      const stockIcons = Array.from({ length: training ? 0 : config.stocks }, () => {
        const stock = canvas(48, 48, "stock-icon");
        art.drawHudIcon(stock, fighter, "stock", facing);
        return stock;
      });
      if (training) {
        lives.classList.add("score-training");
        lives.textContent = "KOs 0";
      } else {
        lives.setAttribute("role", "img");
        lives.setAttribute("aria-label", `${config.stocks} stocks left`);
        lives.append(...stockIcons);
      }
      if (fighter.skin) score.style.setProperty("--outfit",art.skinInfo(fighter.id,fighter.skin).color);
      score.append(element("span", "score-name", `${titleSlot(side)} · ${fighter.name}`), lives, readout);
      return [{ score, damage, lives, stockIcons }];
    });
    $("scoreboard").classList.toggle("is-crowded", entries.length > 2);
    $("scoreboard").replaceChildren(...entries.map(entry => entry.score));
    return entries;
  }

  function updateHUD(clock, fighters, entries, training) {
    const timer = $("match-clock");
    timer.hidden = clock === null;
    timer.textContent = clock ?? "";
    fighters.forEach((fighter, i) => {
      const { damage, lives, stockIcons } = entries[i];
      damage.textContent = String(Math.floor(fighter.damage));
      damage.parentElement.style.color = fighter.damage < 45 ? "#f8fbff" : fighter.damage < 95 ? "#ffd175" : "#ff8367";
      if (training) {
        lives.textContent = `KOs ${fighter.kos}`;
      } else {
        stockIcons.forEach((icon, index) => { icon.hidden = index >= fighter.stocks; });
        lives.setAttribute("aria-label", `${fighter.stocks} stocks left`);
      }
    });
  }

  function startMatch(config = null) {
    if (!config && !selection.ready()) return;
    match?.dispose();
    match = null;
    clearInput();
    const settings = config ?? {
      mode, stage: art.stages[stageIndex], fighters: selection.fighters(), ...selection.settings(),
      stocks: Number($("stocks").value), minutes: Number($("minutes").value),
      difficulty: $("difficulty").value, reduceMotion: motionQuery.matches
    };
    connectedPads = getPads();
    lastConfig = settings;
    show("arena", false);
    $("pause-overlay").hidden = true;
    $("match-clock").hidden = true;
    $("match-call").textContent = "";
    $("arena-label").textContent = `${settings.stage.name}  /  ${modes[settings.mode]}`;
    $("touch-controls").hidden = !touchQuery.matches || !settings.devices.includes("key0");
    const keys = ["WASD · Space · U I O P", "Arrows · R Shift · J K L ;", "T F G H · V · B N M R", "Numpad 4 6 8 5 · 0 · 1 2 3 7"];
    $("match-help").textContent = settings.fighters.flatMap((fighter, side) => {
      const source = settings.devices[side];
      if (!fighter || !source) return [];
      const device = source.startsWith("pad") ? "Controller " + (Number(source.slice(3)) + 1)
        : touchQuery.matches && source === "key0" ? "Touch controls" : keys[Number(source.slice(3))];
      return [`P${side + 1}: ${device}`];
    }).join("    /    ");
    $("pause").focus({ preventScroll: true });
    window.scrollTo(0, 0);
    const score = buildScore(settings);
    match = new window.RumbleMatch($("match-canvas"), settings, {
      input, hud: (clock, fighters) => updateHUD(clock, fighters, score, settings.mode === "training"),
      sound, call: value => { $("match-call").textContent = value; }, finish: results
    });
  }

  let guideIndex = 0;
  function showGuide(delta = 0) {
    if (!match) return;
    const count = match.fighters.length;
    guideIndex = (guideIndex+delta+count)%count;
    const fighter = match.fighters[guideIndex];
    const {character,kit,side} = fighter;
    $("guide-name").textContent = titleSlot(side)+" · "+character.name;
    $("guide-name").style.color = art.playerColors[side];
    $("guide-style").textContent = kit.style+"  /  "+(1+kit.airJumps)+" jumps";
    const keys = [["•","neutral"],["↔","side"],["↑","recover"],["↓","down"]];
    $("move-list").replaceChildren(...keys.map(([icon,key]) => {
      const m = kit.moves[key];
      const row = element("div","guide-skill");
      row.append(element("span","guide-dir",icon),element("b","",m.name),element("small","",m.hint));
      return row;
    }));
    $("boxes").hidden = $("reset-dummy").hidden = $("dummy-damage").hidden = match.config.mode !== "training";
    $("boxes").textContent = match.showBoxes ? "Hitboxes on" : "Hitboxes off";
    $("dummy-damage").textContent = "Dummy "+match.dummyDamage+"%";
    if (delta) sound("tap");
  }

  function togglePause() {
    if (screen !== "arena" || !match) return;
    const paused = !match.paused;
    if (!match.setPaused(paused)) return;
    window.RumbleMusic.pause(paused);
    sound(paused ? "pause" : "resume");
    clearInput();
    if (paused) {
      guideIndex = 0;
      showGuide();
    }
    $("pause-overlay").hidden = !paused;
    $(paused ? "resume" : "pause").focus({ preventScroll: true });
    hand.screenChanged();
  }

  let paintResults;
  function results(outcome, fighters) {
    const winner = fighters.find(fighter => fighter.side === outcome.winner);
    $("result-kicker").textContent = outcome.reason;
    $("result-placement").textContent = winner ? `${titleSlot(winner.side)} wins` : "Tied match";
    $("results-title").textContent = winner ? winner.character.name : "Draw";
    $("results").style.setProperty("--winner-color", winner?.character.accent ?? "#243a62");

    const table = element("table");
    table.setAttribute("aria-label", "Match statistics");
    const header = element("thead");
    const headingRow = element("tr");
    const label = element("th", "", "Stats");
    label.scope = "col";
    headingRow.append(label, ...fighters.map(fighter => {
      const column = element("th", "", titleSlot(fighter.side));
      column.scope = "col";
      column.style.color = art.playerColors[fighter.side];
      return column;
    }));
    header.append(headingRow);
    const body = element("tbody");
    const metrics = [
      ["KOs", fighter => fighter.kos], ["Falls", fighter => fighter.falls],
      ["Self-destructs", fighter => fighter.selfDestructs], ["Damage dealt", fighter => `${Math.round(fighter.dealt)}%`],
      ["Stocks left", fighter => fighter.stocks]
    ];
    for (const [name, value] of metrics) {
      const row = element("tr");
      const title = element("th", "", name);
      title.scope = "row";
      row.append(title, ...fighters.map(fighter => element("td", "", value(fighter))));
      body.append(row);
    }
    table.append(header, body);
    $("result-stats").replaceChildren(table);

    const winners = [];
    $("result-players").replaceChildren(...fighters.map(fighter => {
      const item = element("div", "result-player");
      item.style.setProperty("--side", art.playerColors[fighter.side]);
      const place = outcome.ranks[fighter.side];
      const tied = fighters.some(other => other !== fighter && outcome.ranks[other.side] === place);
      const rank = ["", "1st", "2nd", "3rd", "4th"][place];
      const portrait = canvas(100, 140);
      if (place===1) winners.push({character:fighter.character, portrait});
      else art.drawMenuPortrait(portrait.getContext("2d"),fighter.character,"hover",0);
      item.append(portrait, element("strong", "", fighter.character.name),
        element("span", "", `${titleSlot(fighter.side)} · ${tied ? "Tied " : ""}${rank}`));
      return item;
    }));
    const target = $("winner-art");
    const ctx = target.getContext("2d");
    show("results", true, winner?.character.id);
    const start=performance.now();
    const columns=Math.min(winners.length,2);
    target.width=320*columns;
    target.height=448*Math.ceil(winners.length/columns);
    let previousFrame=-1;
    paintResults = now => {
      const state=motionQuery.matches ? "selected" : "victory";
      const time=motionQuery.matches ? 0 : Math.max(0,now-start)/1000;
      const frame=Math.floor(time*6);
      if (frame===previousFrame) return;
      previousFrame=frame;
      ctx.clearRect(0,0,target.width,target.height);
      winners.forEach(({character,portrait},i) => {
        const x=winners.length===3 && i===2 ? 160 : (i%columns)*320;
        art.drawMenuPortrait(ctx,character,state,time,x,Math.floor(i/columns)*448,320,448);
        const card=portrait.getContext("2d");
        card.clearRect(0,0,portrait.width,portrait.height);
        art.drawMenuPortrait(card,character,state,time);
      });
    };
    paintResults(start);
    sound("applause");
  }

  function menuBack(actor = hand) {
    if (screen === "select" && selection.cancel(actor)) return;
    if (!match?.paused) sound("back");
    if (match?.paused) togglePause();
    else if (screen === "stages") show("select");
    else if (screen === "controls") show(controlsOrigin);
    else if (screen !== "home") show("home");
  }

  function quickStart() {
    if ((screen !== "select" && screen !== "stages") || !selection.ready()) return false;
    unlockAudio();
    sound("ready");
    startMatch();
    return true;
  }

  function pollUI(now) {
    if (screen==="results") paintResults(now);
    if (screen === "stages" && !motionQuery.matches && now-previewFrame>=1000/30) {
      previewFrame = now;
      paintStagePreview($("stage-preview"),art.stages[stageIndex],Math.max(0,now-previewStart)/1000);
    }
    connectedPads = getPads();
    const previous = padMenu;
    padMenu = new Map(connectedPads.map(device => [device.index, padInput(device)]));
    const pressed = (id, action) => padMenu.get(id)?.[action] && !previous.get(id)?.[action];
    if (connectedPads.some(device => pressed(device.index,"start"))) {
      if (screen === "arena") { unlockAudio(); togglePause(); }
      else quickStart();
    }
    if (screen === "select") {
      for (const actor of keyHands) {
        actor.update(now, {});
        actor.refresh();
      }
      for (const [id, actor] of controllerHands) {
        if (!padMenu.has(id) && previous.has(id)) {
          selection.cancel(actor);
          actor.hide();
          const slot = selection.slots.find(s => s.actor === actor);
          if (slot) {
            slot.actor = null;
            if (slot.owner === actor) slot.owner = null;
            selection.update();
          }
        }
      }
      for (const [id,pad] of padMenu) {
        const moving = pad.left || pad.right || pad.up || pad.down;
        const action = ["jump","light","heavy","shield","start"].some(key => pressed(id,key));
        if (!controllerHands.has(id)) controllerHands.set(id, extraHand("pad" + id));
        const actor = controllerHands.get(id);
        if (moving || action) {
          selection.join(actor);
          if (!actor.mode) actor.centerOn(selection.initialTarget(actor));
        }
        actor.update(now, pad);
        actor.refresh();
        if (pressed(id,"previousSkin") || pressed(id,"nextSkin")) {
          selection.changeSkin(actor,pressed(id,"previousSkin") ? -1 : 1);
        } else if (pressed(id,"jump")) {
          unlockAudio();
          actor.activate();
        } else if (pressed(id,"special")) menuBack(actor);
        if (screen !== "select") break;
      }
      if (screen === "select") selection.paint(now);
    } else {
      const directions = Object.fromEntries(["left", "right", "up", "down"].map(action =>
        [action, [...padMenu.values()].some(pad => pad[action])]));
      hand.update(now, directions);
      if (validMenu()) {
        if (connectedPads.some(device => pressed(device.index, "jump"))) hand.activate();
        if (connectedPads.some(device => pressed(device.index, "special"))) menuBack();
      }
    }
    window.RumbleMusic.update(now);
    requestAnimationFrame(pollUI);
  }

  document.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button:not(:disabled)");
    if (!button) return;
    unlockAudio();
    if (button.dataset.mode) {
      sound("select");
      startSelect(button.dataset.mode);
    } else if (button.dataset.screen) {
      sound(button.dataset.screen === "controls" ? "select" : "back");
      show(button.dataset.screen);
    }
  });
  $("sound").addEventListener("click", () => {
    muted = !muted;
    if (muted) window.RumbleAudio.stop();
    applyMix();
    writeStorage(soundKey, muted);
    unlockAudio();
    sound("tap");
  });
  for (const button of document.querySelectorAll("[data-volume]")) {
    button.addEventListener("click", () => {
      const key=button.dataset.volume;
      mix[key]=mix[key]===100 ? 0 : mix[key]+25;
      muted=false;
      writeStorage(soundKey,muted);
      writeStorage("family-rumble."+key,mix[key]);
      applyMix();
      unlockAudio();
      sound("tap");
    });
  }
  $("choose-stage").addEventListener("click", () => { sound("select"); show("stages"); });
  $("controls-back").addEventListener("click", () => { sound("back"); show(controlsOrigin); });
  $("rules").addEventListener("change", () => sound("tap"));
  $("start-match").addEventListener("click", () => { sound("select"); startMatch(); });
  $("rematch").addEventListener("click", () => { sound("select"); startMatch(lastConfig); });
  $("restart").addEventListener("click", () => { sound("select"); startMatch(lastConfig); });
  $("prev-fighter").addEventListener("click",() => showGuide(-1));
  $("next-fighter").addEventListener("click",() => showGuide(1));
  $("boxes").addEventListener("click",() => {
    sound("tap");
    match.showBoxes = !match.showBoxes;
    showGuide();
  });
  $("dummy-damage").addEventListener("click",() => {
    match.dummyDamage = (match.dummyDamage+50)%200;
    match.fighters[1].damage = match.dummyDamage;
    showGuide();
    sound("tap");
  });
  $("reset-dummy").addEventListener("click",() => {
    match.resetTraining();
    togglePause();
  });
  $("pause").addEventListener("click", togglePause);
  $("resume").addEventListener("click", togglePause);
  $("pause-overlay").addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    hand.mode = "keys";
    const targets = [...$("pause-overlay").querySelectorAll("button:not([hidden])")];
    const index = targets.indexOf(document.activeElement);
    event.preventDefault();
    targets[(index + (event.shiftKey ? -1 : 1) + targets.length) % targets.length].focus();
  });
  document.addEventListener("pointerdown", unlockAudio, {capture:true});
  document.addEventListener("keydown", event => {
    if (!event.repeat) unlockAudio();
    if (event.code === "Enter" && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey &&
        !event.target.matches?.("select, input") && quickStart()) {
      event.preventDefault();
      return;
    }
    if (screen !== "arena" || match?.paused) {
      if (event.code === "Escape" && screen !== "home" && !event.repeat) {
        event.preventDefault();
        menuBack();
      } else if (screen === "select" && !event.altKey && !event.ctrlKey && !event.metaKey &&
          (keyset.has(event.code) || event.code === "Enter")) {
        event.preventDefault();
        if (event.repeat) return;
        const index = event.code === "Enter" ? 0 : keyboard.findIndex(layout => Object.values(layout).includes(event.code));
        const actor = keyHands[index];
        const layout = keyboard[index];
        selection.join(actor);
        if (!actor.mode) actor.centerOn(selection.initialTarget(actor));
        const direction = ["left", "right", "up", "down"].find(dir => layout[dir] === event.code);
        if (direction) {
          actor.directions.set(event.code, direction);
          actor.held.add(event.code);
          actor.mode = "keys";
        } else if (event.code === layout.shield) selection.changeSkin(actor,1);
        else if (event.code === "Enter" || event.code === layout.jump || event.code === layout.light) actor.activate();
      } else if (hand.keyDown(event)) event.preventDefault();
      return;
    }
    if (event.code === "Escape" && !event.repeat) {
      event.preventDefault();
      togglePause();
    } else if (event.code === "Backspace" && mode === "training" && !event.repeat) {
      event.preventDefault();
      match?.resetTraining();
    } else if (!match?.paused && keyset.has(event.code)) {
      event.preventDefault();
      heldKeys.add(event.code);
    }
  });
  document.addEventListener("keyup", event => {
    heldKeys.delete(event.code);
    for (const actor of keyHands) actor.held.delete(event.code);
  });
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && screen === "arena" && !match?.paused) togglePause();
    if (document.hidden) window.RumbleAudio.stop();
    window.RumbleMusic.sync();
  });

  art.preload(roster);
  highlightMenu(currentChoice);
  window.RumbleMusic.scene("home");
  applyMix();
  // Try autoplay where allowed. Input handlers retry on restricted browsers.
  unlockAudio();
  renderControls();
  touchControls();
  requestAnimationFrame(pollUI);
})();
