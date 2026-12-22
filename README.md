# DEADLIGHT
### The city. Your sky.

A browser-first desktop 3D game with shared-room PvP combat racing, co-op endless space, solo armed circuit racing, endless space free-flight, and flight combat over the real city of Lagos and the original Shattered Belt space arena built with **Three.js, Vite, and vanilla JavaScript**. The supplied workspace was empty; no existing stack or application was replaced.

## Run

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Choose your world, fighter, primary weapon and difficulty in the hangar, then click the yellow launch button (or press Enter). Lagos is the default battleground. Use a desktop keyboard and mouse with WebGL enabled. **Fighter jet** is the default steering (see Controls); Point to fly, Banked, Keyboard and Classic mouse remain selectable in the hangar. Choose ENDLESS SPACE for the new free-roam mode, or AIR RACE for armed racing.

```sh
npm run build       # production files in dist/
npm run preview     # Node game host + same-origin WebSocket rooms on port 5173
```

## Controls

The default steering, **Fighter jet (real)**, uses the same roles as a real cockpit: stick, throttle and rudder.

| Input | Action |
| --- | --- |
| Mouse, or arrow keys | Stick. Left/right rolls, back (mouse down) raises the nose, forward lowers it. *Invert vertical mouse* flips this |
| W / S (or + / −) | Throttle up / down |
| A / D | Left / right rudder |
| Shift | Afterburner |
| Z | Hold for finer control |
| Left mouse / Space | Fire the main gun |
| Right mouse | Hold to charge the beam, release to fire |
| C / F | Next target / guided missile after lock |
| G / X | Rocket / next gun |
| Q / E | Chaff / defensive pulse |
| R / T | Reload; in races R returns to the next gate (+3 s) and T reloads |
| B / V | Cockpit view / look behind |
| Middle mouse, wheel | Orbit camera, zoom |
| Tab / N | Map / map orientation |
| Esc, M | Menu, mute |

How it flies (`src/fighter-flight.js`):

- **Fly-by-wire.** The stick asks for roll rate and G (up to about 7.5, less when damaged). Centre it and the jet holds its attitude; it does not level itself. To turn, roll into a bank and pull.
- **Energy.** Climbing and hard turns cost speed, diving returns it. Below about 65 knots it stalls and the nose drops.
- **Automatic pull-up.** If a dive over Lagos is left too late, the jet rolls upright and pulls up. It watches the ground, **not buildings**.
- **Head-up display** (`src/fighter-hud.js`): pitch ladder, flight-path marker, heading, knots, feet, G, angle of attack, throttle, climb rate and height above ground.

It is a game model, not a simulator: speeds are far below a real jet's so the city stays readable. A joystick or gamepad works through the browser's Gamepad API (`src/flight-stick.js`); button numbers differ between sticks and can be changed at the top of that file.

The other steering modes keep W/S for climb and dive, except Classic mouse, where they are the throttle.

## Lock-on, missiles and rockets

Point your nose toward an enemy. The automatic seeker chooses a contact within **1.6 km / 60°** and builds lock for **0.85 seconds**. Green brackets, a **LOCK** label and an audio tone mean ready. Press **F** to launch; press **C** to change the selected forward contact. Buildings and asteroids obstruct lock, and losing the target ahead or behind cover breaks it. Assisted primary aim leads a locked target, but you still steer the jet yourself.

All aircraft carry **8 guided missiles** and **24 unguided rockets**, launched from physical underwing hardpoints. Guided missiles accelerate toward 350 m/s, turn toward moving targets, and deal 360 direct + 85 splash damage on a direct hit (38 m splash radius). Rockets accelerate toward 530 m/s, fly straight, and deal 110 direct + 55 splash (24 m radius). Cooldowns are 1.1 s / 0.22 s. Terrain blocks both; they do not pass through buildings. Supply cores rearm **2 missiles / 6 rockets**, up to capacity. The slim weapon instrument shows missile/rocket counts and seeker state; F/G launch them.


