import { CharacterId, MoveDefinition, MoveKind } from './types';
import { CROSSOVER_SUPER_MOVES } from './crossoverCharacters';

function mv(
  key: '1' | '2' | '3' | '4',
  id: string,
  name: string,
  kind: MoveKind,
  damage: number,
  cooldown: number,
  range: number,
  color: string,
  accentColor: string,
  summary: string,
  opts?: Partial<MoveDefinition>
): MoveDefinition {
  return {
    key,
    id,
    name,
    kind,
    damage,
    cooldown,
    guardBreak: opts?.guardBreak ?? true,
    unblockable: opts?.unblockable ?? key === '4',
    hitstun: opts?.hitstun ?? (key === '4' ? 1.05 : 0.78),
    knockbackX: opts?.knockbackX ?? (key === '4' ? 760 : 480),
    knockbackY: opts?.knockbackY ?? (key === '4' ? -360 : -240),
    windup: opts?.windup ?? (key === '4' ? 0.14 : 0.09),
    duration: opts?.duration ?? (key === '4' ? 0.62 : 0.42),
    range,
    color,
    accentColor,
    summary,
    ...opts,
  };
}

export type SuperMoveQuad = [MoveDefinition, MoveDefinition, MoveDefinition, MoveDefinition];

/**
 * Unique Stage-2 Super Ult movesets for every character so entering Super Ult
 * transforms all 4 skill slots (1/2/3/4) into completely new techniques.
 */
