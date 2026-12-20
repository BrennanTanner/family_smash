# TANNER FAMILY FIGHT 2026 drawing guide

Save over the PNGs at their original dimensions. Reload index.html to see changes. Keep a copy of your originals. All paths below start in sprites.

## Stages

Open stages/<stage>/background.png at 1200 × 675. Stack these layers above it at the same origin, without trimming transparent edges.

- platforms.png contains the fixed ground and ledges.
- moving-*.png contains one moving object per file. Keep it at its original position. The game moves this whole transparent canvas with the platform.
- guide.png shows the walkable lines in pink at the base positions. Use it as a tracing layer only. Hide it before exporting.

Save each art layer as its own PNG. Stage select and matches share the same files. For a single painted scene, put the fixed art on background.png and save a fully transparent platforms.png. Missing images restore the procedural art. To move collision lines, edit the platform coordinates or ridge in ../stages.js. Weather, traffic, water reflections and direction lights are still drawn by code.

## Pointers

- pointers/glove.png is 128 × 128 with a transparent background. Keep the index fingertip at (96, 12). The game adds player text at (64, 110) on the cuff.
- pointers/p1.png through p4.png are the 64 × 48 arrows above the fighters. Draw the tip at (32, 36). The game displays them at 16 × 12.
- The circular selection pucks are styled by .player-puck in ../style.css. Their labels are automatic.

## Fighters

[Open the roster animation viewer](reference/viewer.html) to step through frames. Bryce uses a second row for the 360 Drift. Anna has an additional set of poses for when Mae is away.

- Each fighter PNG here is the combat sheet. See reference/ for animation guides.
- faces/ holds the damage icons. stocks/ holds the 48 × 48 stock portraits.
- menu/ holds the 18-frame portrait sheets. menu/tiles/ holds the current roster tiles. Importing GIFs again will replace those generated files.
