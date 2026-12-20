# TANNER FAMILY FIGHT 2026

Extract the ZIP and open [index.html](index.html) in a desktop browser. The game works offline and has no installation or build step. Keep the HTML, CSS, JavaScript, `effects/`, `music/` and `sprites/` together.

## Play

- **Solo Brawl** is a stock match against a CPU with three difficulty settings.
- **Local Versus** supports two to four fighters. Mix computers, gamepads, and up to four keyboard layouts.
- **Training** gives you unlimited time and stocks with a stationary target.

Solo Brawl and Local Versus default to **three stocks with no time limit**. You can change both settings on the stage select screen.

On Fighter Select, move a glove to join. The first active input takes P1, followed by P2, P3 and P4. A connected gamepad waits for input. The mouse and WASD share one glove. Each other keyboard layout and gamepad has its own. Your controls stay with your slot for the match.

Your glove starts with a puck. Point at a tile to preview the fighter in your panel, then click or press Jump or controller A to place the puck. Any free glove can move any placed puck. A drag that misses the roster keeps the puck in hand. Escape or controller B restores the previous pick if you have one.

In Local Versus, click a panel to cycle **N/A → CPU → Player → N/A**. CPU slots start with a random fighter. A player enabled by hand can join with a new device or use a free keyboard layout. N/A slots sit out. Commit all active picks with at least two fighters to unlock stage selection. Solo and Training reserve the second panel for the CPU or dummy.

| Action | WASD | Arrows | TFGH | Numpad | Gamepad |
| --- | --- | --- | --- | --- | --- |
| Move | A / D | Left / Right | F / H | Num 4 / 6 | Left stick or D-pad |
| Aim / Drop | W / S | Up / Down | T / G | Num 8 / 5 | Left stick or D-pad |
| Jump | Space | Right Shift | V | Num 0 | A / Cross |
| Light | U | J | B | Num 1 | X / Square |
| Heavy | I | K | N | Num 2 | Y / Triangle |
| Special | O | L | M | Num 3 | B / Circle |
| Shield / Dodge | P | Semicolon | R | Num 7 | Shoulder buttons |
| Pause | Escape | Escape | Escape | Escape | Start / Options |

The mouse and WASD player also has on-screen controls on touch devices. Pause a match and use the arrows beside the fighter name to see each player's four specials.

### Your first match

- **Move and recover.** Tap Jump to hop or hold through takeoff for a full jump. Everyone has a second jump. Mom and Magnus get a third. Up + Special launches a recovery. Tap Down to fall faster or drop through a floating platform.
- **Start a combo.** Tap Light twice for a jab and follow-up. Aim with Light for forward, up and down tilts. After eight frames of running, forward + Light becomes a dash attack. On a controller, a gentle tilt walks.
- **Fight in the air.** Either attack button gives neutral, forward, back, up or down aerials. Drifting backward keeps your facing direction. Jump + Light together performs a short-hop attack.
- **Finish a stock.** Hold Heavy for up to a second. Choose the direction when you start charging. Down covers both sides, Up launches vertically and forward sends opponents out. A right-stick flick gives an instant smash or directional aerial. Repeating a successful attack weakens it until other moves push it out of the six-hit history.
- **Break a defense.** Press Light while shielding to grab. Aim forward, back, up or down to throw. If you wait, the throw defaults to forward. Hold Shield to block, add sideways movement to roll, or tap Down while shielding to dodge in place.

### Advanced timing

The simulation runs at 60 frames per second. A short input buffer saves taps just before an action finishes. These timings are tuned for this game.

| Practice | What to do |
| --- | --- |
| Directional influence | Hold perpendicular to the launch direction during hit freeze to bend your trajectory by up to 18 degrees. |
| Perfect shield | Raise Shield within three frames of a hit. A close strike briefly freezes the attacker. Most incoming shots reflect. |
| Landing cancel | Tap Shield in the last seven frames before landing during an aerial to halve landing lag. |
| Tech | Press Shield within 20 frames of a hard landing in hitstun. Add left or right to roll. A 40-frame lockout discourages repeated presses. |
| Wavedash | Jump, then air dodge diagonally down toward the floor. Low-traction fighters slide further. |
| Sweet spot | Hit near the tip of a marked attack, such as Zia's forward smash, for a stronger launch. |

