# Ecosystem Simulator — Build & Adapt Guide

How to build a 3D biome simulator with the **same features as the savanna sim**, so you can
reuse it for any ecosystem (rainforest, tundra, pond, desert, coral reef…).

Features you get:

- 3D voxel world you can orbit / fly around (Three.js, **no build step** — just double-click `index.html`)
- Clickable organisms + a slide-out **species list** grouped by type
- **Follow mode** — lock the camera onto an animal, press `U` to cycle individuals
- **2-page fact card** — About / Why it matters / Fun fact, then 2 structural + 2 behavioural adaptations
- **6-page intro / onboarding** overlay on start
- **Food web panel** — trophic levels, tap a node to trace what it eats (amber), what eats it (red), and what scavenges it (green), with a detail bar + fact-card link
- **Scavengers** — a `scavenger` animal auto-links (green) to *every* animal in the food web, no per-species prey list needed
- **Symbiosis** — a `symbiosis` partner list draws a dashed purple mutual link; you list it on one side and the partner is reverse-derived, so both nodes show it
- **Perching** — a `percher` flyer (oxpecker) actually lands on and rides its symbiosis hosts in 3D, so the mutualism is visible in the sim, not just the food-web panel
- **Flying animals** — a `flying` animal soars in the sky (circles + banks + flaps) instead of walking the ground
- **Predation (stamina + carcass lifecycle)** — predators sprint on a stamina tank; a winded prey is caught, becomes a carcass the pride feeds on, then ground scavengers strip it and it decays to a bare skeleton before vanishing. A kill **removes** that animal from the population — numbers are refilled by breeding, not by an in-place respawn (see Population dynamics below)
- **Population dynamics** — every animal ages and dies of old age; predators additionally run on an energy tank (feeding refills it, time drains it, starvation kills). Each species reproduces up to a per-species cap by waking pre-allocated **dormant** slots as growing newborns, and two anti-extinction floors stop a species being hunted or aged into oblivion
- **Population tracker** (📊 button) — a live Carnivores-vs-Prey line graph that records in the background the whole time the page is open and lets you scroll back ~10 minutes
- **Day / night cycle** — a full diurnal loop (midnight → dawn → noon → dusk) blends sky/fog/light across 4 keyframes, with an orbiting sun + moon and fading stars; a few nocturnal behaviour multipliers shift after dark (the population balance is deliberately left untouched)
- **Grass as a resource + wet/dry seasons** — grass lives on a patch grid that grazers deplete and that regrows over time; overgrazing pushes herds toward greener ground. A slow season cycle drives regrowth speed, grass colour, a cosmetic waterhole shrink, and a wet-season "calving" breeding spike
- **Lion prides (social + sexed)** — lions spawn mostly female with a few maned males; the pride wanders behind its oldest female (the matriarch) and rival males briefly square off when they meet
- **Hyena clans (social + female-dominant)** — the same pride system, inverted: hyena females are the bigger, dominant sex, so THEY spar over rank while males stay out of it, and the clan still musters around its oldest female
- **Weather events (rain, dust storms, bushfires) + a manual trigger button** — season-gated transient events (rain in the wet peak, dust storms in the dry peak, rare bushfires in the dry peak) layer visuals/haze on top of the day/night blend; a 🌦 button lets you force any of the three on demand instead of waiting for the random roll
- **Bushfire spread + panic-flee** — an ignited patch burns alone for a few seconds before it starts catching neighbours (wind-biased), chars, then flushes green as it regrows; every ground animal — predators included — panics and sprints away from a nearby fire, overriding hunting/normal predator-flee/grazing
- **Startle cascade + calves** — a genuinely fleeing prey alarms nearby prey (any grazer, not just its own species), so panic ripples outward even to animals that never saw the predator; newborn calves trail a nearby adult while they grow
- **Grazing (head-dip)** — a `graze`-resting animal periodically bends its head down to the grass, then lifts back up; any walk/flee cancels the dip
- **Biped animals** — a 2-legged body plan (e.g. ostrich) with its own alternating-stride gait, dropped in beside the default 4-legged one with no changes needed to existing species
- **Tree-caching predators** — a solitary hunter (e.g. leopard) that only hunts near a tree, hauls its kill into the tree's fork, and feeds alone — safe from ground scavengers
- **"See Hunt in Action" demo** — a menu of predators; picking one pauses the whole sim, hides every other animal, and plays a guaranteed-catch hunt using the real predation code, so a genuinely rare event (like a tree-cache kill) is always watchable on demand
- **Clickable plants** — trees, bushes, and grass open the same fact card as animals; any `FLORA` entry whose `world.js` builder tags its mesh becomes clickable for free, no `ui.js` changes needed
- **Hover glow** — mousing over a clickable animal or plant tints it and swaps the cursor to a pointer, without ever touching the color materials shared across other same-colored objects in the scene
- **Click sounds + ambient calls** — a real `sound/select.mp3` sample plays for every button, list row, and 3D organism/plant click, app-wide, with zero per-button wiring; plus occasional distance-faded lion/elephant calls (volume drops with the camera's real distance to a live caller — true stereo panning is impossible under `file://`). Both respect the ambient-sound mute button
- **Spaced landmark scenery** — rare standalone props (e.g. a baobab tree, a termite mound) that scatter clear of the regular trees/rocks/each other by a minimum distance, so they read as landmarks instead of blending into the normal scatter
- **Landmark scenery exempt from the food web** — a `landmark:true` flora entry (a structure, not an organism) gets a fact card and a species-panel entry like any plant, but is skipped by the food-web's orphan-node warning instead of needing a fake `trophic`/`eats`
- Console warnings that catch mis-wired species in the food web

Everything is plain HTML/CSS/JS. No npm, no bundler, no framework.

---

## 1. The mental model

There are **three kinds of file**:

| Kind | Files | What you do with them |
|---|---|---|
| **Copy verbatim** | `vendor/three.min.js`, `js/voxel.js`, `js/population.js` | Never touch. Engine boot helper, voxel helper, and the population-tracker menu — the tracker derives its Carnivores/Prey split from the `predator`/`huntable` flags, so it needs no per-biome edits (section 6). |
| **Copy, keep the wiring** | `js/main.js` | No longer a bare Three.js boot: it now has a small per-biome wiring block (`simTime` pause accumulator, `SFX.initCalls`/`SFX.update`, `HuntDemo.update`, `Organisms.stepEcosystem`, `UI.updateHover`). Copy it — but if you ever rebuild it from scratch, don't drop those lines (section 3). |
| **Copy + retune per biome** | `js/sfx.js` | The click-sound delegation is generic, but the ambient-call system's `CALL_SOURCES` names this biome's animals + audio files (`lion`/`elephant`), so retune those per biome (section 6). |
| **Copy + recolor/retitle** | `theme.css`, `index.html`, `js/camera.js`, `js/ui.js`, `js/intro.js`, `js/foodweb.js` | Change colors, titles, wording, camera framing. Logic stays. |
| **Copy verbatim, optional** | `js/huntdemo.js` | The "Hunt in Action" demo (section 6). Fully data-driven off `huntDemo` flags in `species.js` — delete the file + its `<script>` tag + `#btn-huntdemo` if you don't want the feature. |
| **Rewrite per biome** | `js/world.js`, `js/organisms.js`, `js/species.js` | The real per-ecosystem work: the terrain, the creature models, and the data. |

The single most important file is **`js/species.js`** — it's the one data file that feeds the
species list, the fact cards, **and** the food web. Get it right and most of the UI fills itself in.

---

## 2. Fastest path: copy the savanna folder

```
1. Copy the whole  simulations/savanna/  folder to  simulations/<your-biome>/
2. Rewrite  js/species.js     (your species + data)      ← section 4
3. Rewrite  js/world.js       (your terrain/scenery)     ← section 6
4. Rewrite  js/organisms.js   (your creature models)     ← section 6
5. Recolor  theme.css         (:root variables only)     ← section 7
6. Retitle  index.html        (title pill, panel heading)
7. Reword   js/intro.js       (the 6 STEPS array)         ← section 8
8. Tweak    js/foodweb.js      (only the LEVELS array)     ← section 5
9. Adjust   js/camera.js       (3 framing constants)       ← section 6
10. Double-click index.html, then verify (section 9)
```

You do **not** edit `ui.js`, `main.js`, `voxel.js`, or the *logic* of `foodweb.js`/`intro.js`.

---

## 3. File-by-file reference

### `index.html`
Loads scripts in this exact order (order matters — later files use `window.SPECIES`, `window.UI`, etc.):

```html
<script src="vendor/three.min.js"></script>
<script src="js/voxel.js"></script>
<script src="js/sfx.js"></script>
<script src="js/species.js"></script>
<script src="js/world.js"></script>
<script src="js/organisms.js"></script>
<script src="js/camera.js"></script>
<script src="js/ui.js"></script>
<script src="js/foodweb.js"></script>
<script src="js/population.js"></script>
<script src="js/huntdemo.js"></script>   <!-- optional — see section 6 -->
<script src="js/intro.js"></script>
<script src="js/main.js"></script>   <!-- main.js MUST be last: it boots everything -->
```

Change only: the `#topbar` title pill text, the `SAVANNA SPECIES` panel heading, and the
`#credit` footer (author name + social links). Keep all element **ids** — the JS finds elements by id.

The `#credit .credit-links` are real `<a>` tags — swap the `href`s for your own and keep
`target="_blank" rel="noopener noreferrer"` so they open in a new tab:

```html
<div class="credit-links">
  🏫 <a href="https://www.instagram.com/curiominds.inc/" target="_blank" rel="noopener noreferrer">@curiominds.inc</a> ·
  ▶ <a href="https://www.youtube.com/@Curiominds.inc88" target="_blank" rel="noopener noreferrer">YouTube</a> ·
  🌐 <a href="https://curiomindsinc.pages.dev/" target="_blank" rel="noopener noreferrer">Website</a>
</div>
```

They're styled by `#credit .credit-links a` in `theme.css` (teal, underline on hover). `#credit`
sits at `z-index: 10` with no `pointer-events: none`, so the links are clickable over the canvas —
but the intro overlay (z 100) covers them until it's dismissed, which is expected.

### `js/main.js`
Boots renderer → scene → `World.build` → `Organisms.spawnAll` → `CameraRig` → `UI.init` → animation
loop. **Copy it, but it is no longer a bare Three.js boot** — a from-scratch rebuild must keep these
per-biome wiring pieces:

- **`SFX.initCalls({organisms, camera})`** once at boot (right after `UI.init`), and **`SFX.update(dt)`**
  every *unpaused* frame — the ambient lion/elephant calls need both (section 6).
- **`HuntDemo.init(...)`** once (guarded `if (window.HuntDemo)`) and **`HuntDemo.update(dt, realT)`** every
  frame — note it takes **`realT`** (always-advancing `clock.elapsedTime`), not the paused `simTime`.
- **`Organisms.stepEcosystem(dt)`** every unpaused frame, **after** the per-organism `update()` loop
  (births must not mutate the array mid-iteration — section 6, Population dynamics).
- **`UI.updateHover()`** every frame (the hover-glow driver — section 6) and passing `world` into `UI.init`.
- A **`simTime` accumulator** that only advances while `!HuntDemo.isActive()`, passed (instead of the raw
  clock time) to `world.update()` and every `organisms[i].update()` — this is what freezes the *time
  source* during a demo pause so absolute-`t`-keyed animations (grass wind, gait, yawns) don't jump on
  resume. `rig.update(dt)`, `UI.updateHover()` and `HuntDemo.update()` still run while paused; the world
  and organisms do not.
- **`world.update(dt, simTime, camera)`** — takes the live `camera` as a third argument now (rain/dust
  weather particles recenter on the camera's XZ position every frame so a storm always surrounds the
  viewer; section 6, Weather events). Passing `null`/no camera is safe (defensive origin-centred fallback)
  but the real boot always has one available by this point.

### `js/population.js`
The **Population Tracker** menu (📊 button, `window.Population = {open, close}`). A background recorder
(`setInterval`, every `SAMPLE_MS` = 30s, keeps the last ~10 min) samples `Organisms.getCounts()` and sums
a **CARN** total from every `predator` species and a **PREY** total from every `huntable` species — both
groups are derived from those flags, so it needs **no per-biome edits**. Opening the 📊 button draws the
accumulated history as a scrollable Carnivores-vs-Prey line graph (overlay id `pop-overlay`, `.glass`
modal). **Copy verbatim** (it reuses `theme.css`'s `.glass`; only add per-biome CSS if you want to restyle
the graph). Relies on `Organisms.getCounts` + `Organisms.stepEcosystem` existing (they do — section 6).

### `js/voxel.js`
Tiny helper that makes a coloured box mesh. **Copy verbatim.**

### `js/camera.js`
Orbit + WASD fly camera. Copy, then tune 3 constants near the top for how the scene is framed:
`target.y` (look-at height), `pitch` (start tilt), `dist` (start zoom). Lower `target.y` + `pitch`
for a grounded, horizon-level view.

### `js/ui.js`
Builds the species panel by scanning `SPECIES` + `FLORA` and grouping by each entry's `group` field.
Handles follow mode, the 2-page fact card, click-to-inspect raycasting, and opening the food web.
**Copy verbatim** — it's fully data-driven. It exposes `window.UI = { init, showFacts }`; the food web
reuses `UI.showFacts`.

---

## 4. `js/species.js` — the master data file

Two objects: `window.SPECIES` (things that move / can be followed) and `window.FLORA` (scenery like
plants; shown in lists + fact cards but not followable). **Every field below matters** — this one file
drives three separate UI systems.

```js
window.SPECIES = {
  lion: {                        // ← the KEY. lowercase, no spaces. Used everywhere as the id.
    /* --- list + simulation --- */
    name:  'Lion',               // shown in UI
    emoji: '🦁',                 // icon in list / card / food-web node
    group: 'PREDATORS',          // species-panel section header (any label you like)
    kind:  'animal',             // 'animal' = walks + followable; 'flora' = facts only
    count: 2,                    // how many spawn
    speed: 6, turn: 1.6, scale: 1.0,   // movement + model size
    predator: true,              // optional: hunts huntable prey (see section 6)
    // pack:      true,          // optional: predators spawn + roam as a group (like herd, for hunters)
    // social:    true,          // optional (lion, hyena): pride/clan hierarchy — matriarch-led wander +
    //                           //   rival same-dominant-sex sparring (section 6). Pairs with maleRatio
    //                           //   for sex-differentiated manes.
    // maleRatio: 0.22,          // optional (social species): fraction born male (default 0.5). Only males
    //                           //   show the mesh named 'mane'; rollSex() toggles it in the ctor + each birth.
    // femaleRank: true,         // optional (hyena): females are the DOMINANT sex instead of males —
    //                           //   females spar for rank (not males) and grow bigger (sexScale below).
    //                           //   dominantSexOf(spec) reads this flag to pick which sex spars.
    // (no field needed) sexScale is COMPUTED, not authored: rollSex() sets this.sexScale > 1 for the
    //                           //   dominant sex on a femaleRank species (hyena female 1.12×) — it's an
    //                           //   in-code per-instance multiplier, not a species.js field you set.
    // scavenger: true,          // optional: cleans carcasses. Predators ignore it; in the food
    //                           //   web it auto-links green to EVERY animal (leave eats: []).
    // flying:    true,          // optional: soars in the sky instead of walking (see section 6).
    // aquatic:   true,          // optional: stays in the water (crocodile ambush); hunt override off.
    // treeCache: true,          // optional: solitary — only hunts near a tree, hauls the kill up
    //                           //   into the tree's Y-fork and feeds alone (section 6).
    // huntDemo: {prey:'zebra'}, // optional: adds this predator to the "See Hunt in Action" menu,
    //                           //   staged against the named prey key (section 11).

    /* --- predation tuning (section 6) --- */
    // PREDATORS carry a stamina tank they drain while sprinting:
    chaseMult:     1.18,         // sprint speed = speed * this while chasing
    staminaDrain:  0.095,        // fraction of the tank spent per second of sprint (bigger = tires sooner)
    staminaRecover:0.05,         // fraction refilled per second while roaming
    // PREY instead carry (see the zebra below): huntable + fleeDrain + staminaRecover.

    /* --- population dynamics (all optional; section 6) --- */
    // count is now "how many START ALIVE"; the population system pre-allocates a CAP per
    // species and refills losses by breeding up to it (a kill removes an animal for good).
    // cap:        14,           // ceiling ever alive (default round(count*1.7), min count+2).
    //                           //   spawnAll builds THIS many: count alive, the rest dormant.
    // lifespan:   [300, 540],   // per-individual old-age range, seconds (default PRED_LIFE / HERB_LIFE).
    // breedSecs:  [22, 40],     // seconds between birth attempts (default PRED_BREED / HERB_BREED).
    // huntFloor:  3,            // predators stop hunting this prey at/below this many alive (default 3).
    // deathFloor: 2,            // no cause may drop this species below this many alive (default 2).

    /* --- walk / rest cadence (all ground animals) --- */
    restMode: 'idle',            // 'idle' | 'graze' — what "rest" looks like
    walkSecs: 10, restSecs: 20,  // roam 10s, then rest 20s (a hunt overrides this)
    // restMode:'graze' ALSO needs the model built with a `neck` (section 6) or the
    // head has nothing to dip. Once it does, add:
    // grazeAngle: 1.15,         // how far the head dips (radians); hand-tune per model —
    //                           //   a longer/higher neck usually wants a bigger angle to
    //                           //   reach the ground. No grazeAngle = defaults to 1.

    /* --- food web (section 5) --- */
    trophic: 'APEX PREDATORS',   // which food-web ROW (must match a LEVELS label in foodweb.js)
    eats: ['zebra', 'gazelle', 'giraffe'],  // KEYS of what it eats. "eaten by" is auto-derived.
    //                           //   (a scavenger leaves this empty — its green links are auto-built)
    // symbiosis: ['oxpecker'],  // optional: mutual-partner keys (dashed purple links). List on
    //                           //   ONE side only — the partner is reverse-derived (section 5).
    // landmark: true,           // FLORA-only, optional: a structure (e.g. a termite mound), not an
    //                           //   organism — omit trophic/eats entirely and warnOrphans skips it
    //                           //   instead of flagging a missing-trophic warning (section 6).

    /* --- fact card page 1 --- */
    category: 'PREDATOR',        // badge on the card
    role:     'Apex Hunter',     // subtitle under the name
    about:    'Lions are large cats that hunt together on the open savanna…',
    why:      'As top predators they keep herds healthy by taking the old and sick…',
    funFact:  "A lion's roar can be heard up to 8 km away.",

    /* --- fact card page 2: EXACTLY 2 each --- */
    structural: [                // body features
      { title: 'Powerful Jaws',    text: 'Long canines grip and hold large prey…' },
      { title: 'Muscular Hindlimbs', text: 'Explosive sprint to 80 km/h in short bursts.' }
    ],
    behavioural: [               // how it acts
      { title: 'Pride Cooperation', text: 'Coordinated group hunts surround prey…' },
      { title: 'Hunting at Dusk',   text: 'Uses low light and cover to ambush.' }
    ]
  },

  zebra: {                       // a PREY animal — the other side of predation (section 6)
    name: 'Zebra', emoji: '🦓', group: 'HERBIVORES', kind: 'animal',
    count: 6, speed: 7, turn: 2.0, scale: 1.0,
    herd: true,                  // moves + spawns as a herd (targets the herd centroid)
    restMode: 'graze', walkSecs: 5, restSecs: 10,
    huntable: true,              // ← predators may chase THIS species (giraffe/buffalo/elephant omit it)
    fleeDrain: 0.152,            // fraction of its stamina tank spent per second of fleeing
    staminaRecover: 0.06,        // refill per second when not fleeing (its flee speed sags as it tires)
    trophic: 'HERBIVORES', eats: ['grass'],
    category: 'HERBIVORE', role: 'Striped Grazer',
    about: '…', why: '…', funFact: '…',
    structural: [ {title:'…',text:'…'}, {title:'…',text:'…'} ],
    behavioural: [ {title:'…',text:'…'}, {title:'…',text:'…'} ]
  },

  // …more animals…
};

window.FLORA = {
  grass: {
    name: 'Savanna Grass', emoji: '🌾', group: 'PLANTS', kind: 'flora',
    trophic: 'PRODUCERS', eats: [],          // producers eat nothing
    category: 'PLANT', role: 'Engine of the Savanna',
    about: '…', why: '…', funFact: '…',
    structural: [ {title:'…',text:'…'}, {title:'…',text:'…'} ],
    behavioural: [ {title:'…',text:'…'}, {title:'…',text:'…'} ]
  }
};
```

**Rules of thumb**

- Keys are the glue. `eats: ['grass']` must match the `grass:` key exactly (case-sensitive).
- Keep `structural` and `behavioural` to **exactly 2 entries** each — that's what the card shows.
- `group` (species list) and `trophic` (food web) are independent. `group` can be anything;
  `trophic` must match a row in the food web's `LEVELS`.
- A producer (plant) has `eats: []`. That's fine — the food web shows "Nothing — it is a producer."
- A **scavenger** (`scavenger: true`) also has `eats: []` — its diet is auto-derived (it scavenges
  every animal). Give it `kind: 'animal'` so it's followable, and its own `trophic` row (e.g.
  `'SCAVENGERS'`) added to `LEVELS`.