The help button contains an in-game field manual. Match information is now slim and corner-mounted; the earlier central panels and wide bottom bank remain hidden. Vital hull, shield, speed, boost, ammo, seeker and match progress stay visible without blocking the central sky.

Audio starts with the launch gesture. Use **headphones** for directional engine sounds: nearby enemies become louder, pan left/right and change pitch as they approach or pass. Press **M** or the speaker button to mute. All sounds are synthesized locally; there are no audio downloads.

## Welcome hangar and battlegrounds

The welcome screen previews the selected world and lets you configure:

- **Battleground:** Lagos (default) or the original Shattered Belt. Lagos is **built from real map data**. You fly inside a 3.6 km radius around Lagos Island, Marina, Ikoyi, Victoria Island and Eko Atlantic, where all the close-up detail is; the rest of the city is scenery out to 20 km. The jet is steered back at the edge, and there is a 1,450 m ceiling. See **The real Lagos map** below.
- **Aircraft carrier:** a 332 m carrier lies in the channel beside Eko Atlantic, right ahead of the Combat start in Lagos. It has open hangar bays, a squadron on deck and a turning radar, and it blocks jets and shots, online too. The ship is invented (number 96 belongs to no real carrier) but uses real-world proportions. You cannot land on it yet. Shape, place and collision boxes are in `data/carrier.json`; after changing them run `python tools/lagos/bake.py`. The model is built in `src/carrier*.js`; nothing was downloaded for it.
- **Fighter:** Wraith (100 hull / 100 shield / 55 m/s), agile Kestrel (80 / 90 / 72 m/s, 24% faster turns), or armored Bastion (160 / 130 / 45 m/s, heavier turns). A modern-stealth airframe, scale and hull colors change along with actual handling and durability. HUD health is shown as a percentage of the chosen fighter's maximum.
- **Primary:** Helios heavy plasma; Twin Rail (two 14-damage projectiles every 0.095 s, 1 ammo); Tempest Scatter (five 28-damage projectiles every 0.3 s, 3 ammo); Vulcan 30 mm (alternating 20-damage kinetic rounds every 0.075 s, 1 ammo, 1,050 m/s); Lance Railgun (320 damage every 0.9 s, 6 ammo, 1,600 m/s). X cycles primaries during flight. All fighters also carry missiles, rockets and the charged beam.
- **Difficulty:** Cadet (60% incoming damage, 85% enemy firing rate), Ace (original balance), or Veteran (140% incoming damage, 125% enemy firing rate).
- **Settings:** keyboard/mouse flight mode, turn response and combat volume. Validated configuration persists locally across reloads; **Reset** restores defaults. Missions themselves do not persist.

Return to the hangar from the pause or results screen to change equipment or worlds. Restart redeploys with the current selections. Around the city: a 512 px planar-reflection water pass with shoreline shallows and surf, 900 moving vehicles (300 danfo buses) on the real roads, 3,399 parked cars, 18 boats, Apapa port with cranes, containers and berthed ships, stadiums and 31,024 trees. Buildings above 12.5 m block jets, bolts, missiles and seeker line of sight; lower ones sit under the 17 m flight floor.

## Charged plasma beam

**Hold right-click**, charge up to **2.2 seconds**, and **release**. A nose capacitor, HUD charge meter and rising synthesized charge tone indicate the buildup. Full power fires a large cyan/white, **1,400 m piercing beam**, doing **900 damage per intersected enemy**, costing **20 ammo**, and cooling down for **8 seconds**. Terrain and asteroids stop it, so enemies behind cover are protected.

Partial charges are useful too: release after at least 0.3 s for damage `250 + 650 × charge²`, rounded; cost is `ceil(8 + 12 × charge)` and cooldown is `4 + 4 × charge` seconds. Very short taps cancel without ammo cost. Start requires 20 available ammo; low cells initiate reload. The primary is blocked while charging. Pause, help, the map, pointer exit, blur and returning to the hangar cancel a held charge safely. Camera orbit is now **middle-drag**, not right-drag. Projectiles, charge effects and muzzle flashes share anchors at the physical barrel tips; their world transforms include the selected fighter’s scale, rotation and gun recoil. Nose weapons no longer flash from the wing rails. The beam’s visible origin tracks the cannon during its short firing effect, with a narrow throat expanding ahead of the barrel rather than a detached floating blast.