**Training** displays the last attack's startup, active frames, total duration and most recent damage. Pause to toggle hitboxes, set the dummy to 0, 50, 100 or 150 percent and reset positions. Backspace resets both fighters immediately. Cyan shows vulnerable areas and red shows attack regions. Projectile moves report their release frame. Travel, holds, landings and hit freeze can change the actual duration.

### Fighter guide

| Fighter | Try this |
| --- | --- |
| Brennan | Fire a controller pulse with Gamepad Blaster. Throw a steak with Side Special or drop a frozen cut as a slowing trap with Down Special. The sack stays on his back. |
| Wes | Tap a direction to burst forward or reverse. After five running frames, press Light for All Aboard. Toy Train rolls low and Switch Track bounces. |
| Anna & Mae | Toss Mae with neutral Special. Hold Jump after Blanket Lift to float. Nap Time heals on a successful reflect. |
| Bryce | Run through light hits with Bumper Rush. Use Parking Brake to land quickly. Leave room to stop. |
| Blake | Use Meet Halfway to pull someone into grab range, or answer an incoming attack with Active Listening. |
| Hailey | Fire quick chalk shots, cover three angles with Pop Quiz and put a book trap on a platform. |
| Mom | Roll a Yarn Ball to slow a rival, then use Hook and Pull to reel them in. Chain Stitch gives Mom extra height after two air jumps. |
| Dad | Plant the cane for a shockwave or catch a rival with the tip of Quick Draw. |
| Magnus | Tap Light to bite, tilt sideways with Light to scratch, or pounce with Side Special. Down Special throws a grenade that bounces twice and explodes after about a second. |
| Brant | Lag Spike slows opponents. Phase Shift dodges for four frames at dash startup. Upload launches upward and Rollback counters a strike. |
| Jake | Hold neutral Special for a bigger Pan Shot. A Lunch Rush pot explodes after a delay. |
| Cami | Slow rivals with hot glue or a floor trap, then flick three drops of paint in a fan with the brush. |
| Ava | The slowest and heaviest fighter. Hold neutral Special to charge Eclipse Fist. Side Special lunges, Up Special delivers a rising uppercut and Down Special slams a magic seal into the ground. |
| Zia | Cut through a crowd with Prism Arc, land the tip of Stage Dive or reflect a shot with Encore. |

### Aiming with Magnus

Start with movement centered. Hold Special to draw the rifle, then aim with the left stick or movement keys. The stick aims freely and keys support eight directions. Release Special to fire along the dashed sight line, or press Shield to cancel. The rifle fires automatically after 2.5 seconds. A tap shoots straight ahead after a short windup. Shots pierce fighters in a line until a shield blocks them or a reflector sends them back.

## Set up the family roster

Edit [roster.js](roster.js) to change names, dimensions, movement, weight, jump, power, and color. Width and height are measured in stage pixels and affect how attacks connect. The fallback shape appears if a sprite is missing. Each unique `id` also needs a matching entry in [kits.js](kits.js). That file defines gravity, air speed, acceleration, traction, jumps, startup, attack timing, reach, special behavior and individual attack overrides. Tune the four specials in neutral, side, up, down order.

### Replace the HUD icons

The 48 x 48 portraits in [sprites/stocks](sprites/stocks) appear behind damage percentages and show remaining lives. Replace a fighter's PNG there and reload the game to update both. To give these separate artwork, set `damageIcon` and `stockIcon` in [roster.js](roster.js) to the two image paths. Character select and match results use the GIF imports in [sprites/menu](sprites/menu). Winners play the selection pose once, then loop the selected row.

## Edit the sprite sheets

Open the [labeled reference sheets](sprites/reference/) beside your editor. Each character’s guide shows the six frames in each animation, the action that triggers it, its playback mode, the configured FPS and the top pixel of the row. [Brennan’s guide](sprites/reference/brennan-reference.png) shows the standard layout. [Anna & Mae’s guide](sprites/reference/anna-mae-reference.png) includes both sets of rows.

**To draw with labels in place**, import [overlay.png](sprites/reference/overlay.png) or [overlay-anna-mae.png](sprites/reference/overlay-anna-mae.png) as a new layer above the sprite sheet. Align the top left corners at 100% scale. Each pink cross marks the ground anchor. Hide the guide layer before exporting the transparent game PNG.

