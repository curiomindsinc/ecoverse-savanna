/* ============================================================
   species.js — the ONLY file you edit to change what lives on
   the savanna (vertical-slice version: 5 animals + flora).

   Each entry:
     name     — shown in the UI
     emoji    — shown in the species panel / fact card
     group    — panel section header (e.g. 'HERBIVORES', 'PREDATORS',
                'PLANTS'). ui.js builds one section per distinct group,
                in the order groups first appear here.
     kind     — 'animal' (walks + can be followed) or 'flora'
                (scenery; shows facts only, not followable)
     count    — how many individuals roam the scene
     speed    — cruise speed (world units per second)
     turn     — how quickly it can turn (radians per second)
     scale    — overall model size multiplier
     predator (optional) — true = hunts; herbivores flee it

     ---- fact card content (2 pages) ----
     category — small badge on the card (e.g. 'PREDATOR')
     role     — subtitle under the name (e.g. 'Apex Hunter')
     PAGE 1:
       about    — what the organism is / does
       why      — why it matters to the ecosystem
       funFact  — one surprising fact
     PAGE 2 (keep to exactly 2 each — that is all the card shows):
       structural  — [ {title, text}, {title, text} ]  body features
       behavioural — [ {title, text}, {title, text} ]  how it acts
   ============================================================ */
