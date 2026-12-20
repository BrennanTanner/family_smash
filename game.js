"use strict";

window.RumbleMatch = (() => {
  const art = window.RumbleArt;
  const width = 1200;
  const height = 675;
  const frame = 1000 / 60;
  const sides = art.playerColors;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const neutral = Object.freeze({});
  const axis = input => +!!input.right - +!!input.left;
  const vertical = input => +!!input.down - +!!input.up;
  const directionKey = input => input.up ? "up" : input.down ? "down" : axis(input) ? "side" : "neutral";
  const active = f => f.stocks > 0 && !f.respawn;
  const airDrag = .985;
  const fallLimit = 18;
  const live = f => f.move && f.moveFrame >= f.move.start && f.moveFrame <= f.move.end;
  const rifleX = f => f.x+f.facing*16;
  const rifleY = f => f.y-f.height*.5+6;
  // Intersect a ray with both slabs of a fighter's hurtbox, including vertical shots.
  function rayContact(x,y,dx,dy,t,r) {
    let near=0, far=1800;
    for (const [delta,dir,size] of [[t.x-x,dx,t.width*.45+r],[t.y-t.height/2-y,dy,t.height*.46+r]]) {
      if (Math.abs(dir)<1e-6) {
        if (Math.abs(delta)>size) return Infinity;
        continue;
      }
      const mid=delta/dir, half=size/Math.abs(dir);
      near=Math.max(near,mid-half);
      far=Math.min(far,mid+half);
    }
    return far>=near ? near : Infinity;
  }
  // Position the visible part of bottom-heavy strips at the contact point.
  const effectLift = {dust:.34,smoke:.08,steam:.17,shock:.26,crack:.2,crack2:.2,rock:.24,fire:.11,fire2:.11};
  const backEffects = new Set(["dust","smoke","warp","steam","wind","wind2","petal","fire","fire2","pillar","seal","shock","crack","crack2"]);
  // The flash stays crisp through contact, then eases all the way to clear.
  function effectFade(progress) {
    const remaining = clamp((1-progress)/.55,0,1);
    return remaining*remaining*(3-2*remaining);
  }

  // Only the drawing grows. Keep the live collision box and projectile radius exact.
  function swingSize(move,box) {
    if (move.guard) return 116;
    if (move.key === "grab") return 68;
    const base = Math.max(box.w*2.5,box.h*2.35,58);
    const scale = move.smash ? 1.5 : move.special ? 1.32 : 1.4;
    return Math.min(base*scale,280);
  }
  const strips = new Map();
  for (const name of window.RumbleBank?.strips ?? []) {
    const image = new Image();
    image.src = "effects/" + name + ".png";
    strips.set(name, image);
  }

  function createFighter(character, side, stocks, spawnX, spawnY, facing) {
    return {
      character, side, stocks, x: spawnX, spawnX, spawnFacing: facing,
      width: character.width, height: character.height,
      y: spawnY, vx: 0, vy: 0, facing,
      ground: 0, crossing: null, jumps: character.kit.airJumps, recovery: true, drop: 0, fastFall: false, ledge: null, ledgeUsed: false,
      flashUntil: 0, damage: 0, dealt: 0, kos: 0, falls: 0, selfDestructs: 0, lastHit: null, eliminatedAt: null,
      stun: 0, invulnerable: 0, respawn: 0, animation: "", animationStart: 0,
      kit: character.kit, move: null, moveFrame: 0, moveContacts: new Map(), fired: false,
      charge: 0, charging: null, bonus: 0, shield: 100, shielding: false, shieldAge: 0,
      dodge: 0, dodgeCooldown: 0, airDodge: true, slide: 0, lag: 0, slow: 0, float: 0,
      previous: neutral, input: neutral, queued: null, jumpStart: 0, hop: false, run: 0,
      hitStop: 0, launched: false, tech: 0, techLock: 0, cancel: 0, airRush: true,
      caught: null, holding: null, holdTime: 0, stale: [], follow: 0,
      combo: 0, comboDamage: 0, comboTime: 0, cue: "", cueTime: 0, cpuWait: 0,
      lastMove: null, lastDamage: 0, attack: null, quoteUntil:0
    };
  }

  return class Match {
    constructor(canvas, config, callbacks) {
      this.ctx = canvas.getContext("2d");
      this.config = config;
      this.callbacks = callbacks;
      const active = config.fighters.flatMap((character, side) => character ? [{ character, side }] : []);
      this.platforms = this.previousPlatforms = art.platformsAt(config.stage,0);
      this.baseCount = config.stage.bases ?? 1;
      const spawns = active.map((_, i) => config.stage.spawnBase ?? Math.round(i * (this.baseCount - 1) / Math.max(active.length - 1, 1)));
      this.fighters = active.map(({ character, side }, index) => {
        const ground = spawns[index];
        const [left,,width] = this.platforms[ground];
        const group = spawns.filter(base => base === ground).length;
        const fraction = (index - spawns.indexOf(ground) + .75) / (group + .5);
        const x = left + width * fraction;
        return Object.assign(createFighter(character, side, config.stocks, x, this.surfaceY(ground,x), x > 600 ? -1 : 1), {ground});
      });
      this.fightersBySide = new Map(this.fighters.map(fighter => [fighter.side, fighter]));
      this.particles = [];
      this.tracers = [];
      this.projectiles = [];
      this.countdown = 174;
      this.elapsed = 0;
      this.tickNumber = 0;
      this.blasts=[];
      this.shake = 0;
      this.impact = null;
      this.nextImpact = 0;
      this.effects = [];
      this.showBoxes = false;
      this.dummyDamage = 0;
      this.last = 0;
      this.bank = 0;
      this.running = true;
      this.paused = false;
      this.finished = false;
      this.finishDelay = 0;
      this.lastCall = "";
      this.lastHUD = "";
      this.loop = this.loop.bind(this);
      this.raf = requestAnimationFrame(this.loop);
    }

    dispose() {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }

    setPaused(paused) {
      if (this.finished) return false;
      this.paused = paused;
      this.bank = 0;
      for (const f of this.fighters) {
        f.previous = neutral;
        f.queued = null;
      }
      return true;
    }

    loop(now) {
      if (!this.running) return;
      const dt = this.last ? Math.min(now - this.last, frame * 4) : frame;
      this.last = now;
      if (!this.paused) {
        this.bank += dt;
        while (this.bank >= frame && this.running) {
          this.tick();
          this.bank -= frame;
        }
        if (this.running) {
          this.draw();
          this.updateHUD();
        }
      }
      if (this.running) this.raf = requestAnimationFrame(this.loop);
    }

    call(text, sound) {
      if (text === this.lastCall) return;
      this.lastCall = text;
      this.callbacks.call(text);
      if (sound) this.callbacks.sound(sound);
    }

    fighterKind(f) {
      return this.config.kinds?.[f.side] ?? (f.side === 0 || this.config.mode === "versus"
        ? "player" : this.config.mode === "solo" ? "cpu" : "dummy");
    }

    tick() {
      // Freeze the action during a big impact. Still accept taps and
      // directional input without spending any of the players' buffer time.
      if (this.impact) {
        for (const f of this.fighters) {
          if (active(f) && this.fighterKind(f)==="player") this.readInput(f,this.callbacks.input(f.side),true);
        }
        this.shake *= .82;
        if (++this.impact.age >= this.impact.duration) this.impact = null;
        return;
      }
      this.tickNumber++;
      if (this.finished) {
        this.advanceParticles();
        if (--this.finishDelay === 0) {
          this.dispose();
          this.callbacks.finish(this.outcome, this.fighters);
        }
        return;
      }
      if (this.countdown > 0) {
        this.call(String(Math.ceil(this.countdown / 58)), "count");
        this.countdown--;
        return;
      }
      this.elapsed++;
      this.advancePlatforms();
      this.car = art.trafficAt(this.config.stage,this.elapsed);
      const remaining = this.config.minutes*3600-this.elapsed;
      if (remaining>0 && remaining<=300 && remaining%60===0) this.callbacks.sound("second");
      if (this.elapsed <= 38) this.call("GO!", "go");
      else this.call("");
      this.advanceParticles();
      // Sample every hand even in hit freeze. Keep a short input buffer so a
      // quick tap near the end of an animation survives until its first free frame.
      for (const f of this.fighters) {
        if (!active(f)) {
          if (f.respawn && --f.respawn === 0 && f.stocks > 0) this.respawn(f);
          continue;
        }
        const kind = this.fighterKind(f);
        const input = kind === "cpu" ? this.cpu(f) : kind === "player" ? this.callbacks.input(f.side) : neutral;
        this.readInput(f, input);
      }
      for (const f of this.fighters) {
        if (!active(f) || f.caught) continue;
        if (f.hitStop > 0) {
          if (--f.hitStop === 0 && f.launched) this.influence(f);
        } else {
          this.updateFighter(f);
        }
      }
      this.separateFighters();
      this.resolveMoves();
      this.updateProjectiles();
      this.updateTraffic();
      this.checkEnd();
      if (this.finished) this.impact = null;
    }

    updateTraffic() {
      const car = this.car;
      if (!car) return;
      const {age,dir,x,y,pass} = car;
      if (age === -this.config.stage.traffic.warning || age === -34) this.callbacks.sound("horn",{x:dir>0 ? 0 : width});
      if (age < 0) return;
      if (!age) this.callbacks.sound("traffic",{x});
      for (const f of this.fighters) {
        if (!active(f) || f.invulnerable || f.hitStop || f.carPass===pass) continue;
        // The hood is lower than the cab. Leave room for a well-timed short hop.
        const dx = (f.x-x)*dir;
        const margin = f.width*.38;
        const roof = dx > 33+margin || dx < (pass%2 ? -18 : -53)-margin ? 33 : 57;
        if (Math.abs(dx)>73+margin || f.y<=y-roof || f.y-f.height>y) continue;
        f.carPass = pass;
        const impact = {damage:this.config.stage.traffic.damage, base:16, growth:.15, angle:36};
        this.hit(null,f,impact,dir,{projectile:true});
      }
    }

    surfaceY(index,x) {
      const stage = this.config.stage;
      return index===0 && stage.ridge ? art.groundY(stage,x) : this.platforms[index][1];
    }

    advancePlatforms() {
      const stage = this.config.stage;
      if (!stage.motion) return;
      this.previousPlatforms = this.platforms;
      this.platforms = art.platformsAt(stage,this.elapsed/60);
      // Move riders before sampling inputs so jumps and throws start on the deck.
      const carry = entity => {
        const i = entity.ledge?.base ?? entity.ground;
        if (!stage.motion[i]) return;
        const dx = this.platforms[i][0]-this.previousPlatforms[i][0];
        const dy = this.platforms[i][1]-this.previousPlatforms[i][1];
        entity.x += dx;
        entity.y += dy;
        if (entity.ledge) {
          entity.ledge.x += dx;
          entity.ledge.y += dy;
        }
      };
      for (const f of this.fighters) if (active(f)) carry(f);
      for (const p of this.projectiles) carry(p);
    }

    resetTraining() {
      if (this.config.mode !== "training") return;
      const ground = Math.floor(this.baseCount / 2);
      const [x,,w] = this.platforms[ground];
      this.fighters.forEach((f,i) => {
        const {kos,falls,dealt,selfDestructs} = f;
        const start = x+w/2+(i ? 44 : -44);
        Object.assign(f,createFighter(f.character,f.side,f.stocks,start,this.surfaceY(ground,start),i ? -1 : 1),
          {ground,kos,falls,dealt,selfDestructs,damage:i ? this.dummyDamage : 0});
      });
      this.projectiles = [];
      this.tracers = [];
      this.effects = [];
      this.particles = [];
      this.blasts=[];
      this.shake = 0;
      this.countdown = 0;
      this.impact = null;
      this.nextImpact = 0;
    }

    respawn(f) {
      const { dealt, kos, falls, selfDestructs } = f;
      Object.assign(f, createFighter(f.character,f.side,f.stocks,f.spawnX,168,f.spawnFacing),
        { ground:null, dealt, kos, falls, selfDestructs, invulnerable:120 });
      if (this.config.mode === "training" && f.side === 1) {
        f.damage = this.dummyDamage;
        f.invulnerable = 15;
      }
      this.effect("warp",f.x,f.y-30,127,25);
      this.callbacks.sound("spawn");
    }

    readInput(f, input, frozen=false) {
      const pressed = key => input[key] && !f.input[key];
      f.previous = f.input;
      if (pressed("shield")) {
        f.cancel = 7;
        if (!f.techLock) { f.tech = 20; f.techLock = 40; }
      }
      const stick = input.stick && !f.input.stick ? input.stick : null;
      const action = stick ? "stick" : pressed("grab") || (input.shield && pressed("light")) ? "grab" :
        ["special","heavy","light","jump"].find(pressed);
      if (action) {
        f.queued = { action, hop:pressed("jump") && ["light","heavy","stick"].includes(action),
          dir:stick ? stick.y < 0 ? "up" : stick.y > 0 ? "down" : "side" : directionKey(input),
          dx:stick ? stick.x : axis(input), life:6 };
      } else if (f.queued && !frozen && !f.hitStop && --f.queued.life <= 0) f.queued = null;
      f.input = input;
    }

    influence(f) {
      const x = axis(f.input), y = vertical(f.input);
      const speed = Math.hypot(f.vx,f.vy);
      const cross = (f.vx*y - f.vy*x) / (speed * (Math.hypot(x,y) || 1) || 1);
      const angle = Math.atan2(f.vy,f.vx) + cross * Math.abs(cross) * Math.PI / 10;
      f.vx = Math.cos(angle)*speed;
      f.vy = Math.sin(angle)*speed;
      f.launched = false;
    }

    updateFighter(f) {
      const input = f.input, dir = axis(input);
      const pressed = key => input[key] && !f.previous[key];
      const grounded = f.ground !== null;
      for (const key of ["invulnerable","drop","dodgeCooldown","dodge","stun","slide","lag","slow",
        "float","comboTime","cueTime","follow"]) if (f[key] > 0) f[key]--;
      if (f.ledge) {
        const {x,y,inside} = f.ledge;
        if (pressed("jump") || pressed("up") || dir === inside || --f.ledge.frames <= 0 || f.queued) {
          f.x = x + inside*18;
          f.y = y-2;
          f.vy = pressed("jump") ? -f.character.jump : -6;
          f.vx = inside*3;
          f.invulnerable = Math.max(f.invulnerable,12);
          if (f.queued?.action === "jump") f.queued = null;
          f.ledge = null;
        } else if (pressed("down") || dir === -inside) {
          f.y += 13;
          f.ledge = null;
        }
        return;
      }
      f.shielding = false;
      if (f.holding) {
        this.hold(f);
        return;
      }
      if (f.move) {
        f.moveFrame++;
        if (f.move.phase && f.moveFrame === f.move.start) f.invulnerable = Math.max(f.invulnerable,f.move.phase);
        if (f.move.aimFrames && !f.fired) {
          const aim=f.attack.aim;
          const {x,y}=input.aim || {x:dir,y:vertical(input)};
          const length=Math.hypot(x,y);
          if (length && !aim.locked) {
            aim.x=x/length;
            aim.y=y/length;
            if (x) f.facing=Math.sign(x);
          }
          if (!input.special || ++aim.age>=f.move.aimFrames) aim.locked=true;
          if (!aim.locked) f.moveFrame=Math.min(f.moveFrame,f.move.start-1);
          if (input.shield) {
            f.move=null;
            f.lag=7;
            f.queued=null;
          }
        }
      }
      if (f.move) {
        if (f.move.dive && !grounded && f.moveFrame >= f.move.start) {
          f.moveFrame = f.move.start;
          f.vy = 19;
        }
        if (f.move.key === "jab" && f.moveFrame >= f.move.end+2 && f.queued?.action === "light") {
          f.queued = null;
          this.startMove(f,"follow");
        } else if (f.moveFrame >= f.move.time) {
          if (f.move.key === "jab") f.follow = 9;
          f.move = null;
          f.bonus = 0;
        }
      }
      if (f.jumpStart) {
        if (!input.jump) f.hop = true;
        if (--f.jumpStart === 0) this.jump(f, true);
      }
      if (!f.stun && !f.dodge && !f.lag && !f.jumpStart) {
        if (f.charging) {
          const button = f.charging === "neutral" ? "special" : "heavy";
          if (!input[button] || f.charge >= 60 || (button === "heavy" && !grounded)) {
            this.startMove(f,f.charging,f.charge/60);
          } else {
            f.charge++;
            if (f.charge % 10 === 0) this.burst(f.x+f.facing*f.width/2,f.y-f.height/2,"#ffdc76",4,2.4);
          }
        } else if (!f.move) {
          const roll = dir && (pressed("shield") || pressed("left") || pressed("right"));
          if (f.queued && (!input.shield || ["grab","jump"].includes(f.queued.action))) {
            this.action(f,f.queued);
          } else if (input.shield && !f.dodgeCooldown && (grounded ? roll || pressed("down") :
            pressed("shield") && f.airDodge)) {
            f.dodge = grounded ? 19 : 16;
            f.dodgeCooldown = 32;
            f.invulnerable = Math.max(f.invulnerable,12);
            f.vx = dir * (grounded ? 11 : 12);
            if (!grounded) {
              f.vy = vertical(input)*11;
              f.fastFall = false;
              f.airDodge = false;
            }
            this.effect("dodge",f.x,f.y-24,88,13);
            this.callbacks.sound("dodge");
          } else if (input.shield && grounded && f.shield > 0) {
            f.shielding = true;
            this.useShield(f,.58);
          }
        }
        if (pressed("down") && !input.light && !input.special && !input.heavy && !input.shield && !f.charging && !f.jumpStart) {
          if (f.ground !== null && f.ground >= this.baseCount && !f.move) {
            f.ground = null;
            f.drop = 11;
            f.y += 4;
            f.vy = 2.8;
          } else if (f.ground === null && f.vy > 0) {
            f.fastFall = true;
            f.vy = Math.max(f.vy,12.5);
          }
        }
      }
      if (f.shielding) f.shieldAge++;
      else {
        f.shieldAge = 0;
        f.shield = Math.min(100,f.shield+(f.stun ? .2 : .47));
      }
      this.physics(f,f.move?.aimFrames ? 0 : dir);
      for (const key of ["tech","techLock","cancel"]) if (f[key]>0) f[key]--;
    }

    jump(f, ground) {
      f.vy = -f.character.jump * (ground ? f.hop ? .67 : 1 : f.kit.airJumps > 1 ? .78 : .95);
      if (!ground) f.jumps--;
      f.ground = null;
      f.fastFall = false;
      this.effect(ground ? "dust" : "wind",f.x,f.y,ground ? 60 : 80,12);
      this.callbacks.sound(ground ? "jump" : "airJump",{x:f.x});
    }

    action(f,{action,dir,dx,hop}) {
      f.queued = null;
      const air = f.ground === null;
      if (hop && !air) {
        f.jumpStart = f.kit.squat;
        f.hop = true;
        f.queued = {action,dir,dx,life:f.jumpStart+2};
        return;
      }
      if (action === "jump") {
        if (!air) { f.jumpStart = f.kit.squat; f.hop = false; }
        else if (f.jumps) this.jump(f,false);
        return;
      }
      const running = f.run >= (f.kit.dashFrames ?? 8) && dx === f.facing;
      if (dx && (!air || action === "special")) f.facing = dx;
      if (action === "grab") {
        if (!air) this.startMove(f,"grab");
      } else if (action === "special") {
        const key = dir === "up" ? "recover" : dir;
        const m = f.kit.moves[key];
        if (key === "recover" && !f.recovery) return;
        if (m.item === "mae" && this.projectiles.some(p => p.source === f && p.item === "mae")) return;
        if (m.step && !m.guard && air && !f.airRush) return;
        if (m.chargeable) this.beginCharge(f,key);
        else this.startMove(f,key);
      } else if (air) {
        this.startMove(f,dir === "up" ? "uair" : dir === "down" ? "dair" :
          !dx ? "nair" : dx === f.facing ? "fair" : "bair");
      } else if (action === "heavy" || action === "stick") {
        const key = dir === "up" ? "upSmash" : dir === "down" ? "downSmash" : "forwardSmash";
        if (action === "stick") this.startMove(f,key);
        else this.beginCharge(f,key);
      } else {
        this.startMove(f,dir === "up" ? "upper" : dir === "down" ? "sweep" :
          dx ? running ? "running" : "tilt" : f.follow ? "follow" : "jab");
      }
    }

    beginCharge(f,key) {
      f.charging = key;
      f.charge = 1;
      f.run = 0;
      this.callbacks.sound("charge");
    }

    startMove(f,key,bonus=0) {
      const m = f.kit.moves[key];
      f.move = m;
      f.attack = {};
      if (m.aimFrames) {
        f.attack.aim={x:f.facing,y:0,age:0,locked:false};
        this.callbacks.sound("slot",{x:f.x});
      }
      f.lastMove = m;
      f.moveFrame = 0;
      f.moveContacts.clear();
      f.fired = false;
      f.bonus = bonus;
      f.charging = null;
      f.charge = f.follow = f.run = 0;
      f.animation = "";
      if (m.boost) {
        f.recovery = false;
        f.fastFall = false;
        f.ground = null;
        f.vy = -m.boost;
        f.vx = axis(f.input)*m.steer;
        f.float = m.float || 0;
      }
      if (m.dive) f.vx *= .16;
      if (m.special && m.step && !m.guard && f.ground === null) f.airRush = false;
    }


    // Most recoveries accept late steering. The starting direction is retained
    // for the brief committed portions, even after the stick returns to neutral.
    recoverMotion(f,dir) {
      const m=f.move, n=f.moveFrame, a=f.attack;
      if (!n) {
        a.heading=dir;
        if (!this.config.stage.walkOff) {
          for (let i=0;i<this.baseCount;i++) {
            const [x,y,w]=this.platforms[i];
            if (f.x>=x && f.x<=x+w) continue;
            const edge=f.x<x ? x : x+w;
            const dist=Math.hypot(f.x-edge,f.y-y);
            if (dist<360 && (!a.edge || dist<a.edge.dist)) a.edge={x:edge,y,dist};
          }
        }
        if (!dir && a.edge) a.heading=Math.sign(a.edge.x-f.x);
        if (a.heading) f.facing=a.heading;
        if (m.route!=="uppercut") this.effect(m.fx,f.x,f.y-3,76,12);
      }
      const steer=dir || a.heading;
      const burst=(speed,kick=0)=>{
        f.vy=-speed;
        if (kick) f.vx=steer*kick;
        this.effect(m.fx,f.x,f.y,92,13);
      };
      if (dir) a.heading=dir;
      f.vx+=(dir*m.steer-f.vx)*.12;
      switch (m.route) {
        case "reboot":
          if (n===12) burst(15,8);
          break;
        case "rail":
          if (n<14) { f.vx=steer*10; f.vy=dir ? -13 : -15; }
          break;
        case "parasol":
          if (f.vy>0 && !f.input.down) f.vy=Math.min(f.vy,1);
          if (n>12) f.vx+=(dir*8-f.vx)*.25;
          break;
        case "ramp":
          if (n<15) f.vx=steer*(7+n*.48);
          break;
        case "guide":
          if (a.edge && n<25 && (!dir || dir===Math.sign(a.edge.x-f.x))) {
            f.vx=clamp((a.edge.x-f.x)*.12,-10,10);
            if (f.y<a.edge.y-15) a.edge=null;
          }
          break;
        case "bell":
          if (n===9 || n===18) burst(12.6,7.4);
          break;
        case "tether":
          if (a.edge && n<19 && (!dir || dir===Math.sign(a.edge.x-f.x))) {
            f.vx=clamp((a.edge.x-f.x)*.165,-13,13);
            if (f.y>a.edge.y) f.vy=-16;
          }
          break;
        case "vault":
          if (n<7) f.vx=steer*3;
          else if (n===7) f.vx=steer*12;
          break;
        case "bound":
          if (n===12) burst(12,14);
          if (n>12 && n<22) f.vx=steer*12;
          break;
        case "upload":
          if (n<5) { f.vx=steer*21; f.vy=-34; }
          if (n===5) burst(13,6);
          break;
        case "pressure":
          if (n<18 && f.input.special) f.vy=Math.min(f.vy,-11);
          break;
        case "spring":
          if (n===15) burst(14,10);
          break;
        case "uppercut":
          if (n<8) f.vx=steer*9;
          if (n===8) f.vx*=.36;
          break;
        case "encore":
          if (n<9) f.vx=steer*11;
          if (n===10) burst(15,11);
          if (n>10 && n<19) f.vx=steer*10;
          break;
      }
    }

    physics(f,dir) {
      const floor = f.ground !== null;
      const k = f.kit;
      const ice = floor && f.ground===this.config.stage.ice;
      const traction = k.traction*(ice ? .28 : 1);
      const m = f.move;
      const running = floor && dir && !m && !f.charging && !f.shielding && !f.lag && !f.stun && !f.dodge;
      f.run = running ? (dir === f.facing ? f.run+1 : 1) : 0;
      if (running) f.facing = dir;
      if (running && f.run%12===5 && !f.input.walk && f.character.id!=="bryce") {
        this.callbacks.sound(ice ? "ice" : "step",{stage:this.config.stage.id,x:f.x});
      }
      if (f.stun) f.vx *= floor ? .86 : airDrag;
      else if (f.dodge) f.vx *= .906;
      else if (f.slide) f.vx *= 1-traction*.32;
      else if (m?.step && !m.guard && live(f)) f.vx *= .952;
      else if (f.charging || f.shielding || f.lag || (floor && m)) f.vx *= floor ? .73 : .95;
      else if (dir) {
        const walk = floor && f.input.walk;
        const max = (floor ? f.character.speed : k.airSpeed)*(walk ? .49 : 1)*(f.slow ? .51 : 1);
        if (running && !walk && f.run === 1 && !ice) {
          if (k.dashBurst && f.vx*dir < -3) {
            this.effect("dust",f.x,f.y,52,9,-dir);
            this.callbacks.sound("skid",{x:f.x});
          }
          f.vx = dir*max*(k.dashBurst ?? .86);
        }
        else f.vx += (dir*max-f.vx)*(floor ? ice ? .115 : .31 : k.airAccel*(m ? .65 : 1));
        if (walk) f.run = 0;
      } else f.vx *= floor ? 1-traction : Math.abs(f.vx)>k.airSpeed ? .93 : .981;

      if (m?.boost) this.recoverMotion(f,dir);
      if (m && !f.fired && f.moveFrame === m.start) {
        if (m.step && !m.guard) f.vx = f.facing*m.step*(f.slow ? .7 : 1);
        if (m.hop) {
          f.ground = null;
          f.vy = -m.hop;
          f.fastFall = false;
        }
      }
      f.x += f.vx;
      if (f.ground !== null) {
        const [x,,w] = this.platforms[f.ground];
        if (this.config.stage.walkOff && f.ground===0) f.y = this.surfaceY(0,f.x);
        else if (f.x < x-7 || f.x > x+w+7) f.ground = null;
      }
      if (f.ground === null) {
        const oldY = f.y;
        const floating = f.float && f.input.jump && !f.fastFall && !f.stun;
        f.vy = Math.min(f.vy + k.gravity*(f.fastFall ? 1.6 : 1),floating ? 1.2 : f.fastFall ? 23 : fallLimit);
        f.y += f.vy;
        if (f.vy >= 0 || this.config.stage.ridge) {
          this.land(f,oldY);
          if (f.ground === null) this.grabLedge(f,oldY,dir);
        }
      }
      if (this.outOfBounds(f.x,f.y)) this.knockout(f);
    }

    outOfBounds(x,y) {
      const sideLimit = this.config.stage.walkOff ? 28 : 155;
      return x < -sideLimit || x > width+sideLimit || y > height+133 || y < -226;
    }

    landingSurface(px,oldY,py,drop,platforms,previous) {
      let surface = null, floor = Infinity;
      platforms.forEach(([x,level,w],index) => {
        if (drop && index >= this.baseCount) return;
        const solid = index===0 && this.config.stage.walkOff;
        const y = index===0 && this.config.stage.ridge ? art.groundY(this.config.stage,px) : level;
        if (py>=y && y<floor && (solid || (px>x-6 && px<x+w+6 && oldY<=previous[index][1]))) {
          floor = y;
          surface = index;
        }
      });
      return surface;
    }

    land(f,oldY) {
      const surface = this.landingSurface(f.x,oldY,f.y,f.drop,this.platforms,this.previousPlatforms);
      if (surface === null) return;
      const floor = this.surfaceY(surface,f.x);
      const m = f.move;
      if (f.vy > 8) {
        this.effect("dust",f.x,floor,80,14);
        const stage=this.config.stage;
        const landing = surface===stage.ice ? "ice"
          : stage.id==="westport" && surface!==stage.spawnBase ? "pier"
          : stage.id==="headquarters" && stage.motion[surface] ? "lift" : "land";
        this.callbacks.sound(landing,{stage:stage.id,x:f.x});
      }
      if (f.stun && f.tech && f.vy > 5) {
        f.stun = f.tech = 0;
        f.invulnerable = 14;
        f.dodge = 13;
        f.vx = axis(f.input)*9;
        this.cue(f,"TECH");
        this.effect("dodge2",f.x,floor-22,92,15);
      } else if (f.dodge && !f.airDodge && f.vy > 3) {
        f.dodge = 0;
        f.lag = 6;
        f.slide = 15;
        f.vx *= 1.26;
        if (Math.abs(f.vx)>3) {
          this.cue(f,"SLIDE");
          this.callbacks.sound(surface===this.config.stage.ice ? "ice" : "skid",{x:f.x});
        }
      } else if (m?.land) {
        if (f.moveFrame >= m.start-2 && f.moveFrame <= m.end+5) {
          f.lag = f.cancel ? Math.floor(m.land/2) : m.land;
          if (f.cancel) {
            this.cue(f,"L-CANCEL");
            this.effect("light",f.x,floor-16,60,10);
          }
        }
        f.move = null;
      } else if (m?.dive) {
        f.moveFrame = m.start;
        f.vx = 0;
        this.shake = Math.max(this.shake,6);
      } else if (m?.boost) {
        f.move = null;
        f.lag = 9;
      }
      f.y = floor;
      f.vy = f.float = 0;
      f.ground = surface;
      this.restoreAir(f);
    }

    restoreAir(f) {
      f.jumps = f.kit.airJumps;
      f.recovery = f.airDodge = f.airRush = true;
      f.fastFall = false;
      f.ledgeUsed = false;
    }

    grabLedge(f, oldY, direction) {
      if (this.config.stage.walkOff || f.ledgeUsed || f.stun || f.drop || f.move?.dive) return;
      for (let i=0; i<this.baseCount; i++) {
        const [left, y, w] = this.platforms[i];
        if (f.y < y + 2 || oldY > y + (f.move?.boost ? 48 : 32)) continue;
        const inside = f.x < left ? 1 : f.x > left + w ? -1 : 0;
        if (!inside || direction === -inside) continue;
        const edge = inside > 0 ? left : left + w;
        if (Math.abs(f.x - edge) > (f.move?.boost ? 36 : 23)) continue;
        f.ledge = { base:i, x: edge, y, inside, frames: 67 };
        this.restoreAir(f);
        f.ledgeUsed = true;
        f.x = edge - inside * 13;
        f.y = y + f.height * .78;
        f.facing = inside;
        f.vx = 0;
        f.vy = 0;
        f.invulnerable = Math.max(22, f.invulnerable);
        f.charging = null;
        f.charge = 0;
        f.move = null;
        this.callbacks.sound("dodge");
        break;
      }
    }

    separateFighters() {
      const grounded = this.fighters.filter(f => f.stocks > 0 && f.ground !== null
        && !f.caught && !f.holding && !f.respawn && !f.dodge && !f.ledge && !f.stun);
      for (let i = 0; i < grounded.length; i++) {
        const a = grounded[i];
        for (const b of grounded.slice(i + 1)) {
          const spacing = (a.width + b.width) * .27;
          const gap = b.x - a.x;
          if (a.ground !== b.ground || Math.abs(gap) > spacing) continue;
          const push = (spacing - Math.abs(gap)) * .24 * (Math.sign(gap) || 1);
          a.x -= push;
          b.x += push;
          if (this.config.stage.ridge) {
            a.y = this.surfaceY(a.ground,a.x);
            b.y = this.surfaceY(b.ground,b.x);
          }
        }
      }
    }

    box(f,m) {
      const extra = f.bonus*9;
      const front = m.reach + extra;
      const rear = m.back - (m.back < -35 ? extra : 0);
      const mid = (front+rear)/2;
      return {x:f.x + f.facing*mid,y:f.y+m.y*f.height/64,w:(front-rear)/2,h:m.top};
    }

    resolveMoves() {
      // Collect contacts before applying damage so simultaneous swings can trade.
      const contacts = [];
      for (const f of this.fighters) {
        if (!active(f) || f.hitStop || !live(f) || f.move.throw || f.caught) continue;
        const m = f.move;
        const box = this.box(f,m);
        if (!f.fired) {
          f.fired = true;
          this.callbacks.sound(m.fx,{id:f.character.id,move:m,x:f.x});
          if (m.aimFrames) contacts.push({f,m,attack:f.attack,shot:true});
          else if (m.shot) this.fire(f,m);
          else if (f.character.id!=="ava" || m.key==="grab") {
            this.effect(m.fx,box.x,box.y,swingSize(m,box),m.smash || m.special ? 21 : 14,f.facing,
              (m.step || m.boost || m.guard) ? f : null, f.character.kit.theme, m);
          }
          if (m.recoil) f.damage += m.recoil;
        }
        if (m.shot || m.guard) continue;
        const pulse = m.pulse ? Math.floor((f.moveFrame-m.start)/m.pulse) : 0;
        const last = !m.pulse || pulse === Math.floor((m.end-m.start)/m.pulse);
        for (const t of this.fighters) {
          if (t === f || !active(t) || t.invulnerable || t.hitStop || t.caught ||
            f.moveContacts.get(t.side) === pulse) continue;
          if (Math.abs(t.x-box.x) > box.w+t.width*.40 ||
            Math.abs(t.y-t.height*.5-box.y) > box.h+t.height*.46) continue;
          f.moveContacts.set(t.side,pulse);
          const sign = Math.sign(t.x-f.x) || f.facing;
          const tip = m.tip && (m.key === "dair" ? t.y-t.height/2 > f.y+10 :
            Math.abs(t.x-f.x) > Math.max(m.reach,-m.back)*.77);
          contacts.push({f,t,m,sign,tip,last,bonus:f.bonus,attack:f.attack});
          if (m.key === "grab") break;
        }
      }
      for (const {f,t,m,sign,tip,last,bonus,attack,shot} of contacts) {
        if (shot) this.longShot(f,m,attack);
        else if (m.key === "grab") {
          if (!f.stun && !f.caught && !t.caught && !t.holding && !t.invulnerable) this.grab(f,t);
        } else this.hit(f,t,m,sign,{tip,last,bonus,attack});
      }
    }

    grab(f,t) {
      this.interrupt(t);
      t.caught = f;
      this.callbacks.sound("grab",{x:t.x});
      f.holding = t;
      f.holdTime = 0;
      f.move = null;
      f.vx = t.vx = t.vy = t.stun = 0;
      t.ground = null;
      this.effect("seal",t.x,t.y-28,86,15);
    }

    hold(f) {
      const t = f.holding;
      t.x = f.x + f.facing*(f.width+t.width)*.33;
      t.y = f.y-5;
      f.holdTime++;
      const dir = axis(f.input);
      if (f.holdTime < 5 || (!dir && !vertical(f.input) && f.holdTime < 31)) return;
      const key = f.input.up ? "throwU" : f.input.down ? "throwD" : dir === -f.facing ? "throwB" : "throwF";
      this.release(f);
      this.startMove(f,key);
      this.callbacks.sound("throwit");
      this.hit(f,t,f.move,key === "throwB" ? -f.facing : f.facing);
    }

    release(f) {
      if (f.holding) f.holding.caught = null;
      if (f.caught) f.caught.holding = null;
      f.caught = f.holding = null;
    }

    interrupt(f) {
      this.release(f);
      f.ledge = f.move = f.charging = f.queued = null;
      f.charge = f.jumpStart = f.float = f.lag = f.dodge = f.slide = f.run = f.follow = 0;
      f.shielding = f.fastFall = false;
    }

    longShot(f,m,attack) {
      const {x:dx,y:dy}=attack.aim;
      const x=rifleX(f),y=rifleY(f);
      const hits=this.fighters.filter(t=>t!==f && active(t) && !t.invulnerable && !t.caught && !t.hitStop)
        .map(t=>({t,d:rayContact(x,y,dx,dy,t,m.radius)})).filter(h=>Number.isFinite(h.d)).sort((a,b)=>a.d-b.d);
      let end=1800;
      const sign=Math.sign(dx)||f.facing;
      for (const {t,d} of hits) {
        if (live(t) && t.move.guard==="reflect") {
          end=d;
          this.cue(t,"REFLECT");
          this.callbacks.sound("guard2");
          this.effect("guard2",t.x,t.y-t.height/2,94,16);
          this.tracers.push({x:x+d*dx,y:y+d*dy,dx:-dx,dy:-dy,end:1800,age:0,reflected:true});
          if (!f.invulnerable) this.hit(t,f,m,-sign,{projectile:true,attack:{},bonus:.28});
          break;
        }
        const blocked=t.shielding || (live(t) && t.move.guard==="counter");
        this.hit(f,t,m,sign,{projectile:true,attack});
        if (blocked) { end=d; break; }
      }
      this.tracers.push({x,y,dx,dy,end,age:0});
      this.burst(x+dx*72,y+dy*72,"#ffdb5a",7,3);
      if (!f.stun) f.vx-=dx*3.4;
    }

    fire(f,m) {
      if (m.trap) this.projectiles = this.projectiles.filter(p => p.source !== f || !p.move.trap);
      const speed = m.speed*(1+f.bonus*.57);
      for (const offset of m.spread ? [-.31,0,.31] : [0]) {
        this.projectiles.push({owner:f,source:f,move:m,item:m.item,bonus:f.bonus,attack:f.attack,
          x:f.x+f.facing*(f.width*.41+5), y:f.y-(m.roll ? Math.round(m.radius*.9) : f.height*.48),
          ground:m.roll && f.ground===0 && this.config.stage.ridge ? 0 : null,
          vx:f.facing*speed,vy:(m.vy||0)+speed*offset,life:m.life,age:0,
          spin:0, spinDirection:f.facing, bounces:m.bounces||0, radius:m.radius*(1+f.bonus*.79), contacts:new Set()});
      }
      this.effect(m.fx,f.x+f.facing*32,f.y-f.height*.5,106+f.bonus*50,15,f.facing,null,f.character.kit.theme,m);
    }

    travel(p) {
      const m = p.move;
      p.age++;
      if (--p.life<=0 || !active(p.source)) return false;
      if (m.fuse && p.age >= m.fuse) {
        this.effect("boom2",p.x,p.y,m.blast*2.95,24);
        this.callbacks.sound("boom2");
        for (const t of this.fighters) {
          if (t !== p.owner && active(t) && !t.invulnerable && !t.caught &&
            Math.hypot(t.x-p.x,t.y-t.height/2-p.y) <= m.blast+t.width*.32) {
            this.hit(p.owner,t,m,Math.sign(t.x-p.x)||1,{projectile:true,attack:p.attack});
          }
        }
        return false;
      }
      if (p.planted) return true;
      if (p.item==="mae") p.spin += p.spinDirection*(.12+.009*Math.hypot(p.vx,p.vy));
      if (m.returnAt && (p.age >= m.returnAt || p.spent) && !p.reflected) {
        if (!p.returning) { p.contacts.clear(); p.returning = true; }
        const dx = p.owner.x-p.x, dy = p.owner.y-p.owner.height/2-p.y;
        const dist = Math.hypot(dx,dy);
        if (dist < 20) return false;
        p.vx = dx/dist*14;
        p.vy = dy/dist*14;
      } else if (m.gravity || m.roll) p.vy += m.gravity || .64;
      p.x += p.vx;
      const old = p.y;
      p.y += p.vy;
      const terrain = this.config.stage.walkOff;
      if (terrain && !m.roll && !m.trap && !m.bounces && p.y >= this.surfaceY(0,p.x)) {
        if (!m.returnAt || p.reflected) {
          this.effect("dust",p.x,p.y,46,10);
          return false;
        }
        p.returning = true;
        p.y = this.surfaceY(0,p.x)-7;
      }
      if (!p.returning && (p.vy >= 0 || terrain) && (m.roll || m.trap || m.bounces)) {
        const h = m.roll ? Math.round((p.radius || 10)*.9) : m.item==="beef" ? 15 : m.item==="mae" ? p.radius : 7;
        const surface = this.platforms.findIndex(([x,y,w],i) =>
          p.x >= x && p.x <= x+w && (i===0 && this.config.stage.ridge
            ? (m.roll && p.ground===i) || p.y+h >= this.surfaceY(i,p.x)
            : old+h <= (p.ground===i ? y : this.previousPlatforms[i][1])+.01 && p.y+h >= y));
        p.ground = null;
        if (surface>=0) {
          p.y = this.surfaceY(surface,p.x)-h;
          if (m.roll || m.trap) p.ground = surface;
          if (m.trap) {
            p.planted = true;
            p.vx = p.vy = 0;
            this.effect("seal",p.x,p.y,58,15);
          } else if (m.roll) p.vy = 0;
          else if (m.item==="mae") {
            if (!p.bounces) p.spent=true;
            else {
              p.bounces--;
              p.vx*=.8;
              p.vy=-Math.max(2.4,Math.abs(p.vy)*.72);
              this.effect("petal",p.x,p.y,56,12);
              this.callbacks.sound("tap",{x:p.x,gain:.55});
            }
          }
          else if (m.item==="grenade") {
            p.vx*=.52;
            p.vy=-Math.abs(p.vy)*.56;
            if (!p.bounces-- || Math.abs(p.vy)<1.6) {
              p.ground=surface;
              p.planted=true;
              p.vx=p.vy=0;
            }
            this.callbacks.sound("tickSteel",{x:p.x});
          }
          else if (p.bounces-- > 0) p.vy = -Math.max(3,Math.abs(p.vy)*.76);
          else return false;
        }
      }
      return p.y < height+90 && p.x > -100 && p.x < width+100;
    }

    updateProjectiles() {
      this.projectiles = this.projectiles.filter(p => {
        if (!this.travel(p)) return false;
        const m = p.move;
        if (p.spent || m.fuse || (m.trap && (!p.planted || p.age < 18))) return true;
        for (const t of this.fighters) {
          if (t === p.owner || !active(t) || t.invulnerable || t.hitStop || t.caught || p.contacts.has(t.side)) continue;
          if (Math.abs(p.x-t.x)>p.radius+t.width*.45 || Math.abs(p.y-t.y+t.height/2)>p.radius+t.height*.46) continue;
          const mirror = live(t) && t.move.guard === "reflect";
          if ((mirror || (t.shielding && t.shieldAge<=3)) && !p.planted) {
            if (p.item === "mae") {
              p.spent = true;
              this.cue(t,"RETURN");
              this.effect("guard2",t.x,t.y-t.height/2,98,17);
              this.callbacks.sound("guard2");
              break;
            }
            p.owner = t;
            p.attack = {};
            p.reflected = true;
            p.returning = false;
            p.vx = -Math.sign(p.vx || 1)*Math.min(20,Math.abs(p.vx)*1.28);
            p.bonus = Math.min(1,p.bonus+.28);
            p.contacts.clear();
            p.life = Math.max(38,p.life);
            if (mirror) t.damage = Math.max(0,t.damage-(t.move.heal||0));
            this.effect("guard2",t.x,t.y-t.height/2,98,17);
            this.cue(t,"REFLECT");
            this.callbacks.sound("guard2");
            break;
          }
          p.contacts.add(t.side);
          this.hit(p.owner,t,m,Math.sign(p.vx) || Math.sign(t.x-p.x) || 1,{bonus:p.bonus,projectile:true,attack:p.attack});
          if (p.item === "mae") { p.spent = true; break; }
          if (!m.pierce) return false;
        }
        return true;
      });
    }

    useShield(f, cost) {
      f.shield = Math.max(0, f.shield - cost);
      if (f.shield > 0) return;
      f.shielding = false;
      this.effect("stun",f.x,f.y-44,120,34);
      this.cue(f,"BREAK");
      f.stun = 75;
      f.tech = 0;
      f.techLock = 75;
      f.ground = null;
      f.vy = -7.3;
      f.vx = 0;
      this.burst(f.x, f.y - f.height / 2, "#c3d8ff", 22, 7.2);
      this.callbacks.sound("break");
    }

    likelyKnockout(f) {
      // The real arc can veto a KO (landing or losing upward momentum).
      // A spike must also clear the bottom on its own, without gravity's help.
      let {x,y,vx,vy} = f;
      const spikeEnd = y + clamp(vy,0,fallLimit)*(f.stun-1);
      const stage = this.config.stage;
      const start = this.elapsed + f.hitStop;
      let previous = art.platformsAt(stage,start/60);
      for (let i=1; i<f.stun; i++) {
        const platforms = art.platformsAt(stage,(start+i)/60);
        const oldY = y;
        vx *= airDrag;
        vy = Math.min(vy+f.kit.gravity,fallLimit);
        x += vx;
        y += vy;
        if ((vy>=0 || stage.ridge) && this.landingSurface(x,oldY,y,f.drop>i,platforms,previous)!==null) return false;
        if (this.outOfBounds(x,y)) return y<0 || this.outOfBounds(x,spikeEnd);
        previous = platforms;
      }
      return false;
    }

    hit(a,t,m,sign,{bonus=0,tip=false,last=true,projectile=false,counter=false,attack=a?.attack}={}) {
      const center = t.y-t.height/2;
      if (a && !counter && !m.throw && live(t) && t.move.guard === "counter") {
        const reply = t.move;
        t.moveFrame = reply.end+1;
        t.invulnerable = 14;
        this.cue(t,"COUNTER");
        this.effect("counter",t.x,center,156,20);
        this.callbacks.sound("counter");
        if (!projectile || Math.abs(a.x-t.x) < reply.reach+24)
          this.hit(t,a,reply,-sign,{counter:true,bonus:Math.min(.6,m.damage/32)});
        return;
      }
      if (t.shielding && !m.throw && !m.unblockable) {
        const perfect = t.shieldAge <= 3;
        if (!perfect) {
          this.useShield(t,m.damage*(2.24+bonus));
          t.vx += sign*3.6;
        } else {
          this.cue(t,"PERFECT");
          if (!projectile) a.hitStop = 8;
        }
        this.effect(perfect ? "guard2" : "guard",t.x,center,112,14);
        this.callbacks.sound(perfect ? "guard2" : "block");
        return;
      }

      // Count a swing once, even if it catches three people or hits again on return.
      const repeated = attack?.repeated ?? a?.stale.filter(key => key === m.key).length ?? 0;
      const scale = (1+bonus*.4)*(tip ? m.tip : 1)*(1-repeated*.045);
      const damage = m.damage*(a?.character.power ?? 1)*scale*(last ? 1 : .24);
      if (a && last && attack?.repeated === undefined) {
        if (attack) attack.repeated = repeated;
        a.stale.unshift(m.key);
        a.stale.length = Math.min(a.stale.length,6);
      }
      const armored = a && !m.throw && t.move?.armor >= damage && t.moveFrame <= t.move.end;
      const force = (m.base + (t.damage+damage)*m.growth)*(1+bonus*.26)*(tip ? 1.16 : 1)
        * (t.charging ? 1.13 : 1)*(1-repeated*.028) / t.character.weight;
      t.damage += damage;
      if (damage>0) t.flashUntil=this.tickNumber+7;
      // Traffic can finish a launch but doesn't create a fighter combo or steal KO credit.
      if (a) {
        const chain = a.comboTime && a.comboTarget === t.side && (t.stun || t.hitStop);
        a.lastContact = t.lastContact = this.tickNumber;
        a.dealt += damage;
        a.lastDamage = damage;
        a.combo = chain ? a.combo+1 : 1;
        a.comboDamage = (chain ? a.comboDamage : 0)+damage;
        a.comboTime = 55;
        a.comboTarget = t.side;
        t.lastHit = {side:a.side,frame:this.tickNumber};
      }
      if (m.slow) t.slow = m.slow;
      if (armored) {
        this.cue(t,"ARMOR");
        this.effect("guard",t.x,center,94,14);
        this.callbacks.sound("block");
        return;
      }
      const air = t.ground === null;
      this.interrupt(t);
      const angle = (m.angle < 0 && !air ? 66 : m.angle)*Math.PI/180;
      if (last) {
        const pull = m.pull && Math.abs(a.x-t.x)>38;
        t.vx = pull ? -sign*clamp(Math.abs(a.x-t.x)*.065,4,15) : sign*force*Math.cos(angle);
        t.vy = pull ? -4 : -Math.sin(angle)*force-(angle>=0 ? 1.35 : 0);
        t.stun = Math.round(clamp(force*1.61,10,48));
        if (m.bounce) {
          a.ground = null;
          a.vy = -m.bounce;
          a.fastFall = false;
          a.move = null;
        }
      } else {
        // Early hits carry an opponent toward the next swing.
        t.vx = a.vx + (a.x+sign*24-t.x)*.12;
        t.vy = a.vy-1.8;
        t.stun = m.pulse+5;
      }
      t.ground = null;
      t.invulnerable = last ? 4 : 1;
      t.launched = last;
      t.hitStop = last ? Math.round(clamp(2+damage*.26,3,9)) : 2;
      if (!projectile) a.hitStop = Math.max(a.hitStop,t.hitStop);
      const strong = last && (force>14 || tip);
      if (tip) this.cue(a,"SWEET SPOT");
      this.shake = Math.max(this.shake,last ? clamp(force*.38,2,12) : 1);
      if (strong && !this.config.reduceMotion && this.tickNumber>=this.nextImpact &&
          t.x>=0 && t.x<=width && center>=0 && center<=height && this.likelyKnockout(t)) {
        const finalStock = t.stocks===1 && this.config.mode!=="training";
        this.impact = {x:t.x-sign*9, y:center, age:0, duration:finalStock ? 15 : 11};
        this.nextImpact = this.tickNumber+60;
      }
      this.effect(strong ? "crit" : "hit",t.x-sign*9,center,strong ? 202 : 114,strong ? 20 : 14,sign);
      const id=a?.character.id;
      const color=m.item==="paint" || (id==="cami" && !m.special) ? "#ff49ad"
        : id==="ava" ? "#d687ff" : id==="mom" ? "#ff79ae" : id==="zia" ? "#69fcff" : strong ? "#ff941a" : "#fff24b";
      this.burst(t.x-sign*10,center,color,strong ? 13 : 6,3+force*.19);
      const hitSound=!a ? "crash"
        : id==="ava" && !m.throw ? (strong ? "haymaker" : m.kick ? "boot" : "punch")
        : id==="zia" && strong ? "clang"
        : strong && (id==="dad" || id==="bryce") ? "thump" : strong ? "impact" : "hit";
      this.callbacks.sound(hitSound,{x:t.x});
    }

    knockout(f) {
      if (f.respawn) return;
      this.burst(clamp(f.x, 28, width - 28), clamp(f.y, 28, height - 116), sides[f.side], 34, 10);
      this.interrupt(f);
      this.effect("defeat",clamp(f.x,58,width-58),clamp(f.y,65,height-110),248,34);
      const sideExit=f.x<0 || f.x>width;
      this.blasts.push({age:0,side:f.side,
        x:sideExit ? (f.x<0 ? 0 : width) : clamp(f.x,65,width-65),
        y:sideExit ? clamp(f.y,68,height-113) : (f.y<0 ? 0 : height),
        angle:sideExit ? Math.sign(f.x-width/2)*Math.PI/2 : f.y<0 ? 0 : Math.PI});
      this.shake = 12;
      f.falls++;
      if (f.lastHit && this.tickNumber - f.lastHit.frame < 300) {
        const scorer=this.fightersBySide.get(f.lastHit.side);
        scorer.kos++;
        scorer.quoteUntil=this.tickNumber+138;
      }
      else f.selfDestructs++;
      if (this.config.mode !== "training" && --f.stocks === 0) f.eliminatedAt = this.tickNumber;
      f.respawn = 66;
      if (this.config.stage.id==="westport" && f.y>height) this.callbacks.sound("splash",{x:f.x});
      this.callbacks.sound(f.character.id==="magnus" ? "dogFall" : "ko",{x:f.x});
    }

    checkEnd() {
      if (this.config.mode === "training") return;
      const time = this.config.minutes > 0 && this.elapsed >= this.config.minutes * 3600;
      if (!time && this.fighters.filter(f => f.stocks > 0).length > 1) return;
      const compare = (a, b) => b.stocks - a.stocks
        || (a.stocks === 0 ? b.eliminatedAt - a.eliminatedAt : Math.round(a.damage) - Math.round(b.damage));
      const order = [...this.fighters].sort(compare);
      let place = 1;
      const ranks = Object.fromEntries(order.map((fighter, i) => {
        if (i > 0 && compare(order[i - 1], fighter) !== 0) place = i + 1;
        return [fighter.side, place];
      }));
      this.finished = true;
      this.finishDelay = 79;
      this.outcome = { winner: compare(order[0], order[1]) === 0 ? null : order[0].side,
        reason: time ? "Time out" : "Game set", ranks };
      this.call(time ? "TIME!" : "GAME!", "finish");
    }

    cpu(f) {
      const distanceTo = other => Math.hypot(other.x - f.x, other.y - f.y) + (other.respawn ? 2000 : 0);
      const p = this.fighters.filter(other => other !== f && other.stocks > 0)
        .sort((a,b) => distanceTo(a) - distanceTo(b))[0];
      if (!p) return neutral;
      if (f.move?.aimFrames && !f.fired) {
        return {special:f.moveFrame<f.move.start-1,aim:{x:p.x-rifleX(f),y:p.y-p.height*.5-rifleY(f)}};
      }
      const nearestBase = fighter => {
        let best = 0, gap = Infinity;
        for (let i=0; i<this.baseCount; i++) {
          const [x,,w] = this.platforms[i];
          const d = Math.max(x-fighter.x, fighter.x-x-w, 0);
          if (d < gap) { gap = d; best = i; }
        }
        return best;
      };
      const base = nearestBase(f);
      const [left,,w] = this.platforms[base], right = left+w;
      const y = this.surfaceY(base,f.x);
      const offstage = f.x < left+11 || f.x > right-11 || f.y > y+12;
      const rank = this.config.difficulty;
      const hard = rank === "hard", easy = rank === "easy";
      const inward = {left:f.x>left+w/2,right:f.x<=left+w/2};
      if (f.hitStop || f.stun) {
        if (easy) return neutral;
        return {...inward,up:Math.abs(f.vx)>10,shield:hard && f.vy>4 && f.y>y-75 && !f.techLock};
      }
      if (f.jumpStart) return {...f.input,jump:true};
      if (this.car && f.ground===0 && !f.move && !f.charging && !f.holding && !f.lag && !f.dodge) {
        const {x,dir,speed} = this.car;
        const arrival = ((f.x-x)*dir-80)/speed;
        if (arrival>0 && arrival<=(hard ? 17 : easy ? 7 : 13)) return {jump:true};
      }
      // Commit to one crossing at a time, even if the opponent changes direction mid-jump.
      if (f.ground !== null || f.ledge) f.crossing = null;
      const target = nearestBase(p);
      if (target !== base && f.ground !== null && !f.move && !f.lag && !f.holding && !f.charging && !p.respawn) {
        const dir = Math.sign(target - base);
        const [x,,width] = this.platforms[f.ground];
        const edge = dir > 0 ? x+width-f.x : f.x-x;
        const jump = edge < 42 && !f.input.jump;
        if (jump) f.crossing = base + dir;
        return {left:dir<0,right:dir>0,jump};
      }
      if (f.crossing != null && f.ground === null) {
        const [x,top,width] = this.platforms[f.crossing];
        const dx = x+width/2-f.x;
        const rising = f.vy < 0;
        const jump = !rising && f.jumps>0 && !f.input.jump && (f.y>top-38 || Math.abs(dx)>width/2+40);
        const recover = !rising && !f.jumps && f.recovery && f.y>top-10 && !f.input.special;
        return {left:dx< -18,right:dx>18,jump,up:recover,special:recover};
      }
      if ((offstage && f.ground === null) || f.ledge) {
        // Wait for a free frame so a button edge cannot expire in a rush's end lag.
        const ready = !f.move && !f.dodge && !f.lag;
        const jump = ready && f.vy>0 && f.y>y-70 && f.jumps>0 && !f.input.jump;
        const recover = ready && !jump && f.vy>=-.1 && f.y>y-44 && f.recovery && !f.input.special;
        return {...inward,jump,special:recover,up:recover};
      }
      if (f.holding) return p.damage>92 ? {left:f.x<left+w/2,right:f.x>=left+w/2} : {down:true};
      if (f.charging) return {heavy:f.charge<(hard ? 9 : 4),special:f.charge<21};
      const x = p.respawn ? left+w/2 : clamp(p.x,left+35,right-35);
      const dx = x-f.x, dy = p.y-f.y, distance = Math.abs(dx);
      const seek = {left:dx < -19,right:dx > 19};
      const runway = dx < 0 ? f.x-left : right-f.x;
      const safe = move => !move.step || runway > 34+move.step*(move.end-move.start+(move.hop ? 9 : 4));
      if (f.cpuWait>0) f.cpuWait--;
      if (f.move || f.dodge || f.lag || p.respawn) return f.move?.boost ? inward : seek;
      const sameLevel = Math.abs(dy)<60;
      const close = distance < f.kit.moves.tilt.reach+p.width*.36 && sameLevel;
      const threat = !easy && this.projectiles.some(s => s.owner!==f && (f.x-s.x)*s.vx>0 &&
        Math.abs(s.x-f.x)<(hard ? 130 : 81) && Math.abs(s.y-f.y)<f.height+8);
      if ((threat || (close && p.move && !p.move.shot && p.moveFrame<=p.move.end)) &&
        f.ground!==null && f.shield>22 && !easy && (hard || this.tickNumber%61<24)) {
        if (hard && f.kit.moves.down.guard && !f.input.special && Math.random()<.25) return {down:true,special:true};
        return {shield:true};
      }
      if (f.cpuWait || f.input.light || f.input.special || f.input.heavy || f.input.grab) {
        if (close && f.ground!==null) return neutral;
        return seek;
      }
      const wait = () => { f.cpuWait = (easy ? 32 : hard ? 7 : 16)+Math.floor(Math.random()*12); };
      if (close) {
        wait();
        const r = Math.random();
        f.facing = Math.sign(p.x-f.x)||f.facing;
        if (p.shielding && distance<46 && !easy) return {grab:true};
        if (f.kit.moves.neutral.chargeable && !f.kit.moves.neutral.shot && r<.13 && safe(f.kit.moves.neutral)) return {special:true};
        if (f.ground===null) return {...seek,light:true,down:dy>24,up:dy< -26};
        if (r < (p.damage>78 ? .52 : .2)) return {heavy:true,up:dy< -20,down:r<.07 || !safe(f.kit.moves.forwardSmash)};
        if (r>.87 && !f.kit.moves.down.guard) return {special:true,down:true};
        if (r>.74 && safe(f.kit.moves.side)) return {special:true,...seek};
        return {light:true,up:dy< -20,down:r<.37,...(distance>44 && safe(f.kit.moves.running) ? seek : {})};
      }
      if (dy< -46 && distance<160 && (f.ground!==null || f.vy>1)) {
        // Break synchronized jumps when both CPUs keep passing each other.
        if (this.tickNumber-(f.lastContact || 0)>300) {
          if (f.ground!==null && distance<50 && dy>-160 && p.vy>0) {
            wait();
            return {up:true,heavy:true};
          }
          if (Math.random()<.42) {
            wait();
            return seek;
          }
        }
        f.cpuWait = 14;
        return {...seek,jump:true};
      }
      if (dy>46 && distance<100 && f.ground>=this.baseCount) { f.cpuWait=12; return {down:true}; }
      if (sameLevel && distance>95 && distance<(f.kit.moves.neutral.aimFrames ? 825 : 415) && Math.random()<(easy ? .013 : hard ? .07 : .037)) {
        const {neutral:basic,side} = f.kit.moves;
        f.facing = Math.sign(dx);
        if (f.kit.moves.down.item==="grenade" && distance<302 && Math.random()<.45) { wait(); return {down:true,special:true}; }
        if (basic.shot && (!side.shot || Math.random()<.64)) { wait(); return {special:true}; }
        if (side.shot || (distance < 174 && side.step && safe(side))) { wait(); return {...seek,special:true}; }
        if (distance < 143 && basic.step && safe(basic)) { wait(); return {special:true}; }
      }
      return seek;
    }

    cue(f,text) {
      f.cue = text;
      f.cueTime = 36;
    }

    effect(key,x,y,size,life,facing=1,anchor=null,theme=null,move=null) {
      const image = strips.get(key);
      if (!image) return;
      if (this.effects.length>=42) this.effects.shift();
      y -= size*(effectLift[key] || 0);
      const behind = !!anchor || backEffects.has(key) || (key==="crit" && !!this.impact)
        || (size>=160 && (key==="boom" || key==="boom2"));
      this.effects.push({image,theme,move,contact:key==="crit" || key==="hit" || key==="guard2",x,y,dx:x-(anchor?.x||0),dy:y-(anchor?.y||0),size,life,age:0,facing,anchor,behind});
    }

    burst(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const force = Math.random() * speed + 1;
        const life = 12 + Math.random() * 21;
        this.particles.push({ x, y, color, life, max: life, angle, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force, size: 2 + Math.random() * 6 });
      }
    }

    advanceParticles() {
      this.shake *= .82;
      this.blasts=this.blasts.filter(b=>++b.age<42);
      this.tracers=this.tracers.filter(t=>++t.age<10);
      this.effects = this.effects.filter(e => ++e.age<e.life);
      this.particles = this.particles.filter(p => p.life > 0);
      for (const p of this.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += .09;
        p.life--;
      }
    }

    updateHUD() {
      const { minutes, mode } = this.config;
      const clock = minutes && mode !== "training" ? Math.max(0, Math.ceil(minutes * 60 - this.elapsed / 60)) : null;
      const display = clock === null ? null : `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, "0")}`;
      const signature = [display, ...this.fighters.flatMap(f => [Math.floor(f.damage), f.stocks, f.kos])].join("|");
      if (signature === this.lastHUD) return;
      this.lastHUD = signature;
      this.callbacks.hud(display, this.fighters);
    }

    // The stage is locked to 1:1 except during the frozen frames of a KO hit.
    // Anchor the pulse at the original contact, never at a moving fighter.
    applyImpact(ctx) {
      if (this.config.reduceMotion) return;
      const hit=this.impact;
      if (hit) {
        const t=hit.age/(hit.duration-1);
        const zoom=1+.14*Math.sin(Math.PI*t)**2;
        const x=clamp(hit.x,0,width), y=clamp(hit.y,0,height);
        ctx.translate(x*(1-zoom),y*(1-zoom));
        ctx.scale(zoom,zoom);
      }
      if (this.shake<.5) return;
      const phase=this.tickNumber+(hit?.age ?? 0);
      const strength=this.shake;
      ctx.translate(Math.round(Math.sin(phase*2.1)*strength),
        Math.round(Math.cos(phase*2.9)*strength*.52));
    }

    drawSpeedLines() {
      const hit=this.impact, ctx=this.ctx;
      const t=(hit.age+1)/hit.duration;
      const cx=hit.x, cy=hit.y;
      ctx.save();
      ctx.translate(hit.x,hit.y);
      // Polar streaks in screen pixels. Keep the contact and nearby faces clear.
      const mask=ctx.createRadialGradient(0,0,140,0,0,610);
      mask.addColorStop(0,"#0c093200");
      mask.addColorStop(.5,"#0c09325e");
      mask.addColorStop(1,"#080728c4");
      const fade=.58*Math.min(1,t*5,(1-t)*3);
      ctx.globalAlpha=fade;
      ctx.fillStyle=mask;
      ctx.fillRect(-cx,-cy,width,height);
      const lines=ctx.createRadialGradient(0,0,146,0,0,560);
      lines.addColorStop(0,"#fffde600");
      lines.addColorStop(.43,"#fffde6bd");
      lines.addColorStop(1,"#ffffff");
      ctx.fillStyle=lines;
      // Keep the rays stationary during hit stop and fade the overlay only.
      const noise=n=>Math.abs(Math.sin(n*63.127)*43758.5453 % 1);
      for (let i=0;i<168;i++) {
        const a=(i+noise(i+4)*.9)*Math.PI*2/168;
        const dx=Math.cos(a), dy=Math.sin(a);
        const edge=Math.min((dx>0 ? width-cx : cx)/Math.abs(dx),
          (dy>0 ? height-cy : cy)/Math.abs(dy));
        if (edge<165) continue;
        const tip=Math.max(146,edge*(.24+.58*noise(i)));
        const outer=edge+24;
        const spread=1+Math.pow(noise(i+19),3)*outer*.019;
        ctx.globalAlpha=fade*(.28+.72*noise(i+43));
        ctx.beginPath();
        ctx.moveTo(dx*tip,dy*tip);
        ctx.lineTo(dx*outer-dy*spread,dy*outer+dx*spread);
        ctx.lineTo(dx*outer+dy*spread,dy*outer-dx*spread);
        ctx.fill();
      }
      ctx.restore();
    }

    drawBlasts() {
      const ctx=this.ctx;
      for (const b of this.blasts) {
        const t=b.age/42, color=sides[b.side], still=this.config.reduceMotion;
        const length=still ? 215 : 470+130*Math.sin(t*Math.PI);
        const r=still ? 35 : 26+40*Math.sin(Math.PI*Math.min(1,t*2))+14*(1-t);
        ctx.save();
        ctx.translate(b.x,b.y);
        ctx.rotate(b.angle);
        ctx.globalAlpha=effectFade(t)*(still ? .56 : 1);
        // A shaded silhouette behind the white core keeps it legible over snow.
        const beam=ctx.createLinearGradient(-r,0,r,0);
        for(const [stop,c] of [[0,"#11133700"],[.1,"#14122f88"],[.19,color],[.37,"#ffffff"],[.63,"#ffffff"],[.81,color],[.9,"#14122f88"],[1,"#11133700"]]) beam.addColorStop(stop,c);
        ctx.fillStyle=beam;
        ctx.beginPath();
        ctx.moveTo(-r,-12);ctx.lineTo(-r*.74,length*.34);ctx.lineTo(0,length);
        ctx.lineTo(r*.74,length*.34);ctx.lineTo(r,-12);ctx.closePath();ctx.fill();
        for (let i=0;i<10;i++) {
          const x=(i%2?1:-1)*r*(.7+i*.082);
          const y=length*((i*.37+(still?0:t*1.8))%1)*.77;
          art.line(ctx,[[x,y],[x*.74,y+length*(.08+i*.012)]],i%3?color:"white",2+i%4);
        }
        for (let i=0;i<3;i++) {
          const p=(t*1.4+i*.32)%1;
          art.oval(ctx,0,40+p*length*.42,r*(1+p*.85),r*(.24+p*.15),null,i===1?"white":color,5-3*p);
        }
        art.star(ctx,0,58,r*1.48,color,still?0:t*3);
        art.star(ctx,0,58,r*1.02,"#fff",still?0:-t*2);
        ctx.restore();
      }
    }

    draw() {
      const ctx = this.ctx;
      const time = this.tickNumber / 60;
      ctx.fillStyle = "#352346";
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      // Fill any slivers exposed by shake without changing the scale of the stage.
      if (!this.config.reduceMotion && this.shake>=.5) art.drawBackdrop(ctx,this.config.stage);
      this.applyImpact(ctx);
      art.drawStage(ctx, this.config.stage, this.elapsed/60, this.platforms);
      if (this.impact) this.drawSpeedLines();
      this.drawEffects(true);
      this.drawBlasts();
      for (const f of this.fighters) {
        if (f.respawn || f.stocks <= 0) continue;
        this.drawPlayer(f, time);
      }
      for (const p of this.projectiles) {
        const tone = p.owner.character.trim;
        if (p.item==="hook" && !p.reflected) {
          const ox=p.source.x, oy=p.source.y-p.source.height*.5;
          const yarn=[[ox,oy],[(ox+p.x)/2,(oy+p.y)/2+9],[p.x,p.y]];
          art.line(ctx,yarn,"#7f1342",4);
          art.line(ctx,yarn,"#ff8bb2",2.5);
        }
        if (p.planted) {
          const flash = p.move.fuse && p.move.fuse-p.age<18;
          art.oval(ctx,p.x,p.y+5,p.radius+4+Math.sin(time*11)*2,7,flash ? "#ff767695" : tone+"74",flash ? "#ffe08c" : sides[p.owner.side],2);
        } else art.oval(ctx,p.x-p.vx,p.y,p.radius*1.3,7,tone+"85",null);
        ctx.save();
        ctx.translate(p.x,p.y);
        if (p.item==="mae" && !this.config.reduceMotion) ctx.rotate(p.spin);
        ctx.shadowColor="#100928b0";
        ctx.shadowBlur=3;
        ctx.shadowOffsetY=1.5;
        const scale = Math.max(.9,p.radius/11);
        ctx.scale(scale,scale);
        art.drawItem(ctx,p.item,0,0,p.vx,p.item==="mae" ? p.age/60 : time,p.move.fuse-p.age);
        ctx.restore();
      }
      this.drawEffects(false);
      for (const tracer of this.tracers) art.drawTracer(ctx,tracer);
      for (const p of this.particles) {
        ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
        art.star(ctx, p.x, p.y, p.size * (.5 + ctx.globalAlpha), p.color, p.angle + time);
      }
      ctx.globalAlpha = 1;
      for (const f of this.fighters) {
        if (f.quoteUntil>this.tickNumber && active(f) && f.character.tagline) this.drawQuote(f);
      }
      if (this.config.mode === "training") this.drawTraining();
      ctx.restore();
    }

    drawQuote(f) {
      const ctx=this.ctx;
      ctx.save();
      ctx.font="bold 17px system-ui";
      ctx.textAlign="center";
      const lines=[""];
      for (const word of f.character.tagline.split(" ")) {
        const text=(lines.at(-1)+" "+word).trim();
        if (ctx.measureText(text).width>260 && lines.at(-1)) lines.push(word);
        else lines[lines.length-1]=text;
      }
      const w=Math.min(290,Math.max(...lines.map(line=>ctx.measureText(line).width))+24);
      const h=lines.length*21+12;
      const x=clamp(f.x,w/2+6,width-w/2-6);
      const y=clamp(f.y-f.height-50-h,8,height-h-8);
      ctx.globalAlpha=Math.min(1,(f.quoteUntil-this.tickNumber)/18);
      ctx.beginPath();
      ctx.roundRect(x-w/2,y,w,h,10);
      ctx.fillStyle="#080f26ee";
      ctx.fill();
      ctx.lineWidth=2;
      ctx.strokeStyle=sides[f.side];
      ctx.stroke();
      const tip=clamp(f.x,x-w/2+13,x+w/2-13);
      ctx.beginPath();
      ctx.moveTo(tip-7,y+h);ctx.lineTo(tip,y+h+9);ctx.lineTo(tip+7,y+h);
      ctx.fillStyle=sides[f.side];ctx.fill();
      ctx.fillStyle="white";
      lines.forEach((line,i)=>ctx.fillText(line,x,y+22+21*i,w-18));
      ctx.restore();
    }

    drawEffects(behind) {
      const ctx = this.ctx;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      for (const e of this.effects) {
        const {image,size,age,life,anchor} = e;
        if (e.behind !== behind || !image.naturalWidth) continue;
        const cell = image.naturalHeight;
        // Finish an attached effect at its last visible position if the fighter is KO'd.
        if (anchor && active(anchor)) {
          e.x = anchor.x+e.dx;
          e.y = anchor.y+e.dy;
        }
        const progress = age/Math.max(1,life-1);
        const index = Math.round(progress*(image.naturalWidth/cell-1));
        ctx.save();
        ctx.translate(e.x,e.y);
        ctx.scale(e.facing,1);
        ctx.globalAlpha = (this.config.reduceMotion ? .42 : behind ? .84 : .96)*effectFade(progress);
        if (e.contact || e.theme) {
          ctx.shadowColor="#0c092fe0";
          ctx.shadowBlur=e.contact ? 6 : 4;
          ctx.shadowOffsetY=1.5;
        }
        ctx.drawImage(image,index*cell,0,cell,cell,-size/2,-size/2,size,size);
        ctx.shadowBlur=ctx.shadowOffsetY=0;
        ctx.shadowColor="transparent";
        if (e.contact && progress<.5) {
          const r=size*(.12+progress*.41);
          art.oval(ctx,0,0,r,r,null,"#190d4588",4);
          art.oval(ctx,0,0,r,r,null,"#fff6bb",2);
          art.star(ctx,0,0,size*.18*(1-progress),"white",progress*.8);
        }
        if (e.theme && (e.move.smash || e.move.special || ["upper","running","uair"].includes(e.move.key))) {
          art.drawFlourish(ctx,e.theme,e.move,size,progress,this.config.reduceMotion);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    drawTraining() {
      const ctx = this.ctx;
      const f = this.fighters[0], m = f.lastMove;
      if (this.showBoxes) {
        for (const t of this.fighters.filter(active)) {
          ctx.fillStyle = "#29e7ff53";
          ctx.fillRect(t.x-t.width*.4,t.y-t.height*.96,t.width*.8,t.height*.92);
          if (live(t) && !t.move.shot && !t.move.throw && !t.move.guard) {
            const b = this.box(t,t.move);
            ctx.fillStyle = "#ff3d5099";
            ctx.fillRect(b.x-b.w,b.y-b.h,b.w*2,b.h*2);
          }
        }
        for (const p of this.projectiles) art.oval(ctx,p.x,p.y,p.radius,p.radius,"#ff3d5099",null);
      }
      ctx.setTransform(1,0,0,1,0,0);
      ctx.fillStyle = "#07122adc";
      ctx.fillRect(20,18,348,78);
      ctx.fillStyle = "#89dfff";
      ctx.fillRect(20,18,4,78);
      ctx.textAlign = "left";
      ctx.font = "italic 900 22px system-ui";
      ctx.fillText(m ? m.name : "Training",36,47);
      ctx.font = "bold 15px system-ui";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(m ? "Start "+m.start+"f    Active "+m.start+"–"+m.end+"f    Total "+m.time+"f" :
        "Pause for specials and hitboxes",36,72);
      ctx.fillStyle = "#ffdb72";
      ctx.textAlign = "right";
      ctx.fillText(f.lastDamage.toFixed(1)+"%",350,47);
    }

    drawPlayer(f, time) {
      const ctx = this.ctx;
      const airborne = f.ground === null;
      const color = sides[f.side];
      if (f.x < 22 || f.x > width - 22 || f.y < 55 || f.y > height + 54) {
        const x = clamp(f.x, 28, width-28);
        const y = clamp(f.y > height ? f.y - 35 : f.y - 25, 31, height-110);
        art.oval(ctx, x, y, 17, 17, "#2a1b3d", color, 3);
        ctx.fillStyle = color;
        ctx.font = "900 14px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(`P${f.side + 1}`, x, y + 5);
      }
      const centerY = f.y - f.height / 2;
      // Sample across the footprint so the tilt eases out over the crest.
      const span = f.width*.72;
      const slope = !airborne && this.config.stage.ridge
        ? Math.atan2(this.surfaceY(0,f.x+span/2)-this.surfaceY(0,f.x-span/2),span) : 0;
      if (!airborne) art.oval(ctx,f.x,f.y+1,f.width*.51,5,"#101a308f",null,0,slope);
      if (!f.hitStop && f.stun && Math.abs(f.vx) > 10) {
        for (let i = 4; i > 0; i--) art.oval(ctx, f.x - f.vx * i * .8, centerY - f.vy * i * .6, 10 + i * 2, 5 + i, color + "50", null);
      }
      const state = f.stun || f.caught ? "hurt" : f.dodge ? "dash" : f.shielding ? "shield" : f.charging ? "charge"
        : f.move?.boost ? "recover" : f.move?.special ? "special" : f.move || f.holding ? "attack"
        : airborne ? "jump" : Math.abs(f.vx)>1.4 ? "run" : "idle";
      if (state !== f.animation) {
        f.animation = state;
        f.animationStart = this.tickNumber;
      }
      const m = f.move;
      if (!this.impact && f.invulnerable && Math.floor(this.tickNumber/4)%2) ctx.globalAlpha = .57;
      if (m?.route==="tether" && f.attack.edge && f.moveFrame<19) {
        const edge=f.attack.edge;
        const path=[[f.x,centerY],[(edge.x+f.x)/2,(edge.y+centerY)/2+6],[edge.x,edge.y]];
        art.line(ctx,path,"#a01860",5);
        art.line(ctx,path,"#ffabcd",2);
        art.drawItem(ctx,"hook",edge.x,edge.y,f.facing,time);
      }
      if (f.character.id==="ava" && m && !m.throw && m.key!=="grab") {
        art.drawBrawler(ctx,f,this.box(f,m),time);
      }
      const away = f.character.item === "mae" && this.projectiles.some(p => p.source===f && p.item==="mae");
      const progress = m ? .18*Math.min(1,f.moveFrame/m.start) + .24*Math.max(0,(f.moveFrame-m.start)/(m.time-m.start)) :
        (this.tickNumber-f.animationStart)/60;
      ctx.save();
      ctx.translate(f.x,centerY);
      if (slope) {
        ctx.translate(0,f.height/2);
        ctx.rotate(slope*(f.character.shape==="capsule" ? .94 : .52));
        ctx.translate(0,-f.height/2-Math.abs(slope)*3);
      }
      if (f.jumpStart) ctx.scale(1.09,.84);
      const key = m && (f.character.moveSprites?.[m.key] ?? m.key);
      let spriteState = key && f.character.sprites[key] ? key : state;
      let spriteTime = this.config.reduceMotion ? .19 : progress;
      if (m?.aimFrames && !f.fired) spriteTime=0;
      if (spriteState==="downSmash" && f.character.sprites.driftFinish) {
        // Run both halves of the 360 across the entire move, including recovery.
        const phase = this.config.reduceMotion ? 3 : Math.min(11,Math.floor(12*f.moveFrame/m.time));
        if (phase>=6) spriteState="driftFinish";
        spriteTime=(phase%6+.01)/26;
      }
      const flash = Math.max(0,(f.flashUntil ?? 0)-this.tickNumber)/7;
      art.drawFighter(ctx,f.character,0,f.height/2+(f.jumpStart ? 6 : 0),1,f.facing,spriteState,
        spriteTime,away,flash*(this.config.reduceMotion ? .35 : this.impact ? .5 : .87));
      ctx.restore();
      ctx.globalAlpha = 1;
      if (f.character.id==="brant" && m && (m.phase || m.boost || m.shot || m.guard || m.smash)) {
        art.drawCode(ctx,f,m,this.config.reduceMotion);
      }
      if (f.character.id==="ava" && f.charging) art.drawBrawler(ctx,f,null,time);
      if (m?.aimFrames) art.drawRifle(ctx,f,rifleX(f),rifleY(f));
      if (m && live(f) && (m.bite || m.claw)) art.drawFangs(ctx,f,this.box(f,m));
      if (f.shielding || (live(f) && m.guard)) {
        art.drawShield(ctx,f,centerY,color,this.config.reduceMotion);
      }
      if (f.slow) art.oval(ctx,f.x,f.y-3,f.width/2,5,"#8af3d587","#bffff1",1.5);
      if (f.charging && f.character.id!=="ava") {
        const top = f.charging==="upSmash", low = f.charging==="downSmash";
        art.star(ctx,f.x+(top ? 0 : (f.width/2+7)*f.facing),
          top ? f.y-f.height-4 : low ? f.y-7 : centerY,7+f.charge*.24,f.character.kit.theme.color,time*4);
      }
      if (m && f.character.id!=="ava" && live(f) && !m.shot && !m.guard && !m.throw) {
        const b = this.box(f,m);
        ctx.save();
        ctx.translate(b.x,b.y);
        const visibility = effectFade((f.moveFrame-m.start)/(m.end-m.start+1));
        ctx.strokeStyle = f.character.kit.theme.color;
        ctx.lineWidth = m.smash ? 8 : 5;
        ctx.globalAlpha = visibility*(this.config.reduceMotion ? .4 : .86);
        ctx.beginPath();
        const angle = m.y < -53 ? -Math.PI/2 : m.y>=-12 ? Math.PI/2 : b.x<f.x ? Math.PI : 0;
        ctx.ellipse(0,0,b.w,b.h,0,angle-1.1,angle+1.1);
        ctx.save();
        ctx.strokeStyle="#101432b0";
        ctx.lineWidth+=3;
        ctx.stroke();
        ctx.restore();
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = m.smash ? 3 : 1.5;
        ctx.stroke();
        ctx.restore();
      }
      if (f.cueTime || (f.comboTime && f.combo>=2) || this.fighters.length>2) {
        const label = !f.cueTime && !(f.comboTime && f.combo>=2);
        const text = label ? "P"+(f.side+1) : f.cueTime ? f.cue : f.combo+" HITS  "+Math.round(f.comboDamage)+"%";
        ctx.textAlign = "center";
        ctx.font = "italic 900 16px system-ui";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#101933";
        ctx.fillStyle = label ? color : "#ffee92";
        ctx.strokeText(text,f.x,f.y-f.height-28);
        ctx.fillText(text,f.x,f.y-f.height-28);
      }
      art.drawMarker(ctx,f.side,f.x,f.y-f.height);
    }
  };
})();