## Helios heavy plasma cannon

The default primary weapon is **heavy plasma**; rapid Twin Rail and Tempest Scatter are selectable in the hangar. **Hold left-click** (or Space) to fire; no charge key is needed for the primary. Each blast consumes **4 ammo**, fires every **0.55 seconds**, and deals up to **270 direct-hit damage** with a **34 m splash burst** that can catch nearby fighters. Asteroids and buildings stop the shot and shield enemies from the splash. Space asteroids now take damage and can be destroyed. The circular core indicator beside your ammo refills between shots. Empty or incomplete cell packs reload automatically.

## Stealth airframe and predictive city detail

The player jet now has a lofted fuselage, blended chines, tapered swept wings, canted twin tails with local stencil textures, a curved reflective gold-tinted canopy, recessed intakes, twin metallic exhausts/petals, panel seams, weapon-bay doors and actual underwing missile pylons. It is a procedural stealth-fighter-inspired design, not a licensed or exact military-aircraft model. Daylight reflections also light the aircraft materials. Damage smoke originates at its current engine positions; gun/missile/beam origins follow scaled and rotated mounts.

Fine city objects are grouped into spatial cells with per-cell frustum culling. A predictive distance budget restores approaching cells before entry, looking **350–950 m ahead**, farther when boosting. Small far-away street/park details are culled while the city silhouettes, terrain and reflective water stay present. Visibility uses hysteresis to avoid threshold flicker. Stationary reflections are reused briefly (up to 80 ms), but camera turning or movement forces immediate updates. The reflection texture stays 512 px. Resolution drops (to 0.7× at the lowest) when the game falls behind and recovers when there is room (`src/steady-frames.js`). This is distance-based detail management, **not blur applied to the whole screen**.

## Legacy mouse flight and enemy map

The optional legacy mouse scheme has a **14% neutral zone**, a softened response curve and smoothed turn rates. Move the pointer gently away from the center to turn; bring it back to straighten out. The fighter automatically keeps its wings level, gently levels its nose, and limits pitch to prevent accidental flips. **Left-click fires.** Wraith cruises at 55 m/s (Kestrel 72, Bastion 45), slows for obstacles ahead, and reloads empty cannons automatically. Boost, pulse and manual throttle remain optional keyboard abilities.

A standalone **enemy radar stays visible at every supported viewport size**, above the compact instruments. It is heading-up: the top is ahead of your ship, the bottom is behind. Orange/red contacts are enemies, green diamonds are supplies, subdued terrain shows asteroids or city coastlines/bridges, and the central pale triangle is your fighter. Height arrows mark enemies above/below; edge arrows retain distant hostiles. The nearest hostile's distance and bearing are shown below the scan.

Click **⤢** or press **Tab** to expand the map. It automatically fits enemy contacts, supports **+ / − zoom** from 325 m to 3.5 km, and pauses **solo** combat while open. Shared online matches stay live. Click **×**, press **Tab** or **Esc**, or click outside the map to resume safely with neutral steering.

## Mission

Explore the coastal city/lagoon or the roughly seven-kilometer-wide asteroid belt. Clear **three fighter waves (4 / 6 / 8 ships)**, regroup during seven-second intermissions, then destroy the capital-class **Revenant**. Green supply cores restore **70 ammo and 12 shield** and are magnetically collected at close range. Fighter kills also return a small amount of ammunition. Shields regenerate after five seconds without damage. Avoid buildings/terrain, asteroids, hostile projectiles, and ship collisions.

The full mission has pause, loss, victory, score, and restart flows. Mission state is held in memory, not saved across browser reloads. The **solo** simulation pauses automatically when the window loses focus. Online menus and focus changes do not pause the shared room clock.

## Implementation