The reference images are snapshots. After replacing artwork, run `node tools/sprite-reference.cjs` to refresh them. If the drawing library is missing, run `npm.cmd ci --prefix tools --ignore-scripts` first. The generator writes only to `sprites/reference/`.

The 14 playable fighters each use a transparent PNG in [sprites/](sprites/). Open a sheet in your image editor and turn on a **128 × 128 px grid**. There are six frames across each row. Keep the fighter’s feet, wheels, or paws at **x = 64, y = 108** inside each cell and leave the background transparent. Save over the PNG or change its path in [roster.js](roster.js).

Open [the roster viewer](sprites/reference/viewer.html) to pick a fighter and scrub, mirror or slow each animation. Press Hit flash to test the red damage tint. The viewer loops the rows at nominal speed. Actual attacks follow move timing in the game.

| Row from top | Standard animation |
| --- | --- |
| 1–3 | Fight idle, jab, follow-up |
| 4–6 | Run, jump, attack |
| 7–9 | Special, hurt, shield |
| 10–12 | Charge, recover, dash |
| 13–15 | Side special, down special, up tilt |
| 16–18 | Sweep, running attack, forward smash |
| 19–21 | Up smash, down smash, back air |
| 22–24 | Down air, forward air, grab |

[Anna & Mae](sprites/anna-mae.png) has a second set of rows for Anna while Mae is airborne. Rows 25–48 repeat the same animation order. Replace [Mae’s throw strip](sprites/mae.png) with a transparent 768 × 128 PNG containing six 128 × 128 frames from left to right. It loops at 12 FPS from the start of each throw. Center Mae in each cell.

Bryce’s 360 Drift plays row 20 followed by row 25. Use [his overlay](sprites/reference/overlay-bryce.png) for this sheet. Run `node tools/test-sheets.cjs` to check the sprite frames and move mappings.

### Fighter Select artwork

Open the [Fighter Select reference](sprites/reference/fighter-select.png) to see the GIF-derived tiles and samples of each animation. Fighters waiting for GIFs appear by name only. The [menu sheets](sprites/menu) have six columns and three rows of 320 × 448 pixels each. Playback is 6 FPS.

| Where it appears | Edit | Playback |
| --- | --- | --- |
| Roster tile | [menu/tiles/jake.png](sprites/menu/tiles/jake.png) | Still from frame 1 |
| Glove over a tile with a puck | [menu/jake.png](sprites/menu/jake.png) row 1 | Frames 1–6 loop |
| Puck placed | Same sheet, row 2 | Frames 7–12 play once |
| Selected fighter | Same sheet, row 3 | Frames 13–18 loop |
| Standing in battle | Main sheet, row 1 | Separate loop at 7 FPS |

Save each new 18-frame GIF under its roster ID in `Documents/rock_collector/OTHER/gifs`. The importer also accepts `BREN.gif`, `ANNA.gif` and `ava(infant).gif`. All 14 fighters have menu art. After changing a GIF, run `node tools/import-menu.cjs` from the game directory and reload the game. This refreshes all matching menu PNGs and the roster index. To import just one file, pass the source folder and fighter ID as arguments. The saturation and contrast multipliers near the top of the importer affect the generated sheets and tiles. FFmpeg, ffprobe and the tools dependencies are required for import only. Run `node tools/sprite-reference.cjs` to update the guide. Reduced motion shows still frames.

The stock sheets use shared attack and special animations. Give a specific move its own strip by adding a sprite under its key from [kits.js](kits.js). For example, append this to [roster.js](roster.js) after creating a six-frame forward smash strip for Brennan.

```js
const brennan = window.FAMILY_FIGHTERS.find(f => f.id === "brennan");
brennan.sprites.forwardSmash = {
  ...brennan.sprites.attack, src: "sprites/brennan-smash.png", row: 0, loop: false
};
```

The [Windows sprite generator](tools/FamilySpriteGenerator.cs) is also included. From the game folder, run the following command to generate missing default PNGs. Use a new output folder to generate fresh copies alongside your edits.

```powershell
powershell.exe -NoProfile -Command "Add-Type -Path 'tools/FamilySpriteGenerator.cs' -ReferencedAssemblies 'System.Drawing'; [FamilySpriteGenerator]::Generate((Join-Path (Get-Location) 'sprites'), [bool]0)"
```

