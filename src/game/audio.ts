import { CharacterId } from './types';
import { CROSSOVER_AWAKEN_LINES, CROSSOVER_VOICE_PROFILES } from './crossoverCharacters';

interface VoiceProfile {
  pitch: number;
  rate: number;
}

const VOICE_PROFILES: Record<CharacterId, VoiceProfile> = {
  gojo: { pitch: 1.04, rate: 1.08 },
  yuji: { pitch: 1.08, rate: 1.14 },
  hakari: { pitch: 1.0, rate: 1.15 },
  sukuna: { pitch: 0.72, rate: 0.98 },
  mahito: { pitch: 1.16, rate: 1.12 },
  megumi: { pitch: 0.92, rate: 1.04 },
  choso: { pitch: 0.84, rate: 1.0 },
  todo: { pitch: 0.78, rate: 1.08 },
  naoya: { pitch: 1.06, rate: 1.16 },
  nanami: { pitch: 0.76, rate: 0.96 },
  mechamaru: { pitch: 0.68, rate: 1.02 },
  yuta: { pitch: 1.05, rate: 1.08 },
  higuruma: { pitch: 0.82, rate: 1.0 },
  hanami: { pitch: 0.65, rate: 0.92 },
  ryu: { pitch: 0.86, rate: 1.08 },
  meimei: { pitch: 1.24, rate: 1.04 },
  haruta: { pitch: 1.32, rate: 1.16 },
  charles: { pitch: 1.1, rate: 1.14 },
  locust: { pitch: 0.8, rate: 1.12 },
  toji: { pitch: 0.72, rate: 1.04 },
  uro: { pitch: 1.22, rate: 1.08 },
  kuro: { pitch: 0.66, rate: 1.1 },
  inumaki: { pitch: 1.02, rate: 1.12 },
  jogo: { pitch: 0.88, rate: 1.1 },
  kenjaku: { pitch: 0.82, rate: 0.98 },
  kashimo: { pitch: 1.02, rate: 1.16 },
  nobara: { pitch: 1.24, rate: 1.12 },
  maki: { pitch: 1.12, rate: 1.12 },
  dagon: { pitch: 0.68, rate: 0.98 },
  uraume: { pitch: 1.16, rate: 1.0 },
  takaba: { pitch: 1.14, rate: 1.2 },
  yuki: { pitch: 1.1, rate: 1.08 },
  geto: { pitch: 0.8, rate: 0.98 },
  yorozu: { pitch: 1.22, rate: 1.1 },
  kusakabe: { pitch: 0.78, rate: 1.02 },
  meguna: { pitch: 0.66, rate: 0.96 },
  heian_sukuna: { pitch: 0.6, rate: 0.94 },
  admin: { pitch: 0.72, rate: 1.02 },
  ...CROSSOVER_VOICE_PROFILES,
};

const AWAKEN_LINES: Record<CharacterId, string> = {
  gojo: 'Throughout Heaven and Earth, I alone am the honored one.',
  yuji: 'Know your place, fool.',
  hakari: "Let's go gambling! Domain Expansion: Idle Death Gamble!",
  sukuna: 'Domain Expansion: Malevolent Shrine.',
  mahito: 'Know the shape of your soul!',
  megumi: 'Domain Expansion: Chimera Shadow Garden!',
  choso: 'I will fulfill my duty as the eldest brother!',
  todo: 'We are the exception! Boogie Woogie!',
  naoya: 'You are three steps behind me.',
  nanami: 'I am going into overtime.',
  mechamaru: 'Ultimate Mechamaru: Mode Absolute!',
  yuta: 'Come, Rika! Pure love!',
  higuruma: 'Objection! Domain Expansion: Deadly Sentencing!',
  hanami: 'Domain Expansion: Shining Sea of Growing Branches.',
  ryu: 'Give me every last drop! Satisfy me!',
  meimei: 'Time is money. Let us wrap this up.',
  haruta: 'Oh, how lucky! Miracles never run out!',
  charles: 'I can already see your next manga panel!',
  locust: 'I am clever! Behold Directed Poison!',
  toji: 'The one who left it all behind.',
  uro: 'Domain Expansion: Shattered Sky Firmament!',
  kuro: 'Parthenogenesis! Feast on cursed energy!',
  inumaki: 'Tuna mayo.',
  jogo: 'Domain Expansion: Coffin of the Iron Mountain!',
  kenjaku: 'Domain Expansion: Womb Profusion!',
  kashimo: 'Turn up the volume! Because this is a funeral for the living!',
  nobara: 'Resonance! Straw Doll Technique!',
  maki: 'I left it all behind! Watch me!',
  dagon: 'Domain Expansion: Horizon of the Captivating Skandha!',
  uraume: 'Kneel. Ice Formation: Maximum Frost Calm.',
  takaba: 'Wouldn’t it be funny if you just got obliterated?!',
  yuki: 'Bom Ba Ye! Star Rage knows no weight limit!',
  geto: 'Behold the Night Parade of a Hundred Demons!',
  yorozu: 'Construction: Insect Armor! Let me show you true love!',
  kusakabe: 'New Shadow Style: Evening Moon Sword Drawing!',
  meguna: 'With this treasure and my shrine... stand proud, you are strong.',
  heian_sukuna: 'Know your place, fool. Domain Expansion: True Malevolent Shrine!',
  admin: 'Owner privilege granted. Domain Expansion: Creator Console!',
  ...CROSSOVER_AWAKEN_LINES,
};