- Procedural ships and capital ship; custom extruded hull geometry, layered armor, animated engine jets.
- Instanced, seeded asteroid field; generated planetary terrain, sky, starfield, and supply cores.
- Default keyboard arcade flight plus optional horizon-stable gentle mouse flight with automatic leveling, a soft neutral zone, exponential input smoothing, coordinated shallow banking, damped chase camera, orbit and zoom.
- Pursuit / breakaway enemy steering, obstacle avoidance, predictive hostile fire, modest forward-cone aim assistance.
- Earliest-hit segment/sphere and slab/AABB projectile collision to prevent fast shots tunneling through targets or cover.
- Pooled particle buffers, batched ship geometry, instanced rock meshes, capped/adaptive pixel ratio.
- Live radar, off-screen hostile bearings, target brackets, wave progression, shield/hull/ammo/boost meters, boss health, comms, and combat notifications.
- Helios heavy plasma cannon: 480 m/s energy bolts, 0.55-second cadence, four ammo per blast, 180 direct damage plus a 90-damage splash component (270 on a direct hit), and a 34 m blast radius with distance falloff. A normal fighter is destroyed by a direct hit. The nominal sustained direct-hit damage is about 67% above the previous twin rail-pulse gun.
- Plasma has a dedicated nose cannon, luminous charging capacitors, animated recoil, large muzzle flash, procedural ion-shell bolts and trails, expanding impact shockwaves, deep firing/impact synthesis, and a core-charge indicator within the existing compact HUD.
- Swept-sphere collision resolves the earliest ship or asteroid impact. Terrain blocks splash damage; friendly plasma does not damage the player. Insufficient cells (including 1–3 ammo) automatically trigger reload while holding fire.
- Real damage feedback: shield ripples on absorbed hits; progressive scorch marks, discolored armor, engine sputter, sparks and pooled smoke when the hull takes damage. Cosmetic damage resets on redeploy.
- Layered synthesized combat sounds, player/boost engine rumble, six bounded stereo proximity-engine voices, Doppler-like pitch changes, near-miss flybys, reload cues and low-hull alerts. Loops go silent on pause.
- Everything is served from the project itself: no runtime CDN, API or map-tile requests.

## Verification

```sh
npx playwright install --with-deps chromium  # one-time test browser setup
npm test
```

The Playwright suite starts a dedicated Vite server and verifies launch/help, throttle and boost, firing/ammo, pause/resume, shield/hull damage, reload, supply collection, projectile collision, defensive pulse and cooldown, all waves, boss spawning, victory, defeat, and restart. Radar/flight regression tests verify neutral-zone and auto-level behavior, pitch/bank limits, actual mouse steering, mouse-only firing/automatic reload, map contact bearings and altitude, off-range indicators, responsive map visibility, map zoom, and pause/resume. The upgrade regression test checks the five-second fade and HUD recall, heavy plasma hits, shield-versus-hull effects, smoke/scorch persistence and restart cleanup. It verifies stereo enemy bearings and uses an actual Web Audio analyser to check nonzero sound output and silence when muted. Plasma regression tests check direct and splash kills, falloff, out-of-range safety, cover occlusion, collision ordering on long frames, cadence and cell cost, auto-reload with partial cells, and nine-shot boss destruction. New regression scenarios also verify default Lagos, city geometry and collision math, responsive hangar layout, saved configuration, actual twin/scatter patterns and ammo costs, fighter armor and cruise changes, full/partial/tap beam behavior, 900-damage piercing, terrain occlusion, cooldown, low-ammo reload, map/pause cancellation, middle-mouse orbit, building/ground collision and switching back to space. Arcade regressions additionally verify actual A/D events, strong/symmetric turns, W/S pitch, pointer independence and auto-level; seeker/ordnance tests verify lock acquisition, cycling, terrain occlusion, moving-target homing hits, rocket damage/cooldowns, rearming, weapon cycling and pause/restart cleanup. Predictive-detail tests check early restoration ahead of a boosting jet. Muzzle regressions check all fifteen fighter/weapon combinations under rotation, scaling and recoil, plus beam-origin tracking. Living-city checks verify animated traffic and boats, reflective water and procedural normal textures. It also captures welcome/mobile, Lagos flight/beam, desktop/compact, damaged-fighter, and live-plasma screenshots and asserts that there are no browser or WebGL console errors.

