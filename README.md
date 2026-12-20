# TANNER FAMILY FIGHT 2026

Open [index.html](index.html) in a desktop browser. The game runs offline without installation. Keep the scripts, stylesheet, images, effects and music together.

Choose Solo Brawl, Local Versus or Training. Move to join and place each active player’s puck on a fighter.

In Solo Brawl, click an N/A card to add a randomly selected CPU. Click the card again to remove it. Click P1’s portrait to switch between playing and watching a CPU take over. Move any CPU’s puck to change its fighter. Two to four fighters compete in a free-for-all.

In Local Versus, click a player panel to cycle between CPU, player and N/A.

When the banner appears, press **Start** on a controller or **Enter** on a keyboard to play on the current stage. Choose **Fight** to change the stage or rules first.

Click the animated combat sprite in the corner of a selected fighter’s card, press your keyboard Shield key, or use the controller bumpers to cycle through Classic, two costumes and two palettes. The small animated preview shows the in-match outfit. Players using the same fighter automatically get different skins.

Edit each fighter's `tagline` in [roster.js](roster.js) to change the speech bubble that appears after a KO. Outfit names and HUD colors are in [art.js](art.js) and sound assignments are in [audio.js](audio.js).

Each folder in [sprites/costumes](sprites/costumes) holds four complete lossless WebP combat sheets. Files `1.webp` and `2.webp` contain costumes, while `3.webp` and `4.webp` contain fighter-specific palettes. The sheets follow the Classic layout of six 128 × 128 frames per row, including the extra rows for Anna without Mae and Bryce’s drift. Keep the row order and foot position when editing. All skins share combat stats and hitboxes. Live GIF portraits retain their original outfits.

The camera stays at full-stage scale during play. Hits can shake the screen briefly. A likely knockout freezes the action, adds speed lines and zooms up to 14% around the point of contact. The zoom ends before play resumes. Only knockback that can carry a fighter out before they can act or land triggers the effect. Directional input can still save them. The system's reduced motion setting disables shake, zoom and the extra freeze. A shield's lower arc shows remaining strength and turns red when low.

Use **Up + Special** to recover, then steer toward a ledge. Each fighter has a different route. Try holding Special to extend Jake’s steam lift, guiding Mom’s crochet hook toward an edge, or reversing direction for Zia’s second slash. Ava’s fist, boot and Monster fist use the three 32 × 32 cells in [ava-strikes.png](sprites/ava-strikes.png).

Open **Controls** for bindings and volume. Pause during a match for fighter moves. If the browser blocks sound, click inside the game or press a key.