const MOVE_VOICE_LINES: Record<string, string> = {
  // Gojo
  'lapse-blue': 'Lapse: Blue.',
  'max-blue': 'Maximum Output: Blue!',
  'reversal-red': 'Cursed Technique Reversal: Red.',
  'twin-red': 'Red!',
  'hollow-purple': 'Hollow Technique: Purple.',
  'infinite-void': 'Domain Expansion: Infinite Void.',
  // Yuji / Sukuna
  'divergent-fist': 'Divergent Fist!',
  'manji-kick': 'Manji Kick!',
  'vessel-dismantle': 'Dismantle.',
  'open-fuga': 'Furnace... Open.',
  'divine-flame': 'Furnace... Open.',
  kamutoke: 'Kamutoke!',
  'malevolent-shrine': 'Domain Expansion: Malevolent Shrine.',
  'world-cutting-slash': 'Scale of the dragon. Recoil. Twin meteors. Dismantle!',
  dismantle: 'Dismantle!',
  cleave: 'Cleave!',
  // Hakari
  'shutter-doors': 'Shutter Doors!',
  // Mahito
  'idle-transfiguration': 'Idle Transfiguration!',
  'body-disfigure': 'Body Disfigure!',
  'spike-wrath': 'Spike Wrath!',
  'yuki-black-hole': 'Maximum: Black Hole!',
  'yuki-super-black-hole': 'Virtual mass beyond every limit — Maximum: Black Hole!',
  'garuda-cataclysm': 'Star Rage: Garuda Cataclysm!',
  'maximum-uzumaki': 'Maximum: Uzumaki!',
  'true-sphere-launch': 'True Sphere!',
  'threefold-affliction': 'Domain Expansion: Threefold Affliction!',
  'full-moon-sever': 'New Shadow Style: Evening Moon!',
  'body-repel': 'Body Repel!',
  'self-embodiment': 'Domain Expansion: Self-Embodiment of Perfection.',
  'head-splitter': 'I am truly a curse!',
  // Megumi & Mahoraga
  nue: 'Nue!',
  toad: 'Toad!',
  'divine-dog-totality': 'Totality!',
  'max-elephant': 'Max Elephant!',
  'summon-mahoraga': 'With this treasure, I summon... Divine General Mahoraga!',
  'mahoraga-pummeling': 'Divine Pummel!',
  'mahoraga-ground-pitch': 'Ground Pitch!',
  'mahoraga-earthquake': 'Earthquake!',
  'mahoraga-world-slash': 'Adaptation complete!',
  // Choso
  'choso-piercing-blood': 'Piercing Blood!',
  'wing-king': 'Wing King!',
  'slicing-exorcism': 'Slicing Exorcism!',
  supernova: 'Supernova!',
  // Todo
  'pebble-throw': 'Boogie Woogie!',
  'climax-jumping': 'Climax Jumping!',
  brothers: 'My brother! Climax!',
  // Naoya
  'top-speed': 'Top Speed!',
  'flash-freezing': 'Freeze!',
  'tendril-grab': 'Tendril Grab!',
  'moon-palace-domain': 'Domain Expansion: Time Cell Moon Palace.',
  // Nanami
  'blunt-cut': 'Seven to three.',
  'ratio-black-flash': 'Ratio Technique: Collapse!',
  // Mechamaru
  'ultra-spin': 'Ultra Spin!',
  'ultra-cannon': 'Ultra Cannon!',
  'pigeon-viola': 'Pigeon Viola!',
  'miracle-cannon': 'Miracle Cannon!',
  'absolute-destruction': 'Five-year charge... Absolute Destruction!',
  'technique-charge': 'Simple Domain: Technique Charge!',
  // Yuta
  'severing-path': 'Severing Path!',
  'yuta-copy': 'Copy!',
  'pure-love-beam': 'This is true love!',
  'mutual-love-domain': "Domain Expansion: Authentic Mutual Love! Jacob's Ladder!",
  // Higuruma
  'justice-served': 'Guilty!',
  'verdict-slam': 'Death penalty! Execution!',
  'executioners-sword': "Executioner's Sword!",
  'confiscation-cut': 'Triple Sentence!',
  // Hanami
  'solar-beam': 'Solar Beam!',
  // Ryu
  'granite-blast': 'Granite Blast!',
  'max-granite-blast': 'Maximum Granite Blast!',
  // Mei Mei
  'kamikaze-crow': 'Bird Strike!',
  // Haruta
  'lucky-slash': 'So lucky!',
  // Charles
  'g-warstaff': 'Foresight!',
  // Locust Guy
  'directed-poison': 'Directed Poison!',
  // Toji
  'split-soul-slash': 'Split Soul Katana!',
  'inverted-spear-thrust': 'Inverted Spear of Heaven!',
  'isoh-nullify': 'Nullified.',
  'playful-cloud-slam': 'Playful Cloud!',
  // Uro
  'thin-ice-breaker': 'Thin Ice Breaker!',
  'fractured-ice-breaker': 'Shatter!',
  // Kuro
  'festering-life-blade': 'Festering Life Blade!',
  'parthenogenesis-maw': 'Parthenogenesis!',
  // Inumaki (exact Cursed Speech commands!)
  'dont-move': "Don't move!",
  'blast-away': 'Blast away!',
  plummet: 'Plummet!',
  'get-crushed': 'Get crushed!',
  'speech-stop': 'Stop!',
  'mega-blast-away': 'Blast away!',
  'explode-speech': 'Explode!',
  'die-speech': 'Die.',
  // Jogo
  'ember-insects': 'Ember Insects!',
  'disaster-flames': 'Disaster Flames!',
  'maximum-meteor': 'Maximum: Meteor!',
  // Kenjaku
  'mini-uzumaki': 'Uzumaki!',
  'uzumaki-cannon': 'Maximum: Uzumaki!',
  'antigravity-crush': 'Antigravity!',
  'womb-crush': 'Womb Profusion!',
  // Kashimo
  'spark-discharge': 'Return-stroke!',
  'amber-soundwave': 'Mythical Beast Amber!',
  'sky-lightning-bolt': 'Heavens Strike!',
  'quantum-discharge': 'Turn up the volume!',
  // Nobara
  'hairpin-detonation': 'Hairpin!',
  'hairpin-cataclysm': 'Maximum: Hairpin!',
  'soul-resonance': 'Resonance!',
  'resonance-black-flash': 'Straw Doll: Black Flash!',
  // Maki
  'dragon-bone-release': 'Dragon-Bone!',
  'zenin-sever': 'Split Soul Katana!',
  'total-liberation': 'Heavenly Severance!',
  // Dagon
  'water-cannon': 'Tidal Surge!',
  'death-swarm-flood': 'Death Swarm!',
  'tsunami-beam': 'Abyssal Tsunami!',
  // Uraume
  'frost-calm': 'Frost Calm.',
  'max-frost-calm': 'Maximum Output: Frost Calm!',
  'subzero-pillar': 'Icefall!',
  // Takaba
  'isekai-truck': 'Truck-Kun, go!',
  'fanta-ocean': 'Fanta Ocean!',
  'final-punchline': 'That is hilarious!',
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private _muted = false;
  private lastVoiceTime = 0;
  private cachedVoice: SpeechSynthesisVoice | null = null;

  get muted(): boolean {
    return this._muted;
  }

  set muted(val: boolean) {
    this._muted = val;
    if (val && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this._muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getPreferredVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    if (this.cachedVoice) return this.cachedVoice;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    const preferred =
      voices.find((v) => v.lang.startsWith('en') && /natural|neural|google us|daniel|samantha|alex/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      voices[0];
    this.cachedVoice = preferred || null;
    return this.cachedVoice;
  }

  playVoiceLine(characterId: CharacterId, text: string, priority: 'normal' | 'high' = 'normal') {
    if (this._muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const now = performance.now();
    if (priority === 'normal' && now - this.lastVoiceTime < 1450) return;
    if (priority === 'high' && now - this.lastVoiceTime < 260) return;
    this.lastVoiceTime = now;

    try {
      const synth = window.speechSynthesis;
      if (priority === 'high' || synth.speaking || synth.pending) {
        synth.cancel();
      }
      const utter = new SpeechSynthesisUtterance(text);
      const profile = VOICE_PROFILES[characterId] || { pitch: 1.0, rate: 1.05 };
      const voice = this.getPreferredVoice();
      if (voice) utter.voice = voice;
      utter.pitch = profile.pitch;
      utter.rate = profile.rate;
      utter.volume = 0.88;
      synth.speak(utter);
    } catch {
      // Speech synthesis unsupported or blocked; Web Audio SFX still plays
    }
  }

  playMoveVoice(characterId: CharacterId, moveId: string) {
    const line = MOVE_VOICE_LINES[moveId];
    if (!line) return;
    const isHigh =
      moveId === 'hollow-purple' ||
      moveId === 'infinite-void' ||
      moveId === 'open-fuga' ||
      moveId === 'divine-flame' ||
      moveId === 'malevolent-shrine' ||
      moveId === 'self-embodiment' ||
      moveId === 'mutual-love-domain' ||
      moveId === 'moon-palace-domain' ||
      moveId === 'summon-mahoraga' ||
      moveId === 'maximum-meteor' ||
      moveId === 'world-cutting-slash' ||
      moveId === 'uzumaki-cannon' ||
      moveId === 'sky-lightning-bolt' ||
      moveId === 'resonance-black-flash' ||
      moveId === 'final-punchline' ||
      moveId === 'yuki-black-hole' ||
      moveId === 'maximum-uzumaki' ||
      moveId === 'true-sphere-launch' ||
      moveId === 'threefold-affliction' ||
      moveId === 'full-moon-sever' ||
      characterId === 'inumaki';
    this.playVoiceLine(characterId, line, isHigh ? 'high' : 'normal');
  }

  playAwakenVoice(characterId: CharacterId, customText?: string) {
    const line = customText || AWAKEN_LINES[characterId];
    if (line) this.playVoiceLine(characterId, line, 'high');
  }

  playHit(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 170 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.16 : 0.09));
    gain.gain.setValueAtTime(heavy ? 0.22 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.17 : 0.1));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.18 : 0.11));
  }

  playSlash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playBlackFlash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.35);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.37);

    const crack = ctx.createOscillator();
    const crackGain = ctx.createGain();
    crack.type = 'square';
    crack.frequency.setValueAtTime(1100, now);
    crack.frequency.exponentialRampToValueAtTime(90, now + 0.18);
    crackGain.gain.setValueAtTime(0.18, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    crack.connect(crackGain);
    crackGain.connect(ctx.destination);
    crack.start(now);
    crack.stop(now + 0.19);
  }

  playBlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.06);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playGuardBreak() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [680, 420, 210].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(90, now + i * 0.03 + 0.12);
      gain.gain.setValueAtTime(0.14, now + i * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.14);
    });
  }

  playDash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.1);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playAwaken(isJackpot = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isJackpot ? [523.25, 659.25, 783.99, 1046.5] : [196, 293.66, 392, 587.33];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isJackpot ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.14, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.36);
    });
  }
}

export const soundEngine = new SoundEngine();