Deterministic combat scenarios use a development-only `?test` fixture; this fixture is removed from the production build. The normal game contains no level-skip or invulnerability controls. `window.__deadlight.getState()` exposes read-only telemetry for diagnostics.

## Stack

- Three.js (3D renderer, geometry, math)
- Vite (development and production builds)
- Lucide (interface icons)
- Playwright (browser verification)
- Space Grotesk (local, SIL Open Font License)

## Combat racing, endless space and banked flight (current)

Choose one of three disciplines in the hangar: **AIR RACE**, **COMBAT**, or **ENDLESS SPACE**. The original missions and both worlds remain available. A one-time profile migration selects the Fighter jet controls; subsequent choices persist.

### Mouse-banked flight (optional)

Move the mouse horizontally to request a bank, vertically to pitch. Turns develop from the bank rather than immediate direct yaw. Roll rate and pitch response ease in and out, the bank influences turn rate, faster flight turns wider, and velocity follows the nose with a little inertia. Center the pointer to level smoothly. Steep turns and climbs cost speed; hull damage reduces thrust and control authority. Automatic lift/rudder coordination and a limited bank/pitch envelope keep the controls approachable. The camera follows with only a small fraction of aircraft bank to avoid disorienting full-screen roll.

The model is **assisted and cinematic, not a certified flight simulator**. Its turning design was informed by the FAA Airplane Flying Handbook's coordinated-flight and steep-turn guidance. Space uses fictional flight-assist thrusters; a vacuum does not produce aerodynamic lift.

References:
- https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/airplane_handbook/06_afh_ch5.pdf
- https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/airplane_handbook/11_afh_ch10.pdf

### Endless Space

Select **ENDLESS SPACE** to free-roam the advanced Shattered Belt environment, not the simpler reference-image scene. This mode is free exploration/combat rather than a forward-only runner.

- No final wave and no seven-kilometer mission boundary. Recurring enemies replenish up to six contacts, and supplies continue to appear.
- A fixed pool of 305 physical asteroids recycles around the pilot. All space modes now support destructible rocks. Primaries, plasma, rocket/missile explosions and the beam can break them apart.
- Destroyed asteroids stop blocking shots and flight immediately, burst into particles and temporary rock fragments, and later replenish safely away from the pilot. Fragment count is capped at 72; supplies are capped at 40.
- World-origin rebasing beyond 12 km keeps rendering coordinates small while retaining accumulated travel distance. Projectiles, enemies, rocks, supplies and camera positions shift together. The generated planet/atmosphere and dust remain part of the distant backdrop.
- Destroying a jet triggers a four-second respawn, not game over. Hull and shield are restored, weapons rearm, and a three-second spawn shield prevents immediate repeat destruction. Supplies repair 18 hull as well as rearming and restoring shields.
- Score, kills, asteroid destruction and traveled distance are session stats. Endless sessions are not saved across reloads.

### Armed Air Race

Lagos Harbour and Shattered Belt remain **separate selectable circuits**, each with three laps, eight ordered directional gates and three rival jets. The green-light countdown, boost, route/radar, lap splits, recovery and results remain.

- Racers now fight: primary guns, missiles, rockets, charged beams and the pulse work after green. Rivals choose forward-visible opponents and can shoot each other as well as the player. Countdown and respawn lock weapons.
- Player hull/shield damage persists, creates the existing visible damage/scorch/smoke effects, and reduces flight performance. Rival hull damage darkens the aircraft, creates smoke and reduces pace.
- Wrecked racers respawn after four seconds just before their next required gate, keeping checkpoint and lap progress. A short spawn shield prevents immediate repeat kills. Wrecks drop repair/rearm supplies.
- **R** repositions the player before the next gate for a three-second time penalty, without repairing the aircraft. **T** reloads primary cells in races. Empty primary cells reload automatically rather than accidentally triggering recovery.
- The race clock starts at green; lap timing begins at the first START / FINISH crossing. Cross all other numbered gates in order before returning to finish a lap. Reverse and outside-opening passes do not count, and swept collision checks work at boost speed.
- Penalty-adjusted classification advances the deterministic rival/combat simulation through the player's adjusted finish time. Unfinished rivals are marked **ON COURSE**, not assigned made-up times.
- Best race and lap records are per-world/aircraft/difficulty and stored locally under a new combat-racing namespace, keeping old unarmed times separate.