- Flags are independent and can stack. **`scavenger` and `flying` are unrelated** — the vulture is
  both (`scavenger: true` + `flying: true`), but a ground scavenger like a hyena or jackal is
  `scavenger: true` **without** `flying` (it walks like any other animal). Likewise a flyer need not
  scavenge. Set only the flags that apply.
- **`restMode: 'graze'` bends the head — but only if the model has a `neck`.** The flag alone just
  changes the *rest* label; the actual dip animation reads `this.neck` off the model (section 6). A
  species with `restMode:'graze'` but no `neck` in its model just stands still, same as `'idle'`.
- **`treeCache` and `huntDemo` are independent.** `treeCache` changes how the REAL predator hunts in the
  live sim (section 6). `huntDemo` only controls whether it shows up in the "See Hunt in Action" list
  (section 11) — you can give any predator a `huntDemo` entry with or without `treeCache`; it just
  stages a normal chase-and-kill if the predator has no tree-caching behaviour.

---

## 5. `js/foodweb.js` — the food web panel

**You edit ONE thing: the `LEVELS` array** at the top — the trophic rows, top of the panel first:

```js
var LEVELS = [
  { label: 'SYMBIONTS',      cls: 'lv-symb' },   // side-relationship row (oxpecker); omit if none
  { label: 'SCAVENGERS',     cls: 'lv-scav' },   // (vulture/hyena); omit if no scavengers
  { label: 'APEX PREDATORS', cls: 'lv-apex' },
  { label: 'HERBIVORES',     cls: 'lv-herb' },
  { label: 'PRODUCERS',      cls: 'lv-prod' }
];
```

- `label` must match the `trophic` field you put on species. Add/rename/reorder rows freely.
- `cls` picks the label colour (`.lv-scav` gold, `.lv-apex` red, `.lv-herb` teal/amber, `.lv-prod`
  green in `theme.css`). Add matching `.fw-row-label.lv-xxx { color: … }` rules if you invent a new class.

**Everything else is automatic.** On open, the panel:
- places every species on its `trophic` row (spread evenly, `x = (i+1)/(n+1)`),
- draws a link for every `eats` relationship,
- **derives "eaten by"** by reverse-scanning who eats whom,
- **auto-builds green scavenge links** from every `scavenger` to every animal (see below),
- lets you tap a node → amber links to its prey, red links to its predators, **green links to/from
  scavengers**, dimmed everything else,
- shows a detail bar (EATS-or-SCAVENGES / EATEN BY / SCAVENGED BY / SYMBIOSIS chips + a **Fact card** button).

### Scavengers (green links — auto, no per-species wiring)
Set `scavenger: true` on an animal and it needs **no `eats` list**. The food web derives, on the fly:
- **from a scavenger** → a green link to *every* animal (all animals except scavengers/itself),
- **to any animal** → a green link back to each scavenger that would clean it up.

So clicking any animal shows a green "scavenged by" line to the vulture, and clicking the vulture
shows green lines to all animals. Plants get no scavenge link. Add a `SCAVENGERS` row to `LEVELS`
(top row reads well) with a matching `.fw-row-label.lv-scav` colour. This is fully generic: add a
second scavenger (e.g. a ground-walking hyena — `scavenger: true` with **no** `flying`) and it wires
itself the same way. Scavengers are **exempt from the orphan warning** (they legitimately have empty
`eats` and no predators).