window.SPECIES = {
  /* ----------------------- predators ----------------------- */
  lion: {
    name: 'Lion',
    emoji: '🦁',
    group: 'PREDATORS',
    kind: 'animal',
    count: 8,
    speed: 6,
    turn: 1.6,
    scale: 1.0,
    predator: true,
    pack: true,                                     // roams + spawns as a pride (see organisms.js)
    social: true,                                    // pride hierarchy: matriarch-led wander + rival-male sparring (see organisms.js)
    maleRatio: 0.22,                                 // fraction born/spawned male — prides are mostly lionesses, a few maned males
    huntDemo: {                                     // "Hunt in Action" demo entry (see huntdemo.js)
      prey: 'zebra',
      caughtMsg: 'Caught! The pride gathers to feed.'
    },
    restMode: 'idle', walkSecs: 16, restSecs: 12,   // roam 16s, then rest 12s (hunts override this)
    chaseMult: 1.18,                                // sprint = speed * this while chasing
    staminaDrain: 0.095, staminaRecover: 0.05,      // ~10s sprint tank; grinds prey down (~70% catch)

    trophic: 'APEX PREDATORS',   // food-web row (see foodweb.js LEVELS)
    eats: ['zebra', 'gazelle', 'giraffe', 'wildebeest', 'buffalo'],
    category: 'PREDATOR',
    role: 'Apex Hunter',
    about: 'Lions are large cats that live and hunt together on the open savanna. Females do most of the hunting, while the whole pride shares the meal.',
    why: 'As top predators, lions keep herds of zebra and gazelle healthy by taking the old and the sick, and stop any single grazer from stripping the grass bare.',
    funFact: "A lion's roar can be heard up to 8 km away — the loudest roar of any big cat.",
    structural: [
      { title: 'Powerful Jaws & Canines', text: 'Long canine teeth and strong jaw muscles grip and hold large prey, while a rough tongue scrapes meat from the bone.' },
      { title: 'Muscular Hindlimbs', text: 'Thick back-leg muscles let a lion accelerate to 80 km/h in a short, explosive charge.' }
    ],
    behavioural: [
      { title: 'Pride Cooperation', text: 'Lions hunt in coordinated groups, fanning out to surround prey — teamwork lets them take animals far larger than one lion could.' },
      { title: 'Hunting at Dusk', text: 'They rest through the heat and hunt at dawn and dusk, using low light and cover to sneak close before charging.' }
    ]
  },

  cheetah: {
    name: 'Cheetah',
    emoji: '🐆',
    group: 'PREDATORS',
    kind: 'animal',
    count: 4,
    speed: 11,
    turn: 2.4,
    scale: 0.9,
    predator: true,
    huntDemo: {                                     // "Hunt in Action" demo entry (see huntdemo.js)
      prey: 'gazelle',
      caughtMsg: "Caught! The cheetah must rest and cool down before it can eat."
    },

    restMode: 'idle', walkSecs: 16, restSecs: 12,   // roam 16s, then rest 12s (hunts override this)
    chaseMult: 1.18,                                // blazing sprint...
    staminaDrain: 0.30, staminaRecover: 0.07,       // ...but ~3.3s tank: often gasses out before the catch
    trophic: 'APEX PREDATORS',
    eats: ['gazelle', 'wildebeest', 'zebra'],
    category: 'PREDATOR',
    role: 'Sprint Hunter',
    about: 'The cheetah is the fastest land animal, built for a short, explosive chase after small, quick antelope like gazelle.',
    why: 'Cheetahs hunt by day when lions rest, so they take different prey and at different times — spreading the hunting pressure across the whole plain.',
    funFact: 'A cheetah can reach 100 km/h in about 3 seconds, but can only keep it up for around 20 seconds.',
    structural: [
      { title: 'Flexible Spine', text: 'A long, springy backbone stretches and coils like a bow, giving each stride an enormous reach at full sprint.' },
      { title: 'Semi-Retractable Claws', text: 'Blunt claws stay partly out to grip the ground like running spikes, stopping the cheetah slipping in a fast turn.' }
    ],
    behavioural: [
      { title: 'Daytime Hunting', text: 'It hunts in daylight to avoid competing with lions and hyenas that rule the night.' },
      { title: 'Rest After the Chase', text: 'A sprint overheats its body fast, so a cheetah must stop and pant to cool down before it can eat.' }
    ]
  },

  leopard: {
    name: 'Leopard',
    emoji: '🐆',
    group: 'PREDATORS',
    kind: 'animal',
    count: 4,
    speed: 8,
    turn: 2.1,
    scale: 0.95,
    predator: true,

    treeCache: true,                                // only hunts near a tree; hauls kills into the canopy (see organisms.js)
    huntDemo: {                                     // "Hunt in Action" demo entry (see huntdemo.js)
      prey: 'gazelle',
      haulMsg: 'Caught! Hauling the kill into the tree…',
      caughtMsg: "Safe in the tree — hyenas and lions can't reach it now."
    },
    restMode: 'idle', walkSecs: 16, restSecs: 12,   // roam 16s, then rest 12s (hunts override this)
    chaseMult: 1.20,
    staminaDrain: 0.14, staminaRecover: 0.05,       // ~7s tank: a powerful mid-length rush, not a sprint or a grind
    trophic: 'APEX PREDATORS',
    eats: ['gazelle', 'zebra'],
    category: 'PREDATOR',
    role: 'Solitary Ambusher',
    about: 'The leopard is a powerful, solitary cat that relies on stealth and cover, stalking close before a short, explosive rush.',
    why: 'Hauling a kill into a tree keeps it out of reach of lions and hyenas, letting a single leopard hold onto a meal that a whole pride could otherwise steal.',
    funFact: 'A leopard can drag a kill heavier than itself straight up a tree trunk into the branches.',
    structural: [
      { title: 'Rosette Coat', text: 'Ring-shaped spots break up its outline in dappled light, near-invisible in scrub or shade.' },
      { title: 'Powerful Neck & Jaws', text: 'An unusually strong bite and neck let it hoist prey far heavier than itself off the ground.' }
    ],
    behavioural: [
      { title: 'Tree Caching', text: 'It drags a kill up into a tree to feed alone over time, safe from hyenas and lions on the ground.' },
      { title: 'Solitary & Stealthy', text: 'Unlike lions, it hunts and lives alone, relying on a silent stalk rather than a pack chase.' }
    ]
  },

  crocodile: {
    name: 'Nile Crocodile',
    emoji: '🐊',
    group: 'PREDATORS',
    kind: 'animal',
    count: 3,
    speed: 4,
    turn: 1.2,
    scale: 1.0,
    predator: true,
    aquatic: true,                                  // stays in the watering hole (see organisms.js)
    huntDemo: {                                     // "Hunt in Action" demo entry (see huntdemo.js)
      prey: 'gazelle',
      stage: 'water',                               // stage the hunt at the watering hole's edge
      preySpeedMult: 0,                             // gazelle stands still, drinking at the bank
      // per-instance overrides so the demo croc leaves the water and hunts on
      // land like any predator (aquatic:false flips the water-clamp + enables the
      // hunt override); it doesn't normally carry these land-hunt fields.
      predatorSpec: { aquatic: false, chaseMult: 1.6, staminaDrain: 0.02, staminaRecover: 0.05 },
      caughtMsg: "Caught! The crocodile seizes its prey at the water's edge."
    },
    restMode: 'idle', walkSecs: 8, restSecs: 18,    // patrols the pool, then lurks; lunges onto the bank at drinkers
    chaseMult: 1.7,                                 // fast surge out of the water at a drinking prey (see updateAmbush)

    trophic: 'APEX PREDATORS',
    eats: ['wildebeest', 'zebra', 'buffalo', 'gazelle', 'giraffe'],
    category: 'PREDATOR',
    role: 'Ambush Reptile',
    about: 'The Nile crocodile is a huge reptile that lurks in rivers and waterholes, exploding out of the water to seize animals that come to drink.',
    why: 'By ambushing at water crossings, crocodiles catch the weak and unwary — a key check on the great herds during their migration.',
    funFact: 'A crocodile has the strongest bite ever measured in a living animal, but the muscles that OPEN its jaw are so weak you could hold them shut.',
    structural: [
      { title: 'Eyes & Nostrils on Top', text: 'Set high on the head, they let a crocodile watch and breathe while the rest of its body stays hidden underwater.' },
      { title: 'Muscular Tail', text: 'A tall, flat tail sweeps side to side to power a fast lunge from the water at unsuspecting prey.' }
    ],
    behavioural: [
      { title: 'Ambush at the Water', text: 'It floats motionless like a log, then strikes when a grazer lowers its head to drink.' },
      { title: 'Death Roll', text: 'Once it has a grip, the crocodile spins its whole body to twist chunks off prey too big to swallow whole.' }
    ]
  },

  /* ----------------------- herbivores ----------------------- */
  zebra: {
    name: 'Zebra',
    emoji: '🦓',
    backY: 4.4,               // local height of its back — where an oxpecker perches
    grazeAngle: 1.15,         // how far the head dips to graze (radians)
    group: 'HERBIVORES',
    kind: 'animal',
    count: 11,
    speed: 7,
    turn: 2.0,
    scale: 1.0,

    herd: true,                                     // moves as a herd
    restMode: 'graze', walkSecs: 11, restSecs: 7,   // walk 11s, then graze 7s (longer roam, less loitering)
    huntable: true,                                 // lions/cheetahs chase this one
    fleeDrain: 0.152, staminaRecover: 0.06,         // ~6.6s of full sprint before it tires and slows
    trophic: 'HERBIVORES',
    eats: ['grass'],
    category: 'HERBIVORE',
    role: 'Striped Grazer',
    about: 'Zebras are wild relatives of horses that roam the plains in large herds, feeding almost entirely on grass.',
    why: 'By grazing the tough top layer of grass, zebras open the way for pickier grazers like gazelle, and their huge herds are a main food source for lions.',
    funFact: 'No two zebras have the same stripe pattern — each one is unique, like a fingerprint.',
    structural: [
      { title: 'Unique Stripes', text: 'Bold black-and-white stripes blur together in a running herd, making it hard for a predator to lock onto one animal.' },
      { title: 'High-Set Eyes', text: 'Eyes on the sides of the head give almost 360° vision to spot a lion creeping through the grass.' }
    ],
    behavioural: [
      { title: 'Herd Living', text: 'Zebras stay in large groups; many pairs of eyes spot danger early and moving together confuses attackers.' },
      { title: 'Kicking Defence', text: 'A powerful back-kick can injure a lion, so a cornered zebra faces the threat rear-first.' }
    ]
  },
  gazelle: {
    name: 'Gazelle',
    emoji: '🦌',
    group: 'HERBIVORES',
    kind: 'animal',
    count: 11,
    speed: 9,
    turn: 2.6,
    scale: 0.8,

    herd: true,                                     // moves as a herd
    restMode: 'graze', walkSecs: 11, restSecs: 7,   // walk 11s, then graze 7s (longer roam, less loitering)
    huntable: true,                                 // lions/cheetahs chase this one
    fleeDrain: 0.13, staminaRecover: 0.06,          // nimble: ~7.7s tank, hardest to run down
    grazeAngle: 1.2,                                // how far the head dips to graze (radians)
    trophic: 'HERBIVORES',
    eats: ['grass'],
    category: 'HERBIVORE',
    role: 'Swift Sprinter',
    about: 'Gazelles are small, slender antelope built for speed, grazing on short grass and low shrubs.',
    why: 'They are key prey for lions and cheetahs, and their constant movement spreads grazing pressure evenly across the plain.',
    funFact: 'A gazelle can leap over 2 metres high when it "pronks" to warn the herd.',
    structural: [
      { title: 'Long Slender Legs', text: 'Light, spring-like legs let gazelles bound at over 50 km/h to outrun predators.' },
      { title: 'Ridged Horns', text: 'Both sexes carry curved, ringed horns used to fend off rivals and predators.' }
    ],
    behavioural: [
      { title: 'Pronking Display', text: 'Leaping high with stiff legs signals danger to the herd and tells a predator it is too fit to be worth chasing.' },
      { title: 'Zig-Zag Running', text: 'Sharp, unpredictable turns at full sprint throw a chasing lion off balance.' }
    ]
  },
  giraffe: {
    name: 'Giraffe',
    emoji: '🦒',
    backY: 6.7,               // local height of its back — where an oxpecker perches
    group: 'HERBIVORES',
    kind: 'animal',
    count: 6,
    speed: 4,
    turn: 1.1,
    scale: 1.0,

    browser: true,                                  // roams tree to tree (browses acacia)
    restMode: 'idle', walkSecs: 15, restSecs: 10,   // walk 15s, then idle 10s (longer roam)
    trophic: 'HERBIVORES',
    eats: ['acacia', 'baobab'],
    category: 'HERBIVORE',
    role: 'Treetop Browser',
    about: 'The giraffe is the tallest animal on Earth, feeding on leaves high in acacia trees that other grazers cannot reach.',
    why: 'By browsing the treetops, giraffes shape how acacia trees grow and spread their seeds across the savanna in their dung.',
    funFact: 'A giraffe has the same number of neck bones as you — just seven, but each one is huge.',
    structural: [
      { title: 'Extremely Long Neck', text: 'Its towering neck reaches leaves up to 5.5 m high, avoiding competition with the grazers below.' },
      { title: 'Prehensile Tongue', text: 'A tough, 45 cm blue-black tongue wraps around thorny twigs and strips the leaves without injury.' }
    ],
    behavioural: [
      { title: 'Wide-Legged Drinking', text: 'It splays its front legs to lower its head to water, staying alert for predators while vulnerable.' },
      { title: 'Necking Contests', text: 'Males swing their heavy necks and heads like clubs to settle dominance disputes.' }
    ]
  },
  elephant: {
    name: 'Elephant',
    emoji: '🐘',
    backY: 6.3,               // local height of its back — where an oxpecker perches
    group: 'HERBIVORES',
    kind: 'animal',
    count: 4,
    speed: 3,
    turn: 0.9,
    scale: 1.15,

    herd: true,                                     // moves as a family herd (stays together)
    restMode: 'idle', walkSecs: 15, restSecs: 10,   // walk 15s, then idle 10s (longer roam)
    trophic: 'HERBIVORES',
    eats: ['grass', 'acacia', 'bush', 'baobab'],
    category: 'HERBIVORE',
    role: 'Gentle Giant',
    about: 'African elephants are the largest land animals, eating up to 150 kg of plants a day and travelling far to find food and water.',
    why: 'Elephants are "ecosystem engineers" — they push over trees, dig waterholes and spread seeds, reshaping the whole savanna for other animals.',
    funFact: "Elephants can hear each other's low rumbles from several kilometres away.",
    structural: [
      { title: 'Muscular Trunk', text: 'The trunk works like a hand and a nose in one — grabbing food, sucking up water and smelling danger.' },
      { title: 'Large Thin Ears', text: 'Big ears flap to release body heat, keeping the elephant cool under the savanna sun.' }
    ],
    behavioural: [
      { title: 'Matriarch Memory', text: 'The oldest female leads the herd to water and food she remembers from droughts years earlier.' },
      { title: 'Mud Bathing', text: 'Elephants coat themselves in mud and dust to block the sun and keep off biting insects.' }
    ]
  },
  buffalo: {
    name: 'African Buffalo',
    emoji: '🐃',
    backY: 5.1,               // local height of its back — where an oxpecker perches
    grazeAngle: 0.95,         // how far the head dips to graze (radians)
    group: 'HERBIVORES',
    kind: 'animal',
    count: 9,
    speed: 5,
    turn: 1.3,
    scale: 1.05,

    herd: true,                                     // moves as a herd
    restMode: 'graze', walkSecs: 11, restSecs: 7,   // walk 11s, then graze 7s (longer roam, less loitering)
    trophic: 'HERBIVORES',
    eats: ['grass'],
    category: 'HERBIVORE',
    role: 'Armoured Grazer',
    about: 'The African buffalo is a massive, powerful grazer that moves in large herds and mows down tall, coarse grass.',
    why: 'Buffalo eat the tough old grass that pickier grazers avoid, clearing the way for fresh green shoots the whole plain depends on.',
    funFact: 'Buffalo are nicknamed "Black Death" — herds have been known to surround and rescue a calf from lions.',
    structural: [
      { title: 'Fused Horn Boss', text: 'A thick shield of bone across the forehead joins the horns, a helmet that even lions struggle to get past.' },
      { title: 'Broad Muzzle', text: 'A wide mouth crops big mouthfuls of tall grass in a single bite, feeding its huge body fast.' }
    ],
    behavioural: [
      { title: 'Herd Defence', text: 'When one buffalo is attacked the herd turns and charges together, driving off even a pride of lions.' },
      { title: 'Long Memory', text: 'Buffalo remember and single out predators, and have been seen returning to confront lions that hunted them.' }
    ]
  },
  wildebeest: {
    name: 'Wildebeest',
    emoji: '🐂',
    backY: 4.6,               // local height of its back — where an oxpecker perches
    grazeAngle: 1.05,         // how far the head dips to graze (radians)
    group: 'HERBIVORES',
    kind: 'animal',
    count: 11,
    speed: 7,
    turn: 2.0,
    scale: 1.0,

    herd: true,                                     // moves as a herd
    restMode: 'graze', walkSecs: 11, restSecs: 7,   // walk 11s, then graze 7s (longer roam, less loitering)
    huntable: true,                                 // lions/cheetahs chase this one
    fleeDrain: 0.152, staminaRecover: 0.06,         // ~6.6s of full sprint before it tires and slows
    trophic: 'HERBIVORES',
    eats: ['grass'],
    category: 'HERBIVORE',
    role: 'Migrating Grazer',
    about: 'Wildebeest are big antelope that gather in enormous herds and follow the rains across the savanna in one of Earth\'s greatest migrations.',
    why: 'More than a million wildebeest graze and fertilise the plains as they move, and their river crossings feed crocodiles, lions and vultures alike.',
    funFact: 'Around 8,000 wildebeest calves can be born on a single day of the migration, all within a few weeks.',
    structural: [
      { title: 'Sloping Back', text: 'High shoulders and a low rump power a tireless, ground-covering trot over hundreds of kilometres.' },
      { title: 'Curved Horns', text: 'Both males and females carry cow-like horns to fend off rivals and predators.' }
    ],
    behavioural: [
      { title: 'The Great Migration', text: 'Herds follow the growth of fresh grass after the rains, walking a huge loop across the plains each year.' },
      { title: 'Swarm Crossings', text: 'They cross rivers in a massed rush; sheer numbers mean most survive even where crocodiles wait.' }
    ]
  },

  rhino: {
    name: 'White Rhinoceros',
    emoji: '🦏',
    backY: 4.7,               // local height of its back — where an oxpecker perches
    grazeAngle: 0.6,          // how far the head dips to graze (radians; head already held low)
    group: 'HERBIVORES',
    kind: 'animal',
    count: 4,
    speed: 4,
    turn: 1.0,
    scale: 1.1,

    restMode: 'graze', walkSecs: 15, restSecs: 10,  // walk 15s, then graze 10s (longer roam)
    trophic: 'HERBIVORES',
    eats: ['grass'],
    category: 'HERBIVORE',
    role: 'Armoured Grazer',
    about: 'The white rhino is a massive, thick-skinned grazer with two horns on its snout, spending most of the day cropping short grass with its wide, square lip.',
    why: 'By mowing large areas of grass, rhinos create the short "grazing lawns" that smaller antelope prefer, shaping the plant life of the whole plain.',
    funFact: 'A rhino\'s horn is not bone — it is made of keratin, the same material as your hair and fingernails.',
    structural: [
      { title: 'Two Keratin Horns', text: 'A long front horn and a shorter rear one are used to defend against predators and settle contests with rivals.' },
      { title: 'Wide Square Lip', text: 'A broad, flat upper lip works like a lawnmower to crop huge mouthfuls of short grass.' }
    ],
    behavioural: [
      { title: 'Wallowing in Mud', text: 'Rhinos roll in mud to coat their skin, keeping cool and blocking biting insects and sunburn.' },
      { title: 'Dung Middens', text: 'They return to shared dung piles that act like a noticeboard, telling other rhinos who has passed by.' }
    ]
  },

  hippo: {
    name: 'Hippopotamus',
    emoji: '🦛',
    group: 'HERBIVORES',
    kind: 'animal',
    count: 5,
    speed: 3,
    turn: 1.2,
    scale: 1.1,

    waterbound: true,         // stays in / around the watering hole, never wanders off (see organisms.js)
    submerge: 2.4,            // how far the body sinks when inside the water (top half stays visible)
    restMode: 'idle', walkSecs: 6, restSecs: 16,    // mostly lolls in the water
    trophic: 'HERBIVORES',
    eats: ['grass'],
    category: 'HERBIVORE',
    role: 'River Giant',
    about: 'The hippopotamus spends its days resting in water to stay cool, then leaves the pool at night to graze on grass along the banks.',
    why: 'Hippos link water and land: their dung feeds fish and insects in the pool, and their well-worn paths and grazing shape the plants around the water\'s edge.',
    funFact: 'A hippo cannot really swim — it walks and pushes off along the bottom, and can hold its breath underwater for about five minutes.',
    structural: [
      { title: 'Eyes & Nostrils on Top', text: 'Set high on the head, they let a hippo see and breathe while almost its whole body stays submerged.' },
      { title: 'Huge Jaws & Tusks', text: 'A mouth that opens nearly 150° and long tusk-like teeth make the hippo one of Africa\'s most dangerous animals.' }
    ],
    behavioural: [
      { title: 'Day in Water, Night on Land', text: 'It rests in the pool through the hot day to protect its skin, then walks out after dark to graze.' },
      { title: 'Guarding the Pool', text: 'Males defend a stretch of water fiercely, warning off rivals with huge gaping yawns.' }
    ]
  },

  ostrich: {
    name: 'Ostrich',
    emoji: '🪶',
    group: 'HERBIVORES',
    kind: 'animal',
    count: 8,
    speed: 9,
    turn: 2.2,
    scale: 0.9,

    restMode: 'graze', walkSecs: 12, restSecs: 7,   // walk 12s, then peck the ground 7s (longer roam)
    grazeAngle: 1.3,                                // how far the head dips to peck (radians)
    trophic: 'HERBIVORES',
    eats: ['grass'],
    category: 'HERBIVORE',
    role: 'Tallest Bird',
    about: 'The world\'s largest living bird, too heavy to fly but built for speed, sprinting across the plains on two powerful legs.',
    why: 'Ostriches keep watch over the plain — their height lets them spot danger that others miss, and a bolting ostrich often warns nearby grazers first.',
    funFact: 'An ostrich can run up to 70 km/h, and a single kick from its powerful legs is strong enough to seriously injure a lion.',
    structural: [
      { title: 'Two-Toed Feet', text: 'Unlike most birds, an ostrich has only two toes per foot — built for speed, not for grasping.' },
      { title: 'Flightless but Fast', text: 'Its wings can\'t lift its weight, but it spreads them like rudders and brakes while sprinting.' }
    ],
    behavioural: [
      { title: 'Ground Pecking', text: 'It lowers its long neck to peck at grass, seeds and small plants scattered across the ground.' },
      { title: 'Early Warning', text: 'Its height and sharp eyesight make it one of the first animals to spot an approaching predator.' }
    ]
  },

  /* ----------------------- scavengers ----------------------- */
  hyena: {
    name: 'Spotted Hyena',
    emoji: '🐺',
    group: 'SCAVENGERS',
    kind: 'animal',
    count: 5,
    cap: 7,                   // explicit — default (count*1.7) read as too many on the plain
    speed: 8,
    turn: 1.9,
    scale: 0.9,
    scavenger: true,          // cleans carcasses; not hunted by predators
    pack: true,               // moves + spawns as a clan (see organisms.js)
    social: true,             // clan hierarchy: matriarch-led wander + rival sparring (see organisms.js)
    femaleRank: true,         // real spotted hyenas: FEMALES are dominant + larger — inverts the lion's male-led model (see dominantSexOf/rollSex in organisms.js)
    maleRatio: 0.5,           // roughly even sex split — unlike the lion, the clan's dominance is about RANK, not population ratio
    restMode: 'idle', walkSecs: 13, restSecs: 8,    // longer roam, less loitering

    trophic: 'SCAVENGERS',
    eats: [],                 // scavenge links to every animal are auto-built (see foodweb.js)
    category: 'SCAVENGER',
    role: 'Pack Scavenger',
    about: 'Spotted hyenas are powerful dog-like hunters that live in large family groups called clans, roaming the plains to scavenge kills and finish off carcasses other predators leave behind.',
    why: 'Hyenas recycle the savanna — their bone-crushing jaws eat parts nothing else can, clearing carcasses fast and returning nutrients to the soil.',
    funFact: 'A hyena\'s "laugh" is real communication — the pitch and tone tell the clan an animal\'s age and social rank.',
    structural: [
      { title: 'Bone-Crushing Jaws', text: 'Massive jaw muscles and thick teeth crack open bones to reach the marrow inside — food no other scavenger can use.' },
      { title: 'Sloping Back', text: 'Tall front shoulders and lower hindquarters power a tireless, loping trot that covers huge distances each night.' }
    ],
    behavioural: [
      { title: 'Clan Cooperation', text: 'Hyenas hunt and defend food in coordinated clans, together bold enough to drive even lions off a kill.' },
      { title: 'Following Vultures', text: 'They watch circling vultures to find fresh carcasses far across the plain, arriving fast to claim the meal.' }
    ]
  },

  vulture: {
    name: 'Vulture',
    emoji: '🦅',
    group: 'SCAVENGERS',
    kind: 'animal',
    count: 4,
    cap: 6,                   // explicit — default (count*1.7) read as too many circling overhead
    speed: 9,
    turn: 0.9,                // low turn rate = wide, lazy circles
    scale: 1.0,
    scavenger: true,          // cleans carcasses; not hunted by predators
    flying: true,             // soars in the sky (see updateFlight in organisms.js)

    trophic: 'SCAVENGERS',
    eats: [],                 // scavenge links to every animal are auto-built (see foodweb.js)
    category: 'SCAVENGER',
    role: 'Clean-Up Crew',
    about: 'Vultures are large birds that soar for hours on rising warm air, searching the plains for dead animals to feed on.',
    why: 'By stripping carcasses clean, vultures stop disease spreading and recycle nutrients back into the savanna — nature\'s clean-up crew.',
    funFact: 'A vulture\'s stomach acid is so strong it can digest anthrax and other germs that would kill most animals.',
    structural: [
      { title: 'Bald Head & Neck', text: 'Bare skin lets a vulture reach deep inside a carcass without matted, dirty feathers carrying away germs.' },
      { title: 'Broad Soaring Wings', text: 'Long, wide wings ride warm updrafts, so a vulture can scan huge distances for hours without flapping.' }
    ],
    behavioural: [
      { title: 'Watching Each Other', text: 'When one vulture drops toward a carcass, others miles away see it and follow, gathering a crowd fast.' },
      { title: 'Feeding Order', text: 'Different vulture species take turns — big ones tear the hide open, smaller ones pick the scraps.' }
    ]
  },

  oxpecker: {
    name: 'Red-billed Oxpecker',
    emoji: '🐦',
    group: 'SYMBIONTS',
    kind: 'animal',
    count: 9,
    speed: 12,
    turn: 3.0,                // quick, darting flight
    scale: 0.32,              // tiny — a small bird
    flying: true,             // flies (see updateFlight in organisms.js)
    percher: true,            // lands on its symbiosis hosts and rides them (see updatePercher)
    cruiseAlt: [7, 15],       // stays low, near the big grazers it rides
    flapRate: 9, flapAmp: 0.5,// small wings beat fast and deep

    trophic: 'SYMBIONTS',     // food-web row (see foodweb.js LEVELS)
    eats: [],                 // eats ticks/parasites (not modelled); its web links are symbiosis
    symbiosis: ['buffalo', 'zebra', 'giraffe', 'wildebeest', 'elephant', 'rhino'],  // large grazers it rides
    category: 'SYMBIONT',
    role: 'Tick-Picker',
    about: 'The oxpecker is a small bird that rides on the backs of big grazers like buffalo and zebra, eating the ticks, flies and parasites it finds in their hides.',
    why: 'Oxpeckers and grazers help each other: the bird gets an easy meal while the animal is cleaned of blood-sucking pests — a partnership where BOTH sides win, called mutualism.',
    funFact: 'An oxpecker will also hiss loudly when it spots a lion or human, giving its host an early warning of danger.',
    structural: [
      { title: 'Sharp Gripping Claws', text: 'Strong curved claws and a stiff tail let it cling sideways to a moving animal, even on a steep flank.' },
      { title: 'Flat, Scissor-like Bill', text: 'A broad flattened beak snips ticks and flies from deep in the hide with quick sideways sweeps.' }
    ],
    behavioural: [
      { title: 'Riding the Herd', text: 'It spends most of the day perched on buffalo, zebra and giraffe, following the herd wherever it grazes.' },
      { title: 'Sentinel Alarm', text: 'A loud hiss at the sight of a predator warns the host animal, so the pair watches out for each other.' }
    ]
  }
};