### Slim match interface

Across all three disciplines, the old central race scoreboard and wide bottom instrument bank are replaced by compact corner instruments: match metrics upper-left, radar upper-right, hull/shield/speed/boost lower-left, and ammo/ordnance/seeker lower-right. Race standings are a narrow upper-left list. Guidance stays near the next gate; only the short starting countdown uses the center. Notifications are small lower-left messages. Pause, help and results retain focused overlays and freeze the simulation where appropriate. Responsive checks cover 375–1920 px widths.

### Verification

`tests/expansion.spec.js` covers coordinated banking/roll-out, speed-dependent turning, destructible asteroid collisions and bounded recycling, real projectile/beam/blast damage, persistent visible damage and performance loss, endless respawns/protection/enemy recurrence, origin rebasing, armed rival crossfire, racer respawns/checkpoint persistence and corner-HUD layout. `tests/fighter-flight.test.js` (with `npm run test:server`) and `tests/fighter-controls.spec.js` cover the Fighter jet model and its real inputs. `tests/racing.spec.js` retains full-circuit/lap/record/restart tests, updated for armed racing. Existing combat and physical-muzzle regressions remain in `tests/gameplay.spec.js`.

Run `npm run build` and `npm test`. With the production preview running on port 5173, `node tests/production-smoke.mjs` checks the default flight controls, primary fire, endless-space launch, armed race launch and the first checkpoint without development fixtures.


## Shared rooms: PvP racing and co-op space

The existing Three.js/Vite browser project is retained. This is a room-based browser game, **not a Godot migration or a claim of a full general-purpose game engine**.

1. Click **MULTIPLAYER** in the hangar. Choose your fighter in the hangar **before** joining: its server loadout is fixed for that round.
2. Set a callsign and create either **PvP · combat racing** (Lagos Coast or Shattered Belt) or **Co-op · endless space**.
3. Give your friend the **same game URL** and the six-character room code. They choose **JOIN**. No matchmaking service or account is required.
4. Two to six pilots are supported; the host starts the round. Online races contain real human rivals, **not the three offline AI racers**. Co-op uses shared server-simulated raiders, with player friendly fire disabled.
5. Escape opens a live-match menu. Tab opens a live tactical map. Neither pauses enemies, damage, supplies or the race clock. Your jet holds its position while you use these menus and remains vulnerable. Close the menu to continue flying.
6. Race results are server-classified after everyone finishes, or 60 seconds after the first finisher; unfinished pilots are DNF. The host can start another round. Online rounds never overwrite solo records. Leaving the host role transfers it to another connected pilot.

### Server and authority

Both `npm run dev` and `npm run build && npm run preview` serve the same **`/session` WebSocket endpoint on the game origin**. The browser never connects to a hardcoded localhost address. HTTPS previews automatically use WSS. The production host is `server/serve.js`; `PORT` or `--port` changes the listening port. It binds to `0.0.0.0`. `GET /health` checks the production host.

The server owns ammunition, cooldowns, lock progress, swept projectile/terrain hits, beam charge duration, shield/hull damage, deaths, four-second respawns, retained checkpoint progress, penalties, results, shared rock HP/replenishment, raider AI and collectible supplies. Clients predict flight and interpolate remote actors; their reported movement is speed-bounded before ordered directional checkpoint validation. Clients do not send trusted damage or checkpoint claims. Online difficulty is shared/fixed; the hangar's difficulty selector controls solo opponents.

The room simulation ticks at approximately 60 Hz and sends approximately 20 Hz snapshots; rock changes are delta-compressed after the initial full field. Co-op uses a bounded 305-rock field and at most six raiders, with local cosmetic fragments capped at 72. Shared coordinates replace the solo floating-origin/recycling logic to avoid independently moving the same rocks. Supplies and deaths are resolved only once by the server. Message size/rate limits, origin checks, speed checks, projectile caps and ping/pong cleanup provide basic prototype hardening.