### Symbiosis (dashed purple links — reverse-derived)
Give a species a `symbiosis: [keys]` list of its mutual partners (e.g. the oxpecker lists the grazers
it rides: `symbiosis: ['buffalo','zebra','giraffe','wildebeest','elephant']`). The food web then:
- draws a **dashed purple** link for each pair (undirected — one line per pair, deduped),
- **reverse-derives the partner**, so you only list it on *one* side and *both* nodes show the
  relationship (`symbiontsOf(key)` unions the species' own list with everyone who lists it),
- lights the links + partner nodes purple when either end is selected, and fills the **SYMBIOSIS**
  column of the detail bar both ways.

Add a `SYMBIONTS` row to `LEVELS` (top reads well) with a matching `.fw-row-label.lv-symb` colour, and
give the symbiont its own `trophic: 'SYMBIONTS'`. A symbiont that eats prey too small to model (ticks,
for the oxpecker) keeps `eats: []` — symbiosis counts as a food-web connection, so it is **not** flagged
as an orphan. Unknown `symbiosis` keys are caught by the same console warning as unknown `eats` keys.

### Orphan warnings (built-in safety net)
When the food web builds, it prints `console.warn('[foodweb] …')` for any species that won't wire in.
Open the browser console (F12) after adding species and fix anything it flags:

- **no `trophic`** → node isn't placed.
- **`trophic` not in LEVELS** → node isn't placed; add the row.
- **orphan** — eats nothing *and* nothing eats it → floating node; add an `eats` link somewhere.
- **unknown prey key** (typo in `eats`) → the referenced key doesn't exist.

A clean, fully-wired set prints **nothing**.

---

## 6. The 3 per-biome files (`world.js`, `organisms.js`)

These are genuine 3D work, not config. Copy the savanna versions and rewrite:

- **`world.js`** — the scene: sky/lighting/fog mood, ground, and scenery (savanna uses acacia trees,
  rock outcrops, one watering hole, instanced grass tufts, drifting dust). Returns
  `{ radius, water: {x,z,r}, obstacles: [{x,z,r,type,…}], daylight, isNight, wetness, calvingBoost,
  weather, intensity, fireActive, trigger(kind), nearestFire(x,z), update(dt,t,camera) }` — note
  **`update` now takes a third `camera` argument** (rain/dust particles recenter on it each frame; see
  Weather events below). **`water` + `obstacles` feed
  the collision system** (below): give every solid prop a footprint radius (set `g.userData.rCollide`
  on the built group) and push it into `obstacles` with `type:'tree'|'rock'` as you scatter it. Trees
  also carry `canopyY` (crown-top) and `forkY` (the ~3/4-height Y-fork the tree-caching leopard uses —
  section 6). The savanna acacia is a real branching model: one trunk → a Y-fork at `forkY` → 2 main
  branches → 2–3 sub-branches each → a chunky leaf cluster (`leafBlob`) at every branch tip. **Bushes**
  (`bush()`) are the low-scenery counterpart: a few short ground-level stems (`limb()`) carrying one
  small `leafBlob` mass, `type:'bush'` in `obstacles` — deliberately *not* `'tree'`, since
  `nearestTree()`/`randomTree()` filter strictly on `type==='tree'` so bushes never interfere with the
  leopard's tree-cache gate or the `browser` flag's tree-seeking. **Baobab** (`baobab()`) and **termite
  mound** (`termiteMound()`) follow the same "give it its own `type`" rule — `'baobab'`/`'termite'`, not
  `'tree'`/`'rock'` — for the same reason: they're collidable scenery, not participants in any
  tree/rock-specific behaviour. (Being a food-web `PRODUCERS` node the giraffe/elephant *abstractly* eat
  is separate, unrelated data — see the Landmark scenery note below.)

### Landmark scenery (rare, spaced-out props)
Some scenery should read as a rare standalone landmark rather than blend into the regular scatter — a
baobab towering alone on the horizon, a termite mound dotting the plain clear of the big trees. `scatter()`
(above) only avoids the water hole; it doesn't check other props, so trees/bushes/rocks are free to land
near each other. `scatterSpaced(builderFn, n, rMin, rMax, type, floraKey, minSep, avoidTypes)` adds a
minimum-clearance check: for each candidate spot, it rejects any existing obstacle in `avoidTypes` (or of
its own `type` — so, e.g., baobabs also space out from each other) closer than `minSep` **beyond that
obstacle's own footprint radius** (`o.r`) — same "clearance past the other thing's own size" idea as
`nearWater()`'s `pad`. Savanna's calls: `scatterSpaced(baobab, 7, 20, WORLD_RADIUS-10, 'baobab', 'baobab',
30, ['tree','rock'])` and `scatterSpaced(termiteMound, 18, 10, WORLD_RADIUS-6, 'termite', 'termite', 16,
['tree','rock'])`. Because this checks against the FULL `obstacles` array built so far, **call order
matters** — run it after the props you want to avoid have already been scattered. Rejection-sampling a
real spacing constraint needs more attempts than the plain `scatter()`'s `n*12` cap, especially once many
props already exist to avoid — `scatterSpaced` uses `n*60` and, like `scatter()`, silently places fewer
than requested if it truly runs out of room (verify the placed count when tuning `minSep`/counts —
section 9).

A landmark that isn't really a plant (a termite mound) can still use the exact same `FLORA` +
`floraSpec`-tagging pipeline for its fact card and clickability — just add `landmark: true` and skip
`trophic`/`eats` entirely (section 4). `foodweb.js`'s `warnOrphans` explicitly skips anything with
`landmark: true` before it ever checks for a `trophic`, so it never triggers the missing-trophic warning;
`computeLayout` naturally never places it either (no `trophic` means it never matches a `LEVELS` row) —
the two behaviours line up by construction, not by coincidence. A landmark that genuinely IS a plant (the
baobab) skips this — give it a normal `trophic:'PRODUCERS'` and make sure at least one herbivore's `eats`
lists it, same as any other producer, or it becomes a (harmless but noisy) orphan-node warning itself.

### Day / night cycle
> This **supersedes** the old "golden-hour drift" (the sun no longer merely wobbles within a fixed
> sunset) — the sim now runs a full diurnal loop. Set up right after the sun/sky are created in `build()`,
> driven every frame from the returned `update(dt, t)`.

A `phase` (0..1) sweeps the whole cycle every **`DAY_CYCLE_SECS` (300s = 5 min)**: `phase = (t %
DAY_CYCLE_SECS) / DAY_CYCLE_SECS`. Everything blends across **4 keyframes**: **MIDNIGHT(0) → DAWN(0.25) →
NOON(0.5) → DUSK(0.75)**, wrapping back to MIDNIGHT.

- **The blend.** `dayBlend(phase)` returns which two keyframes `phase` sits between (`idx`, `nxt`) plus an
  eased (smoothstep) local `lt`. Every visual is a parallel keyframe array `lerp`'d by that: `SKY_TOP` /
  `SKY_MID` / `SKY_BOT` (the sky-sphere shader uniforms), `FOG_C` (`scene.fog.color`), `BG_C`
  (`scene.background`), `SUN_COLOR`, `HEMI_SKY` / `HEMI_GRND`, and the scalar arrays `SUN_INTEN`,
  `HEMI_INTEN`, `DAYLIGHT`.
- **DAWN and DUSK deliberately reuse the ORIGINAL sunset palette** (this biome's signature amber look) as
  the two keyframes either side of noon — only **MIDNIGHT** (new near-black blue) and **NOON** (new bright
  open-sky blue) are genuinely new colors. So the beloved sunset still appears twice a cycle.
- **Sun + moon orbit opposite each other.** `angle = phase * 2π`; the sun's elevation is `-cos(angle)`
  (−1 at midnight, 0 at dawn/dusk, +1 at noon), positioned at `(sin(angle)*ORBIT_R, ORBIT_BASE_Y +
  sunElev*ORBIT_H, ORBIT_Z)` (`ORBIT_R 160`, `ORBIT_H 130`, `ORBIT_BASE_Y 15`, `ORBIT_Z 70`). The moon
  (a dim cool `DirectionalLight`, **no shadow** — perf) mirrors it (`moonElev = cos(angle)`, peaks at
  midnight), fading in via `moon.intensity = max(0, 0.45 - daylight) * 0.9`.
- **Stars** are one `THREE.Points` field (`STAR_COUNT 700` on a big sphere, biased to the upper sky),
  faded by `starMat.opacity = clamp(1 - daylight*1.8)` — visible only deep in the night.
- **Live fields for behaviour.** The returned world object carries `daylight` (0..1, `lerpNum(DAYLIGHT,
  bl)`) and `isNight` (`daylight < 0.3`), **mutated every frame**. `organisms.js` reads `this.world.isNight`
  to gate three light-touch nocturnal multipliers (constants there): `NIGHT_DETECT_MULT` (**1.25** —
  predators sense prey farther in the dark), `NIGHT_FLEE_RANGE_MULT` (**0.8** — prey spot a predator
  later at night), and `NIGHT_REST_MULT` (**1.6** — non-predators settle down longer overnight, applied
  in `enterRest`). **The cycle deliberately touches only these ranges/durations — never breed, energy,
  cap, or death-floor math** — so the separately-tuned population balance stays intact regardless of the
  time of day.

### Grass as a resource + wet/dry seasons
Grass is no longer just scenery — it's a depletable/regrowing resource, on a slow seasonal clock. Both
live in `world.js` (`update(dt, t)`), read by `organisms.js`.

**The patch grid.** A regular grid of patches (`PATCH_SPACING` **22**), each `{x, z, biomass}` (0..1),
stored both in a flat `patches[]` (for iterating regrowth) and a `patchGrid{}` keyed `"gx_gz"` for O(1)
lookup. `world.grassPatchAt(x,z)` / `patchAt(x,z)` round to the nearest cell and return that patch, or a
shared `DUMMY_PATCH` fallback (biomass 1, never meaningfully depleted) for any point off the grid (near
water / past the edge) so callers never hit `undefined`. Cells near the water or outside `WORLD_RADIUS`
are skipped at build time.

**Grazing drains, regrowth refills.** In `organisms.js`, a grazer (`restMode==='graze'`) caches the patch
under it in `enterRest()` (`this.grazePatch` — a cheap field read each frame instead of a grid lookup),
and while actually grazing drains it at `GRAZE_RATE` (**0.045**/s). Once the patch drops below `GRAZE_LOW`
(**0.15**) it cuts the rest short (caps `modeTimer` to `GRAZE_LEAVE_EARLY` **0.4s**) so the herd moves on
instead of standing on bare dirt. Every patch regrows each frame at `1 / REGROW_FULL_SECS` (**90s** to full
*at full wetness*), scaled down in the dry season. **Overgrazing pushes herds to greener ground**: in
`pickTarget`'s herd branch, a grazer samples 3 candidate spots and biases toward the one with the highest
`grassPatchAt(...).biomass`.

**The season cycle.** `SEASON_CYCLE_SECS` (**1200s = 20 min**, much slower than the day) drives
`wetness = (cos(seasonPhase*2π)+1)/2` (1 at the wet peak, 0 at the dry peak), which controls:
- **regrowth rate** (dry season regrows at ~35% speed),
- **the grass field's look** — a throttled visual rebuild (`GRASS_REFRESH_SECS` **0.5s**;
  `refreshGrassVisuals` rebuilds all `GRASS_COUNT` blades' height + colour from patch biomass + wetness,
  greening up where lush, staying brown where grazed/dry),
- **a COSMETIC waterhole shrink** — `water.scale` (and the muddy rim) lerp down to `WATER_SHRINK_MIN`
  (**0.72**) and tint browner in the dry season. **The logical `water.r` is NEVER changed** — drink and
  collision distances are unaffected; only the visible mesh shrinks.
- **a calving spike** — `world.calvingBoost` is set true during the wet plateau (`wetness > 0.75`).
  `organisms.js` reads it in `rolledBreedTimer` to **halve herbivore breed-timer rolls** so births cluster
  right after the rains. Predators are untouched (their breeding is gated on being well-fed, not a season).

### Weather events — rain, dust storms & bushfires (+ a manual trigger button)
Three transient events layer ON TOP of the day/night + season blend (never replacing it), all in
`world.js`, all exposed as live `world` fields organisms.js and ui.js read.

**Rain & dust storms (visual-only, camera-following).** A small state machine (`weatherState`: `'clear' |
'rain' | 'dust'`) rolls only while clear: `RAIN_WET_MIN` (**0.7**) gates rain to the wet-season peak,
`DUST_WET_MAX` (**0.3**) gates dust to the dry-season peak, random gap otherwise. Each event runs
`weatherIntensity` up over a ramp, holds for a random duration, ramps back down, then a clear gap before
the next roll. Two fixed-pool `THREE.Points` (rain 1500 bluish motes falling straight down with a slight
wind slant; dust 1300 tan motes blown ~horizontally) **recenter on the camera's XZ position every frame**
(`world.update(dt, t, camera)` — **note the new third `camera` parameter**, main.js's loop now passes it)
so the storm always surrounds the viewer instead of being a fixed patch you'd fly out of. Both pools use
plain `Math.random()` for their jitter/recycle, **not** the seeded `rand()` — the world-LAYOUT RNG stream
must stay untouched so a reload always regenerates the identical terrain regardless of what weather was
rolling. `weatherIntensity` also re-tints `scene.fog`/`scene.background`/the sky-sphere uniforms/the sun
toward a rain or dust look, **layered non-cumulatively**: every frame re-copies the day/night-blended
values first, then lerps by intensity — so at intensity 0 the weather block is a pure no-op and never
drifts, and a storm always sits correctly on top of whatever time of day it is.

**Bushfire (a real spreading fire on the grass-resource patch grid, not just a visual).** Reuses the
patch grid from Grass-as-resource above:
- **Ignition.** `igniteFire()` picks a random patch at/above `FIRE_FUEL_MIN` (**0.35**, same threshold
  grazing uses — bare/grazed ground can't catch) via `pickFuelPatch()`, and is a no-op while a fire is
  already active (one fire at a time). The rare **random** dry-season roll (`FIRE_GAP_MIN/MAX` **260–520s**,
  much rarer than rain/dust, only in the dry window) calls it automatically.
- **Burn-alone delay, then spread.** Each ignited cell burns for `FIRE_BURN_SECS` (**4.0s**) total before
  charring, but only becomes eligible to ignite its 8 neighbours after `FIRE_SPREAD_DELAY` (**2.5s**) of
  that window has elapsed (`burnedFor = FIRE_BURN_SECS - cell.burnT`, gates the `trySpread` call) — a cell
  visibly establishes on its own before the fire jumps outward, rather than spreading the instant it
  catches. Spread itself is wind-biased (`spreadChanceDt`, reuses the dust-storm wind vector) and capped by
  `FIRE_MAX_CELLS` (**60**, ~15% of the plain) and `FIRE_MAX_SECS` (**45s**, front stops igniting new cells
  but burning ones finish) — herbivores are never starved out by an unbounded burn. Water and low-fuel
  patches are natural firebreaks (`nearWater`/`FIRE_FUEL_MIN` checks in `trySpread`).
- **Char → flush → regrow.** A burnt-out cell chars for `FIRE_CHAR_SECS` (**16s**), then flushes green
  (fast extra-regrow, `FIRE_FLUSH_MULT` **3.2×** the normal season rate, for `FIRE_FLUSH_SECS` **34s**),
  then behaves like any normal patch again.
- **Flame + smoke particles, localized (NOT camera-following like rain/dust — a fire is a fixed place).**
  Flame is a `THREE.Points` pool (**380** motes, size **2.2**, warm-orange `0xff8a20`, additive blending,
  peak opacity **0.98 × fireIntensity**), smoke a separate darker pool (**180** motes). Both recycle around
  the currently-active burning cells each frame with `Math.random()` jitter (not the seeded RNG, same rule
  as rain/dust). `fireIntensity` (separate from `weatherIntensity` — NOT exposed on `worldOut`, internal
  only) ramps via `FIRE_RAMP` (**1.8s**) and also drives a scene-wide warm smoke-haze tint at high burning-
  cell counts (`FIRE_SMOKE_FULL` **25**), layered the same non-cumulative way as the rain/dust tint above.
- **Panic-flee (organisms.js).** The single highest-priority movement override in the whole behaviour
  stack — checked **before** hunting, before the normal predator-flee, before grazing. Any ground animal
  (`!flying && !aquatic && !waterbound`, so this includes predators — a lion runs from fire too) within
  `FIRE_PANIC_RANGE` (**60**, ~2× the normal predator `FLEE_RANGE` — fire is noticed farther off) of
  `world.nearestFire(x,z)` sprints directly away at `FIRE_SPRINT_MULT` (**1.4**, above even a normal flee's
  1.25×). Movement-only override, no stamina drain, no kill; a drink in progress is abandoned.
- **Manual trigger.** `world.trigger(kind)` — `'rain' | 'dust' | 'fire'` — forces that event to start NOW,
  bypassing the season gate entirely (`wxStart` for rain/dust is always ungated; only the *random* roll is
  season-gated). **`trigger()` has no return value** — it's fire-and-forget; check `world.fireActive` /
  `world.weather` / `world.nearestFire(x,z)` afterward if you need to know whether it actually started
  (it silently no-ops if a fire is already burning, or if literally no patch has enough fuel). Wired to a
  top-right 🌦 button (`#btn-weather`) that opens a small popup (`#weather-panel`, `z-index: 50` — see the
  z-index ladder, section 7) with three buttons (`#wx-rain` / `#wx-dust` / `#wx-fire`), each a one-line
  `ui.js` handler calling `world.trigger(kind)`.
- **Live `world` fields:** `world.weather` (`'clear'|'rain'|'dust'`), `world.intensity` (0..1, the
  **weather** — rain/dust — ramp; unrelated to the separate internal fire ramp), `world.fireActive` (bool),
  `world.nearestFire(x,z)` → `{x,z,dist}` of the nearest active burning cell, or `null` if nothing's
  burning.

### Clickable plants & hover glow
Any `FLORA` entry can be made clickable in the 3D view (not just reachable via the species-panel list)
by tagging its built mesh in `world.js`: `g.userData.floraSpec = FLORA.someKey;`, then pushing that mesh
into a `floraMeshes` array returned alongside `obstacles`. `ui.js`'s click-raycast (already walks up the
parent chain looking for `userData.organism`) checks `userData.floraSpec` too, so no `ui.js` change is
needed per plant you add — only the `world.js` tagging. An `InstancedMesh` (like grass) can be tagged the
same way even though it represents thousands of instances — the raycaster resolves it as one object, so
every instance opens the same fact card.

**Hover glow** highlights whatever is under the cursor each frame and sets the cursor to a pointer.
`ui.js` builds a `hoverTargets` list once at init (every organism's `group` + `world.floraMeshes`) and
raycasts against *that* — not the full scene — because a full-scene walk includes ~2000+ static
tree/bush boxes plus rocks/ground/sky/dust that are never clickable anyway; keeping the per-frame hover
raycast to only the relevant objects is what makes it cheap enough to run every frame. It's driven by
one added line in `main.js`'s loop, `UI.updateHover()` (mirrors `rig.update(dt)`) — the one place this
guide's normally-untouched `main.js` differs from a bare Three.js boot, so if you ever rebuild `main.js`
from scratch for a new biome, don't forget that line (and passing `world` into `UI.init`).

**The shared-material trap (read this before implementing your own version).** `voxel.js` caches one
`THREE.MeshLambertMaterial` **per color**, shared by every box of that color across the *entire* scene —
so mutating `.emissive` on a mesh's existing material would light up every same-colored organism/tree on
the map at once, not just the one under the cursor. The fix: on hover, swap the mesh's `.material`
**reference** to a lazily-cloned, per-mesh copy with `emissive` set (cached on
`mesh.userData.hoverMat` so it's only cloned once); on unhover, swap back to `mesh.userData.origMat`
(the original shared material — untouched, still shared, still correct for everyone else). This only
reassigns which material object each individual mesh *points at*; it never edits a shared material in
place.

**Grass is the one exception, and needs its own hook.** Grass is a single `InstancedMesh` for all
`GRASS_COUNT` (~9500) blades sharing one material with a *live* wind-sway shader patch (`onBeforeCompile`,
driven by a `uTime` uniform `world.update()` ticks every frame; the same shader also carries the season
grass-refresh and a separate `uHover` tint uniform — see the grass-resource notes above). Cloning that material for a hover swap would compile
a **second**, disconnected shader instance whose `uTime` never advances — freezing the wind for as long
as any blade is hovered. Instead, `world.js` patches a second uniform, `uHover`, into the *same* shader
(adds a flat tint in the fragment shader) and exposes `grass.userData.setHover(on)` to flip it.
`ui.js`'s hover code checks for a `userData.setHover` hook first and calls that instead of the generic
material-swap when present — so any future `InstancedMesh` prop with its own live shader should get the
same treatment rather than the default clone-swap.

### Sound: click + ambient calls (`js/sfx.js`)
`sfx.js` (loaded early, right after `voxel.js`) runs **two independent sound systems**.

**1. UI click sound.** A real `new Audio('sound/select.mp3')` sample (volume 0.5, rewound with
`currentTime = 0` and `.play().catch(...)` each time) plays on click, app-wide. *(This replaced an older
synthesized Web-Audio tick — there is no oscillator/`AudioContext` any more; it's a plain `<audio>`
sample, so any "no audio files" claim is out of date.)* Wiring, needing nothing from any other file:

- **One delegated listener** on `document`, in the **capture** phase, matching
  `e.target.closest('button, .species-row, .fw-node')` — covering every button, species-panel row,
  hunt-demo row (`.hunt-row` also carries `.species-row`), and food-web node, forever. Capture phase
  matters: it fires *before* a target's own bubble-phase handler can `e.stopPropagation()` (e.g. the
  species-panel `info-btn` stops its row's click), so the sound still plays. Add a button anywhere and it
  gets a click sound free. `#btn-sound` (the mute toggle) is explicitly excluded.
- **`SFX.click()`** is exported for the one case delegation can't reach: a 3D organism/plant hit is a
  raycast in `ui.js`'s `handleClick`, not a DOM button click. Its two successful-hit branches call
  `SFX.click()` explicitly; the empty-space miss does not.

**2. Distance-faded lion / elephant ambient calls.** On a random schedule (`CALL_MIN_GAP` **120s** →
`CALL_MAX_GAP` **240s** between calls — "at least 2 min"), it picks lion or elephant at random, finds a
random **live** instance of that species, and plays its call at a volume computed from the **camera's real
3D distance** to that animal (`CALL_REF_DIST` **20** = full volume, fading to silent past `CALL_MAX_DIST`
**260**). `CALL_SOURCES` names the biome's callers + files — **this is the per-biome part to retune** (note
`sound/lion call.mp3` has a **space** in the filename, handled via `encodeURI`).

- **Not true stereo panning — a hard `file://` constraint.** This sim runs by double-clicking `index.html`
  (no server). Under `file://`, a `MediaElementSourceNode` is CORS-tainted to **silence**, so routing the
  clips through a `PannerNode` for real positional audio measured as literal silence (confirmed headless).
  Distance-based **volume** needs no Web Audio graph, so it works. Revisit only if this ever moves behind
  a real http(s) server.
- **Gesture-gated schedule.** `SFX.update(dt)` returns early (freezing the whole call schedule) while
  `navigator.userActivation.hasBeenActive` is false — a call attempted before the user's first gesture is
  rejected by autoplay policy anyway, and without this guard the schedule would still advance and **burn a
  full `CALL_MIN_GAP..CALL_MAX_GAP` slot** on a call nobody heard.
- **New wiring (not automatic).** `main.js` must call **`SFX.initCalls({organisms, camera})`** once at boot
  and **`SFX.update(dt)`** every unpaused frame. `SFX.update` also no-ops while muted and skips silently if
  no live caller of the chosen species exists right now.

`window.SFX = { click, setMuted, initCalls, update }`. `SFX.setMuted(bool)` is still called from
`index.html`'s 🔊 mute handler, muting both the click sample and the ambient calls alongside the ambient
`<audio>` loop.

- **`organisms.js`** — the creature models + behaviour. Savanna uses a `quadruped()` helper (voxel
  body + 4 pivoting legs that swing for a walk cycle). Behaviour = a walk/rest state machine with
  collision-avoiding steering (see below), overridden by predator hunts and prey flees. Returns an
  array of organisms, each with
  `speciesKey`, `label`, `spec`, and `update(dt,t)`, and its mesh tagged
  `mesh.userData.organism = this` so clicks can raycast to it.

  **Flying animals** (`flying: true`): build the model with a `makeWing(sign, …)` helper — two wing
  Groups pivoting at the shoulder (flap on `rotation.x`), stored as `group.userData.wings`, and **no
  legs**. `Organism` branches on `spec.flying`: it spawns at altitude (`this.altitude`), and `update()`
  routes to `updateFlight()` instead of the ground walk — wide sky waypoints (`pickAirTarget`), heading
  eased toward them, banking into turns, and a wing flap. Low `turn` = wide, lazy circles. Ground
  hunt/flee logic is skipped for flyers. **Newborn flyers/perchers still grow** — `updateGrowth` runs
  *before* the flying/percher early-returns, so a bird born small scales up like any calf (an easy bug to
  reintroduce by moving the growth call below those returns). Optional per-species flight tuning (all default to the
  vulture's soaring values if omitted): `cruiseAlt: [min,max]` sets flight height (a big soarer cruises
  high ~34–54; a small bird like the oxpecker stays low ~7–15 near the herds); `flapRate` / `flapAmp`
  set wing-beat speed and depth (small birds beat fast and deep, e.g. `flapRate: 9, flapAmp: 0.5`).
  **Banking rolls on `rotation.x` with `rotation.order = 'YXZ'`** (the body faces +X and the wings span
  ±Z, so the roll axis is the forward X axis — rolling on `z` would pitch the nose instead).

  **Perching flyers** (`percher: true`, e.g. the oxpecker): a small `fly ↔ perch` state machine layered
  on flight. In `fly` mode it soars (`updateFlight`), and every few seconds `pickHost()` finds the
  nearest live animal from its own `symbiosis` list; the bird then steers to that host's back
  (`updateFlight` aims `this.target` at `perchPos(host)` instead of a sky waypoint) and, once within
  `LAND_RANGE`, switches to `perch`. In `perch` mode it glues to the host's back each frame
  (`position.lerp` toward `perchPos`), matches the host's heading, folds its wings, and after
  `PERCH_MIN–MAX` seconds takes off again. `perchPos` reads the host's **`backY`** field (the local
  height of its back, e.g. giraffe `6.7`, buffalo `5.1`) times the host's current scale — so add a
  `backY` to any species you want to be rideable, and the bird sits at the right height even on a
  juvenile. It only ever perches on animals in its `symbiosis` list, so the mutualism you see in the
  food web is the same one you see in 3D.

  **Scavengers** (`scavenger: true`): `nearestPrey()` skips them so ground predators don't chase the
  scavenger. (The green food-web links are handled entirely in `foodweb.js`, section 5.) Both scavenger
  kinds home in via `nearestCarcass(maxRange)` — which now takes a **real detection range** (not a
  whole-map scan; the `Infinity` default is only a fallback): ground **hyenas** pass `HYENA_DETECT`
  (**55**), the **vulture** passes `VULT_DETECT` (**70**, airborne nose reaches farther). `nearestCarcass`
  only returns carcasses in the `'scavenge'`/`'bones'` phase and skips `treeCached` / `waterCarcass`
  (unreachable) ones. **The vulture actually LANDS now** via a flight state machine (`vultState:
  'soar' → 'descend' → 'feed' → 'ascend'`): it commits to one carcass within `VULT_DETECT`, stays at cruise
  altitude until within `VULT_DROP_R` (**28**) then drops steeply, lands within `VULTURE_LAND_R` (**9**),
  feeds beside it through scavenge AND bones, then climbs back to cruise. Both count/cap were tuned down
  in `species.js` (explicit `cap`: hyena 7, vulture 6) so the plain/sky isn't over-populated.

### Predation: stamina, catch & the carcass lifecycle
A hunt is an override on top of the walk/rest cycle. Unlike a simple chase, it runs on a **stamina
tug-of-war** and can end in a real **kill → feed → scavenge → bones → gone** cycle (the killed animal is
removed for good; the species refills by breeding — see Population dynamics below). Everything lives in
the behaviour section of `organisms.js`; per-species numbers live in `species.js` (section 4).

**The chase (stamina model).** Constants at the top of the behaviour section:

- `DETECT_RANGE` (**45**) — a predator notices a `huntable` prey this far off and starts sprinting.
- `FLEE_RANGE` (**30**) — a prey starts fleeing a predator this close.
- `HUNT_COOLDOWN` (**10s**) — after a *failed* hunt, the predator roams this long before hunting again.
- `FLEE_MIN` / `FLEE_MAX` (**0.5 / 1.25**) — the prey's flee-speed multiplier scales between these with
  its remaining stamina, so a winded prey slows down.
- `CATCH_MARGIN` (**1.2**) — extra reach beyond touching radii that counts as a catch.

While a predator sprints (`speed * chaseMult`) it drains its own stamina (`staminaDrain`/s). While a
prey flees it drains its stamina (`fleeDrain`/s) and its flee speed sags toward `FLEE_MIN`. Two outcomes:

- **Predator's tank empties first → the hunt FAILS**: it rests and won't re-hunt for `HUNT_COOLDOWN`.
- **Prey slows enough that bodies touch (within `CATCH_MARGIN`) → a KILL.**

Only species with `huntable: true` are ever chased — `nearestPrey()` filters on it (so in the savanna
only zebra/gazelle/wildebeest are hunted; giraffe/buffalo/elephant are immune; the aquatic crocodile is
an ambush predator and skips the chase override). The `eats` lists in `species.js` are for the food-web
display only — they do **not** decide who actually gets hunted; `huntable` does. Tune catch rates with
the per-species drains: a big `staminaDrain` (cheetah 0.30 ≈ 3.3s tank) gasses out early; a small one
(lion 0.095 ≈ 10s) grinds prey down. Savanna tuning lands ~lion 70% / cheetah→gazelle 26% / →zebra 61%.

**The carcass lifecycle (on a kill).** The prey Organism carries a state machine (`state: 'alive' |
'carcass' | 'growing' | 'dormant' | 'dying'`) with, in the `carcass` state, a phase
(`carcassPhase: 'haul' | 'feed' | 'scavenge' | 'bones'`). The predation lock is **per predator species,
not one global** (see the box below):

- `makeKill(prey)` — the prey tips onto its side (see note below), records `prey.lockSpecies =
  killerSpeciesKey`, enters phase `'feed'`, and is stored in `activeCarcasses[killerSpeciesKey]`. The
  killer plus any same-species pride within `GATHER_RADIUS` (**60**) converge to feed (`feedingOn`).
- **Feed** for `FEED_SECS` (**12s**) — predators stand and feed, then walk away. **At the feed→scavenge
  transition the hunt-lock is released EARLY** (`delete activeCarcasses[lockSpecies]`), *not* at full
  decay — nobody of that species is still engaged past this point, so keeping the rest of the species
  locked out for the whole remaining ~47s of decay would starve it.
- **Scavenge** for `SCAVENGE_SECS` (**12s**) — ground `scavenger`s (hyenas) within `HYENA_DETECT` divert
  in and clean up, **and the flying vulture now lands to feed too** (see Scavengers below — this is no
  longer a "hyenas only" phase).
- **Bones** for `BONES_SECS` (**35s**) — `showBones()` swaps the tipped flesh model for one generic
  skeleton (built once by `makeSkeleton()`, then reused; child-visibility toggled to "age" the corpse),
  which lies on the plain, then vanishes. Total corpse life ≈ 12+12+35 = ~59s.
- **Then it's GONE.** `carcassDone()` clears the lock and `deactivate()`s the slot (state `dormant`,
  invisible). **A kill does NOT respawn the same animal** — the old in-place `respawnJuvenile` is gone;
  the species' numbers are refilled by **breeding** waking a dormant slot as a `growing` newborn (see
  Population dynamics below). `MAX_CARCASSES` (**5**) caps how many bodies (predation + natural) lie
  around at once.

