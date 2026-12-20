"use strict";

window.RumbleHand = class MenuHand {
  static targets = new WeakMap();

  constructor(canvas, menu, primary = true) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.menu = menu;
    this.primary = primary;
    this.selector = 'button:not(:disabled), select, input, a[href]';
    this.directions = new Map([
      ["ArrowLeft", "left"], ["KeyA", "left"], ["ArrowRight", "right"], ["KeyD", "right"],
      ["ArrowUp", "up"], ["KeyW", "up"], ["ArrowDown", "down"], ["KeyS", "down"]
    ]);
    this.held = new Set();
    this.target = null;
    this.mode = "";
    this.x = 0;
    this.y = 0;
    this.previous = 0;
    this.style = null;

    if (!primary) return;
    document.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      this.mode = "mouse";
      this.moveTo(event.clientX, event.clientY);
    }, { passive: true });
    document.addEventListener("pointerout", event => {
      if (this.mode === "mouse" && !event.relatedTarget) this.hide();
    });
    document.addEventListener("focusin", event => {
      if (this.mode !== "mouse" && event.target.matches(this.selector) && this.menu.enabled()) {
        this.centerOn(event.target);
      }
      this.paint();
    });
    window.addEventListener("scroll", () => this.refresh(), { passive: true });
    window.addEventListener("resize", () => { if (this.mode) this.moveTo(this.x, this.y); });
    window.addEventListener("blur", () => {
      this.held.clear();
      this.hide();
    });
  }

  moveTo(x, y) {
    this.x = Math.max(1, Math.min(window.innerWidth - 2, x));
    this.y = Math.max(1, Math.min(window.innerHeight - 2, y));
    this.refresh();
  }

  centerOn(element) {
    if (!element?.getClientRects().length) return;
    this.mode ||= "keys";
    const rect = element.getBoundingClientRect();
    this.moveTo(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  screenChanged() {
    this.setTarget(null);
    if (this.menu.enabled() && this.mode === "keys") this.centerOn(this.menu.initialTarget());
    else this.refresh();
  }

  setTarget(next) {
    if (next === this.target) return;
    if (this.target) {
      const previous = MenuHand.targets.get(this.target) - 1;
      MenuHand.targets.set(this.target, previous);
      this.target.classList.toggle("hand-target", previous > 0);
    }
    this.target = next;
    if (next) {
      MenuHand.targets.set(next, (MenuHand.targets.get(next) ?? 0) + 1);
      next.classList.add("hand-target");
    }
    this.menu.onTarget?.(next);
  }

  refresh() {
    const hit = this.mode && this.menu.enabled()
      ? document.elementFromPoint(this.x, this.y)?.closest(this.selector) : null;
    this.setTarget(hit && this.menu.scope().contains(hit) ? hit : null);
    this.paint();
  }

  paint() {
    const visible = Boolean(this.mode) && this.menu.enabled();
    this.canvas.hidden = !visible;
    if (this.primary) document.body.classList.toggle("has-menu-hand", visible);
    if (!visible) return;
    const [label, color] = this.menu.badge();
    if (label !== this.style) {
      this.style = window.RumbleArt.drawGlove(this.ctx, label, color) ? label : null;
    }
    this.canvas.style.left = `${this.x}px`;
    this.canvas.style.top = `${this.y}px`;
  }

  hide() {
    this.mode = "";
    this.setTarget(null);
    this.paint();
  }

  underTextControl() {
    return document.activeElement?.matches("input, select, textarea, [contenteditable='true']");
  }

  keyDown(event) {
    if (!this.menu.enabled() || event.altKey || event.ctrlKey || event.metaKey) return false;
    if (event.code === "Tab") {
      this.mode = "keys";
      return false;
    }
    if (this.underTextControl()) return false;
    if (this.directions.has(event.code)) {
      if (!this.mode) this.centerOn(this.menu.initialTarget());
      this.mode = "keys";
      this.held.add(event.code);
      return true;
    }
    if (event.code === "Enter" || event.code === "Space") {
      if (!event.repeat) this.activate();
      return true;
    }
    return false;
  }

  activate() {
    if (!this.menu.enabled()) return;
    if (!this.mode) this.centerOn(this.menu.initialTarget());
    this.refresh();
    if (!this.target) return;
    if (this.menu.activate?.(this, this.target)) return;
    if (this.target.matches("select, input")) this.target.focus();
    else this.target.click();
  }

  update(now, pad) {
    const seconds = this.previous ? Math.min(.04, (now - this.previous) / 1000) : 0;
    this.previous = now;
    if (!this.menu.enabled()) return;
    const moving = new Set([...this.held].map(code => this.directions.get(code)));
    const down = direction => Number(moving.has(direction) || Boolean(pad[direction]));
    const x = down("right") - down("left");
    const y = down("down") - down("up");
    if (!x && !y) return;
    if (!this.mode) this.centerOn(this.menu.initialTarget());
    this.mode = "keys";
    if (this.underTextControl() && !moving.size) document.activeElement.blur();
    const step = 490 * seconds / Math.hypot(x, y);
    const edge = 22;
    if ((y > 0 && this.y > window.innerHeight - edge) || (y < 0 && this.y < edge)) window.scrollBy(0, y * step);
    this.moveTo(this.x + x * step, this.y + y * step);
  }
};
