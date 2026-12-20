"use strict";

// Each ID is the disc and track number of a local MP3 in music/.
window.RumbleMusic = (() => {
  const themes = {
    arizona:"1-11", cabin:"1-09", arkansas:"1-16", headquarters:"1-17",
    westport:"1-10", plant:"1-45", rexburg:"1-30"
  };
  const victories = {
    brennan:"2-23", wes:"2-23", "anna-mae":"2-24", bryce:"2-20",
    blake:"2-25", hailey:"2-18", mom:"2-28", dad:"2-16",
    magnus:"2-26", brant:"2-19", jake:"2-27", cami:"2-21", ava:"2-22", zia:"2-17"
  };
  const menuTheme = "1-03";
  const menus = {home:menuTheme, select:menuTheme, stages:menuTheme, controls:"1-04"};
  const songs = window.RumbleFoley.songs;
  let current, fading, unlocked=false, paused=false, volume=0;
  let desired=menus.home, follow=null, lastTime=0;

  // Plain media elements stream MP3s directly from the extracted folder.
  // Routing file: URLs through a MediaElementAudioSource can silence them.
  function audible() {
    return unlocked && !paused && !document.hidden && volume>0;
  }

  function start(deck) {
    if (!deck || !audible() || deck.pending || !deck.player.paused || deck.failed) return;
    deck.pending = true;
    deck.player.play().catch(error => {
      // A gamepad gesture may require a later click or keypress to unlock audio.
      if (error.name !== "NotAllowedError" && error.name !== "AbortError") deck.failed = true;
    }).finally(() => { deck.pending=false; });
  }

  function silence() {
    fading?.player.pause();
    fading = null;
    current?.player.pause();
  }

  function sync() {
    if (!audible()) { silence(); return; }
    if (current && current.id!==desired) {
      fading?.player.pause();
      fading=current;
      current=null;
    }
    if (!desired) return;
    if (!current) {
      const spec = songs[desired];
      const player = new Audio("music/"+desired+".mp3");
      const deck = current = {id:desired,player,spec,fade:0};
      // Request audible playback from the start so autoplay rejection is observable.
      player.volume=spec.gain*volume*.01;
      player.onloadedmetadata=()=>{ if (spec.start) player.currentTime=spec.start; };
      player.onended=()=>{ if (current===deck) advance(); };
    }
    start(current);
  }

  function advance() {
    if (follow) {
      desired=follow;
      follow=null;
      sync();
    } else {
      current.player.currentTime=current.spec.start;
      start(current);
    }
  }

  function scene(screen,id) {
    paused=false;
    follow=null;
    if (screen==="arena") desired=themes[id];
    else if (screen==="results") {
      desired=victories[id] || menus.home;
      if (victories[id]) follow=menus.home;
    } else desired=menus[screen];
    sync();
    if (screen==="arena" && current?.id===desired) current.player.currentTime=current.spec.start;
  }

  function update(now) {
    const dt=Math.min(100,Math.max(0,now-lastTime));
    lastTime=now;
    if (!audible()) return;
    if (fading) {
      fading.fade=Math.max(0,fading.fade-dt/260);
      fading.player.volume=fading.spec.gain*volume*fading.fade;
      if (!fading.fade) { fading.player.pause(); fading=null; }
    }
    if (!current) return;
    const {player,spec}=current;
    if (!player.paused && player.currentTime>=spec.end) { advance(); return; }
    if (player.paused) return;
    current.fade=Math.min(1,current.fade+dt/(current.id.startsWith("2-") ? 70 : 320));
    player.volume=spec.gain*volume*current.fade;
  }

  return {
    themes, victories, scene, update,
    unlock() { unlocked=true; sync(); },
    setVolume(level) { volume=level; sync(); },
    pause(value) { paused=value; sync(); },
    finish() { desired=follow=null; sync(); },
    sync
  };
})();