> **Per-species carcass lock (was one global).** `activeCarcasses` is a module-scope object keyed by
> **predator species** — `swapActiveCarcass(species, newVal)`. A lion kill blocks only *other lions* from
> starting a hunt, not cheetahs/leopards/crocs. (A single shared lock across all predators was measured
> held ~90% of the time and starved everyone; per-species keeps the "a pride shares one kill at a time"
> flavour without cross-species starvation.) **Natural-death carcasses take NO lock at all** and never
> pause hunting.

**Natural / starvation death (no predator involved).** `die()` (called by aging/energy in `_ageStep`)
routes a **ground** animal — if `countCarcasses() < MAX_CARCASSES` — through `becomeNaturalCarcass()`:
it tips over and starts straight at phase `'scavenge'` (**no feed phase** — nothing killed it to feed),
without taking any hunt-lock, then runs scavenge → bones → gone like any carcass. A body that drops
**inside the water** is flagged `waterCarcass` (unreachable — scavengers' `nearestCarcass` skips it; it
still rots on its own timer). **Birds** (and any death while the plain is already full of carcasses) skip
the body entirely: state `'dying'`, shrink-poof out over ~1.2s, then dormant.

**Two gotchas baked into the code (keep them):**
- The tip-onto-side pose sets `group.rotation.order = 'YXZ'` **before** `rotation.set(π/2, heading, 0)`.
  Without `YXZ`, combining a 90° roll with an arbitrary yaw makes the body's forward axis point up — the
  corpse stands vertical for some headings instead of lying flat.