**Hosting limits:** this is a temporary in-memory room server, not permanent hosting, production-grade anti-cheat, matchmaking, persistence, authenticated identities or a dedicated-server deployment. Both pilots need access to the same running server URL. Closing/stopping/restarting it loses rooms. A network loss returns the client to the hangar; reconnecting means joining/creating a new lobby, not silently resuming a disconnected in-progress racer. A late join cannot enter an active round. `npm run preview` must be the Node game host, not an unrelated static file server, for multiplayer to work.

### Enemy seekers and countermeasures

Solo enemies and armed AI racers now acquire the player within a forward cone/range only while line of sight is clear; the co-op server simulates raider seekers. An acquisition takes about **1.4 seconds**. A compact corner warning distinguishes **ENEMY SEEKER**, **ENEMY LOCK** and **MISSILE INBOUND**; warning tones accompany the threat. Online human-guided missiles also produce incoming warnings.

Turn out of the enemy's forward cone or use buildings, or asteroids as cover to break acquisition. Press **Q** to deploy chaff: for 2.3 seconds the seeker cannot acquire you and already-guided incoming missiles fly unguided; the defensive cooldown is eight seconds. Chaff is **not an invulnerability shield** and a missile can still hit if you remain directly in its path. Guns are unaffected. The existing player auto-seeker, C target cycling and F guided missiles are retained.

### The real Lagos map

`tools/lagos/bake.py` turns the source data into `public/lagos/` (city geometry, three ground images, the map image) and the building collision boxes in `data/world-colliders.json`, so the browser and the multiplayer server use the same buildings.

What is real and what is not:

- Building outlines, roads, bridges and coastline are OpenStreetMap data. Only 3,277 of the 50,975 buildings carry a height or floor count there; **all other heights are estimated** from building type and size. NECOM House is set by hand to 160 m because its map entry is wrong.
- Wall colours, windows, balconies, roof equipment, compound walls, parked cars, yards, street trees, billboards, traffic and ships are **placed by rule, not surveyed**. About 20 well-known towers have a look chosen by hand in `src/city-buildings.js` (`KNOWN`); they are impressions, not measured copies.
- Walls, roofs, streets, sand and grass use photographed surfaces, packed by `python tools/lagos/surfaces.py`. Windows are drawn with real depth in `src/facade-material.js`.
- Eko Atlantic is painted as sand: the 2016 satellite image predates most of its construction.

To rebuild, with `npm run dev` stopped: `node tools/lagos/fetch.mjs osm`, `node tools/lagos/fetch.mjs shapes`, `node tools/lagos/fetch.mjs imagery` (downloads to `data/raw/`, not committed), then `python tools/lagos/bake.py` (needs numpy and Pillow), then restart the game server. `node tools/lagos/check-track.mjs` confirms the race line still clears every building.

Credits, which must stay visible in the game:

- Map data (c) OpenStreetMap contributors, Open Database License (openstreetmap.org/copyright).
- Sentinel-2 cloudless 2016 by EOX IT Services GmbH (s2maps.eu), contains modified Copernicus Sentinel data 2016, CC BY 4.0.
- Surfaces: "Painted Plaster Wall", "Worn Plaster Wall", "Concrete Wall 006", "Worn Corrugated Iron", "Asphalt 04", "Concrete Pavement", "Sandy Gravel 02", "Leafy Grass", Poly Haven, CC0.
- Sky: "Kloofendal 48d Partly Cloudy (Pure Sky)", Poly Haven, CC0.
- Water normal map: three.js examples, MIT.

### New verification commands

```sh
npm run test:server               # Node authority / real WebSocket / terrain / seeker tests
node tests/multiplayer-smoke.mjs  # two browser contexts, Vite server on 5174 with ?test fixtures
npm test                         # retained solo/racing/endless/HUD/physical-muzzle regressions
npm run build
```