export const SUPER_AWAKENED_MOVES: Record<CharacterId, SuperMoveQuad> = {
  gojo: [
    mv('1', 'su-gojo-blue-singularity', 'Maximum Blue Orbit', 'target-pull', 48, 4.5, 420, '#0EA5E9', '#E0F2FE', 'Warps a collapsing Azure sphere straight onto the target and drags them skyward.'),
    mv('2', 'su-gojo-twin-red', 'Overcharged Twin Red', 'repel-blast', 56, 4.8, 460, '#EF4444', '#BAE6FD', 'Detonates twin polarized Reversal Red shockwaves that blast through all guard.'),
    mv('3', 'su-gojo-sixeyes-blitz', 'Honored One Blitz', 'combo-rush', 54, 4.6, 280, '#38BDF8', '#FFFFFF', 'Blinks behind the foe with Infinity speed for an effortless rapid-strike chain.'),
    mv('4', 'su-gojo-purple-200', '200% Hollow Purple', 'hold-beam', 92, 8.5, 760, '#A855F7', '#38BDF8', 'Erases the entire lane with an unstoppable 200% Imaginary Mass beam.', { holdable: true, unblockable: true }),
  ],
  yuji: [
    mv('1', 'su-yuji-soul-dismantle', 'Soul-Boundary Dismantle', 'slash-wave', 50, 4.4, 340, '#F43F5E', '#FFFFFF', 'Rips a targeted crimson line right along the barrier between souls.'),
    mv('2', 'su-yuji-eightfold-flash', 'Eightfold Black Flash', 'divergent-hit', 62, 5.2, 260, '#EF4444', '#09090B', 'Explodes in chained red-black lightning that shatters armor and stuns hard.'),
    mv('3', 'su-yuji-blood-burst', 'Convergence Burst', 'supernova-burst', 52, 4.8, 300, '#DC2626', '#FECACA', 'Detonates compressed blood energy straight out of Yuji’s fists.'),
    mv('4', 'su-yuji-zone-rush', 'King-Slayer Finisher', 'rapid-rush', 86, 8.2, 310, '#EF4444', '#FDE047', 'Unleashes an unstoppable Zone Black Flash barrage straight through the enemy.', { unblockable: true }),
  ],
  sukuna: [
    mv('1', 'su-sukuna-kamutoke', 'Kamutoke Judgment', 'sky-break', 54, 4.6, 480, '#FACC15', '#FFFFFF', 'Calls a blinding heavenly thunderbolt down from Heian lightning clouds.'),
    mv('2', 'su-sukuna-four-arm-cleave', 'Heian Four-Arm Cleave', 'cleave-grab', 58, 4.9, 250, '#DC2626', '#18181B', 'Pins the opponent with twin hands and dices them point-blank with Cleave.'),
    mv('3', 'su-sukuna-dismantle-net', 'Grid Dismantle Net', 'radial-slashes', 60, 5.0, 360, '#EF4444', '#FFFFFF', 'Blankets the entire arena in an inescapable crisscross wall of slashes.'),
    mv('4', 'su-sukuna-world-bisect', 'World-Bisecting Cut', 'world-slash', 94, 8.8, 780, '#991B1B', '#FFFFFF', 'Slices space itself in half — ignores guard, blocks, and distance.', { unblockable: true }),
  ],
  megumi: [
    mv('1', 'su-megumi-adaptation-slam', 'Adaptation Seismic Slam', 'ground-slam', 52, 4.6, 300, '#F59E0B', '#090D16', 'Crushes the arena floor in a towering golden-shadow shockwave.'),
    mv('2', 'su-megumi-wheel-parry', 'Eight-Handled Counter', 'counter', 58, 5.0, 240, '#FDE047', '#FFFFFF', 'Spins the Dharma Wheel to adapt, negate damage, and punish brutally.'),
    mv('3', 'su-megumi-shadow-abyss', 'Totality Shadow Pack', 'target-swarm', 54, 4.8, 440, '#0EA5E9', '#090D16', 'Summons Divine Dog, Nue, and serpents crashing out of the shadow abyss.'),
    mv('4', 'su-megumi-divine-slash', 'Sword of Extermination', 'world-slash', 88, 8.4, 620, '#F59E0B', '#FFFFFF', 'Cleaves straight across Shibuya with Mahoraga’s positive-energy blade.', { unblockable: true }),
  ],
  hakari: [
    mv('1', 'su-hakari-golden-doors', '7777 Train Crush', 'crush-doors', 52, 4.2, 340, '#10B981', '#FDE047', 'Slams golden pachinko train doors shut directly over the enemy.'),
    mv('2', 'su-hakari-fever-volley', 'Jackpot Orb Storm', 'volley', 50, 4.4, 480, '#34D399', '#FEF08A', 'Launches a blazing barrage of emerald fever spheres.'),
    mv('3', 'su-hakari-rough-haymaker', 'Overflow Haymaker', 'divergent-hit', 56, 4.5, 250, '#FDE047', '#10B981', 'Lands an electrified rough-energy straight that sends foes flying.'),
    mv('4', 'su-hakari-encore-rush', '4:11 Endless Fever', 'rapid-rush', 82, 7.8, 290, '#10B981', '#FFFFFF', 'Beats the enemy relentlessly through walls under infinite jackpot energy.', { unblockable: true }),
  ],
  // Mahito already has bespoke cfg.superAwakenedMoves (ISBODK) in characters.ts
  mahito: [
    mv('1', 'widespread-strikes', 'Widespread Strikes', 'radial-slashes', 59, 5.5, 255, '#A855F7', '#FFFFFF', 'ISBODK sweeping blade-arm storm!'),
    mv('2', 'face-blitz', 'Face Blitz', 'blitz-tackle', 57, 5.5, 290, '#6366F1', '#FDE047', 'Blinding armored dash grab across Shibuya.'),
    mv('3', 'crushing-rushdown', 'Crushing Rushdown', 'rapid-rush', 63, 6.0, 235, '#818CF8', '#FFFFFF', 'Brutal bone-carapace pummeling rush.'),
    mv('4', 'head-splitter', 'Head Splitter', 'counter', 88, 9.5, 220, '#C084FC', '#09090B', 'Lethal ISBODK counter finisher.', { unblockable: true }),
  ],
  choso: [
    mv('1', 'su-choso-crimson-rain', 'Crimson Rain Volley', 'volley', 50, 4.6, 520, '#DC2626', '#FECACA', 'Rains high-pressure blood needles across the sky.'),
    mv('2', 'su-choso-supernova-ring', 'Triple Supernova', 'supernova-burst', 56, 4.8, 320, '#E11D48', '#FDE047', 'Detonates three converging blood orbs in a blinding shockwave.'),
    mv('3', 'su-choso-wing-blitz', 'Wing King Drive', 'blitz-tackle', 52, 4.7, 360, '#991B1B', '#FCA5A5', 'Rockets forward on blood wings for a slicing shoulder impact.'),
    mv('4', 'su-choso-mega-railgun', 'Maximum Piercing Blood', 'beam', 88, 8.2, 760, '#DC2626', '#FFFFFF', 'Supersonic laser-stream of condensed crimson energy.', { unblockable: true }),
  ],
  todo: [
    mv('1', 'su-todo-vibraslap-barrage', '50x Swap Ambush', 'target-slash', 52, 4.0, 460, '#38BDF8', '#FDE047', 'Claps the Vibraslap to strike from fifty impossible angles.'),
    mv('2', 'su-todo-brother-lariat', 'Takada Star Lariat', 'blitz-tackle', 54, 4.5, 340, '#F472B6', '#FDE047', 'Charges like a freight train with a dazzling idol-powered lariat.'),
    mv('3', 'su-todo-dropkick', '530K IQ Dropkick', 'direction-kick', 58, 4.6, 300, '#F43F5E', '#FFFFFF', 'Launches a skull-rattling flying dropkick after a sudden swap.'),
    mv('4', 'su-todo-delusion-flash', 'Delusion Black Flash', 'divergent-hit', 86, 8.0, 290, '#EF4444', '#FDE047', 'Explodes in an unstoppable brotherhood Black Flash haymaker.', { unblockable: true }),
  ],
  naoya: [
    mv('1', 'su-naoya-24fps-lock', '24FPS Frame Lock', 'speech-freeze', 46, 4.6, 400, '#F59E0B', '#38BDF8', 'Stamps the opponent flat inside a frozen cinema frame.'),
    mv('2', 'su-naoya-mach-sweep', 'Subsonic Sweep', 'direction-kick', 54, 4.3, 380, '#F59E0B', '#FFFFFF', 'Flickers past faster than sight with a brutal crescent kick.'),
    mv('3', 'su-naoya-frame-blitz', 'Afterimage Rush', 'rapid-rush', 58, 4.8, 360, '#38BDF8', '#FDE047', 'Chains frame-stepped blows from every corner of the stage.'),
    mv('4', 'su-naoya-mach3-ram', 'Mach 3 Sonic Ram', 'blitz-tackle', 90, 8.2, 620, '#F59E0B', '#FFFFFF', 'Breaks the sound barrier and craters the foe straight through buildings.', { unblockable: true }),
  ],
  nanami: [
    mv('1', 'su-nanami-ratio-chop', 'Exact 7:3 Cleave', 'slash-wave', 52, 4.4, 340, '#FBBF24', '#FFFFFF', 'Slices a glowing golden weak point line directly across the foe.'),
    mv('2', 'su-nanami-collapse-wall', 'Overtime Collapse', 'ground-slam', 56, 4.8, 320, '#D97706', '#FEF08A', 'Crashes the wrapped cleaver down to shatter concrete underneath.'),
    mv('3', 'su-nanami-overtime-rush', 'Clocked-In Flurry', 'combo-rush', 54, 4.7, 260, '#FBBF24', '#09090B', 'Delivers disciplined, surgical overtime ratio strikes.'),
    mv('4', 'su-nanami-ratio-flash', 'Overtime Black Flash', 'divergent-hit', 88, 8.2, 290, '#FBBF24', '#EF4444', 'Stacks a guaranteed 7:3 critical directly inside a Black Flash.', { unblockable: true }),
  ],
  mechamaru: [
    mv('1', 'su-mech-ultra-cannon', 'Miracle Charge Volley', 'volley', 52, 4.6, 560, '#38BDF8', '#FFFFFF', 'Fires twin shoulder batteries of superheated plasma bolts.'),
    mv('2', 'su-mech-piston-slam', 'Colossus Piston Slam', 'ground-slam', 58, 4.8, 360, '#64748B', '#38BDF8', 'Drops a steel fist heavy enough to crack Shibuya asphalt.'),
    mv('3', 'su-mech-reactor-burst', 'Overload Steam Burst', 'supernova-burst', 54, 4.8, 330, '#38BDF8', '#F43F5E', 'Vents 17 years of stored cursed energy in a radial detonation.'),
    mv('4', 'su-mech-pigeon-viola', 'Absolute Pigeon Cannon', 'hold-beam', 94, 8.6, 780, '#38BDF8', '#FFFFFF', 'Unleashes a city-block-melting reactor beam from the chest core.', { holdable: true, unblockable: true }),
  ],
  yuta: [
    mv('1', 'su-yuta-black-flash', 'Black Flash', 'divergent-hit', 64, 4.4, 340, '#EC4899', '#09090B', 'Yuta channels True Love straight into a crushing BLACK FLASH! Press 1 again to detonate!', { useTwice: true, maxUses: 2, tag: 'USE TWICE', unblockable: true }),
    mv('2', 'su-yuta-copied-slash', 'Copied Sky-Rend', 'world-slash', 56, 4.9, 460, '#F472B6', '#38BDF8', 'Channels a copied spatial slash straight off Yuta’s cursed katana.'),
    mv('3', 'su-yuta-rika-claw', 'Rika Rampage Claw', 'target-swarm', 54, 4.6, 440, '#EC4899', '#3B0764', 'Queen of Curses dives out of midair ripping everything in range.'),
    mv('4', 'su-yuta-true-love-beam', 'Unbound Pure Love Beam', 'beam', 92, 8.4, 780, '#EC4899', '#FFFFFF', 'Overloads Rika’s wedding ring into a colossal magenta-white cannon.', { unblockable: true }),
  ],
  higuruma: [
    mv('1', 'su-higu-gavel-crush', 'Supreme Gavel Slam', 'ground-slam', 54, 4.6, 320, '#F59E0B', '#FEF3C7', 'Slams an oversized golden courtroom gavel shattering all guard.'),
    mv('2', 'su-higu-guilty-bind', 'Subpoena Chain Pull', 'target-pull', 48, 4.6, 420, '#D97706', '#FFFFFF', 'Hooks the defendant with golden scales and reels them into range.'),
    mv('3', 'su-higu-verdict-sweep', 'Death Penalty Arc', 'radial-slashes', 58, 4.8, 300, '#FBBF24', '#FFFFFF', 'Sweeps the radiant Executioner’s Sword around the courtroom.'),
    mv('4', 'su-higu-absolute-exec', 'Absolute Execution', 'world-slash', 92, 8.5, 580, '#FDE047', '#FFFFFF', 'Delivers a final, unappealable Executioner’s Sword strike.', { unblockable: true }),
  ],
  hanami: [
    mv('1', 'su-hanami-root-spike', 'Ancient Root Eruption', 'ground-slam', 52, 4.6, 360, '#22C55E', '#78350F', 'Erupts giant ironwood thorns straight beneath the opponent.'),
    mv('2', 'su-hanami-cursed-buds', 'Parasitic Bud Storm', 'volley', 50, 4.5, 480, '#4ADE80', '#F472B6', 'Fires homing cursed buds that sap energy on contact.'),
    mv('3', 'su-hanami-bloom-burst', 'Blossom Field Nova', 'supernova-burst', 56, 4.9, 340, '#F472B6', '#FEF08A', 'Unleashes intoxicating pollen waves followed by a flower blast.'),
    mv('4', 'su-hanami-solar-cannon', 'World-Tree Solar Beam', 'beam', 86, 8.4, 620, '#22C55E', '#F472B6', 'Redirects absorbed life energy into a towering sky beam.', { unblockable: true }),
  ],
  ryu: [
    mv('1', 'su-ryu-pompadour-shot', 'Quick-Fire Granite', 'repel-blast', 52, 4.0, 480, '#0EA5E9', '#FEF08A', 'Snaps out a blazing high-output plasma blast from the crown.'),
    mv('2', 'su-ryu-sweet-upper', 'Dessert Uppercut', 'uppercut-surge', 54, 4.4, 240, '#F97316', '#38BDF8', 'Rockets the enemy skyward with a heavy boxing uppercut.'),
    mv('3', 'su-ryu-output-barrage', 'Tracking Plasma Volley', 'volley', 56, 4.6, 540, '#38BDF8', '#FFFFFF', 'Curves sweeping ribbons of cursed energy across the arena.'),
    mv('4', 'su-ryu-granite-nova', 'Overclocked Granite Nova', 'hold-beam', 94, 8.4, 800, '#F97316', '#FEF08A', 'Ryu’s widest, loudest, highest-output beam explosion in history.', { holdable: true, unblockable: true }),
  ],
  meimei: [
    mv('1', 'su-meimei-axe-whirl', 'Royal Axe Cyclone', 'radial-slashes', 54, 4.6, 280, '#94A3B8', '#FBBF24', 'Spins her massive battle axe in a razor-edged tornado.'),
    mv('2', 'su-meimei-crow-flock', 'Binding-Vow Flock', 'target-swarm', 52, 4.6, 500, '#18181B', '#A855F7', 'Orders a murder of cursed crows to dive-bomb relentlessly.'),
    mv('3', 'su-meimei-golden-cleave', 'Cash-Out Overhead', 'cleave-grab', 56, 4.8, 260, '#FBBF24', '#FFFFFF', 'Hooks and slams the axe straight through the opponent’s guard.'),
    mv('4', 'su-meimei-crown-bird', 'Crowned Black Bird', 'meteor-drop', 88, 8.2, 620, '#18181B', '#A855F7', 'Slams a fatal crowned suicide crow down from the clouds.', { unblockable: true }),
  ],
  haruta: [
    mv('1', 'su-haruta-lucky-toss', 'Boomerang Hand-Sword', 'slash-wave', 46, 4.0, 420, '#E879F9', '#FFFFFF', 'Flings his creeping hand-sword in a twisting curve.'),
    mv('2', 'su-haruta-miracle-dodge', 'Miracle Counter', 'counter', 54, 4.6, 230, '#C084FC', '#FDE047', 'Survives a fatal blow by pure luck and backstabs hard.'),
    mv('3', 'su-haruta-blind-flurry', 'Lucky Blindside', 'blitz-tackle', 52, 4.4, 340, '#FDE047', '#E879F9', 'Slips under the enemy guard with cheeky blade flurries.'),
    mv('4', 'su-haruta-sixfold-slash', 'Sixfold Miracle Storm', 'radial-slashes', 80, 7.6, 360, '#C084FC', '#FDE047', 'Triggers all six stored miracles in a sparkling blade tempest.', { unblockable: true }),
  ],
  charles: [
    mv('1', 'su-charles-ink-stab', 'G-Warstaff Thrust', 'slash-wave', 48, 4.2, 360, '#F97316', '#09090B', 'Draws a burning black ink streak straight through the foe.'),
    mv('2', 'su-charles-foresight-parry', 'Two-Second Counter', 'counter', 56, 4.6, 250, '#F97316', '#FFFFFF', 'Reads the next manga panel and punishes instantly.'),
    mv('3', 'su-charles-panel-trap', 'Final Draft Lock', 'speech-freeze', 46, 4.8, 380, '#09090B', '#F97316', 'Pins the opponent inside a jagged speed-line frame.'),
    mv('4', 'su-charles-termination', 'Future Termination', 'world-slash', 84, 8.0, 560, '#F97316', '#FFFFFF', 'Tears the page in half ending the chapter on the spot.', { unblockable: true }),
  ],
  locust: [
    mv('1', 'su-locust-four-hook', 'Clever Quad-Hook', 'combo-rush', 50, 4.2, 260, '#4ADE80', '#14532D', 'Four muscular insect arms land a blistering boxing combo.'),
    mv('2', 'su-locust-venom-spit', 'Virulent Plague Volley', 'volley', 48, 4.4, 420, '#84CC16', '#A3E635', 'Sprays stinging cursed poison shards from above.'),
    mv('3', 'su-locust-vault-kick', 'Locust Sky Drop', 'dive-kick', 54, 4.5, 340, '#22C55E', '#DCFCE7', 'Buzzes skyward before plummeting with a crushing knee drop.'),
    mv('4', 'su-locust-apex-swarm', 'Apex Venom Rush', 'rapid-rush', 82, 7.8, 320, '#84CC16', '#A3E635', 'Mauls the foe in a relentless four-arm venomous maelstrom.', { unblockable: true }),
  ],
  toji: [
    mv('1', 'su-toji-spear-breaker', 'Inverted Spear Sever', 'slash-wave', 54, 4.2, 340, '#A855F7', '#F8FAFC', 'Slices through every cursed barrier with the Inverted Spear.'),
    mv('2', 'su-toji-cloud-shatter', 'Playful Cloud Smash', 'ground-slam', 58, 4.6, 300, '#EF4444', '#A855F7', 'Whips the three-section staff into a crater-making smash.'),
    mv('3', 'su-toji-zero-ce-blitz', 'Zero-CE Blitz', 'blitz-tackle', 56, 4.4, 420, '#10B981', '#0F172A', 'Vanishes from cursed senses and slams straight through the chest.'),
    mv('4', 'su-toji-three-tool', 'Three-Tool Annihilation', 'radial-slashes', 92, 8.2, 400, '#10B981', '#A855F7', 'Chains Spear, Playful Cloud, and Split Soul Katana in one blur.', { unblockable: true }),
  ],
  uro: [
    mv('1', 'su-uro-curtain-pull', 'Sky Curtain Snatch', 'target-pull', 48, 4.4, 420, '#38BDF8', '#E0F2FE', 'Twists the atmosphere to yank the target off balance.'),
    mv('2', 'su-uro-thin-ice', 'Thin Ice Breaker', 'divergent-hit', 58, 4.6, 280, '#7DD3FC', '#FFFFFF', 'Shakes the surface of the sky shattering the enemy’s guard.'),
    mv('3', 'su-uro-sky-bend', 'Deflecting Veil', 'counter', 52, 4.8, 250, '#E0F2FE', '#38BDF8', 'Wraps the incoming hit inside a sky fold and returns it.'),
    mv('4', 'su-uro-sky-apocalypse', 'Heavenly Sky Shatter', 'sky-break', 86, 8.2, 560, '#7DD3FC', '#FFFFFF', 'Shatters the sky like stained glass straight onto the target.', { unblockable: true }),
  ],
  kuro: [
    mv('1', 'su-kuro-festering-cut', 'Festering Life Cleave', 'slash-wave', 52, 4.4, 340, '#A3E635', '#18181B', 'Swings the cursed blade bursting carnivorous larva on impact.'),
    mv('2', 'su-kuro-roach-bite', 'Voracious Swarm Bite', 'swarm-bite', 54, 4.5, 420, '#84CC16', '#EF4444', 'Orders thousands of armored insects to devour the foe.'),
    mv('3', 'su-kuro-black-flood', 'Chitin Tidal Wave', 'blitz-tackle', 52, 4.6, 380, '#18181B', '#A3E635', 'Surfs a roaring black wave of cursed bugs straight forward.'),
    mv('4', 'su-kuro-swarm-flood', 'Festering Swarm Flood', 'meteor-drop', 86, 8.2, 540, '#84CC16', '#EF4444', 'Drowns the whole plaza beneath an apocalyptic swarm crash.', { unblockable: true }),
  ],
  inumaki: [
    mv('1', 'su-inumaki-stop', 'Cursed Word: FREEZE', 'speech-freeze', 46, 4.2, 440, '#A855F7', '#E9D5FF', 'Locks the target solid with resonant cursed speech.'),
    mv('2', 'su-inumaki-plummet', 'Cursed Word: PLUMMET', 'ground-slam', 56, 4.6, 420, '#9333EA', '#FFFFFF', 'Commands gravity itself to crush the foe into concrete.'),
    mv('3', 'su-inumaki-blast-away', 'Cursed Word: BLAST!', 'repel-blast', 58, 4.6, 520, '#C084FC', '#FFFFFF', 'Unleashes an echoing sonic wave that launches enemies through walls.'),
    mv('4', 'su-inumaki-obliterate', '"...OBLITERATE!"', 'sky-break', 92, 8.8, 660, '#A855F7', '#FFFFFF', 'Shouts a throat-shattering kanji decree that obliterates the arena.', { unblockable: true }),
  ],
  jogo: [
    mv('1', 'su-jogo-ember-swarm', 'Ember Insect Cluster', 'target-swarm', 52, 4.4, 460, '#F97316', '#FEF08A', 'Launches screaming fiery insects that detonate on touch.'),
    mv('2', 'su-jogo-volcano-palm', 'Caldera Fire Pillar', 'beam', 60, 4.6, 580, '#EA580C', '#FFFFFF', 'Fires a scorching magma jet straight out of Jogo’s palms.'),
    mv('3', 'su-jogo-magma-wave', 'Lava Flood Burst', 'supernova-burst', 56, 4.8, 360, '#DC2626', '#FACC15', 'Turns the ground beneath Shibuya into bubbling volcanic ash.'),
    mv('4', 'su-jogo-twin-meteor', 'Twin Maximum Meteor', 'meteor-drop', 94, 8.6, 680, '#EA580C', '#FEF08A', 'Pulls blazing volcanic asteroids out of the sky to level the map.', { unblockable: true }),
  ],
  kenjaku: [
    mv('1', 'su-kenjaku-gravity-crush', 'Antigravity Reversal', 'ground-slam', 56, 4.6, 360, '#9333EA', '#09090B', 'Slams heavy inverted gravity across everything nearby.'),
    mv('2', 'su-kenjaku-curse-rain', 'Million-Curse Barrage', 'target-swarm', 54, 4.6, 480, '#7C3AED', '#F59E0B', 'Unleashes grade-1 cursed spirits from every shadow.'),
    mv('3', 'su-kenjaku-mini-uzumaki', 'Mini-Uzumaki Shot', 'repel-blast', 58, 4.4, 480, '#F59E0B', '#9333EA', 'Condenses a spiral cannon straight into a point-blank finisher.'),
    mv('4', 'su-kenjaku-grand-uzumaki', 'Grand Maximum Uzumaki', 'hold-beam', 94, 8.6, 780, '#9333EA', '#F59E0B', 'Compresses ten million spirits into a blinding spiral beam.', { holdable: true, unblockable: true }),
  ],
  kashimo: [
    mv('1', 'su-kashimo-nyoi-arc', 'Nyoi Plasma Sweep', 'slash-wave', 54, 4.2, 380, '#22D3EE', '#C084FC', 'Sweeps the electrified staff ripping crackling plasma arcs.'),
    mv('2', 'su-kashimo-amber-rush', 'Electromagnetic Blitz', 'blitz-tackle', 56, 4.3, 420, '#38BDF8', '#FFFFFF', 'Surges as pure lightning through the enemy guard.'),
    mv('3', 'su-kashimo-sonic-scream', 'Vaporizing Roar', 'beam', 60, 4.8, 600, '#22D3EE', '#FFFFFF', 'Fires a focused electromagnetic blast from Mythical Beast Amber.'),
    mv('4', 'su-kashimo-judgment-bolt', 'Judgment Discharge', 'sky-break', 92, 8.4, 680, '#22D3EE', '#FFFFFF', 'Drops an unavoidable sky-splitting god-of-lightning bolt.', { unblockable: true }),
  ],
  nobara: [
    mv('1', 'su-nobara-nail-barrage', 'Crimson Nail Hail', 'volley', 50, 4.2, 480, '#FB7185', '#FDE047', 'Hammers a blazing spray of floating cursed nails forward.'),
    mv('2', 'su-nobara-hairpin-nova', 'Super Hairpin Snap', 'supernova-burst', 56, 4.5, 360, '#F43F5E', '#FFFFFF', 'Snaps fingers to detonate every planted nail simultaneously.'),
    mv('3', 'su-nobara-doll-strike', 'Straw-Doll Hammer', 'divergent-hit', 54, 4.5, 280, '#D97706', '#FB7185', 'Drives a heavy Resonance spike straight through the foe’s soul.'),
    mv('4', 'su-nobara-grand-resonance', 'Grand Heartpierce', 'sky-break', 86, 8.0, 620, '#F43F5E', '#FDE047', 'Calls down a towering nail pillar crashing straight through the soul.', { unblockable: true }),
  ],
  maki: [
    mv('1', 'su-maki-air-step', 'Air-Step Ambush', 'blitz-tackle', 54, 4.2, 400, '#10B981', '#FFFFFF', 'Kicks off the air itself to cleave right past defense.'),
    mv('2', 'su-maki-split-soul-arc', 'Split Soul Rend', 'slash-wave', 58, 4.4, 380, '#22C55E', '#064E3B', 'Cuts the hardness of both body and soul cleanly in two.'),
    mv('3', 'su-maki-dragon-drive', 'Dragon-Bone Overdrive', 'combo-rush', 56, 4.6, 300, '#10B981', '#FDE047', 'Unleashes kinetic-charged katana slashes faster thanMach 3.'),
    mv('4', 'su-maki-severance', 'Dragon-Bone Severance', 'world-slash', 92, 8.2, 580, '#22C55E', '#FFFFFF', 'An unstoppable heavenly-restricted blade arc that shatters all guard.', { unblockable: true }),
  ],
  dagon: [
    mv('1', 'su-dagon-tide-surge', 'Ocean Wall Repel', 'repel-blast', 50, 4.4, 440, '#06B6D4', '#E0F2FE', 'Launches a crushing wall of pressurized seawater.'),
    mv('2', 'su-dagon-death-swarm', 'Shikigami Frenzy', 'swarm-bite', 56, 4.6, 480, '#0891B2', '#FFFFFF', 'Commands a giant piranha shark swarm to chew through targets.'),
    mv('3', 'su-dagon-whirlpool', 'Riptide Vortex', 'target-pull', 50, 4.6, 440, '#06B6D4', '#0C4A6E', 'Pulls every enemy right into the eye of the maelstrom.'),
    mv('4', 'su-dagon-leviathan-flood', 'Abyssal Leviathan Flood', 'beam', 88, 8.4, 740, '#06B6D4', '#E0F2FE', 'Blasts an overwhelming ocean cannon packed with giant shikigami.', { unblockable: true }),
  ],
  uraume: [
    mv('1', 'su-uraume-frost-breath', 'Supercooled Frost Calm', 'speech-freeze', 48, 4.3, 440, '#7DD3FC', '#FFFFFF', 'Flash-freezes enemies solid in glittering pale-blue ice.'),
    mv('2', 'su-uraume-icefall-spear', 'Glacial Spear Rain', 'volley', 54, 4.5, 520, '#38BDF8', '#E0F2FE', 'Drops razor icicles straight down from overhead clouds.'),
    mv('3', 'su-uraume-shatter-palm', 'Icefall Smash', 'ground-slam', 58, 4.7, 340, '#BAE6FD', '#0284C7', 'Shatters frozen terrain into blinding crystalline shrapnel.'),
    mv('4', 'su-uraume-ice-age', 'Absolute Zero: Ice Age', 'supernova-burst', 90, 8.4, 560, '#38BDF8', '#FFFFFF', 'Encases the entire plaza in a towering subzero glacier explosion.', { unblockable: true }),
  ],
  takaba: [
    mv('1', 'su-takaba-truck-gag', 'Comedian Truck-Kun!', 'blitz-tackle', 54, 4.2, 440, '#FACC15', '#EC4899', 'Slams an absurd cartoon delivery van out of nowhere!'),
    mv('2', 'su-takaba-banana-spin', 'Slapstick Cyclone', 'radial-slashes', 50, 4.2, 300, '#EC4899', '#FACC15', 'Spins wildly knocking everyone flying with pie-in-the-face chaos.'),
    mv('3', 'su-takaba-spotlight', 'Stage Spotlight Drop', 'sky-break', 54, 4.5, 480, '#FDE047', '#FFFFFF', 'Blinds the target beneath an exploding yellow comedy spotlight.'),
    mv('4', 'su-takaba-encore-meteor', '100-Ton Golden Encore', 'meteor-drop', 88, 8.0, 620, '#FACC15', '#EF4444', 'Drops a colossal cartoon 100-ton anvil straight from outer space!', { unblockable: true }),
  ],
  yuki: [
    mv('1', 'su-yuki-garuda-whip', 'Garuda Mass Whip', 'slash-wave', 54, 4.3, 420, '#EC4899', '#F59E0B', 'Swings Garuda infused with colossal virtual mass like a wrecking ball.'),
    mv('2', 'su-yuki-star-kick', 'Star Rage Punt', 'direction-kick', 60, 4.6, 360, '#F59E0B', '#EC4899', 'Kicks Garuda straight through the target with planet-cracking force.'),
    mv('3', 'su-yuki-mass-upper', 'Gravity Fist Rise', 'uppercut-surge', 56, 4.5, 260, '#EC4899', '#FFFFFF', 'Drives a hyper-dense virtual-mass uppercut straight upward.'),
    mv('4', 'su-yuki-singularity', 'Event Horizon Crush', 'supernova-burst', 92, 8.4, 480, '#EC4899', '#F59E0B', 'Crushes the entire plaza in surging virtual gravity (hold H for Black Hole!).', { unblockable: true }),
  ],
  geto: [
    mv('1', 'su-geto-playful-sweep', 'Playful Cloud Combo', 'combo-rush', 54, 4.4, 300, '#7C3AED', '#FBBF24', 'Whips the special-grade three-section staff in a brutal flurry.'),
    mv('2', 'su-geto-dragon-curse', 'Rainbow Dragon Dive', 'target-swarm', 56, 4.6, 480, '#9333EA', '#E9D5FF', 'Summons towering cursed spirits swarming out of dark vortices.'),
    mv('3', 'su-geto-centipede-wave', 'Swarming Tide', 'volley', 52, 4.5, 500, '#6D28D9', '#F59E0B', 'Floods the lane with relentless low-grade spirit projectiles.'),
    mv('4', 'su-geto-all-out-uzumaki', 'All-Out Uzumaki', 'hold-beam', 92, 8.4, 780, '#7C3AED', '#F59E0B', 'Unleashes four thousand compressed spirits in a golden-violet beam.', { holdable: true, unblockable: true }),
  ],
  yorozu: [
    mv('1', 'su-yorozu-liquid-spears', 'Liquid Metal Barrage', 'volley', 52, 4.3, 500, '#C084FC', '#E2E8F0', 'Fires a gleaming storm of self-sculpting chrome javelins.'),
    mv('2', 'su-yorozu-insect-blitz', 'Insect Armor Sonic Dive', 'blitz-tackle', 58, 4.5, 420, '#9333EA', '#FFFFFF', 'Swoops in armored wings blazing for an explosive impact.'),
    mv('3', 'su-yorozu-chrome-cage', 'Mercury Spike Dome', 'radial-slashes', 54, 4.6, 320, '#E2E8F0', '#C084FC', 'Erupts sweeping razor sheets of liquid metal in every direction.'),
    mv('4', 'su-yorozu-perfect-sphere', 'True Sphere: Zero Pressure', 'repel-blast', 94, 8.6, 660, '#C084FC', '#FFFFFF', 'Launches a mathematically flawless sphere of infinite erasure.', { unblockable: true }),
  ],
  kusakabe: [
    mv('1', 'su-kusakabe-evening-moon', 'Evening Moon Draw', 'slash-wave', 54, 4.0, 380, '#38BDF8', '#FBBF24', 'Snaps an automatic iaido counter-slash faster than thought.'),
    mv('2', 'su-kusakabe-hazy-moon', 'Hazy Moon Blade', 'counter', 58, 4.6, 260, '#E2E8F0', '#38BDF8', 'Extends a shimmering cursed-energy blade instantly on parry.'),
    mv('3', 'su-kusakabe-sd-expand', 'Simple Domain Intercept', 'radial-slashes', 56, 4.5, 360, '#38BDF8', '#FFFFFF', 'Expands Simple Domain to auto-slash every nearby enemy.'),
    mv('4', 'su-kusakabe-hundred-slashes', 'Absolute Hundred Slashes', 'rapid-rush', 90, 8.2, 400, '#38BDF8', '#FBBF24', 'Blankets the Simple Domain zone in a blinding hundred-cut storm.', { unblockable: true }),
  ],
  meguna: [
    mv('1', 'su-meguna-world-slash', 'World Cutting Slash: Absolute', 'world-slash', 78, 4.6, 980, '#F43F5E', '#FFFFFF', 'Bisects the entire stage in an unblockable void cleave.', { unblockable: true }),
    mv('2', 'su-meguna-nue-storm', 'Chimera Beast Agito Storm', 'target-swarm', 68, 4.4, 820, '#FACC15', '#A855F7', 'Summons Agito & Nue lightning bolts straight onto the rival.', { unblockable: true }),
    mv('3', 'su-meguna-mahoraga-cleave', 'Mahoraga Adaptation Rend', 'radial-slashes', 66, 4.8, 420, '#A855F7', '#EF4444', 'Adapted slash storm shattering every defense around Meguna.', { unblockable: true }),
    mv('4', 'su-meguna-shadow-fuga', 'Open: Ten Shadows Furnace', 'fuga-arrow', 112, 8.0, 960, '#F97316', '#A855F7', 'Detonates the entire Chimera Shrine with a mythic shadow arrow!', { unblockable: true }),
  ],
  heian_sukuna: [
    mv('1', 'su-heian-world-bisect', 'World Cutting Slash: Calamity Apex', 'world-slash', 105, 4.2, 1100, '#FACC15', '#DC2626', 'Supreme triple-bisect World Cutting Slash tearing reality apart. Chant 1-3-2-1-R for 360 DMG!', { unblockable: true }),
    mv('2', 'su-heian-kamutoke-wrath', 'Kamutoke: Heavenfall Storm', 'target-swarm', 74, 4.2, 860, '#F59E0B', '#DC2626', 'Rains down blinding golden Heian lightning straight onto the rival.', { unblockable: true }),
    mv('3', 'su-heian-cleave-tempest', 'Four-Arm Cleave Tempest', 'radial-slashes', 72, 4.6, 480, '#B91C1C', '#FDE047', 'Encircles the King of Curses in an unstoppable crimson slash hurricane.', { unblockable: true }),
    mv('4', 'su-heian-apocalyptic-fuga', 'Open: Apocalyptic Furnace', 'fuga-arrow', 125, 7.8, 1020, '#F97316', '#FACC15', 'Incinerates the entire Malevolent Shrine in a golden solar detonation!', { unblockable: true }),
  ],
  admin: [
    mv('1', 'su-admin-delete', 'SYSTEM DELETE', 'world-slash', 155, 2.8, 1200, '#FACC15', '#FFFFFF', 'Erases everything on the horizontal axis in radiant gold.', { unblockable: true }),
    mv('2', 'su-admin-ban-rain', 'Global Ban Storm', 'target-swarm', 140, 2.8, 1100, '#EF4444', '#FACC15', 'Rains unblockable golden bolts straight onto the challenger.', { unblockable: true }),
    mv('3', 'su-admin-override', 'Root Authority Ring', 'radial-slashes', 135, 3.0, 620, '#FDE047', '#F43F5E', 'Shatters every attack nearby inside the Creator Crown.', { unblockable: true }),
    mv('4', 'su-admin-shutdown', 'SERVER SHUTDOWN NOVA', 'fuga-arrow', 220, 4.2, 1200, '#FACC15', '#EF4444', 'Drops an unblockable golden nuke that ends the round!', { unblockable: true }),
  ],
  ...CROSSOVER_SUPER_MOVES,
};