- `steerHeading(goal, ignoreOrg)` takes an **ignore** argument: a chasing predator (and a feeding one)
  must not be *repelled* by the very prey/carcass it's heading for, or it orbits forever just out of
  reach. Chase passes the prey; feed/scavenge pass the carcass. Also, `herdCentroid`/`herdAnchor` skip
  any organism whose `state !== 'alive'` so herds don't cluster on a corpse.

To make an **educational, no-death** variant instead: give no species `huntable: true` (chases never
start), or delete the `makeKill` catch branch so a chase is just a stamina burst that always fails.

### Population dynamics — ageing, energy, breeding & anti-extinction
Every animal now ages, dies, and its species reproduces up to a cap, so numbers rise and fall with how
well each species is doing. All in `organisms.js`; per-species tuning in `species.js` (section 4).

**Pre-allocated object pool.** `spawnAll` builds **`capFor(spec)`** organisms per species up front (default
`round(count * CAP_MULT` **1.7** `)`, min `count+2`; override with `spec.cap`). Only the first `spec.count`
start **alive** (with staggered ages — `age = random * lifespan` — so they don't all die of old age at
once); the surplus start **`dormant`**: `deactivate()`'d, invisible, and skipped by every scan and by
`update()` (an early `return`). Breeding is what wakes a dormant slot into a newborn — nothing is ever
`new`'d after boot.

**Ageing + predator energy (`_ageStep`, every living frame, before the flying/percher early-returns so
birds age too).** `age += dt`; when `age > lifespan` the animal `die()`s. Lifespan is a per-individual
roll from `lifeRange(spec)` — `PRED_LIFE` **[300,540]s** / `HERB_LIFE` **[220,420]s** (override
`spec.lifespan`). **Predators additionally carry `energy` (0..1):** feeding at a kill gains `ENERGY_FEED`
(**0.16**)/s, otherwise it drains `ENERGY_DRAIN` (**0.012**/s ≈ empty in ~80s); hitting 0 starves the
predator to death. So predator numbers track how well they actually hunt.

**Reproduction (`stepEcosystem`, called each unpaused frame from `main.js`, AFTER the per-organism update
loop so births never mutate the array mid-iteration).** `recount()` refreshes `speciesCount` every frame;
the **birth** logic is throttled to `ECO_TICK` (**0.5s**). Each species runs a `breedTimer` (seconds from
`breedRange(spec)` — `PRED_BREED` **[22,40]** / `HERB_BREED` **[16,30]**, override `spec.breedSecs`; the
wet-season `calvingBoost` halves herbivore rolls). On a timer expiry, if the species has ≥2 alive and is
below its cap, a **dormant** slot is `bornAsJuvenile()`'d — waking `growing` at `JUV_SCALE` (**0.4**) near
its herd with a fresh lifespan, then growing to adult over `GROW_SECS` (**30s**) via `updateGrowth`.
**Predators only breed when a `wellFedAdult` exists** (`energy >= BREED_ENERGY` **0.7**), and it pays
`BREED_COST` (**0.4**) energy to do so.

**Two anti-extinction floors:**
- **`HUNT_FLOOR` (3)** — `nearestPrey()`/`nearestDrinker()` skip any prey species at/below this many alive,
  so predators stop hunting a scarce prey and let it recover (override `spec.huntFloor`).
- **`DEATH_FLOOR` (2)** — `die()` (old-age or starvation) is gated on `livingCount(key) > deathFloor`
  (override `spec.deathFloor`). Note it uses a **live** `livingCount(key)` recomputed on the spot, *not*
  the cached `speciesCount` (refreshed only every `ECO_TICK`) — otherwise a burst of deaths on one frame
  could all read the same stale number and blow past the floor.

**Exports.** `window.Organisms = { spawnAll, Organism, stepEcosystem, getCounts, swapActiveCarcass }`.
`getCounts()` (a `recount()` + return) feeds the Population Tracker (`population.js`); `stepEcosystem` is
the per-frame demographic step; `Organism` + `swapActiveCarcass(species, newVal)` serve the hunt demo
(section 11). `spawnAll(scene, world)` still returns the flat organism array, so `main.js`/`ui.js` are
unchanged.

### Lion prides & hyena clans — social behaviour (matriarch + sparring)
`spec.social` (lion and hyena so far), paired with `maleRatio`, turns a `pack` predator/scavenger into a
sexed pride/clan. All in `organisms.js` + the model's `mane` mesh:

- **Sex + mane.** `rollSex()` sets `this.sex` (`male` with probability `maleRatio`, else female) and toggles
  the mesh **named `mane`** visible only for males — so only males wear one. It runs in the constructor and
  is **re-rolled in `bornAsJuvenile()`** so a reborn slot is a fresh individual, not the slot's original sex.
