import { AIDifficulty, CharacterId } from './types';

export type StoryArcId =
  | 'fearsome-womb'
  | 'jjk-0'
  | 'hidden-inventory'
  | 'shibuya'
  | 'culling-game'
  | 'shinjuku';

export interface StoryLine {
  speaker: string;
  charId?: CharacterId;
  side: 'left' | 'right' | 'narrator';
  text: string;
  moodColor?: string;
}

export interface StoryChoice {
  id: string;
  label: string;
  responseSpeaker: string;
  responseCharId?: CharacterId;
  responseLine: string;
  bonusCoins: number;
  buffLabel: string;
}

export interface StoryChapter {
  id: string;
  number: number;
  arcId: StoryArcId;
  arcTitle: string;
  title: string;
  subtitle: string;
  location: string;
  accent: string;
  playerChar: CharacterId;
  opponentChar: CharacterId;
  difficulty: AIDifficulty;
  rewardCoins: number;
  scenes: StoryLine[];
  choicePrompt: string;
  choices: [StoryChoice, StoryChoice];
}

export const STORY_ARCS: Array<{ id: StoryArcId; title: string; badge: string; accent: string }> = [
  { id: 'fearsome-womb', title: 'Season 1 · Rise', badge: 'CH 1–3', accent: '#f43f5e' },
  { id: 'jjk-0', title: 'JJK 0 · Prequel', badge: 'CH 4', accent: '#ec4899' },
  { id: 'hidden-inventory', title: 'Hidden Inventory', badge: 'CH 5', accent: '#38bdf8' },
  { id: 'shibuya', title: 'Shibuya Incident', badge: 'CH 6–9', accent: '#dc2626' },
  { id: 'culling-game', title: 'Culling Game', badge: 'CH 10–12', accent: '#a855f7' },
  { id: 'shinjuku', title: 'Shinjuku Finale', badge: 'CH 13–14', accent: '#facc15' },
];

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'ch-1-finger',
    number: 1,
    arcId: 'fearsome-womb',
    arcTitle: 'Season 1 · Fearsome Womb',
    title: 'Swallow the Finger',
    subtitle: 'Yuji awakens inside a cursed detention nightmare.',
    location: 'Sugisawa High Rooftop',
    accent: '#f43f5e',
    playerChar: 'yuji',
    opponentChar: 'sukuna',
    difficulty: 'casual',
    rewardCoins: 220,
    scenes: [
      {
        side: 'narrator',
        speaker: 'NARRATOR',
        text: 'One cursed object. One split-second decision. The King of Curses wakes up for the first time in a thousand years.',
      },
      {
        side: 'right',
        speaker: 'RYOMEN SUKUNA',
        charId: 'sukuna',
        text: 'A brat who can cage me? Amusing. Let us see how long you stay standing before I take this body.',
        moodColor: '#ef4444',
      },
      {
        side: 'left',
        speaker: 'YUJI ITADORI',
        charId: 'yuji',
        text: 'My grandpa told me to help people. I’m not handing this body over—not to you!',
        moodColor: '#f43f5e',
      },
    ],
    choicePrompt: 'How does Yuji answer Sukuna inside the innate domain?',
    choices: [
      {
        id: 'rush',
        label: 'Charge straight in with Divergent Fist',
        responseSpeaker: 'YUJI ITADORI',
        responseCharId: 'yuji',
        responseLine: 'No hesitation. First punch lands before you finish laughing!',
        bonusCoins: 60,
        buffLabel: '+60 Bonus Coins',
      },
      {
        id: 'promise',
        label: 'Swear an unbreakable vow to protect everyone',
        responseSpeaker: 'SATORU GOJO',
        responseCharId: 'gojo',
        responseLine: 'Now that’s the spirit, kid! Keep that iron will locked in.',
        bonusCoins: 80,
        buffLabel: '+80 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-2-todo',
    number: 2,
    arcId: 'fearsome-womb',
    arcTitle: 'Season 1 · Kyoto Goodwill',
    title: 'My Best Friend',
    subtitle: 'Boogie Woogie pushes Yuji to touch the spark of Black Flash.',
    location: 'Jujutsu High Forest',
    accent: '#f59e0b',
    playerChar: 'yuji',
    opponentChar: 'todo',
    difficulty: 'casual',
    rewardCoins: 240,
    scenes: [
      {
        side: 'right',
        speaker: 'AOI TODO',
        charId: 'todo',
        text: 'Before we trade fists, answer me honestly, Itadori! What kind of woman is your type?!',
        moodColor: '#f59e0b',
      },
      {
        side: 'left',
        speaker: 'YUJI ITADORI',
        charId: 'yuji',
        text: 'Uh… tall, with a great vibe, like Jennifer Lawrence?',
        moodColor: '#f43f5e',
      },
      {
        side: 'right',
        speaker: 'AOI TODO',
        charId: 'todo',
        text: 'MY BEST FRIEND! Now show me if your cursed energy keeps up with your taste!',
        moodColor: '#facc15',
      },
    ],
    choicePrompt: 'Time your cursed energy flow:',
    choices: [
      {
        id: 'blackflash',
        label: 'Lock focus for the 0.000001s Black Flash spark',
        responseSpeaker: 'AOI TODO',
        responseCharId: 'todo',
        responseLine: 'Black sparks! You’re finally stepping into the realm of true sorcerers!',
        bonusCoins: 75,
        buffLabel: '+75 Bonus Coins',
      },
      {
        id: 'clap',
        label: 'Read Todo’s clap and counter-strike',
        responseSpeaker: 'YUJI ITADORI',
        responseCharId: 'yuji',
        responseLine: 'Got the rhythm—left, right, swap, BAM!',
        bonusCoins: 65,
        buffLabel: '+65 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-3-mahito-s1',
    number: 3,
    arcId: 'fearsome-womb',
    arcTitle: 'Season 1 · Vs Mahito',
    title: 'Soul’s Edge',
    subtitle: 'Megumi & the squad face the warped curse born of humanity.',
    location: 'Underground Sewers',
    accent: '#818cf8',
    playerChar: 'megumi',
    opponentChar: 'mahito',
    difficulty: 'sorcerer',
    rewardCoins: 260,
    scenes: [
      {
        side: 'right',
        speaker: 'MAHITO',
        charId: 'mahito',
        text: 'Humans fear each other most. That makes shaping souls so wonderfully easy!',
        moodColor: '#a855f7',
      },
      {
        side: 'left',
        speaker: 'MEGUMI FUSHIGURO',
        charId: 'megumi',
        text: 'Save the speech. I’m done holding back—let’s see you survive Ten Shadows!',
        moodColor: '#38bdf8',
      },
    ],
    choicePrompt: 'Pick Megumi’s opening Ten Shadows call:',
    choices: [
      {
        id: 'nue',
        label: 'Summon Nue from above for lightning pressure',
        responseSpeaker: 'MEGUMI FUSHIGURO',
        responseCharId: 'megumi',
        responseLine: 'Nue—pin him down with thunder!',
        bonusCoins: 70,
        buffLabel: '+70 Bonus Coins',
      },
      {
        id: 'domain',
        label: 'Push past your limits toward Chimera Shadow Garden',
        responseSpeaker: 'NARRATOR',
        responseLine: 'Black liquid shadows flood the floor. For the first time, Megumi envisions an incomplete Domain!',
        bonusCoins: 90,
        buffLabel: '+90 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-4-jjk0',
    number: 4,
    arcId: 'jjk-0',
    arcTitle: 'Jujutsu Kaisen 0',
    title: 'Pure Love Beam',
    subtitle: 'Yuta stands between Suguru Geto and everyone he loves.',
    location: 'Tokyo Jujutsu High Courtyard',
    accent: '#ec4899',
    playerChar: 'yuta',
    opponentChar: 'geto',
    difficulty: 'sorcerer',
    rewardCoins: 300,
    scenes: [
      {
        side: 'right',
        speaker: 'SUGURU GETO',
        charId: 'geto',
        text: 'Hand over the Queen of Curses, Yuta. Together we can erase every non-sorcerer.',
        moodColor: '#6366f1',
      },
      {
        side: 'left',
        speaker: 'YUTA OKKOTSU',
        charId: 'yuta',
        text: 'You hurt my friends. I won’t forgive you—come, Rika. Let’s give him everything!',
        moodColor: '#ec4899',
      },
    ],
    choicePrompt: 'How do you unleash Rika’s full power?',
    choices: [
      {
        id: 'vow',
        label: 'Remove the limiter with a Pure Love binding vow',
        responseSpeaker: 'YUTA OKKOTSU',
        responseCharId: 'yuta',
        responseLine: '“This is pure love!” — Rika’s beam eclipses Maximum: Uzumaki!',
        bonusCoins: 100,
        buffLabel: '+100 Bonus Coins',
      },
      {
        id: 'speech',
        label: 'Open with Cursed Speech: “DON’T MOVE!”',
        responseSpeaker: 'SUGURU GETO',
        responseCharId: 'geto',
        responseLine: 'Remarkable… you copied Inumaki’s technique in seconds.',
        bonusCoins: 85,
        buffLabel: '+85 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-5-hidden',
    number: 5,
    arcId: 'hidden-inventory',
    arcTitle: 'Hidden Inventory',
    title: 'The Honored One',
    subtitle: 'Young Gojo meets the Sorcerer Killer in a legendary rematch.',
    location: 'Star Plasma Grounds',
    accent: '#38bdf8',
    playerChar: 'gojo',
    opponentChar: 'toji',
    difficulty: 'sorcerer',
    rewardCoins: 320,
    scenes: [
      {
        side: 'right',
        speaker: 'TOJI FUSHIGURO',
        charId: 'toji',
        text: 'You’re still standing after taking the Inverted Spear? Fine. Round two, Golden Boy.',
        moodColor: '#a855f7',
      },
      {
        side: 'left',
        speaker: 'SATORU GOJO',
        charId: 'gojo',
        text: 'On the verge of death, I grasped the core of cursed energy. I’m not even mad anymore.',
        moodColor: '#38bdf8',
      },
      {
        side: 'left',
        speaker: 'SATORU GOJO',
        charId: 'gojo',
        text: 'Throughout Heaven and Earth, I alone am the Honored One.',
        moodColor: '#c084fc',
      },
    ],
    choicePrompt: 'Choose Gojo’s awakened opening technique:',
    choices: [
      {
        id: 'purple',
        label: 'Fuse Blue + Red into Hollow Technique: Purple',
        responseSpeaker: 'SATORU GOJO',
        responseCharId: 'gojo',
        responseLine: 'Take the amplified and the reversal—then smash together those two infinities.',
        bonusCoins: 110,
        buffLabel: '+110 Bonus Coins',
      },
      {
        id: 'red',
        label: 'Point-blank Reversal: Red shockwave',
        responseSpeaker: 'TOJI FUSHIGURO',
        responseCharId: 'toji',
        responseLine: 'Tch… fast as hell!',
        bonusCoins: 90,
        buffLabel: '+90 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-6-choso',
    number: 6,
    arcId: 'shibuya',
    arcTitle: 'Shibuya Incident',
    title: 'Blood & Rain',
    subtitle: 'Trapped inside Shibuya Station against Piercing Blood.',
    location: 'Shibuya Station B2',
    accent: '#dc2626',
    playerChar: 'yuji',
    opponentChar: 'choso',
    difficulty: 'special-grade',
    rewardCoins: 340,
    scenes: [
      {
        side: 'right',
        speaker: 'CHOSO',
        charId: 'choso',
        text: 'You ended my brothers. No matter how stubborn you are, Piercing Blood will put you down.',
        moodColor: '#dc2626',
      },
      {
        side: 'left',
        speaker: 'YUJI ITADORI',
        charId: 'yuji',
        text: 'I don’t have time to lose here—Gojo-sensei needs us!',
        moodColor: '#f43f5e',
      },
    ],
    choicePrompt: 'How do you counter Piercing Blood?',
    choices: [
      {
        id: 'sprinkler',
        label: 'Use the station sprinklers to disrupt his blood armor',
        responseSpeaker: 'YUJI ITADORI',
        responseCharId: 'yuji',
        responseLine: 'Water ruins his convergence—now close the gap!',
        bonusCoins: 95,
        buffLabel: '+95 Bonus Coins',
      },
      {
        id: 'dodge',
        label: 'Weave right inside the beam and trade hands',
        responseSpeaker: 'CHOSO',
        responseCharId: 'choso',
        responseLine: 'Even after taking that hit… his eyes never waver.',
        bonusCoins: 85,
        buffLabel: '+85 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-7-jogo',
    number: 7,
    arcId: 'shibuya',
    arcTitle: 'Shibuya Incident',
    title: 'Stand Proud',
    subtitle: 'Sukuna answers Jogo’s volcanic challenge in burning Shibuya.',
    location: 'Shibuya Crossing',
    accent: '#f97316',
    playerChar: 'sukuna',
    opponentChar: 'jogo',
    difficulty: 'special-grade',
    rewardCoins: 360,
    scenes: [
      {
        side: 'right',
        speaker: 'JOGO',
        charId: 'jogo',
        text: 'If I land even one single strike on you, Sukuna… you pledge to obey us!',
        moodColor: '#f97316',
      },
      {
        side: 'left',
        speaker: 'RYOMEN SUKUNA',
        charId: 'sukuna',
        text: 'A single blow? Entertaining. Try not to burn out before I get warm.',
        moodColor: '#ef4444',
      },
    ],
    choicePrompt: 'How should Sukuna answer Maximum: Meteor?',
    choices: [
      {
        id: 'fuga',
        label: '“Open.” Unleash Divine Flame: Fuga',
        responseSpeaker: 'RYOMEN SUKUNA',
        responseCharId: 'sukuna',
        responseLine: 'Stand proud, Jogo. You were strong.',
        bonusCoins: 110,
        buffLabel: '+110 Bonus Coins',
      },
      {
        id: 'shrine',
        label: 'Slice the meteor to pieces with Dismantle',
        responseSpeaker: 'JOGO',
        responseCharId: 'jogo',
        responseLine: 'What kind of monster is this King of Curses?!',
        bonusCoins: 95,
        buffLabel: '+95 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-8-mahoraga',
    number: 8,
    arcId: 'shibuya',
    arcTitle: 'Shibuya Incident',
    title: 'Adaptation Wheel',
    subtitle: 'Shibuya splits apart beneath Malevolent Shrine.',
    location: 'Shibuya Crater',
    accent: '#991b1b',
    playerChar: 'sukuna',
    opponentChar: 'megumi',
    difficulty: 'special-grade',
    rewardCoins: 380,
    scenes: [
      {
        side: 'narrator',
        speaker: 'NARRATOR',
        text: 'The eight-handled wheel turns. To defeat adaptation itself, only overwhelming annihilation works.',
      },
      {
        side: 'left',
        speaker: 'RYOMEN SUKUNA',
        charId: 'sukuna',
        text: 'You’ve shown me something truly magnificent, Megumi Fushiguro!',
        moodColor: '#dc2626',
      },
    ],
    choicePrompt: 'Before the wheel finishes turning:',
    choices: [
      {
        id: 'domain',
        label: 'Expand Malevolent Shrine at maximum radius',
        responseSpeaker: 'NARRATOR',
        responseLine: 'An open-barrier Domain tears through the heart of Shibuya!',
        bonusCoins: 115,
        buffLabel: '+115 Bonus Coins',
      },
      {
        id: 'cleave',
        label: 'Chain instant Cleave into Fuga finisher',
        responseSpeaker: 'RYOMEN SUKUNA',
        responseCharId: 'sukuna',
        responseLine: 'Before you adapt to slashing—turn to ash.',
        bonusCoins: 100,
        buffLabel: '+100 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-9-im-you',
    number: 9,
    arcId: 'shibuya',
    arcTitle: 'Shibuya Incident',
    title: 'I’m You',
    subtitle: 'The decisive clash in the falling snow of Shibuya.',
    location: 'Shibuya Ruins (Snow)',
    accent: '#e2e8f0',
    playerChar: 'yuji',
    opponentChar: 'mahito',
    difficulty: 'special-grade',
    rewardCoins: 420,
    scenes: [
      {
        side: 'right',
        speaker: 'MAHITO',
        charId: 'mahito',
        text: 'You’re just like me, Yuji! We don’t need a reason to break each other!',
        moodColor: '#a855f7',
      },
      {
        side: 'left',
        speaker: 'YUJI ITADORI',
        charId: 'yuji',
        text: 'I’m you. I wanted to reject you… now I’ll hunt you down every time you return.',
        moodColor: '#f43f5e',
      },
    ],
    choicePrompt: 'Deliver the final Shibuya blow:',
    choices: [
      {
        id: 'maxbf',
        label: 'Maximum Output Black Flash',
        responseSpeaker: 'NARRATOR',
        responseLine: 'Space warps in crimson and black lightning. Mahito’s armor shatters!',
        bonusCoins: 130,
        buffLabel: '+130 Bonus Coins',
      },
      {
        id: 'assist',
        label: 'Follow Todo’s fake-out clap straight into a combo',
        responseSpeaker: 'AOI TODO',
        responseCharId: 'todo',
        responseLine: 'The acclamation of the soul! Finish him, brother!',
        bonusCoins: 110,
        buffLabel: '+110 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-10-higuruma',
    number: 10,
    arcId: 'culling-game',
    arcTitle: 'The Culling Game',
    title: 'Deadly Sentencing',
    subtitle: 'Judge Man stands over Tokyo Colony No. 1.',
    location: 'Tokyo Colony Theater',
    accent: '#64748b',
    playerChar: 'yuji',
    opponentChar: 'higuruma',
    difficulty: 'special-grade',
    rewardCoins: 420,
    scenes: [
      {
        side: 'right',
        speaker: 'HIROMI HIGURUMA',
        charId: 'higuruma',
        text: 'Court is in session. Tell me why you shouldn’t be sentenced for Shibuya.',
        moodColor: '#94a3b8',
      },
      {
        side: 'left',
        speaker: 'YUJI ITADORI',
        charId: 'yuji',
        text: 'It wasn’t a lie… I’m guilty. Even if it wasn’t my hands, I didn’t stop it.',
        moodColor: '#f43f5e',
      },
    ],
    choicePrompt: 'What plea does Yuji enter?',
    choices: [
      {
        id: 'confess',
        label: 'Accept responsibility and keep pushing forward',
        responseSpeaker: 'HIROMI HIGURUMA',
        responseCharId: 'higuruma',
        responseLine: 'You refused to lie to save yourself… I respect that.',
        bonusCoins: 120,
        buffLabel: '+120 Bonus Coins',
      },
      {
        id: 'appeal',
        label: 'Demand a retrial and prove Sukuna was in control',
        responseSpeaker: 'HIROMI HIGURUMA',
        responseCharId: 'higuruma',
        responseLine: 'Bold defense. Then prove your resolve in combat!',
        bonusCoins: 105,
        buffLabel: '+105 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-11-hakari',
    number: 11,
    arcId: 'culling-game',
    arcTitle: 'The Culling Game',
    title: 'Turn Up the Volume',
    subtitle: '4 minutes and 11 seconds of immortality vs lightning.',
    location: 'Tokyo Colony No. 2 Port',
    accent: '#10b981',
    playerChar: 'hakari',
    opponentChar: 'kashimo',
    difficulty: 'special-grade',
    rewardCoins: 450,
    scenes: [
      {
        side: 'right',
        speaker: 'HAJIME KASHIMO',
        charId: 'kashimo',
        text: 'An immortal gambler? Good. That means I don’t have to hold back my lightning!',
        moodColor: '#22d3ee',
      },
      {
        side: 'left',
        speaker: 'KINJI HAKARI',
        charId: 'hakari',
        text: 'Turn up the volume—because this is a funeral for the living!',
        moodColor: '#10b981',
      },
    ],
    choicePrompt: 'Call Hakari’s gamble:',
    choices: [
      {
        id: 'jackpot',
        label: 'Spin straight for Jackpot fever music',
        responseSpeaker: 'KINJI HAKARI',
        responseCharId: 'hakari',
        responseLine: '7-7-7! Infinite cursed energy overflowing!',
        bonusCoins: 135,
        buffLabel: '+135 Bonus Coins',
      },
      {
        id: 'doors',
        label: 'Trap Kashimo with Shutter Doors first',
        responseSpeaker: 'HAJIME KASHIMO',
        responseCharId: 'kashimo',
        responseLine: 'Cute trick. Let’s see how long those doors last!',
        bonusCoins: 115,
        buffLabel: '+115 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-12-yuki',
    number: 12,
    arcId: 'culling-game',
    arcTitle: 'The Culling Game',
    title: 'Mass & Gravity',
    subtitle: 'Yuki Tsukumo guards Master Tengen against Kenjaku.',
    location: 'Tombs of the Star',
    accent: '#c084fc',
    playerChar: 'yuki',
    opponentChar: 'kenjaku',
    difficulty: 'extreme',
    rewardCoins: 480,
    scenes: [
      {
        side: 'right',
        speaker: 'KENJAKU',
        charId: 'kenjaku',
        text: 'Special Grade Yuki Tsukumo… an unknown technique makes this battle truly exciting.',
        moodColor: '#7c3aed',
      },
      {
        side: 'left',
        speaker: 'YUKI TSUKUMO',
        charId: 'yuki',
        text: 'It’s simple—mass! Garuda and I hit way harder than you can calculate.',
        moodColor: '#ec4899',
      },
    ],
    choicePrompt: 'Select Yuki’s Star Rage opening:',
    choices: [
      {
        id: 'garuda',
        label: 'Launch Garuda like a meteoric soccer ball',
        responseSpeaker: 'YUKI TSUKUMO',
        responseCharId: 'yuki',
        responseLine: 'Virtual mass locked in—catch this!',
        bonusCoins: 140,
        buffLabel: '+140 Bonus Coins',
      },
      {
        id: 'blackhole',
        label: 'Push virtual mass toward singularity',
        responseSpeaker: 'NARRATOR',
        responseLine: 'Gravity itself bends around the Tomb of the Star!',
        bonusCoins: 150,
        buffLabel: '+150 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-13-shinjuku-gojo',
    number: 13,
    arcId: 'shinjuku',
    arcTitle: 'Shinjuku Showdown',
    title: '200% Hollow Purple',
    subtitle: 'The battle of the strongest erupts across Shinjuku.',
    location: 'Shinjuku Skyline',
    accent: '#38bdf8',
    playerChar: 'gojo',
    opponentChar: 'meguna',
    difficulty: 'extreme',
    rewardCoins: 550,
    scenes: [
      {
        side: 'left',
        speaker: 'SATORU GOJO',
        charId: 'gojo',
        text: 'You’re the challenger here, Sukuna. Let’s remind everyone who stands at the peak.',
        moodColor: '#38bdf8',
      },
      {
        side: 'right',
        speaker: 'MEGUNA',
        charId: 'meguna',
        text: 'You were only called the strongest because I wasn’t around.',
        moodColor: '#a855f7',
      },
    ],
    choicePrompt: 'Open the decisive Domain clash:',
    choices: [
      {
        id: 'basketball',
        label: 'Shrink Unlimited Void to outlast Malevolent Shrine',
        responseSpeaker: 'SATORU GOJO',
        responseCharId: 'gojo',
        responseLine: 'One second of Unlimited Void is all it takes!',
        bonusCoins: 160,
        buffLabel: '+160 Bonus Coins',
      },
      {
        id: 'unlimited-purple',
        label: 'Detonate an omnidirectional Hollow Purple',
        responseSpeaker: 'NARRATOR',
        responseLine: 'Shinjuku vanishes beneath blinding violet light!',
        bonusCoins: 175,
        buffLabel: '+175 Bonus Coins',
      },
    ],
  },
  {
    id: 'ch-14-finale',
    number: 14,
    arcId: 'shinjuku',
    arcTitle: 'Shinjuku Finale',
    title: 'Break the Cycle',
    subtitle: 'Yuji faces Heian Era Sukuna for the fate of Jujutsu society.',
    location: 'Shattered Shinjuku',
    accent: '#facc15',
    playerChar: 'yuji',
    opponentChar: 'heian_sukuna',
    difficulty: 'extreme',
    rewardCoins: 900,
    scenes: [
      {
        side: 'right',
        speaker: 'HEIAN SUKUNA',
        charId: 'heian_sukuna',
        text: 'Four arms. Two mouths. World-Cutting Slash. Still think you can reach me, brat?!',
        moodColor: '#dc2626',
      },
      {
        side: 'left',
        speaker: 'YUJI ITADORI',
        charId: 'yuji',
        text: 'I don’t have to beat you alone—everyone’s will rides inside every single punch!',
        moodColor: '#facc15',
      },
    ],
    choicePrompt: 'Make the final stand of Shibuya Shenanigans:',
    choices: [
      {
        id: 'final-bf',
        label: 'Unleash an 8-hit Black Flash Awakening',
        responseSpeaker: 'YUJI ITADORI',
        responseCharId: 'yuji',
        responseLine: 'Let’s end this curse once and for all!',
        bonusCoins: 250,
        buffLabel: '+250 Bonus Coins',
      },
      {
        id: 'final-domain',
        label: 'Pull Sukuna into Yuji’s final Domain',
        responseSpeaker: 'NARRATOR',
        responseLine: 'Quiet golden sunlight breaks through the storm over Shinjuku.',
        bonusCoins: 300,
        buffLabel: '+300 Bonus Coins',
      },
    ],
  },
];

const STORY_STORAGE_KEY = 'shibuya_story_progress_v1';

export interface StoryProgress {
  clearedIds: string[];
  choicesMade: Record<string, string>;
}

export function loadStoryProgress(): StoryProgress {
  try {
    const raw = localStorage.getItem(STORY_STORAGE_KEY);
    if (!raw) return { clearedIds: [], choicesMade: {} };
    const parsed = JSON.parse(raw) as Partial<StoryProgress>;
    return {
      clearedIds: Array.isArray(parsed.clearedIds) ? parsed.clearedIds.filter((x): x is string => typeof x === 'string') : [],
      choicesMade: parsed.choicesMade && typeof parsed.choicesMade === 'object' ? parsed.choicesMade : {},
    };
  } catch {
    return { clearedIds: [], choicesMade: {} };
  }
}

export function saveStoryProgress(next: StoryProgress): void {
  try {
    localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}
