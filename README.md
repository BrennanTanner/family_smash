# TANNER FAMILY FIGHT 2026

Open [index.html](index.html) in a desktop browser. The game runs offline without installation. Keep the scripts, stylesheet, images, effects and music together.

Choose Solo Brawl, Local Versus or Training. Move to join and place each active player’s puck on a fighter. Click a player panel in Local Versus to cycle between CPU, player and N/A.

When the banner appears, press **Start** on a controller or **Enter** on a keyboard to play on the current stage. Choose **Fight** to change the stage or rules first.

Click the animated combat sprite in the corner of a selected fighter’s card, press your keyboard Shield key, or use the controller bumpers to cycle through Classic, two costumes and two palettes. The small animated preview shows the in-match outfit. Players using the same fighter automatically get different skins.

Edit each fighter's `tagline` in [roster.js](roster.js) to change the speech bubble that appears after a KO. Outfit names and HUD colors are in [art.js](art.js) and sound assignments are in [audio.js](audio.js).

Each folder in [sprites/costumes](sprites/costumes) holds four complete lossless WebP combat sheets. Files `1.webp` and `2.webp` contain costumes, while `3.webp` and `4.webp` contain fighter-specific palettes. The sheets follow the Classic layout of six 128 × 128 frames per row, including the extra rows for Anna without Mae and Bryce’s drift. Keep the row order and foot position when editing. All skins share combat stats and hitboxes. Live GIF portraits retain their original outfits.

The camera follows the fighters and keeps KO blasts in view. A likely knockout briefly freezes the action, zooms in and adds speed lines. The camera checks whether knockback can carry a fighter out before they can act or land. Gravity alone never triggers the effect. Directional input can still save the fighter. The system's reduced motion setting keeps the camera fixed and skips the extra freeze. A shield's lower arc shows remaining strength and turns red when low.

Open **Controls** for bindings and volume. Pause during a match for fighter moves. If the browser blocks sound, click inside the game or press a key.