- **Matriarch-led wander.** `matriarchOf()` = the oldest living **female** of the species (unconditionally —
  both lion and hyena are matriarchal, `femaleRank` doesn't change who leads, only who spars). In
  `pickTarget`'s herd branch, a non-matriarch social animal aims for a spot near *her* instead of the flat
  pack centroid — she effectively leads. (The matriarch herself falls through to the centroid.)
- **Rival sparring, sex is data-driven.** `updateSpar(dt)` is a priority check inserted before the hunt/
  scavenge logic, but only for the species' **dominant sex** — `dominantSexOf(spec)` returns `'female'` if
  `spec.femaleRank`, else `'male'`. When two idle members of that dominant sex come within `SPAR_RANGE`
  (**14**) they lock into a face-off for `SPAR_DURATION` (**3.5s**) — easing heading to face the rival
  without translating — then step apart, and neither may spar again for `SPAR_COOLDOWN` (**25s**). No
  damage or death; it's a pure territorial beat. **Lion is `predator:true`** so the spar check sits in the
  predator override branch; **hyena is `scavenger:true` (not `predator`)**, so the same check is inserted a
  second time in the `spec.scavenger && !spec.flying` branch — a scavenger never reaches the predator branch
  at all, so without that second insertion point `updateSpar` would silently never fire for it.
- **Female-dominant sizing (`femaleRank`, hyena only so far).** `rollSex()` also sets `this.sexScale`
  (**1.12** for the dominant sex on a `femaleRank` species, else **1.0** — this is computed per-instance,
  not authored in `species.js`; section 4). The constructor and `bornAsJuvenile()` compute
  `this.adultScale = spec.scale * sexScale`, and `updateGrowth` grows toward — and recomputes the collision
  radius from — that adult scale, so dominant-sex individuals are visibly and physically bigger, not just
  cosmetically tinted. **One accepted residual, deliberate not accidental:** the very FIRST spawn cohort's
  collision radius (`this.radius = 1.6 * spec.scale + 0.6`, computed once in the constructor) is
  intentionally left un-sex-scaled even though `sex`/`sexScale` are already known by that line (`rollSex()`
  runs earlier) — keeping every spawn-mate's initial footprint equal was judged not worth the extra churn.
  `updateGrowth()` DOES recompute the radius from the sex-scaled `adultScale` for anything born in-sim via
  `bornAsJuvenile()`, so the mismatch is confined to gen-1 and self-heals as the population turns over;
  visual scale is correct for every individual from the start regardless.

### Calves follow a parent
When a ground animal is born (`bornAsJuvenile`), it sets `followParent = nearestAdult()` (nearest grown
same-species adult). While `state === 'growing'` and that parent is still alive, `pickTarget` aims for a
spot a few units beside the parent instead of wandering — so calves trail the herd's grown-ups. If the
parent dies, `followParent` clears and the calf rejoins the normal wander.

### Startle cascade
A genuinely fleeing prey (real predator within flee range) calls `broadcastAlarm()`, which alarms **every
eligible prey** — any non-predator, non-scavenger, non-waterbound animal — within `STARTLE_RADIUS`
(**22**), setting their `alarmTimer` (**`STARTLE_DURATION` 2.5s**) and `alarmFrom` (the bolter's position).
The `update()` flee logic now has **three branches**: (1) a real predator near → flee it; (2) `alarmTimer >
0` but no predator here → a shorter, less-committed panic run away from `alarmFrom` at `STARTLE_SPEED_MULT`
(**0.85**), decaying over `STARTLE_DURATION`; (3) calm. A real flee re-broadcasts every `STARTLE_REBROADCAST`
(**1.5s**) (throttled by `alarmBroadcastCooldown`) so newcomers get caught up in the panic. Net effect: a
fright ripples outward even to animals that never saw the predator.

### Tree-caching predators (leopard)
`treeCache: true` on a predator is a variant of the carcass lifecycle above: instead of feeding on the
ground with its pride, it drags the kill up into the nearest tree and feeds **alone**, safe from ground
scavengers. Everything reuses the same `makeKill`/`updateCarcass` machinery — this only branches it.

- **Hunt gate.** A `treeCache` predator only *starts* a fresh hunt (not an ongoing chase) if a tree
  (`world.obstacles` entry with `type:'tree'`) is within `CACHE_RANGE` (**25**) of its own position —
  `nearestTree(maxR)` scans obstacles for the closest one within range. No tree nearby → it just roams;
  it never force-marches toward one. Once a chase is already underway (`this.huntTarget` set), the gate
  doesn't re-check — a prey that wanders off the tree mid-chase doesn't abort an ambush already in motion.
- **On the kill**, `makeKill` looks for a tree again (same `CACHE_RANGE`); if found, the carcass gets
  `treeCached: true` and a `cacheTarget` (`{x,y,z}` near the trunk, **`y = tree.forkY`** — the tree's
  ~3/4-height main Y-fork, fallback `canopyY * 0.72`) instead of settling on the ground, and enters a new
  `'haul'` phase (`HAUL_SECS` **2.2s**) that lerps its position up into the fork. No tree found at kill
  time → falls back to a normal ground kill (rare, since the hunt gate already required one nearby).
- **Solitary feed, no scavenge phase.** Unlike a normal kill, `treeCache` skips the pride-gather loop
  entirely (only the killer itself feeds) and, once `'haul'` finishes and `'feed'` starts, **skips
  `'scavenge'`/`'bones'` completely** — `updateCarcass` calls `carcassDone()` straight from `'feed'`
  (which clears the lock and deactivates the slot). That's the whole point: a cached kill is never
  reachable by ground scavengers, so it just disappears when eaten (numbers refill by breeding, section
  Population dynamics).
- **The predator climbs INTO the fork (dedicated movement branch).** A `treeCache` predator feeding on a
  treeCached carcass in `'haul'`/`'feed'` gets an **early-return block at the top of `Organism.update()`**:
  it glides its `xz` to the crotch (`cacheTarget + a small offset`) and eases `pos.y` to
  `cacheTarget.y - 0.7`, recovers stamina, then `return`s — **skipping the normal walk/steer/collision
  path**. This is essential: the cache tree's own collision radius (`resolveCollisions`,
  `min = tree.r + this.radius`) otherwise shoves the leopard **~5u off the trunk every frame**, so it can
  never actually sit *in* the tree — that xz push, NOT the feed-stop distance, is why an earlier design
  needed a fan of sideways "perch" limbs to catch the leopard out there. With this branch the leopard
  nestles ~1u from the trunk, tucked in the Y-crotch beside its kill. The tail y-block for `treeCache`
  now only eases `pos.y` back to `0` (the climb-up + hold live in the early block; when the carcass
  finishes and the slot deactivates, `state ≠ 'carcass'` skips the early block and the normal path clears
  `feedingOn`).
- **World needs the fork height.** `world.js`'s tree builder stashes `g.userData.forkY` (the Y-fork
  height, ≈ `h * 0.72`) **and** `g.userData.canopyY = h` (crown-top, general ref), and `scatter()` copies
  both onto the obstacle entry (`{x,z,r,type,canopyY,forkY}`). `makeKill` reads `tree.forkY` — without it
  the cache falls back to `canopyY * 0.72` and won't match that specific tree's actual fork.
- **Gotcha:** the shared "predator assigned to a carcass, walk in or stand" check in `updateHunt` must
  match **both** `carcassPhase === 'haul'` and `'feed'` — matching only `'feed'` (as the base predation
  code does) makes a `treeCache` predator briefly "forget" its own kill during the haul.
