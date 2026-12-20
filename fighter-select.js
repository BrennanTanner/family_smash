"use strict";

window.RumbleSelect = class FighterSelect {
  constructor({ root, roster, hand, layer, element, canvas, sound, reducedMotion }) {
    Object.assign(this, { root, roster, hand, layer, element, canvas, sound, reducedMotion });
    this.art = window.RumbleArt;
    this.grid = root.querySelector("#fighter-grid");
    this.panels = root.querySelector("#player-panels");
    this.banner = root.querySelector("#ready-banner");
    this.advance = root.querySelector("#choose-stage");
    this.characters = new Map(roster.map(fighter => [fighter.id, fighter]));
    this.slots = [];
    this.cells = new Map();
    this.drag = null;
    this.blockClick = false;
    root.addEventListener("click", event => {
      if (this.blockClick && event.detail) {
        event.preventDefault();
        event.stopPropagation();
        this.blockClick = false;
        return;
      }
      if (event.detail && Number.isFinite(event.clientX)) {
        this.hand.mode = "mouse";
        this.hand.moveTo(event.clientX, event.clientY);
      }
      this.activate(this.hand, event.target);
    });
    root.addEventListener("pointerdown", event => {
      this.blockClick = false;
      if (event.button !== 0 || this.carriedBy(this.hand)) return;
      const puck = event.target.closest("[data-puck]");
      if (puck) {
        this.hand.mode = "mouse";
        this.hand.moveTo(event.clientX, event.clientY);
        this.drag = { id: event.pointerId, node: puck, x: event.clientX, y: event.clientY, active: false };
      }
    });
    root.addEventListener("pointermove", event => {
      if (event.pointerType !== "touch" && !this.drag &&
          (!this.slots.some(s => s.actor) || event.target.closest("[data-fighter-cell]"))) this.join(this.hand);
    });
    document.addEventListener("pointermove", event => this.dragMove(event));
    document.addEventListener("pointerup", event => this.dragEnd(event));
    document.addEventListener("pointercancel", event => {
      if (!this.drag || event.pointerId !== this.drag.id) return;
      if (this.drag.active) this.cancel(this.hand);
      this.drag = null;
    });
  }

  begin(mode) {
    this.mode = mode;
    this.retired = new Set();
    this.slots = this.art.playerColors.map((color, side) => {
      const opponent = mode !== "versus" && side === 1;
      return {
        side, color, label: "P" + (side + 1), skin:0, point:null,
        kind: opponent ? (mode === "solo" ? "cpu" : "dummy")
          : mode === "solo" && side === 0 ? "player" : "na",
        pick: opponent ? this.randomPick() : null, actor: null,
        origin: null, owner: null, poseAt: null, hover: null
      };
    });
  }

  randomPick() {
    return this.roster[Math.floor(Math.random() * this.roster.length)].id;
  }

  fighters() {
    return this.slots.map(slot => slot.pick ? {...this.characters.get(slot.pick), skin:slot.skin} : null);
  }

  chooseSkin(slot,step=0) {
    const used=new Set(this.slots.filter(s=>s!==slot && s.pick===slot.pick).map(s=>s.skin));
    const count=this.art.skinCount(slot.pick);
    slot.skin=(slot.skin+step+count)%count;
    while (used.has(slot.skin)) slot.skin=(slot.skin+(step || 1)+count)%count;
  }

  changeSkin(actor,step,slot=this.slots.find(s=>s.actor===actor)) {
    if (!slot?.pick) return;
    this.chooseSkin(slot,step);
    this.sound("tap");
    this.update();
  }

  settings() {
    // A manually enabled player can still use an unclaimed keyboard layout.
    const used = new Set(this.slots.map(slot => slot.actor?.device));
    const devices = this.slots.map(slot => {
      if (slot.kind !== "player") return null;
      if (slot.actor) return slot.actor.device;
      const free = [slot.side,0,1,2,3].map(i => "key"+i).find(key => !used.has(key));
      used.add(free);
      return free;
    });
    return {devices, kinds:this.slots.map(slot => slot.kind)};
  }

  ready() {
    const active = this.slots.filter(slot => slot.kind !== "na");
    return active.length >= 2 && active.every(slot => slot.pick && !slot.owner);
  }

  carriedBy(actor) {
    return this.slots.find(slot => slot.owner === actor);
  }

  badge(actor) {
    const seat = this.slots.find(slot => slot.actor === actor);
    return !seat || this.carriedBy(actor) ? ["", null] : [seat.label, seat.color];
  }

  initialTarget(actor) {
    const seat = this.slots.find(slot => slot.actor === actor);
    const index = seat ? seat.side * 2 : 0;
    return this.grid.children[index]?.querySelector("button");
  }

  join(actor) {
    if (this.retired.has(actor) || this.slots.some(slot => slot.actor === actor) || this.carriedBy(actor)) return;
    const slot = this.slots.find(s => s.kind === "player" && !s.actor)
      ?? this.slots.find(s => s.kind === "na" && (s.side === 0 || this.mode === "versus"));
    if (!slot) return;
    slot.kind = "player";
    slot.actor = actor;
    if (!slot.pick && !slot.owner) slot.owner = actor;
    this.update();
  }

  nextKind(slot) {
    if (this.mode === "solo") {
      if (slot.kind !== "cpu") return "cpu";
      return slot.side === 0 ? "player" : "na";
    }
    if (this.mode === "versus") return {na:"cpu", cpu:"player", player:"na"}[slot.kind];
    return null;
  }

  cycle(slot, actor) {
    const next = this.nextKind(slot);
    if (!next) return;
    if (next === "cpu") {
      // Hand P1 to the CPU without losing a chosen fighter or a lifted puck.
      slot.pick = slot.pick ?? slot.origin ?? this.randomPick();
      Object.assign(slot, {kind:"cpu", actor:null, owner:null, origin:null});
      this.chooseSkin(slot);
      this.sound("pick."+slot.pick);
      slot.poseAt = performance.now();
    } else if (next === "player") {
      slot.kind = "player";
      if (!this.slots.some(s => s.actor === actor)) {
        this.retired.delete(actor);
        slot.actor = actor;
      }
    } else {
      if (slot.actor) {
        this.retired.add(slot.actor);
        this.cancel(slot.actor);
      }
      Object.assign(slot, {kind:"na", actor:null, owner:null, pick:null, origin:null, poseAt:null, hover:null, skin:0, point:null});
    }
    if (slot.kind!=="cpu") this.sound("slot");
    this.update();
  }

  render() {
    this.layer.replaceChildren();
    this.cells.clear();
    this.grid.replaceChildren(...this.roster.map(fighter => {
      const cell = this.element("div", "fighter-cell");
      cell.dataset.fighterCell = fighter.id;
      const tile = this.element("button", "fighter-tile");
      tile.style.setProperty("--accent", fighter.accent);
      const image = this.element(fighter.tile ? "img" : "span","tile-art");
      if (fighter.tile) {
        image.alt = "";
        image.draggable = false;
        image.src = fighter.tile;
      }
      tile.append(image, this.element("span", "fighter-tile-name", fighter.name));
      const tokens = this.element("div", "tile-pucks");
      cell.append(tile, tokens);
      this.cells.set(fighter.id, { cell, tokens });
      return cell;
    }));
    this.panels.replaceChildren(...this.slots.map(slot => {
      const host = this.element("button", "fighter-preview");
      host.dataset.slot = slot.side;
      host.disabled = this.mode === "training";
      host.style.setProperty("--side", slot.color);
      const portrait = this.canvas(320, 448, "preview-canvas");
      const tag = this.element("span", "preview-tag");
      const caption = this.element("span", "preview-label");
      const name = this.element("strong");
      const status = this.element("small");
      const description = this.element("span", "preview-description");
      caption.append(name, status, description);
      const puck = this.element("button", "player-puck", slot.label);
      puck.dataset.puck = slot.side;
      puck.style.setProperty("--puck-color", slot.color);
      const captions = this.element("span", "preview-captions");
      captions.append(caption);
      // One card sizes the shared grid row for every possible caption at this width.
      if (slot.side === 0) {
        for (const fighter of this.roster) {
          const sample = this.element("span", "preview-label preview-sample");
          sample.append(this.element("strong", "", fighter.name),
            this.element("small", "", fighter.kit.style),
            this.element("span", "preview-description", fighter.description));
          captions.append(sample);
        }
      }
      host.append(portrait, tag, captions);
      Object.assign(slot, { host, portrait, tag, caption, name, status, description, puck, shown:null, shownKind:null });
      const panel=this.element("div","player-card");
      const skinButton=slot.skinButton=this.element("button","skin-button");
      skinButton.dataset.skin=slot.side;
      slot.skinPreview=this.canvas(128,128,"skin-preview");
      skinButton.append(slot.skinPreview);
      panel.append(host,skinButton);
      return panel;
    }));
    this.update();
  }

  update() {
    for (const slot of this.slots) {
      const { host, tag, puck } = slot;
      slot.skinButton.hidden=!slot.pick;
      if (slot.pick) {
        const {name}=this.art.skinInfo(slot.pick,slot.skin);
        slot.skinButton.setAttribute("aria-label",slot.label+" skin "+name+", change skin");
      }
      const type = {na:"N/A", cpu:"CPU", dummy:"Dummy", player:"Player"}[slot.kind];
      host.classList.toggle("is-empty", slot.kind === "na");
      host.classList.toggle("is-held", Boolean(slot.owner));
      tag.hidden = slot.kind !== "na" && slot.kind !== "cpu" && this.mode !== "solo";
      tag.textContent = type;
      const action = {cpu:"switch to CPU", player:"switch to player", na:"remove fighter"}[this.nextKind(slot)];
      host.setAttribute("aria-label", slot.label + " " + type + (action ? ", " + action : ""));
      if (!slot.owner && !slot.pick) {
        puck.remove();
        continue;
      }
      const destination = slot.owner ? this.layer : this.cells.get(slot.pick).tokens;
      if (puck.parentElement !== destination) destination.append(puck);
      puck.classList.toggle("is-carried", Boolean(slot.owner));
      if (!slot.owner) {
        const point=slot.point ?? {x:.22+.56*(slot.side%2),y:slot.side<2 ? .25 : .72};
        puck.style.left=point.x*100+"%";
        puck.style.top=point.y*100+"%";
      }
      puck.tabIndex = slot.owner ? -1 : 0;
      if (slot.owner && document.activeElement === puck) puck.blur();
      puck.setAttribute("aria-label", slot.label + " puck" + (slot.pick ? " on " + this.characters.get(slot.pick).name : ""));
    }
    const ready = this.ready();
    this.banner.hidden = this.advance.disabled = !ready;
    this.paint(performance.now());
  }

  activate(actor, target) {
    if (!target || !this.root.contains(target)) return false;
    const skin=target.closest("[data-skin]");
    if (skin) {
      this.changeSkin(actor,1,this.slots[Number(skin.dataset.skin)]);
      return true;
    }
    const panel = target.closest("[data-slot]");
    if (panel) {
      this.cycle(this.slots[Number(panel.dataset.slot)], actor);
      return true;
    }
    const tile = target.closest("[data-fighter-cell]");
    if (!tile) return false;
    const token = target.closest("[data-puck]");
    if (!token) {
      this.retired.delete(actor);
      this.join(actor);
    }
    const held = this.carriedBy(actor);
    if (held) this.drop(held, tile.dataset.fighterCell);
    else if (token) {
      const slot = this.slots[Number(token.dataset.puck)];
      if (slot.pick && !slot.owner) {
        slot.owner = actor;
        slot.origin = slot.pick;
        slot.pick = null;
        this.sound("pickup");
        this.update();
      }
    }
    return true;
  }

  drop(slot, pick, restore = false) {
    if (!restore) {
      const rect=this.cells.get(pick).cell.getBoundingClientRect();
      const x=slot.owner.x-rect.left, y=slot.owner.y-rect.top;
      const inside=x>=0 && x<=rect.width && y>=0 && y<=rect.height;
      slot.point=inside ? {x:x/rect.width,y:y/rect.height} : {x:.5,y:.5};
      if (slot.origin!==pick) slot.skin=0;
    }
    slot.pick = pick;
    // Keep the drop point unless another token would cover its center.
    const cell=this.cells.get(pick).cell.getBoundingClientRect();
    const others=this.slots.filter(s=>s!==slot && s.pick===pick);
    const occupied=point=>others.some(s=>{
      const r=s.puck.getBoundingClientRect();
      return Math.hypot(cell.left+point.x*cell.width-r.left-r.width/2,
        cell.top+point.y*cell.height-r.top-r.height/2)<r.width*.72;
    });
    if (slot.point && occupied(slot.point)) {
      const options=[.22,.78].flatMap(x=>[.25,.75].map(y=>({x,y})));
      const distance=p=>Math.hypot(p.x-slot.point.x,p.y-slot.point.y);
      slot.point=options.sort((a,b)=>distance(a)-distance(b)).find(p=>!occupied(p)) ?? slot.point;
    }
    this.chooseSkin(slot);
    if (!restore) slot.poseAt = performance.now();
    slot.owner = null;
    slot.origin = null;
    this.sound(restore ? "back" : "pick."+pick);
    this.update();
  }

  cancel(actor) {
    const held = this.carriedBy(actor);
    if (!held?.origin) return false;
    this.drop(held, held.origin, true);
    return true;
  }

  exit() {
    this.drag = null;
    this.blockClick = false;
    for (const slot of this.slots) {
      if (slot.origin) {
        slot.pick = slot.origin;
        slot.owner = slot.origin = null;
      }
    }
    this.layer.replaceChildren();
  }

  dragMove(event) {
    if (!this.drag || this.drag.id !== event.pointerId) return;
    if (!this.drag.active && Math.hypot(event.clientX - this.drag.x, event.clientY - this.drag.y) >= 8) {
      this.activate(this.hand, this.drag.node);
      this.drag.active = Boolean(this.carriedBy(this.hand));
    }
    if (this.drag.active) this.hand.moveTo(event.clientX, event.clientY);
  }

  dragEnd(event) {
    if (!this.drag || this.drag.id !== event.pointerId) return;
    if (this.drag.active) {
      this.hand.moveTo(event.clientX, event.clientY);
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (target?.closest("[data-fighter-cell]")) this.activate(this.hand, target);
      this.blockClick = true;
    }
    this.drag = null;
  }

  paint(now) {
    for (const slot of this.slots) {
      const {owner, puck, portrait} = slot;
      if (owner) {
        puck.hidden = !owner.mode;
        puck.style.left = owner.x + "px";
        puck.style.top = owner.y + "px";
      } else puck.hidden = false;
      const hover = owner?.target?.closest("[data-fighter-cell]")?.dataset.fighterCell ?? null;
      if (slot.hover !== hover) {
        slot.hover = hover;
        slot.hoverAt = now;
      }
      const fighter = this.characters.get(slot.pick ?? hover);
      if (slot.shown !== fighter || slot.shownKind !== slot.kind) {
        if (slot.shown) portrait.getContext("2d").clearRect(0,0,portrait.width,portrait.height);
        slot.shown = fighter;
        slot.shownKind = slot.kind;
        slot.caption.hidden = slot.kind === "na";
        slot.name.textContent = fighter?.name ?? (slot.kind === "na" ? "" : "Choose");
        slot.status.textContent = fighter?.kit.style ?? "";
        slot.description.textContent = fighter?.description ?? "";
      }
      if (!fighter) continue;
      if (slot.pick) {
        this.art.drawSkinPreview(slot.skinPreview,fighter,slot.skin,this.reducedMotion() ? 0 : now/1000);
      }
      if (!fighter.menu) continue;
      const pose = fighter.menu;
      const duration = pose.frames / pose.fps;
      const elapsed = slot.poseAt == null ? duration : Math.max(0, now - slot.poseAt) / 1000;
      const posing = !this.reducedMotion() && elapsed < duration;
      const state = hover ? "hover" : posing ? "pose" : "selected";
      const time = hover ? (now - slot.hoverAt) / 1000 : posing ? elapsed : elapsed - duration;
      const playTime=this.reducedMotion() ? 0 : time;
      const ctx=portrait.getContext("2d");
      ctx.clearRect(0,0,portrait.width,portrait.height);
      this.art.drawMenuPortrait(ctx,fighter,state,playTime);
    }
  }
};