The two-browser smoke test checks room creation/join/host-only start, both pilots crossing the first server-confirmed gate, a real PvP projectile kill visible to both clients, four-second respawn with gate progress retained, clean room exit, a co-op round with no duplicate local enemies, a shared asteroid destroyed by a real projectile and hidden on both clients, a full-charge shared beam with server-billed ammunition and barrel-attached visuals on both clients, and a live map that does not stop the room clock. For deterministic aiming, it freezes **local steering only** and disables GPU drawing during the networking assertions; it does not inject health, damage, checkpoint progress or server hits. Visual/production smoke checks remain separate.

`data/world-colliders.json` is shared by browser and server. City boxes (`solids`) come from `tools/lagos/bake.py`. After modifying asteroid geometry or gun positions, run `node tests/export-world.mjs` against the development server on 5174, then **restart the game server** before testing/deploying. Keep the JSON file with the project; the server intentionally fails if it is missing, rather than running a misleading no-cover world.


For a production-host room smoke test without development gameplay fixtures, run `node tests/shared-production.mjs` with port 5173 running. It creates/joins both room types through the UI, flies both human racers through the first checkpoint, verifies shared co-op raiders/asteroid capacity, fires a primary and deploys Q chaff. GPU drawing is disabled after launch to keep two headless clients lightweight.

Historical verification before the easy-flight/cockpit update: the retained Playwright suite passed **23/23**, and the then-current server suite passed **8/8**. The controlled two-browser multiplayer test and production two-browser room test passed with **no browser errors**. The lobby screenshot is `tests/screenshots/production-shared-lobby.png`.


## Easy flight, equipment drops and cockpit update

- **Default: Point to Fly.** Move the mouse to steer the nose; automatic banking and neutral levelling. WASD/arrows provide backup, Shift boosts, +/- changes cruise. Advanced banked, keyboard arcade and legacy mouse modes remain selectable. Old control profiles migrate once to the new easy default.
- **B** switches between an actual canopy-position first-person camera with vector cockpit instruments and the external chase camera. The local exterior is hidden only for cockpit rendering, not removed from simulation.
- **E** fires the EMP immediately. A dedicated HUD panel displays the 14-second recharge countdown and a refill bar, then READY. Online cooldowns come from the authoritative server.
- Health crosses restore 35 hull; blue shields restore 40 shield; gold ammo grants 90 cells and ordnance; purple gun drops equip one of the five primaries and add 50 cells. Fly through them to collect. Gun drops change equipment, not the aircraft geometry, and do not interrupt the independent charged beam.
- Pickup markers have a bounded on-screen size and are hidden near either the pilot or chase camera. Giant world-space text sprites have been removed. Collected items disappear. Both shared room modes have server-owned typed supplies.
- Target lock now has acquisition beeps, a stronger double confirmation tone, and a quiet periodic held-lock tone. M toggles audio.
- Smoother cratered asteroid meshes use continuous object-space mineral/fracture coloration and normal relief; painted airframes have generated panel seams, fasteners and subtle weathering. Rendering stays WebGL2; this is not a WebGPU migration or a claim of photoreal assets.
- Balanced/performance/cinematic options live in the hangar. Cinematic uses restrained HDR bloom and a single sun-shadow budget, with a slow-device fallback.

Current focused verification: **10/10 Node tests**, production build, rendered terrain/cinematic/map checks, real Web Audio pickup/lock checks, two-client authoritative combat/respawn/co-op/beam checks, and the cockpit/camera-safe pickup/EMP browser check passed. The entire historical 23-case suite has not been rerun after these latest changes.

```sh
node tests/world-upgrade.mjs       # actual cinematic shaders, map navigation, pooled effects
node tests/easy-flight-pickups.mjs # real pointer, typed rewards and AudioContext event path
node tests/cockpit-emp.mjs         # canopy camera, pickup obstruction prevention, recharge UI
```

Screenshots: `tests/screenshots/first-person-space.png`, `first-person-lagos.png`, `refined-rock-surfaces.png`. No Windows-local skills directory is accessible from this Linux workspace; upload SKILL.md files or a skills zip to review those particular design references.