- **Gotcha:** if a special actor must occupy a spot the shared collision layer forbids (inside a tree's
  footprint, up in a canopy), give it a **dedicated early-return movement branch** that skips
  `resolveCollisions`/`steerHeading` — don't try to place it correctly while the collision path keeps
  pushing it out (and don't paper over it with geometry, as the old sideways-limb fan did).

### Water-bound animals (hippo)
An animal flagged `waterbound: true` is leashed to the watering hole — it lives **in or around** it and
never wanders onto the open plain, and it **submerges** when it steps into the water so only its top half
shows. It is neither `aquatic` (which is *strictly inside* the water, like the crocodile) nor a normal
land animal (which is pushed *out* of the water). The handling, all in `organisms.js`, mirrors the
`aquatic` branches:
- **Spawn / targets** stay within `water.r + 8` of the hole centre (`placeOnGround`, `legalSpot`,
  `pickTarget` all get a `waterbound` branch); `pickTarget` skips `sanitizeTarget` so its goal may sit
  *inside* the water.
- **Collision** clamps it to the leash radius instead of pushing it out of the water
  (`resolveCollisions`), and `steerHeading` skips the water-repulsion term so it can walk in.
- **No fleeing** — the flee override is disabled for `waterbound` so a predator can't chase it out of
  the hole (it's a giant that stands its ground).
- **Submerging** — at the end of `update()`, when the animal is inside `water.r` its body eases down to
  `-spec.submerge` (e.g. hippo `2.4`) and rises back to `0` on land. The watering-hole cylinder
  (opacity ~0.9, surface ≈ y 0.4) hides the sunk lower half, so the back, head and eyes ride above the
  waterline. Put the eyes/nostrils high on the model so they stay visible. Tune `submerge` per model so
  the waterline cuts across the body, not over the head.

### Grazing — the head-dip (`neck` + `grazeAngle`)
Any grazer (`restMode: 'graze'` in `species.js`) can bend its head down to the grass while it rests,
then lift back up. This needs two pieces working together: a **hinged head on the model**, and the
**animation loop** that drives it.

**1. Build the model with a `neck`.** Both `quadruped()` and `biped()` accept an optional `neck` field
alongside `body`/`parts`/`legs`:

```js
quadruped({
  legs: { hipY: 2.4, len: 2.4, w: 0.55, c: 0x2a2a2a, spanX: 1.6, spanZ: 0.9 },
  parts: [ /* body, tail — everything that stays STILL */ ],
  neck: {
    pivot: { x: 1.9, y: 3.5 },      // where the neck hinges (near the base of the real neck)
    parts: [ /* neck, head, muzzle, ears, horns — everything that should MOVE with the head */ ]
  }
});
```

Box coordinates in `neck.parts` stay **absolute**, exactly like `parts` — a shared helper
(`addNeck`, used by both `quadruped()` and `biped()`) shifts them into the pivot's local frame
internally, so the rest pose is unchanged and you don't do any math by hand. Anything attached to the
head — horns, mane, ears — goes in `neck.parts` too, or it'll stay behind when the head dips.
`quadruped()`/`biped()` return `.userData.neck` (the hinged Group) alongside `.userData.legs`.

**2. Everything else is automatic.** The `Organism` constructor reads `this.neck =
group.userData.neck`. If present, `update()` runs a dip cycle whenever the animal is genuinely
grazing (`restMode==='graze' && mode==='rest' && !moving`): lower over ~0.6s, hold with a small
munch-bob, lift over ~0.6s, then pause `2–6s` before the next dip. Any walk or flee **immediately**
abandons the dip and eases the head back to neutral (fast — an alarmed animal doesn't finish chewing).
`makeKill` also resets a killed prey's neck to neutral, so a carcass doesn't lie there head-bent.

**3. Tune the reach with `grazeAngle`** (species.js, radians, default `1` if omitted) — how far
`neck.rotation.z` swings. Hand-tune per species: a neck held naturally low (e.g. a rhino) needs a
small angle to reach the ground; a taller neck needs more. Verify by freezing an organism mid-dip and
screenshotting — the head box's bottom should sit roughly at grass height, not float above it or
plow through the ground plane.

Species **without** a `neck` in their model are unaffected even if you set `restMode:'graze'` on them
— the flag alone is a no-op without the model support (a browser like the giraffe or elephant is
deliberately left as a **static** head, since they browse trees standing tall, not bend to the ground).

### Biped animals (`biped()`)
`quadruped()` is baked to exactly 4 legs at the 4 corners of the body. A 2-legged animal (ostrich,
or any other bird that walks instead of flies) uses the sibling helper `biped()` instead:

```js
biped({
  legs: { hipY: 4.5, len: 4.5, w: 0.5, c: 0xd7a06e, x: 0, spanZ: 0.55 },  // x = optional fore-aft offset (default 0)
  parts: [ /* body, wing stubs, tail plume — everything static */ ],
  neck: { pivot: {...}, parts: [...] }   // same neck mechanism as quadruped() — reuse it for pecking
});
```

The two legs sit **side by side under the body centreline** (`spanZ` apart), not front/back like a
quadruped's 4-corner stance. `biped()` shares the same `addNeck` helper as `quadruped()`, so a biped
grazer (technically a "pecker") gets the exact same head-dip animation for free — just give it
`restMode:'graze'` + a `neck` + a `grazeAngle` like any other grazer.

**The walk gait auto-detects leg count** — `Organism.update()` checks `this.legs.length`: `4` swings
diagonal pairs (the existing quadruped gait, untouched), `2` alternates the pair (left/right,
opposite phase). No species flag needed; a model built with `biped()` naturally produces a 2-length
`legs` array and gets the right gait automatically. This means adding a biped body plan cannot
regress any existing quadruped — the branch is keyed off geometry, not a flag you could forget.

Don't reuse `makeWing`/`flying: true` for a biped ground bird — that's for animals that fly (section
above). A flightless bird like the ostrich just walks: `biped()` + normal ground behaviour flags
(`herd`, `restMode`, etc. all work the same as any quadruped).

### Ground movement, collision & pathfinding
Ground animals run a **walk / rest state machine** plus **steering-based avoidance** so nothing walks
through props, water, or each other, and nothing wedges. The rules, all in `organisms.js`:

- **Footprint.** Each organism gets `this.radius` (savanna uses `1.6*scale + 0.6`). Props carry their
  own `r` (from `world.obstacles`); the watering hole is `world.water`.
- **Hard separation — `resolveCollisions(pos)`.** After moving, push `pos` back out of any overlap:
  props, the water rim, and every other non-flying animal (distance < sum of radii → project to the
  boundary). `aquatic` animals are the inverse — clamped *inside* the water instead of out.
- **Steering avoidance — `steerHeading(goal)`.** The heading is the goal direction **plus repulsion**
  from nearby props / water / animals, **plus a tangential term** so the path curves *around* an
  obstacle instead of stopping at it. Animals also get a consistent side-veer so two meeting head-on
  pass each other rather than deadlock. This is the "simple pathfinding" — local steering, no grid/A*.
- **Stuck escape.** Track `lastX/lastZ`; if the animal *means* to move but its actual displacement is
  a small fraction of `speedNow*dt`, accumulate `this.stuck`. Past ~0.6s it's wedged → rotate the
  heading ±90–120° and pick a fresh target. Guarantees it never freezes against geometry.
- **Spawn legality — `placeOnGround()` / `legalSpot()`.** Reject spawn points inside water or a prop
  (aquatic: require *inside* water). `herd` species spawn beside an already-placed herd-mate
  (`herdAnchor()`) so herds start clustered; herd targets track the herd centroid during play.
- **Gait animation — accumulate the phase.** Drive leg swing from `this.gaitPhase += freq*dt`, **never**
  `t * freq`. Multiplying a large absolute `t` by a *speed-varying* frequency makes the sine argument
  leap when speed changes (measured ~17 rad in one frame → legs visibly whirl on start). Accumulating
  keeps it smooth (~0.08 rad/frame). Swing amplitude scales with `speedNow` so a resting animal is still.

Keep the **return shapes** the same (`World.build → {radius, water, obstacles, update}`,
`Organisms.spawnAll(scene, world) → [organism]`) so `main.js` and `ui.js` keep working unchanged.

---

## 7. `theme.css` — recolor in one place

Change the ecosystem's whole look by editing **only the `:root` block**:

```css
:root {
  --teal:        #f0b24e;   /* main accent (kept named "teal" so themes stay swap-compatible) */
  --teal-dim:    #c98a2e;
  --glass:       rgba(26, 17, 7, 0.78);      /* panel background tint */
  --glass-border:rgba(240, 178, 78, 0.26);
  --text:        #f1e7d6;
  --text-dim:    #c2ad90;
}
```

> Leave the variable **names** as `--teal*` even for a non-teal biome — every stylesheet references
> those names, so keeping them means themes stay drop-in swappable.

The food-web link colours (amber "eats", red "eaten by", **green "scavenged by"**, purple symbiosis)
are set directly in the `.fw-link.*` (incl. `.fw-link.scavenge` / `.fw-link.scav-base`), `.fw-node.hl-*`,
`.fw-col.*`, and legend rules further down — change those hexes if you want different energy colours.
The detail bar is a **4-column** grid (`.fw-cols { grid-template-columns: repeat(4, 1fr) }`).

### z-index map (so overlays stack correctly)
```
hunt-demo cinematic .... 110   (above the intro — the "Hunt in Action" playback caption)
intro ring ............. 101
intro overlay .......... 100   (shows on start)
inspect / fact card ....  60   (must sit ABOVE the food web)
weather panel ...........  50   (🌦 button's rain/dust/fire quick-trigger popup)
hunt-demo menu .........  45   (the predator picker list)
food web overlay .......  40
population tracker .....  40   (📊 menu — same menu tier as the food web)
toast ..................  30
species panel ..........  11
```
If you add a new overlay, slot it into this ladder.

---

## 8. `js/intro.js` — the 6-page welcome

**You edit ONE thing: the `STEPS` array.** Each step is one page. Supported fields:

```js
{
  icon: '🦁',                       // big emoji
  title: 'Welcome to the Savanna Simulator',
  body:  'One or two sentences of explanation.',
  chips: [ {k:'🖱', t:'Drag to orbit'}, … ],   // optional: a row of key chips
  pill:  '✨ Click organism → Fact card opens', // optional: one highlighted pill
  rows:  [ {e:'🦁', n:'Lion'}, … ],            // optional: species rows with a "U next" cue
  rowHint: 'Camera follows — press U…',         // optional: caption under rows
  ring:  true,                                  // optional: pulsing highlight on the list icon
  last:  true                                   // mark the final step (button becomes "Explore")
}
```

Use **at most one** of `chips` / `pill` / `rows` per step. The overlay shows on **every** start
(no localStorage gate). Back/Next, arrow keys, and ESC all work. The `ring` re-positions itself over
the `#btn-species` list icon on resize.

---

## 9. Verifying it works (headless screenshots)

Because there's no build step, "does it run" = "does it render without console errors." Drive it with
`playwright-core` pointed at an already-installed Chromium:

```js
// scratch/shot.js  —  run:  node shot.js
const { chromium } = require('playwright-core');
const exe = '<path to>/chrome-win64/chrome.exe';           // an installed chromium
const url = 'file:///<abs path>/simulations/<biome>/index.html';

(async () => {
  const errs = [];
  const browser = await chromium.launch({ executablePath: exe });
  const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
  page.on('console',  m => { if (m.type() === 'error')   errs.push('console: ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console',  m => { if (m.type() === 'warning' && m.text().includes('[foodweb]'))
                               console.log('FOODWEB WARN: ' + m.text()); });   // catch orphans
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  // dismiss intro, then exercise each feature and screenshot it
  await page.evaluate(() => document.getElementById('intro-overlay').classList.add('hidden'));
  await page.click('#btn-foodweb');                         // open food web
  await page.click('.fw-node[data-key="lion"]');            // select a node
  await page.screenshot({ path: 'verify.png' });

  console.log('ERRORS:' + (errs.length ? '\n' + errs.join('\n') : ' none'));
  await browser.close();
})();
```

Checklist for a healthy build:
- `ERRORS: none`
- no `FOODWEB WARN` lines
- the screenshot shows nodes on their rows with highlighted links when one is selected
- clicking `#fw-factbtn` opens the fact card **on top of** the food web (z-index 60 > 40)

Delete verify PNGs when done — don't commit them.

---

## 10. Common mistakes

- **Forgot `trophic` or `eats` on a new species** → orphan/unplaced node. The console warn catches it.
- **Mismatched key** — `eats: ['Grass']` vs key `grass:` → link silently missing (warn flags unknown key).
- **`trophic` label doesn't match a `LEVELS` row** → node not placed (warn flags it).
- **Renamed an element id in `index.html`** → JS can't find it; feature silently dies. Keep ids.
- **Moved `main.js` earlier in the script list** → boots before data exists. It stays **last**.
- **More/fewer than 2 adaptations** → the card only styles 2 structural + 2 behavioural; keep to 2.
- **New overlay hidden behind another** → check the z-index ladder in section 7.
- **Scavenger with no `SCAVENGERS` row in `LEVELS`** → node not placed (its `trophic` has no row).
- **Scavenger given an `eats` list** → double links (its auto green scavenge links *plus* your amber
  eats links). Leave a scavenger's `eats` empty.
- **Symbiont with a `trophic` not in `LEVELS`** → node not placed. Add the `SYMBIONTS` row (and its
  `.fw-row-label.lv-symb` colour) when you add the first symbiont.
- **Listing a symbiosis pair on *both* sides** → harmless (the pair is deduped) but unnecessary; list
  it once and let the reverse-derivation show it on the partner.
- **Flying animal built with legs / no `userData.wings`** → nothing to flap and stray leg boxes;
  build flyers with `makeWing` and skip the quadruped helper.
- **Cyclic animation driven by `t * variableFrequency`** → the phase jumps when the frequency changes
  (legs whirl on start). Always integrate: `phase += frequency * dt`.
- **New solid prop not pushed into `world.obstacles`** → animals walk straight through it. Set
  `g.userData.rCollide` and record `{x,z,r,type}` when you place it.
- **Predator never catches anything** → prey have no `huntable: true` (chases never even start — `eats`
  does NOT trigger hunts), or the predator's `staminaDrain` is so high it always gasses out first.
- **Prey impossible to catch / caught instantly** → `fleeDrain` too low/high, or `FLEE_MIN` too high so
  a winded prey never slows. Tune drains, not `speed`, to set catch rates.
- **Corpse stands upright for some kills** → the tip-onto-side pose skipped `rotation.order = 'YXZ'`
  before the 90° roll. Set the order first.
- **Predator orbits its prey forever, never touching** → the chase forgot to pass the prey as the
  `ignoreOrg` to `steerHeading`, so the prey's own repulsion pushes the predator away. Pass it.
- **Assuming one kill blocks ALL predators** → wrong since the lock went per-species. `activeCarcasses`
  is keyed by **predator species** — a lion kill only stops other *lions* hunting, not cheetahs/leopards/
  crocs — and it releases early (at the feed→scavenge transition, not full decay). Natural-death carcasses
  take no lock at all. Don't reintroduce a single global lock (it was measured held ~90% of the time and
  starved every predator).
- **Pausing the world by just not calling `update()`** → anything keyed off the absolute `t` (grass wind
  `uTime`, gait phases, the hippo yawn's `Math.cos(t*9)`) jumps forward by the whole paused duration the
  instant you resume. Freeze the **time source** instead: advance a `simTime` accumulator only while
  unpaused and pass *that* as `t`, so paused-time animations hold still and resume seamlessly (see the
  hunt demo, section 11).
- **True stereo positional audio under `file://`** → impossible: a `MediaElementSourceNode` is CORS-tainted
  to silence there, so a `PannerNode` produces no sound. Use **distance-based volume fade** instead (no Web
  Audio graph needed), or move to a real server if you truly need panning (section 6, sfx.js).
- **A scheduled audio call fired before the first user gesture** → the browser rejects it (autoplay policy)
  AND, if you advance the schedule anyway, it burns a full inter-call wait on a call nobody heard.
  Gate the whole schedule on `navigator.userActivation.hasBeenActive` (section 6).
- **Gating a `while`/loop on a live collection count that something else mutates** → if the count can change
  underneath you (async DOM writes, another system adding/removing entries), the loop can spin or hang.
  Loop over a **snapshot** (or a fixed count captured up front), not a value that moves while you read it.
- **A new population-aware scan reacts to the wrong slots** → every scan that looks across the population
  (prey/predator/host/carcass/herd searches) must guard on `state`: skip `dormant`/`dying` slots, and
  require `state === 'alive'` where "a living adult" is meant (e.g. `nearestPredator` — a `growing`
  juvenile or a corpse of a predator must not scare prey). A missing guard makes animals react to invisible
  or dead things.
- **Growing `WORLD_RADIUS` and forgetting the things pinned to it** → the shadow-camera frustum
  (`shadow.camera.left/right/top/bottom` ± the radius, `shadow.camera.far`, and a bigger `shadow.mapSize`
  to keep it crisp), the sky-sphere + star-sphere radii, the fog far distance, the camera's pan/zoom
  clamp, and every density count (grass/dust/scatter) all reference the plain size and must move together —
  bump one and the rest look wrong (dark corners, clipped sky, sparse plain).
- **`restMode:'graze'` but the head never moves** → the model has no `neck` field, so there's nothing
  for the dip animation to rotate. Add a `neck: {pivot, parts}` to the model (section 6).
- **Horns/mane/ears left floating in place while the head dips** → they were left in the static
  `parts` list instead of moved into `neck.parts`. Anything attached to the head goes in the neck.
- **Grazing head plows into the ground or hovers above it** → `grazeAngle` too big/small for that
  neck's length. Hand-tune per species; there's no auto-fit.
- **New biped species has 4 legs / wrong gait** → built with `quadruped()` instead of `biped()`. The
  gait branch is keyed off `legs.length`, so the builder you call determines the walk cycle.
- **`treeCache` predator never hunts** → no tree within `CACHE_RANGE` of it (by design — see section 6),
  or `updateHunt`'s "assigned to a carcass" check wasn't extended to match `'haul'` as well as `'feed'`,
  so it drops its own kill mid-haul and never climbs.
- **Cached leopard hangs ~5u OUT beside the tree, not in it** → its goal is already the trunk, but
  `resolveCollisions` pushes it out by `tree.r + this.radius` every frame. The fix is the dedicated
  early-return movement branch that skips collisions while it feeds in the fork (section 6), NOT sideways
  branch geometry to catch it where it lands.
- **New scenery prop isn't clickable** → its mesh was never tagged. Set `g.userData.floraSpec =
  FLORA.yourKey` in `world.js` and push it into `floraMeshes` (section 6) — `ui.js` needs nothing else.
- **Hover-glow tinted the WRONG objects, or every same-colored thing at once** → something mutated
  `.emissive` directly on a mesh's existing material instead of swapping in a cloned one. `voxel.js`
  caches one material *per color* shared scene-wide; always swap the `.material` reference, never edit
  the shared material in place (section 6).
- **Grass stops swaying while hovered** → don't reuse the generic hover material-swap on an `InstancedMesh`
  that has its own live shader (`onBeforeCompile` + a ticking uniform like grass's `uTime`) — cloning the
  material compiles a second, disconnected shader that never receives the update. Give it its own
  `userData.setHover(on)` hook that flips a uniform on the *same* shader instead (section 6).
- **New button has no click sound** → almost never a real bug — `sfx.js`'s delegated `document` listener
  catches every `button`/`.species-row`/`.fw-node` element automatically. If it's still silent, check the
  element actually matches one of those (a custom `<div>` row needs a matching class, or add it to the
  selector), and that it isn't `#btn-sound` (deliberately excluded).
- **3D click on an organism/plant is silent, but the fact card still opens** → `SFX.click()` is called
  explicitly inside `ui.js handleClick`'s two hit branches (section 6), not via delegation (a raycast hit
  isn't a DOM click on a button). If you copy/restructure `handleClick`, keep those calls with their
  branches.
- **`scatterSpaced` places fewer props than requested** → the spacing constraint genuinely can't be
  satisfied in the tries budget (too many/too large a `minSep`, too small a world, or too many other
  obstacles already filling the valid area). Not a bug — `scatter()`/`scatterSpaced()` both silently
  place what they can and stop. Loosen `minSep`, lower the count, or widen `rMin`/`rMax` — and verify the
  actual placed count (section 9), don't assume the requested `n` landed.
- **A new landmark plant is a silent orphan in the food web** → it has a real `trophic` but nothing `eats`
  it (and it has no `symbiosis`/isn't a scavenger). Either add it to a herbivore's `eats` list, or if it's
  not really an organism (a structure like a termite mound), give it `landmark:true` and drop
  `trophic`/`eats` entirely instead (section 6) — don't fake a `trophic` just to silence the warning.
- **Day/night colors flicker or jump at a keyframe** → every blended channel needs an entry in ALL four
  keyframe arrays (`SKY_*`, `FOG_C`, `BG_C`, `SUN_COLOR`, `HEMI_*`, `SUN_INTEN`, `HEMI_INTEN`, `DAYLIGHT`)
  and `dayBlend` must wrap (`nxt = (idx+1) % 4`) so dusk→midnight interpolates instead of snapping. A hard
  seam usually means one array is short an entry or the wrap was dropped (section 6, Day/night cycle).
- **Nocturnal behaviour "leaks" into the population balance** → keep the night multipliers to ranges/
  durations only (`NIGHT_DETECT_MULT`/`NIGHT_FLEE_RANGE_MULT`/`NIGHT_REST_MULT`); never gate breed/energy/
  cap/death-floor math on `isNight`, or the separately-tuned demographics drift with the clock.
- **A frozen/paused Organism silently blocks everything afterward** → it's very likely holding a
  **module-scope lock** (`activeCarcasses[species]` is the one in this codebase — a per-species entry) that
  only gets released by running the normal lifecycle to completion. Any code that stops calling `.update()`
  on an organism before that (freezing it for a demo, pausing the sim, etc.) must explicitly release — or
  better, **save-and-restore** — that species' lock itself via `swapActiveCarcass(species, val)`; see the
  "Hunt in Action" demo (section 11) for the pattern and why "release only if it's still mine" isn't
  enough on its own.
- **Assuming `world.trigger('fire')` returns whether it worked** → it doesn't return anything (fire-and-
  forget). Check `world.fireActive` / `world.nearestFire(x,z)` afterward instead — a `trigger('fire')`
  call silently no-ops if a fire is already burning or no patch has enough fuel.
- **A weather-button click does nothing on a fresh page load** → the 6-page intro overlay sits at
  `z-index: 100`, above the weather panel's `z-index: 50` (section 7), and eats the click. Dismiss the
  intro (Next through to the end, or Escape) before the button is reachable — this isn't a bug, just the
  intro doing its job.
- **A social species' rival-sparring never fires even though `social: true` is set** → `updateSpar`'s
  insertion point depends on whether the species is `predator` or `scavenger` — lion (`predator:true`)
  and hyena (`scavenger:true`) each need their OWN insertion of the spar check in their respective branch
  (section 6, Lion prides & hyena clans). A brand-new social species that's neither will need a third
  insertion point, not a config flag.
- **Rain/dust particles stay centred at the world origin instead of following the camera** → `world.update`
  needs the camera passed as its third argument (`world.update(dt, t, camera)`) — check `main.js` actually
  passes it (section 3) and that a from-scratch `main.js` rebuild didn't drop the parameter.
- **Bushfire seems to jump straight from ignition to a raging spread with no build-up** → `FIRE_SPREAD_DELAY`
  got removed or set to 0; a cell should burn alone for a couple of seconds (`burnedFor >=
  FIRE_SPREAD_DELAY`) before it's eligible to ignite neighbours (section 6, Weather events).
- **Fire particles use the seeded `rand()` instead of `Math.random()`** → breaks reload-determinism for the
  world LAYOUT (terrain must regenerate identically every reload regardless of what weather happened to be
  active). Every cosmetic recycle loop (rain, dust, flame, smoke) must use `Math.random()`, never the
  seeded generator — same rule that already applies to the dust-storm/dust-mote particles.

---

## 11. Optional: the "See Hunt in Action" demo (`js/huntdemo.js`)

A menu (top-right 🎯 button) listing predators flagged `huntDemo: {prey:'key'}` in `species.js`.
Picking one plays a **guaranteed-catch** hunt using the real predation code — built because a genuinely
rare event (the leopard's tree-cache kill) needed to be watchable on demand, not waited for. Delete the
whole feature by removing `js/huntdemo.js`, its `<script>` tag, and `#btn-huntdemo` — nothing else
depends on it.

The reference sim ships **4 predators** in the menu: Lion, Cheetah, Leopard, Crocodile. Lion/Cheetah are
the trivial case (below); Leopard needs the tree-cache haul step; Crocodile needs per-instance flag
flips since the real croc never hunts on its own. All four run the SAME `huntdemo.js` — nothing in that
file is species-specific, it's all driven by fields on each predator's `huntDemo` object in `species.js`.

**`huntDemo` fields (all but `prey` optional):**

| Field | Meaning |
|---|---|
| `prey` | species key to hunt (required) |
| `caughtMsg` | status text once the kill lands (data-driven so huntdemo.js has no hardcoded species strings) |
| `haulMsg` | status text during a `treeCache` haul (leopard only; omit for ground-kill predators) |
| `stage` | `'water'` places predator+prey at the `world.water` ring edge instead of near a random tree; omit for the default tree-side staging |
| `preySpeedMult` | multiplies the prey's real `speed` for this demo only (default 0.3; `0` = prey stands still — used for the croc's "drinking at the bank" staging) |
| `predatorSpec` | object `Object.assign`'d onto a **per-instance clone** of the predator's spec, for demo-only flag flips (see the crocodile case below) |

**Lion + Cheetah — the trivial case.** Both are ordinary ground-kill predators already, so they need
nothing but `huntDemo: {prey, caughtMsg}` — they run the exact `updateHunt → makeKill → 'feed' → freeze`
pipeline every other prey-eligible predator uses. No `stage`, no `predatorSpec`.

**Crocodile — needs per-instance flag flips, not new code.** In the live sim the croc is `aquatic:true`,
which routes it through a completely different branch (`spec.predator && !spec.aquatic` gates
`updateHunt`, so an aquatic predator never calls it — it only lurks) and clamps it inside the water via
`resolveCollisions`/`steerHeading`. The real croc has **no attack code at all**. Rather than write a
bespoke demo-only hunt path, the demo clones the croc's spec **for this one instance** with
`aquatic: false` — not deleted, set false, so every `!spec.aquatic` branch in the shared code flips
correctly (hunt override fires, water-clamp becomes stay-*out*-of-water, water-repulsion applies) — plus
the land-hunt fields (`chaseMult`/`staminaDrain`/`staminaRecover`) the aquatic spec doesn't normally
carry:

```js
// species.js — crocodile:
huntDemo: {
  prey: 'gazelle',
  stage: 'water',
  preySpeedMult: 0,        // stands still, drinking at the bank
  predatorSpec: { aquatic: false, chaseMult: 1.6, staminaDrain: 0.02, staminaRecover: 0.05 },
  caughtMsg: "Caught! The crocodile seizes its prey at the water's edge."
}
```

Staged this way the croc explodes out of the water onto a stationary prey at the shore — reads as an
ambush, matches the fact-card narrative, and is more reliably watchable than the real lurk-and-wait
behaviour. `startDemo` also does a **predator-faces-prey heading init** (`atan2` toward the prey) before
the chase starts — mostly cosmetic for the fast cats, but matters for a slow-turning species like the
croc (`turn:1.2`) so it doesn't spend its first second rotating in place.

**General lesson for adding a predator that doesn't really do the thing you want to demo:** flip the
flags that gate the behaviour OFF, via a per-instance spec clone, rather than writing bespoke demo
movement for it. The `!flag`-guarded branches in the shared code compose correctly whether the flag is
literally absent or explicitly `false` — cloning-with-override inherits the whole real pipeline for free
and needs zero changes to `organisms.js` or `huntdemo.js`.

**The four moving parts:**

1. **Pauses the real sim, doesn't just hide the UI over it.** `main.js` keeps a `simTime` accumulator
   that only advances while `!HuntDemo.isActive()`, and passes `simTime` (not raw `clock.elapsedTime`)
   to every `world.update()`/`organisms[i].update()` call. **Why not just skip calling update() and
   resume later:** several animations key off the absolute `t` parameter directly (grass wind `uTime`,
   the hippo yawn's `Math.cos(t*9)` munch-bob) — skip-and-resume would make those jump forward by the
   whole paused duration the instant the demo closes. Freezing the time source itself avoids that
   entirely; the demo's own actors use `realT` (always-advancing) since they're never paused.
2. **Hides every real organism**, not just the 2D panels — `organisms.forEach(o => o.group.visible =
   false)` on open, restored on close. Terrain (trees/water/grass — added straight to `scene` by
   `world.js`, not part of the `organisms` array) stays visible, so the stage still looks like the biome,
   just empty of animals.
3. **Spawns an isolated pair**, not hijacked real animals: `new Organisms.Organism(key, id, world,
   demoPop)` into its own tiny population array (so `nearestPrey`/collision only ever see each other),
   manually `scene.add()`'d (mirrors what `spawnAll` does internally). `Organism` is exported directly
   (`window.Organisms = {spawnAll, Organism, ...}`, not just `spawnAll`) specifically so this works.
   **Guaranteed catch, honestly:** only the prey gets a per-instance spec clone with a genuinely reduced
   `speed` (`Object.assign({}, realSpec, {speed: realSpec.speed*0.3})`) — the predator hunts with its
   real, unmodified spec. Spawn the prey close to the predator (not just "somewhere") if you want the
   catch to resolve in a couple of seconds rather than a drawn-out chase.
4. **Freezes on completion, fully tears down on close.** Once the carcass reaches the phase you consider
   "done" (savanna: `carcassPhase==='feed'`), the demo stops calling `.update()` on the pair — that's
   what holds the final pose instead of letting the normal lifecycle timer run to respawn. On Close, the
   pair is fully despawned (`scene.remove()`'d) and every real organism's visibility is restored — the
   world resumes exactly where it was paused, nothing left behind.

### The carcass-lock gotcha (read this before reusing the freeze trick)

The predation lock (section 6) is `activeCarcasses[species]` — a **module-scope, per-predator-species
lock** shared by every Organism of that species, real or demo. This demo's habit of *freezing* an
organism instead of running its lifecycle to completion breaks the one thing that normally clears that
lock (`carcassDone()`), which caused two real bugs — worth knowing both, because "release only if it's
mine" (the first fix) is **not** sufficient on its own:

- **Bug 1 — the demo's own lock never clears.** After the first demo kill, that species' entry stays
  pointed at the (now-despawned) demo prey forever, so every subsequent demo predator of the same species
  — Replay or reopening the menu — is silently refused a hunt (`canHunt` requires
  `!activeCarcasses[this.speciesKey]`).
- **Bug 2 — a REAL kill can be holding that species' lock when the demo opens.** If a real predator of the
  *same species* elsewhere in the live population is mid-kill at that moment, the entry is neither absent
  nor the demo's own object — a "release if it's mine" fix does nothing, and since opening the demo
  *pauses* the world, that real carcass can never resolve on its own to free the lock. Total deadlock.

**The correct pattern is save-and-restore, scoped to the ONE species being demoed:**

```js
// organisms.js — exported alongside spawnAll/Organism:
swapActiveCarcass: function (species, newVal) {
  var old = activeCarcasses[species] || null;
  if (newVal === null) delete activeCarcasses[species]; else activeCarcasses[species] = newVal;
  return old;
}
```

```js
// huntdemo.js — demoSpeciesKey is a module var (captured in startDemo, so it survives
// despawnPair() clearing `predator` before closeCinematic() runs):
demoSpeciesKey = key;
if (!active) {                                               // fresh open, not a replay
  savedRealCarcass = Organisms.swapActiveCarcass(demoSpeciesKey, null);   // capture + clear
  active = true;
} else {
  Organisms.swapActiveCarcass(demoSpeciesKey, null);         // replay: just re-clear the demo's own lock
}
// ...spawn + run the demo...

// on Close:
Organisms.swapActiveCarcass(demoSpeciesKey, savedRealCarcass);   // put the ORIGINAL back, verbatim
```

Capture happens **once per session** (on the fresh open, not on every replay) so `savedRealCarcass`
always holds the one true pre-demo value, however many replays happen between. This works regardless of
who held that species' lock or why — the general lesson: **when a lock can legitimately be held by code
you don't control at the moment a new consumer needs it, save-and-restore around your whole session is
the correct pattern, not "clear it if it looks like mine."**

---

*Reference implementation: `simulations/savanna/`. Copy it, work through sections 2–8, verify with
section 9. The data in `species.js` does most of the work — the food web, species list, and fact
cards all read from it.*