/* Plants are scenery (they do not move), but they still appear in the
   panel with a fact card. kind:'flora' means "not followable". */
window.FLORA = {
  acacia: {
    name: 'Acacia Tree',
    emoji: '🌳',
    group: 'PLANTS',
    kind: 'flora',

    trophic: 'PRODUCERS',
    eats: [],
    category: 'PLANT',
    role: 'Umbrella of the Plains',
    about: 'The flat-topped acacia is the signature tree of the savanna, giving shade, food and shelter across the open grassland.',
    why: 'Acacias feed giraffes and insects, house nesting birds, and their roots hold the soil together through the long dry season.',
    funFact: 'Some acacias team up with stinging ants that attack any animal trying to eat the leaves.',
    structural: [
      { title: 'Long Sharp Thorns', text: 'Woody thorns line the branches and guard the leaves from most grazers.' },
      { title: 'Flat Umbrella Crown', text: 'A wide, flat canopy spreads many small leaves to catch the low sun and shade its own roots.' }
    ],
    behavioural: [
      { title: 'Tannin Defence', text: 'When a giraffe browses too long, the tree floods its leaves with bitter tannins to drive it away.' },
      { title: 'Ant Partnership', text: 'It feeds sugar to stinging ants that swarm and bite any animal that disturbs its branches.' }
    ]
  },
  grass: {
    name: 'Savanna Grass',
    emoji: '🌾',
    group: 'PLANTS',
    kind: 'flora',

    trophic: 'PRODUCERS',
    eats: [],
    category: 'PLANT',
    role: 'Engine of the Savanna',
    about: 'Tall savanna grasses turn sunlight into food for nearly every grazer, covering the plains between the scattered trees.',
    why: 'Grass is the base of the whole food web — without it there are no zebra or gazelle, and no lions either.',
    funFact: 'Savanna grass grows from its base, so it keeps growing even after being eaten or burned.',
    structural: [
      { title: 'Deep Fibrous Roots', text: 'Dense roots reach far down to find water and survive long dry seasons and fire.' },
      { title: 'Narrow Waxy Blades', text: 'Thin, waxy leaves lose little water and bend in the wind instead of snapping.' }
    ],
    behavioural: [
      { title: 'Growth From the Base', text: 'Growing from ground level lets grass regrow quickly after being grazed or burned.' },
      { title: 'Fire Survival', text: 'It stores energy in its roots and resprouts within days of a savanna fire sweeping through.' }
    ]
  },
  bush: {
    name: 'Savanna Thornbush',
    emoji: '🌿',
    group: 'PLANTS',
    kind: 'flora',

    trophic: 'PRODUCERS',
    eats: [],
    category: 'PLANT',
    role: 'Ground-Level Shelter',
    about: 'Low, tangled thornbushes fill the gaps between the grass and the big acacia trees, staying close to the ground across the open plains.',
    why: 'Their dense, thorny branches give small animals and birds a place to hide from predators that the open grassland cannot offer.',
    funFact: 'A thornbush can look completely dead and leafless in the dry season, then burst green again within days of the first rain.',
    structural: [
      { title: 'Tangled Hooked Thorns', text: 'A dense mesh of short curved thorns makes the bush hard for large animals to push through.' },
      { title: 'Low Bushy Shape', text: 'Growing wide and low instead of tall keeps it out of reach of browsing giraffes and out of the worst wind.' }
    ],
    behavioural: [
      { title: 'Nesting Cover', text: 'Small birds build nests deep inside the thorny tangle, safe from snakes and larger predators.' },
      { title: 'Dry-Season Dormancy', text: 'It drops its leaves to save water in the dry season and regrows them fast once the rains return.' }
    ]
  },
  baobab: {
    name: 'Baobab Tree',
    emoji: '🌳',
    group: 'PLANTS',
    kind: 'flora',

    trophic: 'PRODUCERS',
    eats: [],
    category: 'PLANT',
    role: 'The Upside-Down Tree',
    about: 'The baobab is Africa\'s most iconic tree — a massive swollen trunk topped with a sparse crown of stubby branches that, leafless, looks like roots reaching into the sky.',
    why: 'A single baobab can live for over a thousand years, storing enough water to support insects, birds, elephants and people through the driest months.',
    funFact: 'A baobab trunk can hold up to 100,000 litres of water, swelling and shrinking with the seasons like a giant barrel.',
    structural: [
      { title: 'Swollen Water-Storing Trunk', text: 'The spongy, fibrous wood soaks up and holds huge amounts of water during the rains for use in the dry season.' },
      { title: 'Sparse Stubby Crown', text: 'Short, thick branches carry few leaves, cutting water loss through most of the year.' }
    ],
    behavioural: [
      { title: 'Leaf Drop Dormancy', text: 'It sheds its leaves for up to nine months of the year, standing bare to survive the long dry season.' },
      { title: 'Elephant Bark Stripping', text: 'Elephants strip and chew its soft bark for moisture in droughts, scarring but rarely killing the ancient tree.' }
    ]
  },
  termite: {
    name: 'Termite Mound',
    emoji: '🏔️',
    group: 'LANDMARKS',
    kind: 'flora',
    landmark: true,        // exempt from the food web (see foodweb.js warnOrphans) — a structure, not an organism with eats/eaten-by links

    category: 'LANDMARK',
    role: 'Underground City',
    about: 'These tall clay spires are the above-ground chimneys of vast underground termite colonies, some of the largest structures built by any animal on Earth.',
    why: 'Termites recycle dead grass and wood into soil nutrients, and their mounds are later reused as burrows and lookout points by mongooses, warthogs and other animals.',
    funFact: 'A termite mound acts like an air-conditioner — its tall chimney shape keeps the colony deep inside at a steady, comfortable temperature all year.',
    structural: [
      { title: 'Chimney Ventilation', text: 'The tall spire shape drives airflow that keeps the underground nest cool and well-oxygenated.' },
      { title: 'Hardened Clay Walls', text: 'Saliva-cemented soil dries rock-hard, letting the mound stand for decades after it is built.' }
    ],
    behavioural: [
      { title: 'Nutrient Recycling', text: 'Termites break down dead plant matter far faster than it would rot alone, enriching the soil around the mound.' },
      { title: 'Reused by Others', text: 'Abandoned mounds become dens and lookout perches for mongooses, warthogs and other savanna animals.' }
    ]
  }
};