## Edit the new stages

[stages.js](stages.js) contains Arizona Desert, Mountain Cabin, Arkansas Meadow, Walmart Corporate HQ, Westport, Meat Packing Plant, and Rexburg. Edit the stage’s `platforms` arrays to change combat geometry. Each entry is `[left, top, width]` in the 1200 × 675 stage. Put solid fighting surfaces first and set `bases` to their count (default 1). The remaining platforms allow dropping through. The `motion` entries use zero-based platform indices, distances in pixels and periods in seconds.

- **Westport** starts every fighter on the pier. Two bobbing fishing boats offer lower recovery routes on either side. All three surfaces have grabbable edges.
- **Arizona** uses a continuous sandstone ridge. Each `ridge` point is an [x, y] pair shared by the artwork, fighters and rolling items. Arizona and Rexburg use `walkOff` ground. Running or getting launched past either side costs a stock.
- **Rexburg** has a snowy road and two elevated escape routes. An arrow and two beeps warn of incoming traffic. Jump or shield before impact. Each car can hit each fighter once for 18% damage and a launch in its direction of travel. In `traffic`, the interval and warning use frames at 60 FPS, and speeds use pixels per frame.
- **Arkansas** has a wide field and three ledges. The cabin spans a ravine, HQ has three towers with two elevators, and a pallet travels between the plant’s loading bays.

## Sounds and effects

The [effects folder](effects/) contains horizontal PNG strips with square frames and the offline audio bank. Replace any strip using its existing name. [audio.js](audio.js) maps game events to cues and controls playback levels. All sounds come from the imported clips in [effects/foley.js](effects/foley.js).

### Music and volume

Menu music starts automatically where allowed. Click or press a key if the browser blocks audio. If you use a gamepad and the browser is silent, click once inside the game. **Sound** on the main menu mutes everything. **Music** and **FX** in Controls or Pause cycle independently in 25% steps. The game saves the levels locally when browser storage is available.

[Music assignments](music.js) use the disc and track numbers in [music/](music/). Menu 1 plays continuously across the main menu, fighter select and stage select. Controls plays How to Play. The winner’s fanfare plays once before Menu 1 returns. Brennan and Wes share the Zelda team fanfare.

| Stage | Track |
| --- | --- |
| Arizona Desert | 1-11 Hyrule Temple |
| Mountain Cabin | 1-09 Jungle Japes |
| Arkansas Meadow | 1-16 Green Greens |
| Walmart Corporate HQ | 1-17 Fountain of Dreams |
| Westport | 1-10 Great Bay |
| Meat Packing Plant | 1-45 Final Destination |
| Rexburg | 1-30 Icicle Mountain |

### Importing sounds

The ZIP already includes all 24 MP3s and 107 selected effects. To change a special move’s sound, edit the fighter’s four entries in `specials` in [audio.js](audio.js). They follow neutral, side, up and down order. The [importer](tools/import-audio.cjs) reads the original `melee soundtrack` and `sound fx` folders. It copies the numbered MP3s, measures song levels and silence, and rebuilds `effects/foley.js` with short 24 kHz clips for offline playback. Back up custom audio before rebuilding. Only the import needs FFmpeg.

```powershell
node tools/import-audio.cjs "$HOME\Music"
node tools/test-audio.cjs
```

### Visual effects

The palettes in [tools/build-effects.cjs](tools/build-effects.cjs) run from the brightest center to the translucent outer edge. Run `node tools/build-effects.cjs` to rebuild the strips with the local Effect Maker and keep the existing audio bank. This overwrites the effect PNGs. In [game.js](game.js), `effectFade` controls the final fade even for replacement strips. `swingSize` scales the visuals independently of collision boxes.

To change presets, edit [tools/build-effects.cjs](tools/build-effects.cjs). The adapter reads the offline Effect Maker HTML file from your Music folder and writes the outputs into `effects/`. Back up custom strips first. The adapter targets the supplied maker version and uses its specific source line ranges. The game ZIP includes the outputs and adapter. The original maker app remains separate.

```powershell
npm.cmd ci --prefix tools --ignore-scripts
node tools/build-effects.cjs "$HOME\Music"
```

Run `node tools/test-combat.cjs` from the game folder to check moves, defenses, throws, stocks, training, and CPU behavior on all seven stages. The tests need only Node.
