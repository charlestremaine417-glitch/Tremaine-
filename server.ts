import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';

let cachedGeminiKey = '';
let cachedGeminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim() || '';
  if (!key) return null;
  if (key !== cachedGeminiKey || !cachedGeminiClient) {
    cachedGeminiKey = key;
    cachedGeminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface PlayerRecord {
  id: string;
  clientId?: string;
  name: string;
  characterId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  hp: number;
  maxHp: number;
  ult: number;
  awakened: boolean;
  mahoragaActive: boolean;
  superAwakened: boolean;
  blocking: boolean;
  invulnerable: boolean;
  guardBrokenTimer: number;
  hitstunTimer: number;
  framedTimer: number;
  critMarkedTimer: number;
  actionType: string | null;
  actionMoveId: string | null;
  m1Step: number;
  actionElapsed: number;
  animTime: number;
  kills: number;
  deaths: number;
  isBot: boolean;
  respawnTimer: number;
  swapFreezeUntil?: number;
  blueSingularity?: { x: number; y: number; z: number; expiresAt: number } | null;
  tojiWeapon?: 'katana' | 'spear' | 'playful';
  lastMoveAt: Record<string, number>;
  // AI combat state for 3D sparring sorcerers
  botStrafeDir?: number;
  botStrafeTimer?: number;
  botNextAttackAt?: number;
  botNextSkillAt?: number;
  botNextDashAt?: number;
  botBlockUntil?: number;
  botComboStep?: number;
  botActionClearAt?: number;
  botMoveIndex?: number;
  botLastX?: number;
  botLastZ?: number;
  botStuckTicks?: number;
}

interface DomainRecord {
  ownerId: string;
  ownerName: string;
  characterId: string;
  title: string;
  color: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  timer: number;
  maxTimer: number;
  barrierHp: number;
  maxBarrierHp: number;
  hasBarrier: boolean;
  tickAccum: number;
}

interface DestructiblePropSpec {
  id: string;
  x: number;
  z: number;
  radius: number;
}

interface RoomState {
  roomId: string;
  code: string;
  kind: 'public' | 'private';
  name: string;
  ownerId: string | null;
  ownerClientId: string | null;
  emptySince: number | null;
  maxPlayers: number;
  players: Map<string, PlayerRecord>;
  dummies: Map<string, PlayerRecord>;
  sockets: Map<string, WebSocket>;
  domainActive: DomainRecord | null;
  destroyedProps: Map<string, number>;
  psSettings: {
    noCooldowns: boolean;
    infiniteUlt: boolean;
    lowGravity: boolean;
    destructibleMap: boolean;
    domainDuration: number;
    botsFight: boolean;
  };
  chatSeq: number;
}

const CHARACTER_HP: Record<string, number> = {
  gojo: 560,
  yuji: 560,
  hakari: 600,
  sukuna: 580,
  mahito: 590,
  megumi: 540,
  choso: 560,
  todo: 620,
  naoya: 520,
  nanami: 585,
  mechamaru: 600,
  yuta: 575,
  higuruma: 575,
  hanami: 660,
  ryu: 610,
  meimei: 530,
  haruta: 510,
  charles: 530,
  locust: 590,
  toji: 585,
  uro: 545,
  kuro: 590,
  inumaki: 520,
  jogo: 575,
  kenjaku: 585,
  kashimo: 560,
  nobara: 545,
  maki: 600,
  dagon: 645,
  uraume: 560,
  takaba: 600,
  yuki: 590,
  geto: 580,
  yorozu: 575,
  kusakabe: 590,
  meguna: 680,
  heian_sukuna: 700,
  admin: 999,
};

// Coordinates mirror src/game3d/shibuyaMap3d.ts destructible Shibuya props & building chunks
const DESTRUCTIBLE_PROPS: DestructiblePropSpec[] = [
  // Street props
  { id: 'prop-busstop-n', x: -12, z: -15, radius: 3.2 },
  { id: 'prop-busstop-s', x: 12, z: 15, radius: 3.2 },
  { id: 'prop-vending-1', x: -16, z: -6, radius: 2.4 },
  { id: 'prop-vending-2', x: -16, z: 6, radius: 2.4 },
  { id: 'prop-vending-3', x: 16, z: -6, radius: 2.4 },
  { id: 'prop-vending-4', x: 16, z: 6, radius: 2.4 },
  { id: 'prop-taxi-1', x: -6, z: -20, radius: 3.4 },
  { id: 'prop-taxi-2', x: 8, z: 21, radius: 3.4 },
  { id: 'prop-pillar-nw', x: -18, z: -18, radius: 2.8 },
  { id: 'prop-pillar-ne', x: 18, z: -18, radius: 2.8 },
  { id: 'prop-pillar-sw', x: -18, z: 18, radius: 2.8 },
  { id: 'prop-pillar-se', x: 18, z: 18, radius: 2.8 },
  { id: 'prop-kiosk-w', x: -24, z: 0, radius: 3.5 },
  { id: 'prop-kiosk-e', x: 24, z: 0, radius: 3.5 },
  { id: 'prop-lamp-1', x: -9, z: -9, radius: 2.0 },
  { id: 'prop-lamp-2', x: 9, z: -9, radius: 2.0 },
  { id: 'prop-lamp-3', x: -9, z: 9, radius: 2.0 },
  { id: 'prop-lamp-4', x: 9, z: 9, radius: 2.0 },
  { id: 'prop-bench-1', x: 14.5, z: -10.5, radius: 2.2 },
  { id: 'prop-bench-2', x: -14.5, z: 10.5, radius: 2.2 },
  { id: 'prop-bench-3', x: 5.5, z: -14.5, radius: 2.2 },
  { id: 'prop-bench-4', x: -5.5, z: 14.5, radius: 2.2 },
  { id: 'prop-cone-1', x: -4.5, z: -11.5, radius: 1.5 },
  { id: 'prop-cone-2', x: 4.5, z: 11.5, radius: 1.5 },
  // NW QFRONT Hero Tower
  { id: 'bldg-nw-front', x: -28, z: -20.85, radius: 6.2 },
  { id: 'bldg-nw-east', x: -20.85, z: -28, radius: 6.2 },
  { id: 'bldg-nw-west', x: -35.15, z: -28, radius: 6.2 },
  { id: 'bldg-nw-north', x: -28, z: -35.15, radius: 6.2 },
  { id: 'bldg-nw-glass-s', x: -28, z: -20.42, radius: 5.0 },
  { id: 'bldg-nw-glass-e', x: -20.42, z: -28, radius: 5.0 },
  { id: 'bldg-nw-awning', x: -20.5, z: -22.5, radius: 4.0 },
  { id: 'bldg-nw-upper-s', x: -29.5, z: -24.2, radius: 7.0 },
  { id: 'bldg-nw-upper-e', x: -24.2, z: -29.5, radius: 7.0 },
  { id: 'bldg-nw-screen', x: -24.0, z: -24.0, radius: 6.5 },
  // NE Arcade Building
  { id: 'bldg-ne-front', x: 28, z: -21.35, radius: 6.0 },
  { id: 'bldg-ne-west', x: 21.35, z: -28, radius: 6.0 },
  { id: 'bldg-ne-east', x: 34.65, z: -28, radius: 6.0 },
  { id: 'bldg-ne-north', x: 28, z: -34.65, radius: 6.0 },
  { id: 'bldg-ne-glass-s', x: 28, z: -20.92, radius: 4.8 },
  { id: 'bldg-ne-glass-w', x: 20.92, z: -28, radius: 4.8 },
  { id: 'bldg-ne-awning', x: 21.5, z: -22.5, radius: 3.8 },
  { id: 'bldg-ne-upper-s', x: 29.5, z: -24.7, radius: 6.5 },
  { id: 'bldg-ne-upper-w', x: 24.7, z: -29.5, radius: 6.5 },
  { id: 'bldg-ne-screen', x: 24.5, z: -24.5, radius: 6.2 },
  // SW Konbini / Ramen Station
  { id: 'bldg-sw-front', x: -28, z: 21.35, radius: 6.0 },
  { id: 'bldg-sw-east', x: -21.35, z: 28, radius: 6.0 },
  { id: 'bldg-sw-west', x: -34.65, z: 28, radius: 6.0 },
  { id: 'bldg-sw-south', x: -28, z: 34.65, radius: 6.0 },
  { id: 'bldg-sw-glass-n', x: -28, z: 20.92, radius: 4.8 },
  { id: 'bldg-sw-glass-e', x: -20.92, z: 28, radius: 4.8 },
  { id: 'bldg-sw-sign', x: -25.5, z: 20.82, radius: 4.5 },
  { id: 'bldg-sw-awning', x: -21.5, z: 22.5, radius: 3.8 },
  // SE Shibuya Mart Tower
  { id: 'bldg-se-front', x: 28, z: 21.35, radius: 6.0 },
  { id: 'bldg-se-west', x: 21.35, z: 28, radius: 6.0 },
  { id: 'bldg-se-east', x: 34.65, z: 28, radius: 6.0 },
  { id: 'bldg-se-south', x: 28, z: 34.65, radius: 6.0 },
  { id: 'bldg-se-glass-n', x: 28, z: 20.92, radius: 4.8 },
  { id: 'bldg-se-glass-w', x: 20.92, z: 28, radius: 4.8 },
  { id: 'bldg-se-sign', x: 25.5, z: 20.82, radius: 4.5 },
  { id: 'bldg-se-awning', x: 21.5, z: 22.5, radius: 3.8 },
  // Subway Canopy
  { id: 'bldg-sub-l', x: -4.5, z: -29, radius: 4.2 },
  { id: 'bldg-sub-r', x: 4.5, z: -29, radius: 4.2 },
  { id: 'bldg-sub-back', x: 0, z: -33.4, radius: 4.8 },
  { id: 'bldg-sub-skylight', x: 0, z: -29, radius: 4.5 },
  { id: 'bldg-sub-sign', x: 0, z: -24.15, radius: 4.5 },
  // Pedestrian Bridge Glass Rails
  { id: 'bldg-bridge-glass-l', x: -24.55, z: 0, radius: 9.0 },
  { id: 'bldg-bridge-glass-r', x: -20.45, z: 0, radius: 9.0 },
  // Yamanote Train Car (3 segments)
  { id: 'bldg-train-w', x: -5.2, z: 29, radius: 3.6 },
  { id: 'bldg-train-mid', x: 0, z: 29, radius: 3.6 },
  { id: 'bldg-train-e', x: 5.2, z: 29, radius: 3.6 },
];

const BOT_ROSTER = ['gojo', 'sukuna', 'yuji', 'megumi', 'toji', 'yuta', 'hakari', 'kashimo', 'mahito', 'choso', 'maki', 'jogo', 'yuki', 'geto', 'yorozu', 'kusakabe'];

interface BotMoveSpec {
  moveId: string;
  name: string;
  color: string;
  accent: string;
  range: number;
  radius: number;
  damage: number;
  isBeam?: boolean;
  guardBreak?: boolean;
  pull?: boolean;
  moveKind: string;
}

const BOT_SIGNATURE_MOVES: Record<string, BotMoveSpec> = {
  gojo: { moveId: 'reversal-red', name: 'Reversal: Red', color: '#EF4444', accent: '#BAE6FD', range: 16, radius: 2.8, damage: 22, isBeam: true, guardBreak: true, moveKind: 'repel-blast' },
  sukuna: { moveId: 'dismantle', name: 'Dismantle', color: '#DC2626', accent: '#FECACA', range: 15, radius: 2.6, damage: 21, moveKind: 'slash-wave' },
  heian_sukuna: { moveId: 'world-slash', name: 'World-Cutting Slash', color: '#991B1B', accent: '#FACC15', range: 18, radius: 3.2, damage: 26, guardBreak: true, moveKind: 'world-slash' },
  meguna: { moveId: 'nue', name: 'Ten Shadows: Nue', color: '#A855F7', accent: '#FEF08A', range: 14, radius: 2.8, damage: 22, guardBreak: true, moveKind: 'slash-wave' },
  yuji: { moveId: 'divergent-fist', name: 'Divergent Fist', color: '#F43F5E', accent: '#FFFFFF', range: 7.5, radius: 2.5, damage: 20, moveKind: 'melee-rush' },
  megumi: { moveId: 'nue', name: 'Nue Strike', color: '#38BDF8', accent: '#FEF08A', range: 13, radius: 2.8, damage: 19, moveKind: 'target-slash' },
  toji: { moveId: 'split-soul-slash', name: 'Split Soul Slash', color: '#A855F7', accent: '#F8FAFC', range: 8.5, radius: 2.5, damage: 22, guardBreak: true, moveKind: 'slash-wave' },
  yuta: { moveId: 'pure-love-beam', name: 'Pure Love Beam', color: '#EC4899', accent: '#FBCFE8', range: 15, radius: 2.8, damage: 22, isBeam: true, guardBreak: true, moveKind: 'beam' },
  hakari: { moveId: 'fever-breaker', name: 'Fever Breaker', color: '#10B981', accent: '#FDE047', range: 7.5, radius: 2.6, damage: 19, moveKind: 'melee-rush' },
  kashimo: { moveId: 'lightning-bolt', name: 'Discharge', color: '#22D3EE', accent: '#C084FC', range: 14, radius: 2.5, damage: 22, isBeam: true, guardBreak: true, moveKind: 'beam' },
  mahito: { moveId: 'soul-fire', name: 'Idle Transfiguration', color: '#818CF8', accent: '#E879F9', range: 7.8, radius: 2.5, damage: 20, moveKind: 'melee-rush' },
  choso: { moveId: 'choso-piercing-blood', name: 'Piercing Blood', color: '#DC2626', accent: '#FCA5A5', range: 16, radius: 2.2, damage: 21, isBeam: true, guardBreak: true, moveKind: 'beam' },
  todo: { moveId: 'boogie-woogie', name: 'Boogie Woogie', color: '#F59E0B', accent: '#FFFFFF', range: 13, radius: 2.6, damage: 18, pull: true, moveKind: 'melee-rush' },
  nanami: { moveId: 'ratio-strike', name: '7:3 Ratio Collapse', color: '#EAB308', accent: '#1E293B', range: 8.0, radius: 2.5, damage: 22, guardBreak: true, moveKind: 'ground-slam' },
  naoya: { moveId: 'projection-rush', name: '24 FPS Rush', color: '#38BDF8', accent: '#E0F2FE', range: 11, radius: 2.3, damage: 19, moveKind: 'melee-rush' },
  higuruma: { moveId: 'gavel-slam', name: 'Deadly Sentencing', color: '#64748B', accent: '#FACC15', range: 9.5, radius: 2.8, damage: 21, guardBreak: true, moveKind: 'ground-slam' },
  maki: { moveId: 'dragon-bone', name: 'Split Soul Cleave', color: '#14B8A6', accent: '#F8FAFC', range: 8.5, radius: 2.6, damage: 21, guardBreak: true, moveKind: 'slash-wave' },
  jogo: { moveId: 'ember-blast', name: 'Disaster Flame', color: '#F97316', accent: '#FEF08A', range: 14, radius: 3.0, damage: 22, isBeam: true, guardBreak: true, moveKind: 'beam' },
  dagon: { moveId: 'tidal-wave', name: 'Death Swarm', color: '#0EA5E9', accent: '#F43F5E', range: 13, radius: 3.0, damage: 20, moveKind: 'slash-wave' },
  uraume: { moveId: 'frost-calm', name: 'Frost Calm', color: '#7DD3FC', accent: '#FFFFFF', range: 14, radius: 3.0, damage: 20, isBeam: true, guardBreak: true, moveKind: 'beam' },
  yuki: { moveId: 'star-rage', name: 'Garuda Whip', color: '#EC4899', accent: '#F59E0B', range: 10, radius: 2.7, damage: 22, guardBreak: true, moveKind: 'slash-wave' },
  geto: { moveId: 'uzumaki', name: 'Maximum: Uzumaki', color: '#6366F1', accent: '#F43F5E', range: 15, radius: 3.0, damage: 23, isBeam: true, guardBreak: true, moveKind: 'beam' },
  kenjaku: { moveId: 'anti-gravity', name: 'Gravity Crush', color: '#7C3AED', accent: '#F59E0B', range: 12, radius: 3.2, damage: 22, guardBreak: true, moveKind: 'ground-slam' },
  yorozu: { moveId: 'liquid-metal', name: 'Liquid Metal Spear', color: '#94A3B8', accent: '#F472B6', range: 14, radius: 2.5, damage: 21, moveKind: 'slash-wave' },
  kusakabe: { moveId: 'evening-moon', name: 'Batto Sword Drawing', color: '#38BDF8', accent: '#FFFFFF', range: 9.0, radius: 3.0, damage: 21, moveKind: 'radial-slashes' },
};

const BOT_MOVE_KITS: Record<string, BotMoveSpec[]> = {
  gojo: [
    { moveId: 'lapse-blue', name: 'Lapse: Blue', color: '#38BDF8', accent: '#FFFFFF', range: 16, radius: 3.2, damage: 18, pull: true, moveKind: 'pull-orb' },
    BOT_SIGNATURE_MOVES.gojo,
    { moveId: 'hollow-purple', name: 'Hollow Purple', color: '#A855F7', accent: '#38BDF8', range: 19, radius: 3.4, damage: 28, isBeam: true, guardBreak: true, moveKind: 'beam' },
  ],
  sukuna: [
    BOT_SIGNATURE_MOVES.sukuna,
    { moveId: 'cleave', name: 'Cleave', color: '#991B1B', accent: '#FCA5A5', range: 8, radius: 2.7, damage: 23, guardBreak: true, moveKind: 'radial-slashes' },
    { moveId: 'fuga', name: 'Divine Flame: Fuga', color: '#F97316', accent: '#FDE047', range: 18, radius: 3.3, damage: 27, isBeam: true, guardBreak: true, moveKind: 'beam' },
  ],
  heian_sukuna: [
    BOT_SIGNATURE_MOVES.heian_sukuna,
    { moveId: 'heian-cleave', name: 'Spiderweb Cleave', color: '#DC2626', accent: '#FFFFFF', range: 12, radius: 3.2, damage: 25, guardBreak: true, moveKind: 'radial-slashes' },
    { moveId: 'kamutoke', name: 'Kamutoke Bolt', color: '#FACC15', accent: '#EF4444', range: 17, radius: 3.0, damage: 26, isBeam: true, guardBreak: true, moveKind: 'beam' },
  ],
  meguna: [
    BOT_SIGNATURE_MOVES.meguna,
    { moveId: 'piercing-ox', name: 'Piercing Ox', color: '#9333EA', accent: '#F8FAFC', range: 13, radius: 2.6, damage: 23, guardBreak: true, moveKind: 'melee-rush' },
    { moveId: 'world-slash', name: 'World-Cutting Slash', color: '#DC2626', accent: '#A855F7', range: 18, radius: 3.2, damage: 27, guardBreak: true, moveKind: 'world-slash' },
  ],
  yuji: [
    BOT_SIGNATURE_MOVES.yuji,
    { moveId: 'black-flash', name: 'BLACK FLASH', color: '#09090B', accent: '#EF4444', range: 8.5, radius: 2.8, damage: 26, guardBreak: true, moveKind: 'melee-rush' },
    { moveId: 'manji-kick', name: 'Manji Counter', color: '#F43F5E', accent: '#FDE047', range: 7.5, radius: 2.5, damage: 19, moveKind: 'ground-slam' },
  ],
  megumi: [
    BOT_SIGNATURE_MOVES.megumi,
    { moveId: 'divine-dog', name: 'Divine Dog: Totality', color: '#0F172A', accent: '#38BDF8', range: 10.5, radius: 2.6, damage: 22, moveKind: 'melee-rush' },
    { moveId: 'toad-pull', name: 'Toad Tongue Snare', color: '#14B8A6', accent: '#38BDF8', range: 15, radius: 2.5, damage: 16, pull: true, moveKind: 'pull-orb' },
  ],
  toji: [
    BOT_SIGNATURE_MOVES.toji,
    { moveId: 'inverted-spear', name: 'Inverted Spear Dash', color: '#E2E8F0', accent: '#A855F7', range: 12, radius: 2.4, damage: 23, guardBreak: true, moveKind: 'melee-rush' },
  ],
  yuta: [
    BOT_SIGNATURE_MOVES.yuta,
    { moveId: 'cursed-speech', name: 'Cursed Speech: Stop!', color: '#F472B6', accent: '#FFFFFF', range: 11, radius: 3.0, damage: 17, pull: true, moveKind: 'pull-orb' },
    { moveId: 'rika-slam', name: 'Rika Crushing Slam', color: '#1E1B4B', accent: '#EC4899', range: 9, radius: 3.0, damage: 24, guardBreak: true, moveKind: 'ground-slam' },
  ],
  hakari: [
    BOT_SIGNATURE_MOVES.hakari,
    { moveId: 'reserve-balls', name: 'Shutter Doors', color: '#10B981', accent: '#FFFFFF', range: 11, radius: 2.8, damage: 21, guardBreak: true, moveKind: 'ground-slam' },
  ],
  kashimo: [
    BOT_SIGNATURE_MOVES.kashimo,
    { moveId: 'amber-rush', name: 'Mythical Beast Blitz', color: '#06B6D4', accent: '#FACC15', range: 11, radius: 2.5, damage: 23, moveKind: 'melee-rush' },
  ],
  mahito: [
    BOT_SIGNATURE_MOVES.mahito,
    { moveId: 'soul-repel', name: 'Body Repel', color: '#818CF8', accent: '#C084FC', range: 13, radius: 2.9, damage: 21, guardBreak: true, moveKind: 'repel-blast' },
  ],
  choso: [
    BOT_SIGNATURE_MOVES.choso,
    { moveId: 'supernova', name: 'Supernova Burst', color: '#B91C1C', accent: '#FEF08A', range: 10, radius: 3.2, damage: 22, guardBreak: true, moveKind: 'radial-slashes' },
  ],
  jogo: [
    BOT_SIGNATURE_MOVES.jogo,
    { moveId: 'max-meteor', name: 'Maximum: Meteor', color: '#EA580C', accent: '#FACC15', range: 15, radius: 3.6, damage: 27, guardBreak: true, moveKind: 'meteor-drop' },
  ],
  yuki: [
    BOT_SIGNATURE_MOVES.yuki,
    { moveId: 'star-kick', name: 'Star Rage Bomb', color: '#DB2777', accent: '#FDE047', range: 9, radius: 3.0, damage: 25, guardBreak: true, moveKind: 'ground-slam' },
  ],
  geto: [
    BOT_SIGNATURE_MOVES.geto,
    { moveId: 'curse-swarm', name: 'Cursed Spirit Surge', color: '#4F46E5', accent: '#E879F9', range: 13, radius: 2.9, damage: 20, moveKind: 'radial-slashes' },
  ],
  yorozu: [
    BOT_SIGNATURE_MOVES.yorozu,
    { moveId: 'perfect-sphere', name: 'True Sphere', color: '#1E293B', accent: '#F472B6', range: 14, radius: 3.0, damage: 26, guardBreak: true, moveKind: 'pull-orb' },
  ],
  maki: [
    BOT_SIGNATURE_MOVES.maki,
    { moveId: 'maki-blitz', name: 'Zero Energy Blitz', color: '#0D9488', accent: '#FFFFFF', range: 10.5, radius: 2.4, damage: 21, moveKind: 'melee-rush' },
  ],
  kusakabe: [
    BOT_SIGNATURE_MOVES.kusakabe,
    { moveId: 'hazy-moon', name: 'Evening Moon', color: '#38BDF8', accent: '#E2E8F0', range: 10, radius: 3.0, damage: 22, guardBreak: true, moveKind: 'slash-wave' },
  ],
};

const BOT_DISPLAY_NAMES: Record<string, string> = {
  gojo: 'Gojo',
  sukuna: 'Sukuna',
  heian_sukuna: 'Heian Sukuna',
  meguna: 'Meguna',
  yuji: 'Yuji',
  megumi: 'Megumi',
  toji: 'Toji',
  yuta: 'Yuta',
  hakari: 'Hakari',
  kashimo: 'Kashimo',
  mahito: 'Mahito',
  choso: 'Choso',
  todo: 'Todo',
  nanami: 'Nanami',
  naoya: 'Naoya',
  higuruma: 'Higuruma',
  maki: 'Maki',
  jogo: 'Jogo',
  dagon: 'Dagon',
  uraume: 'Uraume',
  yuki: 'Yuki',
  geto: 'Geto',
  kenjaku: 'Kenjaku',
  yorozu: 'Yorozu',
  kusakabe: 'Kusakabe',
};

interface SolidBoxSpec {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  propId?: string;
}

// Mirror structural pillars + destructible walls/train segments from src/game3d/shibuyaMap3d.ts
const SOLID_BOXES: SolidBoxSpec[] = [
  // NW QFRONT walls + central core
  { minX: -29.35, maxX: -26.65, minY: 0, maxY: 7.5, minZ: -29.35, maxZ: -26.65 },
  { minX: -34.8, maxX: -21.2, minY: 0, maxY: 7.2, minZ: -21.21, maxZ: -20.49, propId: 'bldg-nw-front' },
  { minX: -21.21, maxX: -20.49, minY: 0, maxY: 7.2, minZ: -34.8, maxZ: -21.2, propId: 'bldg-nw-east' },
  { minX: -35.51, maxX: -34.79, minY: 0, maxY: 7.2, minZ: -34.8, maxZ: -21.2, propId: 'bldg-nw-west' },
  { minX: -34.8, maxX: -21.2, minY: 0, maxY: 7.2, minZ: -35.51, maxZ: -34.79, propId: 'bldg-nw-north' },
  // NE Arcade walls + central core
  { minX: 26.65, maxX: 29.35, minY: 0, maxY: 6.2, minZ: -29.35, maxZ: -26.65 },
  { minX: 21.7, maxX: 34.3, minY: 0, maxY: 5.9, minZ: -21.71, maxZ: -20.99, propId: 'bldg-ne-front' },
  { minX: 20.99, maxX: 21.71, minY: 0, maxY: 5.9, minZ: -34.3, maxZ: -21.7, propId: 'bldg-ne-west' },
  { minX: 34.29, maxX: 35.01, minY: 0, maxY: 5.9, minZ: -34.3, maxZ: -21.7, propId: 'bldg-ne-east' },
  { minX: 21.7, maxX: 34.3, minY: 0, maxY: 5.9, minZ: -35.01, maxZ: -34.29, propId: 'bldg-ne-north' },
  // SW Konbini walls + central core
  { minX: -29.35, maxX: -26.65, minY: 0, maxY: 5.2, minZ: 26.65, maxZ: 29.35 },
  { minX: -34.3, maxX: -21.7, minY: 0, maxY: 4.9, minZ: 20.99, maxZ: 21.71, propId: 'bldg-sw-front' },
  { minX: -21.71, maxX: -20.99, minY: 0, maxY: 4.9, minZ: 21.7, maxZ: 34.3, propId: 'bldg-sw-east' },
  { minX: -35.01, maxX: -34.29, minY: 0, maxY: 4.9, minZ: 21.7, maxZ: 34.3, propId: 'bldg-sw-west' },
  { minX: -34.3, maxX: -21.7, minY: 0, maxY: 4.9, minZ: 34.29, maxZ: 35.01, propId: 'bldg-sw-south' },
  // SE Shibuya Mart walls + central core
  { minX: 26.65, maxX: 29.35, minY: 0, maxY: 6.0, minZ: 26.65, maxZ: 29.35 },
  { minX: 21.7, maxX: 34.3, minY: 0, maxY: 5.7, minZ: 20.99, maxZ: 21.71, propId: 'bldg-se-front' },
  { minX: 20.99, maxX: 21.71, minY: 0, maxY: 5.7, minZ: 21.7, maxZ: 34.3, propId: 'bldg-se-west' },
  { minX: 34.29, maxX: 35.01, minY: 0, maxY: 5.7, minZ: 21.7, maxZ: 34.3, propId: 'bldg-se-east' },
  { minX: 21.7, maxX: 34.3, minY: 0, maxY: 5.7, minZ: 34.29, maxZ: 35.01, propId: 'bldg-se-south' },
  // Subway Canopy walls
  { minX: -4.85, maxX: -4.15, minY: 0, maxY: 3.85, minZ: -33.6, maxZ: -24.4, propId: 'bldg-sub-l' },
  { minX: 4.15, maxX: 4.85, minY: 0, maxY: 3.85, minZ: -33.6, maxZ: -24.4, propId: 'bldg-sub-r' },
  { minX: -4.85, maxX: 4.85, minY: 0, maxY: 3.85, minZ: -33.8, maxZ: -33.0, propId: 'bldg-sub-back' },
  // Yamanote Train segments
  { minX: -7.75, maxX: -2.65, minY: 0, maxY: 3.3, minZ: 27.1, maxZ: 30.9, propId: 'bldg-train-w' },
  { minX: -2.55, maxX: 2.55, minY: 0, maxY: 3.3, minZ: 27.1, maxZ: 30.9, propId: 'bldg-train-mid' },
  { minX: 2.65, maxX: 7.75, minY: 0, maxY: 3.3, minZ: 27.1, maxZ: 30.9, propId: 'bldg-train-e' },
];

function pushOutOfSolids(
  x: number,
  y: number,
  z: number,
  radius = 0.7,
  destroyedProps?: Map<string, number>
): [number, number] {
  let px = clamp(x, -41.0, 41.0);
  let pz = clamp(z, -41.0, 41.0);
  for (const s of SOLID_BOXES) {
    if (s.propId && destroyedProps?.has(s.propId)) continue;
    if (y + 1.8 <= s.minY || y >= s.maxY - 0.35) continue;
    const minX = s.minX - radius;
    const maxX = s.maxX + radius;
    const minZ = s.minZ - radius;
    const maxZ = s.maxZ + radius;
    if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
      const dL = px - minX;
      const dR = maxX - px;
      const dF = pz - minZ;
      const dB = maxZ - pz;
      const m = Math.min(dL, dR, dF, dB);
      if (m === dL) px = minX;
      else if (m === dR) px = maxX;
      else if (m === dF) pz = minZ;
      else pz = maxZ;
    }
  }
  return [px, pz];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getMaxHp(_charId: string): number {
  return 1000;
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'JJS-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function createDummy(index: number, charId?: string): PlayerRecord {
  const chosen = charId || BOT_ROSTER[index % BOT_ROSTER.length];
  const maxHp = getMaxHp(chosen);
  const angle = (index / 4) * Math.PI * 2 + 0.6;
  const dist = 11 + (index % 2) * 3.5;
  const display = BOT_DISPLAY_NAMES[chosen] || chosen.toUpperCase();
  const now = Date.now();
  return {
    id: `dummy-${index}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${display} [AI]`,
    characterId: chosen,
    x: Math.cos(angle) * dist,
    y: 0,
    z: Math.sin(angle) * dist,
    yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle)),
    vx: 0,
    vy: 0,
    vz: 0,
    hp: maxHp,
    maxHp,
    ult: 0,
    awakened: false,
    mahoragaActive: false,
    superAwakened: false,
    blocking: false,
    invulnerable: false,
    guardBrokenTimer: 0,
    hitstunTimer: 0,
    framedTimer: 0,
    critMarkedTimer: 0,
    actionType: null,
    actionMoveId: null,
    m1Step: 0,
    actionElapsed: 0,
    animTime: index * 1.3,
    kills: 0,
    deaths: 0,
    isBot: true,
    respawnTimer: 0,
    lastMoveAt: {},
    botStrafeDir: index % 2 === 0 ? 1 : -1,
    botStrafeTimer: 1.5 + Math.random() * 2,
    botNextAttackAt: now + 700 + index * 350,
    botNextSkillAt: now + 2100 + index * 650,
    botNextDashAt: now + 1800 + index * 400,
    botBlockUntil: 0,
    botComboStep: 0,
    botActionClearAt: 0,
    botMoveIndex: index,
    botLastX: Math.cos(angle) * dist,
    botLastZ: Math.sin(angle) * dist,
    botStuckTicks: 0,
  };
}

const rooms = new Map<string, RoomState>();

const PRIVATE_ROOM_EMPTY_TTL_MS = 5 * 60 * 1000;

function normalizeRoomCode(raw: unknown): string {
  let str = String(raw ?? '').trim();
  if (!str) return '';
  // Allow pasting full invite URLs like https://.../?room=JJS-AB12
  try {
    if (/^https?:\/\//i.test(str) || str.includes('?room=')) {
      const parsed = new URL(str.startsWith('http') ? str : `http://local/${str.replace(/^\/+/, '')}`);
      const param = parsed.searchParams.get('room');
      if (param) str = param;
    }
  } catch {
    const match = str.match(/[?&]room=([^&#]+)/i);
    if (match?.[1]) {
      try {
        str = decodeURIComponent(match[1]);
      } catch {
        str = match[1];
      }
    }
  }
  return str
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 24);
}

function resolveRoomByCode(rawCode: unknown, preferred: 'public' | 'private' | 'auto'): RoomState | undefined {
  const code = normalizeRoomCode(rawCode);
  if (!code) return undefined;

  const candidates: string[] = [];
  if (preferred === 'public') {
    candidates.push(`pub-${code}`, `priv-${code}`);
  } else if (preferred === 'private') {
    candidates.push(`priv-${code}`, `pub-${code}`);
  } else {
    candidates.push(`priv-${code}`, `pub-${code}`);
  }

  // Allow typing just the 4-char suffix (e.g. "AB12" -> "JJS-AB12")
  if (!code.includes('-') && code.length === 4) {
    candidates.push(`priv-JJS-${code}`);
  }
  // Allow typing just "1" or "2" for SHIBUYA-1 / SHIBUYA-2
  if (/^\d+$/.test(code)) {
    candidates.push(`pub-SHIBUYA-${code}`);
  }

  for (const key of candidates) {
    const found = rooms.get(key);
    if (found) return found;
  }

  // Case-insensitive exact fallback scan by normalized code
  for (const room of rooms.values()) {
    if (room.code.toUpperCase() === code) return room;
  }
  return undefined;
}

function createRoom(kind: 'public' | 'private', code: string, name: string, ownerId: string | null): RoomState {
  const room: RoomState = {
    roomId: kind === 'public' ? `pub-${code}` : `priv-${code}`,
    code,
    kind,
    name,
    ownerId,
    ownerClientId: null,
    emptySince: kind === 'private' ? Date.now() : null,
    maxPlayers: kind === 'public' ? 20 : 12,
    players: new Map(),
    dummies: new Map(),
    sockets: new Map(),
    domainActive: null,
    destroyedProps: new Map(),
    psSettings: {
      noCooldowns: false,
      infiniteUlt: false,
      lowGravity: false,
      destructibleMap: true,
      domainDuration: 14,
      botsFight: true,
    },
    chatSeq: 1,
  };
  // Spawn 4 active AI Sorcerers (Gojo, Sukuna, Megumi, Yuji) so 3D Shibuya feels like a real battle immediately
  for (let i = 0; i < 4; i++) {
    const d = createDummy(i, BOT_ROSTER[i]);
    room.dummies.set(d.id, d);
  }
  rooms.set(room.roomId, room);
  return room;
}

// Seed default Public Shibuya Servers
createRoom('public', 'SHIBUYA-1', 'Shibuya Crossing #1', null);
createRoom('public', 'SHIBUYA-2', 'Shinjuku Showdown #2', null);

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: RoomState, payload: unknown) {
  const raw = JSON.stringify(payload);
  for (const ws of room.sockets.values()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function serializePlayer(p: PlayerRecord) {
  return {
    id: p.id,
    name: p.name,
    characterId: p.characterId,
    x: Number(p.x.toFixed(2)),
    y: Number(p.y.toFixed(2)),
    z: Number(p.z.toFixed(2)),
    yaw: Number(p.yaw.toFixed(3)),
    vx: Number(p.vx.toFixed(2)),
    vy: Number(p.vy.toFixed(2)),
    vz: Number(p.vz.toFixed(2)),
    hp: Number(p.hp.toFixed(1)),
    maxHp: p.maxHp,
    ult: Number(p.ult.toFixed(1)),
    awakened: p.awakened,
    mahoragaActive: p.mahoragaActive,
    superAwakened: p.superAwakened,
    blocking: p.blocking,
    guardBrokenTimer: Number(p.guardBrokenTimer.toFixed(2)),
    hitstunTimer: Number(p.hitstunTimer.toFixed(2)),
    framedTimer: Number(p.framedTimer.toFixed(2)),
    critMarkedTimer: Number(p.critMarkedTimer.toFixed(2)),
    actionType: p.actionType,
    actionMoveId: p.actionMoveId,
    m1Step: p.m1Step,
    actionElapsed: Number(p.actionElapsed.toFixed(2)),
    animTime: Number(p.animTime.toFixed(2)),
    kills: p.kills,
    deaths: p.deaths,
    isBot: p.isBot,
    invulnerable: p.invulnerable,
    tojiWeapon: p.tojiWeapon,
  };
}

function buildSnapshot(room: RoomState) {
  return {
    ownerId: room.ownerId,
    players: Array.from(room.players.values()).map(serializePlayer),
    dummies: Array.from(room.dummies.values()).map(serializePlayer),
    domainActive: room.domainActive
      ? {
          ownerId: room.domainActive.ownerId,
          ownerName: room.domainActive.ownerName,
          characterId: room.domainActive.characterId,
          title: room.domainActive.title,
          color: room.domainActive.color,
          x: room.domainActive.x,
          y: room.domainActive.y,
          z: room.domainActive.z,
          radius: room.domainActive.radius,
          timer: Number(room.domainActive.timer.toFixed(2)),
          maxTimer: room.domainActive.maxTimer,
          barrierHp: Number(room.domainActive.barrierHp.toFixed(1)),
          maxBarrierHp: room.domainActive.maxBarrierHp,
          hasBarrier: room.domainActive.hasBarrier,
        }
      : null,
    destroyedProps: Array.from(room.destroyedProps.keys()),
    psSettings: room.psSettings,
  };
}

function checkSegmentSphereDist(
  ax: number,
  ay: number,
  az: number,
  dx: number,
  dy: number,
  dz: number,
  len: number,
  px: number,
  py: number,
  pz: number
): number {
  const vx = px - ax;
  const vy = py - ay;
  const vz = pz - az;
  const dot = clamp(vx * dx + vy * dy + vz * dz, 0, len);
  const cx = ax + dx * dot;
  const cy = ay + dy * dot;
  const cz = az + dz * dot;
  return Math.hypot(px - cx, py - cy, pz - cz);
}

// 20Hz Server Simulation Loop
setInterval(() => {
  const dt = 0.05;
  const now = Date.now();

  for (const room of rooms.values()) {
    // Clean up empty private rooms only after grace TTL expires so refreshes/blips don't kill lobbies
    if (
      room.kind === 'private' &&
      room.players.size === 0 &&
      room.emptySince !== null &&
      now - room.emptySince >= PRIVATE_ROOM_EMPTY_TTL_MS
    ) {
      rooms.delete(room.roomId);
      continue;
    }

    // Respawn / restore destroyed props
    const restored: string[] = [];
    for (const [propId, restoreAt] of room.destroyedProps.entries()) {
      if (now >= restoreAt) {
        room.destroyedProps.delete(propId);
        restored.push(propId);
      }
    }
    if (restored.length > 0 && room.sockets.size > 0) {
      broadcastRoom(room, { type: 'prop_restore', propIds: restored });
    }

    // Update Domain timer & tick damage
    if (room.domainActive) {
      const dom = room.domainActive;
      dom.timer -= dt;
      dom.tickAccum += dt;
      if (dom.tickAccum >= 0.75) {
        dom.tickAccum = 0;
        const targets = [...room.players.values(), ...room.dummies.values()];
        for (const t of targets) {
          if (t.id === dom.ownerId || t.hp <= 0 || t.invulnerable) continue;
          if (t.characterId === 'toji' || t.characterId === 'maki') continue;
          const dist = Math.hypot(t.x - dom.x, t.z - dom.z);
          if (dist <= dom.radius) {
            const dmg = t.blocking ? 3.5 : 7.5;
            t.hp = Math.max(0, t.hp - dmg);
            t.hitstunTimer = Math.max(t.hitstunTimer, 0.25);
            if (dom.characterId === 'naoya') {
              t.framedTimer = Math.max(t.framedTimer, 0.6);
            }
            if (t.hp <= 0) {
              t.deaths += 1;
              t.respawnTimer = 2.6;
              const owner = room.players.get(dom.ownerId);
              if (owner) owner.kills += 1;
            }
          }
        }
      }
      if (dom.timer <= 0 || dom.barrierHp <= 0) {
        const reason = dom.barrierHp <= 0 ? 'BARRIER SHATTERED!' : 'DOMAIN COLLAPSED!';
        broadcastRoom(room, {
          type: 'domain_shatter',
          x: dom.x,
          z: dom.z,
          radius: dom.radius,
          color: dom.color,
          title: dom.title,
          reason,
        });
        room.domainActive = null;
      }
    }

    const gravity = room.psSettings.lowGravity ? 15 : 32;

    // Update player respawn & status timers
    for (const p of room.players.values()) {
      if (p.guardBrokenTimer > 0) p.guardBrokenTimer = Math.max(0, p.guardBrokenTimer - dt);
      if (p.hitstunTimer > 0) p.hitstunTimer = Math.max(0, p.hitstunTimer - dt);
      if (p.framedTimer > 0) p.framedTimer = Math.max(0, p.framedTimer - dt);
      if (p.critMarkedTimer > 0) p.critMarkedTimer = Math.max(0, p.critMarkedTimer - dt);
      if (room.psSettings.infiniteUlt && !p.awakened) {
        p.ult = 100;
      } else if (!p.awakened && p.hp > 0) {
        p.ult = clamp(p.ult + dt * 1.5, 0, 100);
      }
      if (p.hp <= 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.hp = p.maxHp;
          p.x = (Math.random() - 0.5) * 26;
          p.y = 0.5;
          p.z = (Math.random() - 0.5) * 26;
          [p.x, p.z] = pushOutOfSolids(p.x, p.y, p.z, 0.8, room.destroyedProps);
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          p.awakened = false;
          p.mahoragaActive = false;
          p.superAwakened = false;
          p.ult = room.psSettings.infiniteUlt ? 100 : 0;
          p.hitstunTimer = 0;
          p.guardBrokenTimer = 0;
          p.framedTimer = 0;
        }
      }
    }

    // Update AI Sorcerers physics, movement, blocking, M1 combos & signature skills
    const botList = Array.from(room.dummies.values());
    const livePlayers = Array.from(room.players.values()).filter((p) => p.hp > 0);
    for (const d of botList) {
      d.animTime += dt;
      if (d.guardBrokenTimer > 0) d.guardBrokenTimer = Math.max(0, d.guardBrokenTimer - dt);
      if (d.hitstunTimer > 0) d.hitstunTimer = Math.max(0, d.hitstunTimer - dt);
      if (d.framedTimer > 0) d.framedTimer = Math.max(0, d.framedTimer - dt);
      if (d.critMarkedTimer > 0) d.critMarkedTimer = Math.max(0, d.critMarkedTimer - dt);

      if (d.actionType && d.botActionClearAt && now >= d.botActionClearAt) {
        d.actionType = null;
        d.actionMoveId = null;
        d.actionElapsed = 0;
      } else if (d.actionType) {
        d.actionElapsed += dt;
      }

      if (d.hp <= 0) {
        d.blocking = false;
        d.actionType = null;
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) {
          d.hp = d.maxHp;
          d.x = (Math.random() - 0.5) * 22;
          d.y = 0;
          d.z = (Math.random() - 0.5) * 22;
          [d.x, d.z] = pushOutOfSolids(d.x, d.y, d.z, 0.8, room.destroyedProps);
          d.vx = 0;
          d.vy = 0;
          d.vz = 0;
          d.framedTimer = 0;
          d.hitstunTimer = 0;
          d.awakened = false;
          d.ult = 0;
        }
        continue;
      }

      // Active AI combat decision making when botsFight is enabled and players are present
      if (room.psSettings.botsFight && d.hitstunTimer <= 0 && d.framedTimer <= 0 && d.guardBrokenTimer <= 0 && livePlayers.length > 0) {
        // Prefer closest alive non-invulnerable player; fall back to closest alive player for circling
        let target: PlayerRecord | null = null;
        let bestDist = Infinity;
        for (const p of livePlayers) {
          if (p.invulnerable) continue;
          const dist = Math.hypot(p.x - d.x, p.z - d.z);
          if (dist < bestDist) {
            bestDist = dist;
            target = p;
          }
        }
        if (!target) {
          for (const p of livePlayers) {
            const dist = Math.hypot(p.x - d.x, p.z - d.z);
            if (dist < bestDist) {
              bestDist = dist;
              target = p;
            }
          }
        }

        if (target) {
          const tx = target.x - d.x;
          const tz = target.z - d.z;
          const dist = Math.hypot(tx, tz) || 0.01;
          const dirX = tx / dist;
          const dirZ = tz / dist;
          d.yaw = Math.atan2(dirX, dirZ);

          // Strafe switching
          d.botStrafeTimer = (d.botStrafeTimer ?? 1.5) - dt;
          if (d.botStrafeTimer <= 0) {
            d.botStrafeDir = Math.random() < 0.5 ? -1 : 1;
            d.botStrafeTimer = 1.2 + Math.random() * 1.8;
          }
          const strafeDir = d.botStrafeDir ?? 1;

          // Reactive blocking when target swings close
          if (target.actionType && dist < 4.5 && !target.invulnerable && now > (d.botBlockUntil ?? 0) && Math.random() < 0.06) {
            d.botBlockUntil = now + 450 + Math.random() * 350;
          }
          d.blocking = now < (d.botBlockUntil ?? 0) && dist < 5.5;

          // Keep slight spacing from sibling bots
          let sepX = 0;
          let sepZ = 0;
          for (const other of botList) {
            if (other.id === d.id || other.hp <= 0) continue;
            const ox = d.x - other.x;
            const oz = d.z - other.z;
            const od = Math.hypot(ox, oz);
            if (od > 0.01 && od < 3.2) {
              sepX += (ox / od) * (3.2 - od);
              sepZ += (oz / od) * (3.2 - od);
            }
          }

          if (!d.blocking && !d.actionType) {
            const desiredSpeed = dist > 5.0 ? 12.6 : dist > 3.1 ? 7.2 : 3.5;
            const forwardWeight = dist > 3.2 ? 1.0 : dist < 1.9 ? -0.45 : 0.05;
            const strafeWeight = dist < 6.5 ? 0.65 * strafeDir : 0.25 * strafeDir;
            const moveX = dirX * forwardWeight - dirZ * strafeWeight + sepX * 0.55;
            const moveZ = dirZ * forwardWeight + dirX * strafeWeight + sepZ * 0.55;
            const mLen = Math.hypot(moveX, moveZ) || 1;
            d.vx = d.vx * 0.52 + (moveX / mLen) * desiredSpeed * 0.48;
            d.vz = d.vz * 0.52 + (moveZ / mLen) * desiredSpeed * 0.48;

            // Dash-burst gap closer so JJK bots stay agile & threatening at mid/long range
            if (dist > 7.5 && dist < 24 && now >= (d.botNextDashAt ?? 0)) {
              d.botNextDashAt = now + 2600 + Math.random() * 1800;
              d.vx += dirX * 19;
              d.vz += dirZ * 19;
              d.vy = Math.max(d.vy, 3.2);
            }

            // Unstuck jump/sidestep if a bot gets caught on a building corner
            const moved = Math.hypot(d.x - (d.botLastX ?? d.x), d.z - (d.botLastZ ?? d.z));
            if (moved < 0.04 && dist > 3.5) {
              d.botStuckTicks = (d.botStuckTicks ?? 0) + 1;
              if (d.botStuckTicks >= 8) {
                d.botStuckTicks = 0;
                d.botStrafeDir = -strafeDir;
                if (d.y <= 0.1) d.vy = 9.5;
                d.vx += -dirZ * strafeDir * 10;
                d.vz += dirX * strafeDir * 10;
              }
            } else {
              d.botStuckTicks = 0;
            }
            d.botLastX = d.x;
            d.botLastZ = d.z;
          }

          // Ult buildup & Awakening announcement with aura burst
          if (!d.awakened) {
            d.ult = Math.min(100, d.ult + dt * 3.0);
            if (d.ult >= 100 && !target.invulnerable) {
              d.awakened = true;
              d.actionType = 'awakening';
              d.actionMoveId = `${d.characterId}-awaken`;
              d.actionElapsed = 0;
              d.botActionClearAt = now + 750;
              if (room.sockets.size > 0) {
                const baseSig = BOT_SIGNATURE_MOVES[d.characterId];
                broadcastRoom(room, {
                  type: 'vfx_event',
                  actorId: d.id,
                  actorName: d.name,
                  characterId: d.characterId,
                  moveId: `${d.characterId}-awaken`,
                  moveKind: 'radial-slashes',
                  moveName: `${BOT_DISPLAY_NAMES[d.characterId] || d.name} AWAKENED!`,
                  color: baseSig?.color || '#F43F5E',
                  accentColor: '#FFFFFF',
                  origin: [d.x, d.y + 1.4, d.z],
                  dir: [dirX, 0, dirZ],
                  targetPos: [target.x, target.y + 1.3, target.z],
                  radius: 5.5,
                  range: 5.5,
                  duration: 0.75,
                  hits: [],
                });
              }
            }
          }

          // Rotate through each fighter's canon JJK multi-move kit!
          const kit = BOT_MOVE_KITS[d.characterId] || [
            BOT_SIGNATURE_MOVES[d.characterId] || {
              moveId: 'cursed-strike',
              name: 'Cursed Strike',
              color: '#38BDF8',
              accent: '#FFFFFF',
              range: 10,
              radius: 2.5,
              damage: 19,
              moveKind: 'slash-wave',
            },
          ];
          const sig = kit[(d.botMoveIndex ?? 0) % kit.length];
          if (
            !d.blocking &&
            !d.actionType &&
            !target.invulnerable &&
            now >= (d.botNextSkillAt ?? 0) &&
            dist <= sig.range &&
            dist >= 0.5
          ) {
            d.botMoveIndex = (d.botMoveIndex ?? 0) + 1;
            const awakenCdScale = d.awakened ? 0.72 : 1.0;
            d.botNextSkillAt = now + (2300 + Math.random() * 1800) * awakenCdScale;
            d.botNextAttackAt = now + 700;
            d.actionType = 'move';
            d.actionMoveId = sig.moveId;
            d.actionElapsed = 0;
            d.botActionClearAt = now + 480;

            const hits: Array<{
              targetId: string;
              damage: number;
              guardBroken: boolean;
              label?: string;
              newHp: number;
              maxHp: number;
              kb: [number, number, number];
            }> = [];
            for (const p of livePlayers) {
              if (p.invulnerable) continue;
              const px = p.x - d.x;
              const pz = p.z - d.z;
              const pd = Math.hypot(px, pz);
              const dot = pd > 0.01 ? (px * dirX + pz * dirZ) / pd : 1;
              if (pd <= sig.range + 1.4 && (pd <= 3.2 || dot >= 0.42)) {
                let dmg = sig.damage * (d.awakened ? 1.18 : 1.0);
                let label: string | undefined;
                let guardBroken = false;
                if (p.blocking && !sig.guardBreak) {
                  dmg *= 0.2;
                  label = 'BLOCKED';
                } else if (p.blocking && sig.guardBreak) {
                  dmg *= 0.75;
                  guardBroken = true;
                  p.guardBrokenTimer = Math.max(p.guardBrokenTimer, 0.9);
                  p.hitstunTimer = Math.max(p.hitstunTimer, 0.55);
                  label = 'GUARD BREAK';
                } else {
                  p.hitstunTimer = Math.max(p.hitstunTimer, 0.36);
                }
                p.hp = Math.max(0, p.hp - dmg);
                if (p.hp <= 0) {
                  p.deaths += 1;
                  p.respawnTimer = 2.6;
                  d.kills += 1;
                }
                const kbSign = sig.pull ? -0.55 : 1;
                hits.push({
                  targetId: p.id,
                  damage: Math.round(dmg),
                  guardBroken,
                  label,
                  newHp: Number(p.hp.toFixed(1)),
                  maxHp: p.maxHp,
                  kb: [dirX * 10.5 * kbSign, 4.5, dirZ * 10.5 * kbSign],
                });
              }
            }
            if (room.sockets.size > 0) {
              broadcastRoom(room, {
                type: 'vfx_event',
                actorId: d.id,
                actorName: d.name,
                characterId: d.characterId,
                moveId: sig.moveId,
                moveKind: sig.moveKind,
                moveName: sig.name,
                color: sig.color,
                accentColor: sig.accent,
                origin: [d.x, d.y + 1.4, d.z],
                dir: [dirX, 0, dirZ],
                targetPos: [target.x, target.y + 1.3, target.z],
                radius: sig.radius,
                range: sig.range,
                duration: 0.55,
                isBeam: Boolean(sig.isBeam),
                hits,
              });
            }
          } else if (
            !d.blocking &&
            !d.actionType &&
            !target.invulnerable &&
            now >= (d.botNextAttackAt ?? 0) &&
            dist <= 4.1
          ) {
            // Execute fluid 4-hit M1 combo step!
            const step = ((d.botComboStep ?? 0) % 4) + 1;
            d.botComboStep = step;
            d.m1Step = step;
            d.actionType = 'm1';
            d.actionMoveId = 'm1';
            d.actionElapsed = 0;
            d.botActionClearAt = now + 260;
            d.botNextAttackAt = now + (step === 4 ? 1150 : 380);
            d.vx += dirX * 5.2;
            d.vz += dirZ * 5.2;

            const hits: Array<{
              targetId: string;
              damage: number;
              guardBroken: boolean;
              label?: string;
              newHp: number;
              maxHp: number;
              kb: [number, number, number];
            }> = [];
            if (!target.invulnerable && dist <= 4.4) {
              let dmg = step === 4 ? 15 : 8;
              let label: string | undefined;
              if (target.blocking) {
                dmg *= 0.15;
                label = 'BLOCKED';
              } else {
                target.hitstunTimer = Math.max(target.hitstunTimer, step === 4 ? 0.45 : 0.25);
              }
              target.hp = Math.max(0, target.hp - dmg);
              if (target.hp <= 0) {
                target.deaths += 1;
                target.respawnTimer = 2.6;
                d.kills += 1;
              }
              hits.push({
                targetId: target.id,
                damage: Math.round(dmg),
                guardBroken: false,
                label,
                newHp: Number(target.hp.toFixed(1)),
                maxHp: target.maxHp,
                kb: [dirX * (step === 4 ? 13 : 4.2), step === 4 ? 6.0 : 1.5, dirZ * (step === 4 ? 13 : 4.2)],
              });
            }
            if (room.sockets.size > 0) {
              broadcastRoom(room, {
                type: 'vfx_event',
                actorId: d.id,
                actorName: d.name,
                characterId: d.characterId,
                moveId: 'm1',
                moveKind: 'm1',
                moveName: `Combo Hit ${step}`,
                color: BOT_SIGNATURE_MOVES[d.characterId]?.color || '#38BDF8',
                accentColor: '#FFFFFF',
                origin: [d.x, d.y + 1.35, d.z],
                dir: [dirX, 0, dirZ],
                targetPos: [target.x, target.y + 1.3, target.z],
                radius: 2.0,
                range: 4.0,
                duration: 0.26,
                hits,
              });
            }
          }
        }
      } else {
        d.blocking = false;
      }

      if (d.framedTimer <= 0) {
        d.vy -= gravity * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.vx *= Math.pow(0.08, dt);
        d.vz *= Math.pow(0.08, dt);
        if (d.y <= 0) {
          d.y = 0;
          d.vy = 0;
        }
        [d.x, d.z] = pushOutOfSolids(d.x, d.y, d.z, 0.7, room.destroyedProps);
        if (room.domainActive && room.domainActive.hasBarrier) {
          const dom = room.domainActive;
          const dist = Math.hypot(d.x - dom.x, d.z - dom.z);
          if (dist > dom.radius - 0.9 && dist < dom.radius + 4) {
            const k = (dom.radius - 0.9) / dist;
            d.x = dom.x + (d.x - dom.x) * k;
            d.z = dom.z + (d.z - dom.z) * k;
          }
        }
      }

      // Passive regen only when untouched and in passive mode (or slow out-of-combat regen)
      if (d.hitstunTimer <= 0 && d.hp < d.maxHp) {
        d.hp = Math.min(d.maxHp, d.hp + dt * (room.psSettings.botsFight ? 1.5 : 4.5));
      }
    }

    if (room.sockets.size > 0) {
      broadcastRoom(room, {
        type: 'room_state',
        ...buildSnapshot(room),
      });
    }
  }
}, 50);

async function start() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // ── Owner Auth & Admin Gift Code Store (zero plaintext passwords) ──
  interface GiftCodeRecord {
    id: string;
    code: string;
    label: string;
    maxUses: number; // 0 = unlimited
    usesRemaining: number; // ignored when maxUses === 0
    usesCount: number;
    bonusCoins: number;
    revoked: boolean;
    createdAt: string;
    redeemedBy: Array<{ name: string; at: string }>;
  }
  interface AdminStoreData {
    ownerSalt: string | null;
    ownerHash: string | null;
    gifts: GiftCodeRecord[];
  }

  const ADMIN_DATA_DIR = path.resolve(__dirname, '.data');
  const ADMIN_DATA_FILE = path.resolve(ADMIN_DATA_DIR, 'admin_state.json');
  const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
  const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function loadAdminStore(): AdminStoreData {
    try {
      if (!ADMIN_DATA_FILE.startsWith(ADMIN_DATA_DIR + path.sep)) {
        return { ownerSalt: null, ownerHash: null, gifts: [] };
      }
      if (!fs.existsSync(ADMIN_DATA_FILE)) {
        return { ownerSalt: null, ownerHash: null, gifts: [] };
      }
      const raw = JSON.parse(fs.readFileSync(ADMIN_DATA_FILE, 'utf8')) as Partial<AdminStoreData>;
      return {
        ownerSalt: typeof raw.ownerSalt === 'string' ? raw.ownerSalt : null,
        ownerHash: typeof raw.ownerHash === 'string' ? raw.ownerHash : null,
        gifts: Array.isArray(raw.gifts) ? raw.gifts.filter((g) => g && typeof g.code === 'string' && typeof g.id === 'string') : [],
      };
    } catch {
      return { ownerSalt: null, ownerHash: null, gifts: [] };
    }
  }

  const adminStore: AdminStoreData = loadAdminStore();

  function saveAdminStore(): void {
    try {
      if (!ADMIN_DATA_FILE.startsWith(ADMIN_DATA_DIR + path.sep)) return;
      fs.mkdirSync(ADMIN_DATA_DIR, { recursive: true, mode: 0o700 });
      fs.writeFileSync(ADMIN_DATA_FILE, JSON.stringify(adminStore, null, 2), { encoding: 'utf8', mode: 0o600 });
    } catch (err) {
      console.error('[admin-store] failed to save state:', err instanceof Error ? err.message : err);
    }
  }

  function hashPassword(password: string, saltHex: string): Buffer {
    return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 32);
  }

  function verifyAgainstScrypt(password: string, saltHex: string, hashHex: string): boolean {
    try {
      const expected = Buffer.from(hashHex, 'hex');
      const actual = hashPassword(password, saltHex);
      if (expected.length !== actual.length) return false;
      return crypto.timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }

  function verifyAgainstEnvPasscode(password: string, envPasscode: string): boolean {
    const a = crypto.createHash('sha256').update(password, 'utf8').digest();
    const b = crypto.createHash('sha256').update(envPasscode, 'utf8').digest();
    return crypto.timingSafeEqual(a, b);
  }

  function getEnvAdminPasscode(): string {
    return (process.env.ADMIN_PASSCODE || '').trim();
  }

  function signOwnerToken(): string {
    const payload = Buffer.from(
      JSON.stringify({ sub: 'owner', exp: Date.now() + SESSION_TTL_MS }),
      'utf8'
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyOwnerToken(authHeader: string | undefined): boolean {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
    const token = authHeader.slice(7).trim();
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    if (!payload || !sig) return false;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    try {
      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub?: string; exp?: number };
      return decoded.sub === 'owner' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
    } catch {
      return false;
    }
  }

  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  function checkRateLimit(bucketKey: string, maxHits: number, windowMs: number): boolean {
    const now = Date.now();
    const existing = rateBuckets.get(bucketKey);
    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (existing.count >= maxHits) return false;
    existing.count += 1;
    return true;
  }

  function getClientKey(req: express.Request): string {
    const fwd = req.headers['x-forwarded-for'];
    const raw = typeof fwd === 'string' ? fwd.split(',')[0].trim() : req.socket.remoteAddress || 'unknown';
    return raw.slice(0, 64);
  }

  function generateGiftCode(): string {
    const chunk = (len: number) => {
      let out = '';
      for (let i = 0; i < len; i++) out += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
      return out;
    };
    return `ADM-${chunk(4)}-${chunk(4)}`;
  }

  function requireOwnerAuth(req: express.Request, res: express.Response, next: express.NextFunction): void {
    if (!verifyOwnerToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Owner sign-in required. Please enter your owner password.' });
      return;
    }
    next();
  }

  app.get('/api/admin/status', (req, res) => {
    const envSet = Boolean(getEnvAdminPasscode());
    const hasClaimed = Boolean(adminStore.ownerHash && adminStore.ownerSalt);
    res.json({
      needsSetup: !envSet && !hasClaimed,
      usingEnvPasscode: envSet,
      authenticated: verifyOwnerToken(req.headers.authorization),
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const ip = getClientKey(req);
    if (!checkRateLimit(`setup:${ip}`, 8, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    if (getEnvAdminPasscode()) {
      res.status(409).json({ error: 'Owner password is already configured in server settings.' });
      return;
    }
    if (adminStore.ownerHash && adminStore.ownerSalt) {
      res.status(409).json({ error: 'Owner password has already been claimed. Please sign in.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    const saltHex = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPassword(password, saltHex).toString('hex');
    adminStore.ownerSalt = saltHex;
    adminStore.ownerHash = hashHex;
    saveAdminStore();
    res.status(201).json({ token: signOwnerToken(), role: 'owner' });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = getClientKey(req);
    if (!checkRateLimit(`login:${ip}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many failed attempts. Please wait a few minutes.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128) {
      res.status(400).json({ error: 'Enter your owner password.' });
      return;
    }
    const envPass = getEnvAdminPasscode();
    let ok = false;
    if (envPass) {
      ok = verifyAgainstEnvPasscode(password, envPass);
    } else if (adminStore.ownerHash && adminStore.ownerSalt) {
      ok = verifyAgainstScrypt(password, adminStore.ownerSalt, adminStore.ownerHash);
    } else {
      res.status(409).json({ error: 'Owner password is not set yet. Complete setup first.' });
      return;
    }
    if (!ok) {
      res.status(401).json({ error: 'Incorrect owner password.' });
      return;
    }
    res.json({ token: signOwnerToken(), role: 'owner' });
  });

  app.get('/api/admin/gifts', requireOwnerAuth, (_req, res) => {
    res.json({ gifts: adminStore.gifts.slice().reverse() });
  });

  app.post('/api/admin/gifts', requireOwnerAuth, (req, res) => {
    const rawLabel = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const label = rawLabel.slice(0, 32) || 'Friend Gift';
    const rawMaxUses = Number(req.body?.maxUses);
    const maxUses = Number.isFinite(rawMaxUses) ? Math.max(0, Math.min(100, Math.floor(rawMaxUses))) : 1;
    const rawBonusCoins = Number(req.body?.bonusCoins);
    const bonusCoins = Number.isFinite(rawBonusCoins)
      ? Math.max(0, Math.min(100000, Math.floor(rawBonusCoins)))
      : 0;

    let code = generateGiftCode();
    let tries = 0;
    while (adminStore.gifts.some((g) => g.code === code) && tries < 10) {
      code = generateGiftCode();
      tries += 1;
    }

    const record: GiftCodeRecord = {
      id: `gift-${crypto.randomBytes(6).toString('hex')}`,
      code,
      label,
      maxUses,
      usesRemaining: maxUses,
      usesCount: 0,
      bonusCoins,
      revoked: false,
      createdAt: new Date().toISOString(),
      redeemedBy: [],
    };
    adminStore.gifts.push(record);
    if (adminStore.gifts.length > 200) {
      adminStore.gifts.splice(0, adminStore.gifts.length - 200);
    }
    saveAdminStore();
    res.status(201).json({ gift: record });
  });

  app.delete('/api/admin/gifts/:id', requireOwnerAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
      res.status(400).json({ error: 'Invalid gift code ID.' });
      return;
    }
    const target = adminStore.gifts.find((g) => g.id === id);
    if (!target) {
      res.status(404).json({ error: 'Gift code not found.' });
      return;
    }
    target.revoked = true;
    saveAdminStore();
    res.json({ ok: true, id });
  });

  app.post('/api/gifts/redeem', (req, res) => {
    const ip = getClientKey(req);
    if (!checkRateLimit(`redeem:${ip}`, 15, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many code attempts. Please wait a moment.' });
      return;
    }
    const normalized = typeof req.body?.code === 'string'
      ? req.body.code.trim().toUpperCase().replace(/\s+/g, '')
      : '';
    if (!normalized || normalized.length < 4 || normalized.length > 32) {
      res.status(400).json({ error: 'Enter a valid gift code (example: ADM-XXXX-XXXX).' });
      return;
    }
    const playerNameRaw = typeof req.body?.playerName === 'string' ? req.body.playerName.trim() : '';
    const redeemer = playerNameRaw.slice(0, 24) || 'Player';

    const record = adminStore.gifts.find((g) => g.code.toUpperCase() === normalized);
    if (!record) {
      res.status(404).json({ error: 'Gift code not found. Double-check the letters and dashes.' });
      return;
    }
    if (record.revoked) {
      res.status(410).json({ error: 'That gift code has been revoked by the owner.' });
      return;
    }
    if (record.maxUses > 0 && record.usesRemaining <= 0) {
      res.status(409).json({ error: 'That gift code has already been used up.' });
      return;
    }

    if (record.maxUses > 0) {
      record.usesRemaining = Math.max(0, record.usesRemaining - 1);
    }
    record.usesCount += 1;
    record.redeemedBy.push({ name: redeemer, at: new Date().toISOString() });
    if (record.redeemedBy.length > 50) {
      record.redeemedBy.splice(0, record.redeemedBy.length - 50);
    }
    saveAdminStore();

    res.json({
      ok: true,
      grantAdmin: true,
      grantTitle: 'gifted-admin',
      label: record.label,
      bonusCoins: record.bonusCoins,
    });
  });

  app.get('/api/servers', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => r.kind === 'public' || r.players.size > 0)
      .map((r) => ({
        roomId: r.roomId,
        code: r.code,
        kind: r.kind,
        name: r.kind === 'public' ? r.name : `Private · ${r.code}`,
        playerCount: r.players.size,
        maxPlayers: r.maxPlayers,
        dummyCount: r.dummies.size,
      }));
    res.json({ servers: list });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const rawCode = String(req.params.code || '');
    const room = resolveRoomByCode(rawCode, 'auto');
    if (!room) {
      const normalized = normalizeRoomCode(rawCode);
      res.status(404).json({
        found: false,
        code: normalized,
        message: normalized
          ? `Room "${normalized}" was not found or expired.`
          : 'Enter a valid room code or invite link.',
      });
      return;
    }
    res.json({
      found: true,
      roomId: room.roomId,
      code: room.code,
      kind: room.kind,
      name: room.kind === 'public' ? room.name : `Private · ${room.code}`,
      playerCount: room.players.size,
      maxPlayers: room.maxPlayers,
      full: room.players.size >= room.maxPlayers,
    });
  });

  const parseAiJson = (rawText?: string): Record<string, unknown> => {
    const trimmed = (rawText || '').trim();
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const cleaned = (fenceMatch ? fenceMatch[1] : trimmed).trim();
    if (!cleaned) return {};
    try {
      return JSON.parse(cleaned) as Record<string, unknown>;
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end > start) {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      }
      throw new Error('Malformed JSON from AI response');
    }
  };

  app.post('/api/ai-assistant', async (req, res) => {
    try {
      const geminiClient = getGeminiClient();
      if (!geminiClient) {
        res.status(503).json({
          error: 'AI is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets and restart.',
        });
        return;
      }

      const mode = req.body?.mode === 'coach' ? 'coach' : 'build';
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 600) : '';
      const fighterName = typeof req.body?.fighterName === 'string' ? req.body.fighterName.trim().slice(0, 48) : 'Yuji';
      const fighterSummary = typeof req.body?.fighterSummary === 'string' ? req.body.fighterSummary.trim().slice(0, 320) : '';

      if (!prompt) {
        res.status(400).json({ error: 'Please describe what you want to build or ask.' });
        return;
      }

      const jjkLore =
        'Deep Jujutsu Kaisen canon knowledge: Satoru Gojo (Limitless, Infinity, Lapse Blue, Reversal Red, Hollow Purple, Domain: Unlimited Void), Ryomen Sukuna (Shrine, Dismantle, Cleave, Divine Flame Fuga, World-Cutting Slash, Domain: Malevolent Shrine; Meguna Ten Shadows + Beast Agito + Mahoraga; Heian 4-arm True Form + Kamutoke), Yuji Itadori (Divergent Fist, Black Flash chain, Manji Kick, Shrine slashes), Megumi Fushiguro (Ten Shadows, Divine Dogs, Nue, Toad, Piercing Ox, Mahoraga, Domain: Chimera Shadow Garden), Yuta Okkotsu (Rika, Copy, Cursed Speech, Pure Love Beam, Domain: Authentic Mutual Love), Toji Fushiguro / Maki Zenin (Heavenly Restriction, Inverted Spear of Heaven, Split Soul Katana, Playful Cloud), Kinji Hakari (Idle Death Gamble Jackpot, Rough Energy, Shutter Doors), Hajime Kashimo (Lightning Discharge, Mythical Beast Amber), Mahito (Idle Transfiguration, Body Repel, Domain: Self-Embodiment of Perfection), Choso (Blood Manipulation, Piercing Blood, Supernova, Flowing Red Scale), Aoi Todo (Boogie Woogie swap), Kento Nanami (7:3 Ratio Collapse), Naoya Zenin (24 FPS Projection Sorcery), Hiromi Higuruma (Deadly Sentencing, Executioner Sword), Jogo (Disaster Flames, Ember Insects, Maximum Meteor, Coffin of the Iron Mountain), Dagon (Death Swarm, Horizon of the Captivating Skandha), Uraume (Ice Formation, Frost Calm), Yuki Tsukumo (Star Rage, Garuda, Black Hole), Suguru Geto / Kenjaku (Cursed Spirit Manipulation, Uzumaki, Anti-Gravity), Yorozu (Liquid Metal, Bug Armor, True Sphere, Threefold Affliction), Atsuya Kusakabe (New Shadow Style Simple Domain, Batto Sword Drawing).';

      const callWithRetry = async <T,>(fn: () => Promise<T>): Promise<T> => {
        try {
          return await fn();
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (/403|API_KEY|INVALID_ARGUMENT|400/i.test(msg)) throw err;
          return await fn();
        }
      };

      if (mode === 'coach') {
        const parsed = await callWithRetry(async () => {
          const interaction = await geminiClient.interactions.create({
            model: 'gemini-helium',
            system_instruction: `You are a sharp, accurate Jujutsu Kaisen & Shibuya Shenanigans combat coach. ${jjkLore} Game mechanics: 1000 HP for every fighter, 3 rechargeable dash charges [Q], 3 rechargeable combo-escape evasive charges, block [F], M1 4-hit combos, 4 skills [1-4], R Special, G Awakening / Domain Expansion, and Stage-2 Super Ultimates. Keep advice punchy, lore-accurate, and practical.`,
            input: `Active fighter: ${fighterName}. ${fighterSummary}\nPlayer question: ${prompt}`,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  reply: { type: 'string' },
                  tips: { type: 'array', items: { type: 'string' } },
                },
                required: ['reply', 'tips'],
              },
            },
          });
          return parseAiJson(interaction.output_text);
        });
        res.json({
          reply: String(parsed.reply || 'Here are my top tips for your matchup.'),
          tips: Array.isArray(parsed.tips) ? parsed.tips.slice(0, 5).map(String) : [],
        });
        return;
      }

      const parsed = await callWithRetry(async () => {
        const interaction = await geminiClient.interactions.create({
          model: 'gemini-helium',
          system_instruction: `You are the Shibuya Shenanigans AI Fighter & Domain Architect. ${jjkLore} Turn the player idea into an accurate, balanced, hype, playable custom fighter blueprint with 4 base moves, 4 awakened moves, a Domain Expansion, and a Super Ultimate. Use valid 6-digit hex colors (like #38bdf8). For baseTemplateId pick one of: gojo, yuji, sukuna, heian_sukuna, meguna, yuta, megumi, kashimo, hakari, toji, mahito, choso, todo, nanami, naoya, higuruma, jogo, dagon, uraume, yuki, geto, kenjaku, yorozu, maki, kusakabe, goku, naruto, luffy, ichigo, tanjiro, deku, sonic. For move kind pick from: pull-orb, repel-blast, rapid-rush, launcher-kick, combo-rush, ground-slam, divergent-hit, counter, volley, crush-doors, uppercut-surge, dive-kick, slash-wave, cleave-grab, beam, hold-beam, domain-cast, world-slash, radial-slashes, meteor-drop.`,
          input: `Player request: ${prompt}`,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reply: { type: 'string' },
                blueprint: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    title: { type: 'string' },
                    baseTemplateId: { type: 'string' },
                    primaryColor: { type: 'string' },
                    secondaryColor: { type: 'string' },
                    glowColor: { type: 'string' },
                    hairColor: { type: 'string' },
                    outfitColor: { type: 'string' },
                    accentOutfitColor: { type: 'string' },
                    specialName: { type: 'string' },
                    specialSummary: { type: 'string' },
                    awakeningName: { type: 'string' },
                    awakeningTitle: { type: 'string' },
                    domainEnabled: { type: 'boolean' },
                    domainName: { type: 'string' },
                    domainDescription: { type: 'string' },
                    baseMoves: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          kind: { type: 'string' },
                          damage: { type: 'number' },
                          cooldown: { type: 'number' },
                          color: { type: 'string' },
                          summary: { type: 'string' },
                        },
                        required: ['name', 'kind', 'damage', 'cooldown', 'color', 'summary'],
                      },
                    },
                    awakenedMoves: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          kind: { type: 'string' },
                          damage: { type: 'number' },
                          cooldown: { type: 'number' },
                          color: { type: 'string' },
                          summary: { type: 'string' },
                        },
                        required: ['name', 'kind', 'damage', 'cooldown', 'color', 'summary'],
                      },
                    },
                    superUltTitle: { type: 'string' },
                    superUltCastName: { type: 'string' },
                    superUltDamage: { type: 'number' },
                  },
                  required: [
                    'name', 'title', 'baseTemplateId', 'primaryColor', 'secondaryColor',
                    'specialName', 'awakeningName', 'domainEnabled', 'domainName',
                    'domainDescription', 'baseMoves', 'awakenedMoves',
                    'superUltTitle', 'superUltCastName', 'superUltDamage',
                  ],
                },
              },
              required: ['reply', 'blueprint'],
            },
          },
        });
        return parseAiJson(interaction.output_text);
      });
      res.json({
        reply: String(parsed.reply || 'I forged your custom fighter and Domain! Click Save & Equip to test it.'),
        blueprint: parsed.blueprint,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI request failed.';
      console.error('[ai-assistant] error:', msg);
      res.status(502).json({
        error: msg.includes('403') || msg.includes('API_KEY')
          ? 'Please verify your API key in Settings > Secrets.'
          : msg.includes('429')
          ? 'AI rate limit reached. Please wait a moment and try again.'
          : 'AI encountered an error generating that response. Please try again.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await createViteServerModule();
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const wsAlive = new WeakMap<WebSocket, boolean>();

  // Heartbeat every 20s to keep reverse-proxy sockets healthy and prune dead peers
  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      if (wsAlive.get(client) === false) {
        client.terminate();
        continue;
      }
      wsAlive.set(client, false);
      try {
        client.ping();
      } catch {
        client.terminate();
      }
    }
  }, 20000);
  wss.on('close', () => clearInterval(heartbeatInterval));

  wss.on('connection', (ws) => {
    wsAlive.set(ws, true);
    ws.on('pong', () => {
      wsAlive.set(ws, true);
    });

    let joinedRoom: RoomState | null = null;
    let playerId: string | null = null;

    ws.on('message', (raw) => {
      wsAlive.set(ws, true);
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      if (type === 'join') {
        const roomType: 'public' | 'private' | 'auto' =
          msg.roomType === 'private' ? 'private' : msg.roomType === 'auto' ? 'auto' : 'public';
        const requestedCode = normalizeRoomCode(msg.roomCode);
        const createPrivate = Boolean(msg.createPrivate);
        const charId = String(msg.characterId || 'gojo');
        const clientId = String(msg.clientId || '')
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 40) || undefined;
        const playerName =
          String(msg.playerName || 'Sorcerer')
            .trim()
            .slice(0, 18) || 'Sorcerer';

        let targetRoom: RoomState | undefined;
        if (roomType === 'public') {
          if (requestedCode) {
            targetRoom = resolveRoomByCode(requestedCode, 'public');
          }
          if (!targetRoom) {
            const publicRooms = Array.from(rooms.values()).filter((r) => r.kind === 'public');
            targetRoom =
              publicRooms.find((r) => r.players.size < r.maxPlayers) ||
              createRoom(
                'public',
                `SHIBUYA-${publicRooms.length + 1}`,
                `Shibuya Crossing #${publicRooms.length + 1}`,
                null
              );
          }
        } else if (roomType === 'auto') {
          if (createPrivate) {
            let code = requestedCode || makeRoomCode();
            while (rooms.has(`priv-${code}`) || rooms.has(`pub-${code}`)) {
              code = makeRoomCode();
            }
            targetRoom = createRoom('private', code, `Private Arena (${code})`, null);
          } else if (requestedCode) {
            targetRoom = resolveRoomByCode(requestedCode, 'auto');
            if (!targetRoom) {
              sendJson(ws, {
                type: 'error_msg',
                message: `Room "${requestedCode}" was not found or expired. Double-check the code or ask your friend for a fresh invite link.`,
              });
              return;
            }
          } else {
            const publicRooms = Array.from(rooms.values()).filter((r) => r.kind === 'public');
            targetRoom =
              publicRooms.find((r) => r.players.size < r.maxPlayers) ||
              createRoom(
                'public',
                `SHIBUYA-${publicRooms.length + 1}`,
                `Shibuya Crossing #${publicRooms.length + 1}`,
                null
              );
          }
        } else {
          if (createPrivate || !requestedCode) {
            let code = requestedCode || makeRoomCode();
            while (rooms.has(`priv-${code}`) || rooms.has(`pub-${code}`)) {
              code = makeRoomCode();
            }
            targetRoom = createRoom('private', code, `Private Arena (${code})`, null);
          } else {
            targetRoom = resolveRoomByCode(requestedCode, 'private');
            if (!targetRoom) {
              sendJson(ws, {
                type: 'error_msg',
                message: `Private server "${requestedCode}" not found or expired.`,
              });
              return;
            }
          }
        }

        // If this socket was previously attached to another room, clean it up cleanly
        if (joinedRoom && playerId && joinedRoom !== targetRoom) {
          joinedRoom.players.delete(playerId);
          joinedRoom.sockets.delete(playerId);
          if (joinedRoom.kind === 'private' && joinedRoom.players.size === 0) {
            joinedRoom.emptySince = Date.now();
          }
        }

        // Reconnect support: if same clientId is already inside targetRoom, replace stale socket and keep stats
        let existingPlayer: PlayerRecord | undefined;
        if (clientId) {
          for (const p of targetRoom.players.values()) {
            if (p.clientId === clientId) {
              existingPlayer = p;
              break;
            }
          }
        }

        if (!existingPlayer && targetRoom.players.size >= targetRoom.maxPlayers) {
          sendJson(ws, { type: 'error_msg', message: 'This Shibuya server is currently full.' });
          return;
        }

        let isReconnect = false;
        let player: PlayerRecord;
        if (existingPlayer) {
          isReconnect = true;
          playerId = existingPlayer.id;
          const oldWs = targetRoom.sockets.get(existingPlayer.id);
          if (oldWs && oldWs !== ws) {
            try {
              oldWs.close(4000, 'Replaced by reconnect');
            } catch {
              // ignore
            }
          }
          existingPlayer.name = playerName;
          existingPlayer.characterId = charId;
          player = existingPlayer;
        } else {
          playerId = `p-${Math.random().toString(36).slice(2, 10)}`;
          const spawnAng = Math.random() * Math.PI * 2;
          const maxHp = getMaxHp(charId);
          player = {
            id: playerId,
            clientId,
            name: playerName,
            characterId: charId,
            x: Math.cos(spawnAng) * 14,
            y: 0,
            z: Math.sin(spawnAng) * 14,
            yaw: Math.atan2(-Math.cos(spawnAng), -Math.sin(spawnAng)),
            vx: 0,
            vy: 0,
            vz: 0,
            hp: maxHp,
            maxHp,
            ult: targetRoom.psSettings.infiniteUlt ? 100 : 0,
            awakened: false,
            mahoragaActive: false,
            superAwakened: false,
            blocking: false,
            invulnerable: false,
            guardBrokenTimer: 0,
            hitstunTimer: 0,
            framedTimer: 0,
            critMarkedTimer: 0,
            actionType: null,
            actionMoveId: null,
            m1Step: 0,
            actionElapsed: 0,
            animTime: 0,
            kills: 0,
            deaths: 0,
            isBot: false,
            respawnTimer: 0,
            lastMoveAt: {},
          };
        }

        // Assign or restore host ownership in private rooms
        if (targetRoom.kind === 'private') {
          if (!targetRoom.ownerId || (clientId && targetRoom.ownerClientId === clientId)) {
            targetRoom.ownerId = playerId;
            if (clientId) targetRoom.ownerClientId = clientId;
          } else if (!targetRoom.players.has(targetRoom.ownerId)) {
            targetRoom.ownerId = playerId;
            if (clientId) targetRoom.ownerClientId = clientId;
          }
        }

        joinedRoom = targetRoom;
        joinedRoom.emptySince = null;
        joinedRoom.players.set(playerId, player);
        joinedRoom.sockets.set(playerId, ws);

        const snap = buildSnapshot(joinedRoom);
        sendJson(ws, {
          type: 'joined',
          playerId,
          roomId: joinedRoom.roomId,
          roomCode: joinedRoom.code,
          roomKind: joinedRoom.kind,
          isOwner: joinedRoom.ownerId === playerId,
          psSettings: joinedRoom.psSettings,
          snapshot: snap,
        });

        broadcastRoom(joinedRoom, {
          type: 'room_state',
          ...snap,
        });

        if (!isReconnect) {
          broadcastRoom(joinedRoom, {
            type: 'chat_msg',
            id: `sys-${joinedRoom.chatSeq++}`,
            sender: 'SHIBUYA SERVER',
            text: `${player.name} (${charId.toUpperCase()}) entered ${joinedRoom.kind === 'public' ? joinedRoom.name : `Private Server ${joinedRoom.code}`}.`,
            color: '#38BDF8',
            system: true,
          });
        }
        return;
      }

      if (!joinedRoom || !playerId) return;
      const actor = joinedRoom.players.get(playerId);
      if (!actor) return;

      if (type === 'switch_character') {
        const nextChar = String(msg.characterId || actor.characterId);
        actor.characterId = nextChar;
        actor.maxHp = getMaxHp(nextChar);
        actor.hp = actor.maxHp;
        actor.awakened = false;
        actor.mahoragaActive = false;
        actor.superAwakened = false;
        actor.ult = joinedRoom.psSettings.infiniteUlt ? 100 : 0;
        broadcastRoom(joinedRoom, {
          type: 'chat_msg',
          id: `sys-${joinedRoom.chatSeq++}`,
          sender: 'SHIBUYA SERVER',
          text: `${actor.name} switched to ${nextChar.toUpperCase()}.`,
          color: '#FBBF24',
          system: true,
        });
        return;
      }

      if (type === 'player_input') {
        const freezeActive = Boolean(actor.swapFreezeUntil && Date.now() < actor.swapFreezeUntil);
        if (!freezeActive) {
          actor.x = clamp(Number(msg.x) || 0, -41.5, 41.5);
          actor.y = clamp(Number(msg.y) || 0, 0, 32);
          actor.z = clamp(Number(msg.z) || 0, -41.5, 41.5);
          actor.yaw = Number(msg.yaw) || 0;
          actor.vx = Number(msg.vx) || 0;
          actor.vy = Number(msg.vy) || 0;
          actor.vz = Number(msg.vz) || 0;
        }
        actor.blocking = Boolean(msg.blocking);
        actor.invulnerable = Boolean(msg.invulnerable) && actor.hp > 0;
        const nextAwakened = Boolean(msg.awakened);
        if (nextAwakened && !actor.awakened) {
          actor.ult = 0;
        }
        actor.awakened = nextAwakened;
        actor.mahoragaActive = Boolean(msg.mahoragaActive);
        actor.superAwakened = Boolean(msg.superAwakened);
        actor.actionType = msg.actionType ? String(msg.actionType) : null;
        actor.actionMoveId = msg.actionMoveId ? String(msg.actionMoveId) : null;
        actor.m1Step = Number(msg.m1Step) || 0;
        actor.actionElapsed = Number(msg.actionElapsed) || 0;
        actor.animTime = Number(msg.animTime) || 0;
        if (msg.tojiWeapon === 'katana' || msg.tojiWeapon === 'spear' || msg.tojiWeapon === 'playful') {
          actor.tojiWeapon = msg.tojiWeapon;
        }
        return;
      }

      if (type === 'boogie_swap') {
        if (actor.hp <= 0 || actor.hitstunTimer > 0.15 || actor.framedTimer > 0.1) return;
        const targetId = String(msg.targetId || '');
        const target = joinedRoom.players.get(targetId) || joinedRoom.dummies.get(targetId);
        if (!target || target.id === actor.id || target.hp <= 0 || target.invulnerable) return;
        if (Math.hypot(target.x - actor.x, target.z - actor.z) > 34) return;

        const oldAx = actor.x;
        const oldAy = actor.y;
        const oldAz = actor.z;
        const oldTx = target.x;
        const oldTy = target.y;
        const oldTz = target.z;

        actor.x = oldTx;
        actor.y = oldTy;
        actor.z = oldTz;
        target.x = oldAx;
        target.y = oldAy;
        target.z = oldAz;

        actor.yaw = Math.atan2(target.x - actor.x, target.z - actor.z);
        target.yaw = Math.atan2(actor.x - target.x, actor.z - target.z);
        actor.vx = 0;
        actor.vy = 0;
        actor.vz = 0;
        target.vx = 0;
        target.vy = 0;
        target.vz = 0;
        const nowMs = Date.now();
        actor.swapFreezeUntil = nowMs + 280;
        target.swapFreezeUntil = nowMs + 380;

        if (!target.blocking && target.hitstunTimer <= 0) {
          target.hitstunTimer = 0.25;
        }

        sendJson(ws, {
          type: 'boogie_swapped',
          x: actor.x,
          y: actor.y,
          z: actor.z,
          yaw: actor.yaw,
          swappedWithTarget: false,
        });

        if (!target.isBot) {
          const targetWs = joinedRoom.sockets.get(target.id);
          if (targetWs) {
            sendJson(targetWs, {
              type: 'boogie_swapped',
              x: target.x,
              y: target.y,
              z: target.z,
              yaw: target.yaw,
              shooterName: actor.name,
              swappedWithTarget: true,
            });
          }
        }

        for (const pos of [
          [oldAx, oldAy + 1.4, oldAz],
          [oldTx, oldTy + 1.4, oldTz],
        ]) {
          broadcastRoom(joinedRoom, {
            type: 'vfx_event',
            actorId: actor.id,
            actorName: actor.name,
            characterId: actor.characterId,
            moveId: 'boogie-woogie',
            moveKind: 'special',
            moveName: 'Boogie Woogie',
            color: '#38BDF8',
            accentColor: '#FBBF24',
            origin: pos,
            dir: [Math.sin(actor.yaw), 0, Math.cos(actor.yaw)],
            radius: 3.0,
            range: 3.0,
            duration: 0.45,
            hits: [],
          });
        }
        return;
      }

      if (type === 'cast_move') {
        if (actor.hp <= 0 || actor.hitstunTimer > 0.15 || actor.framedTimer > 0.1) return;
        const moveId = String(msg.moveId || 'm1');
        const moveKind = String(msg.moveKind || 'm1');
        const moveName = String(msg.moveName || 'Strike');
        const color = String(msg.color || '#38BDF8');
        const accentColor = String(msg.accentColor || '#FFFFFF');
        const originRaw = Array.isArray(msg.origin) ? msg.origin : [actor.x, actor.y + 1.4, actor.z];
        const dirRaw = Array.isArray(msg.dir) ? msg.dir : [Math.sin(actor.yaw), 0, Math.cos(actor.yaw)];
        const ox = clamp(Number(originRaw[0]) || actor.x, -48, 48);
        const oy = clamp(Number(originRaw[1]) || actor.y + 1.4, 0, 35);
        const oz = clamp(Number(originRaw[2]) || actor.z, -48, 48);
        const dirLen = Math.hypot(Number(dirRaw[0]) || 0, Number(dirRaw[1]) || 0, Number(dirRaw[2]) || 1) || 1;
        const dx = (Number(dirRaw[0]) || 0) / dirLen;
        const dy = (Number(dirRaw[1]) || 0) / dirLen;
        const dz = (Number(dirRaw[2]) || 1) / dirLen;

        const baseDamage = clamp(Number(msg.damage) || 0, 0, 999);
        const range = clamp(Number(msg.range) || 4, 1.5, 42);
        const radius = clamp(Number(msg.radius) || 2.2, 1.2, 18);
        const guardBreak = Boolean(msg.guardBreak);
        const unblockable = Boolean(msg.unblockable);
        const isBeam = Boolean(msg.isBeam);
        const isVerticalBeam = Boolean(msg.isVerticalBeam);
        const isDomain = Boolean(msg.isDomain);
        const isBlackFlash = Boolean(msg.isBlackFlash);
        const duration = clamp(Number(msg.duration) || 0.5, 0.2, 3.0);

        let effMoveId = moveId;
        let effMoveKind = moveKind;
        let effMoveName = moveName;
        let effColor = color;
        let effAccent = accentColor;
        let effOx = ox;
        let effOy = oy;
        let effOz = oz;
        let effDamage = baseDamage;
        let effRadius = radius;
        let effGuardBreak = guardBreak;
        let effUnblockable = unblockable;
        let effBlackFlash = isBlackFlash;
        let isUnlimitedPurple200 = false;
        const isYukiSuperBlackHole =
          moveId === 'yuki-super-black-hole' && actor.characterId === 'yuki' && actor.superAwakened;
        if (isYukiSuperBlackHole) {
          effMoveKind = 'target-swarm';
          effMoveName = 'Maximum: Black Hole';
          effColor = '#EC4899';
          effAccent = '#F59E0B';
          effDamage = Math.max(999, Math.round(actor.maxHp));
          effRadius = 22;
          effGuardBreak = true;
          effUnblockable = true;
          effBlackFlash = true;
        }
        let redShotOrigin: [number, number, number] | undefined;

        if (actor.blueSingularity && Date.now() > actor.blueSingularity.expiresAt) {
          actor.blueSingularity = null;
        }

        if (
          actor.characterId === 'gojo' &&
          actor.blueSingularity &&
          (moveId === 'twin-red' || moveId === 'reversal-red' || moveId === 'super-gojo')
        ) {
          const orb = actor.blueSingularity;
          const dRay = checkSegmentSphereDist(ox, oy, oz, dx, dy, dz, Math.max(range, 42), orb.x, orb.y, orb.z);
          const dDirect = Math.hypot(orb.x - ox, orb.z - oz);
          if (dRay <= 8.5 || dDirect <= 9.5) {
            isUnlimitedPurple200 = true;
            redShotOrigin = [ox, oy, oz];
            actor.blueSingularity = null;
            effMoveId = 'unlimited-purple-200';
            effMoveKind = 'repel-blast';
            effMoveName = '200% Hollow Purple';
            effColor = '#A855F7';
            effAccent = '#38BDF8';
            effOx = orb.x;
            effOy = orb.y;
            effOz = orb.z;
            effDamage = actor.superAwakened ? 235 : 195;
            effRadius = 21;
            effGuardBreak = true;
            effUnblockable = true;
            effBlackFlash = true;
            broadcastRoom(joinedRoom, {
              type: 'blue_singularity',
              active: false,
              actorId: actor.id,
            });
          }
        }

        if (isDomain) {
          if (joinedRoom.domainActive) {
            const oldDom = joinedRoom.domainActive;
            broadcastRoom(joinedRoom, {
              type: 'domain_shatter',
              x: oldDom.x,
              z: oldDom.z,
              radius: oldDom.radius,
              color: oldDom.color,
              title: oldDom.title,
              reason: oldDom.ownerId !== actor.id ? 'DOMAIN CLASH SHATTERED!' : 'DOMAIN REPLACED!',
            });
          }
          const openDomainChars = new Set(['sukuna', 'yuji', 'kenjaku', 'megumi']);
          const baseDur = joinedRoom.psSettings.domainDuration || 14;
          const charDur =
            actor.characterId === 'gojo'
              ? Math.max(8, baseDur - 3)
              : actor.characterId === 'hakari'
              ? baseDur + 4
              : baseDur;
          joinedRoom.domainActive = {
            ownerId: actor.id,
            ownerName: actor.name,
            characterId: actor.characterId,
            title: moveName.toUpperCase(),
            color,
            x: clamp(actor.x, -26, 26),
            y: actor.y,
            z: clamp(actor.z, -26, 26),
            radius: 19,
            timer: charDur,
            maxTimer: charDur,
            barrierHp: 340,
            maxBarrierHp: 340,
            hasBarrier: !openDomainChars.has(actor.characterId),
            tickAccum: 0,
          };
        } else if (
          joinedRoom.domainActive &&
          joinedRoom.domainActive.hasBarrier &&
          joinedRoom.domainActive.ownerId !== actor.id &&
          (effDamage >= 28 || effGuardBreak || isBeam || effBlackFlash || isYukiSuperBlackHole)
        ) {
          const dom = joinedRoom.domainActive;
          const dEdge = isUnlimitedPurple200 || isYukiSuperBlackHole
            ? Math.hypot(effOx - dom.x, effOz - dom.z) - effRadius
            : Math.abs(Math.hypot(actor.x - dom.x, actor.z - dom.z) - dom.radius);
          if (dEdge <= range + 4 || Math.hypot(effOx - dom.x, effOz - dom.z) <= dom.radius + effRadius) {
            dom.barrierHp = Math.max(0, dom.barrierHp - (isUnlimitedPurple200 || isYukiSuperBlackHole ? 220 : Math.max(30, effDamage * 0.9)));
          }
        }

        // Destructible Shibuya props!
        const brokenNow: string[] = [];
        if (joinedRoom.psSettings.destructibleMap && (effDamage >= 12 || effGuardBreak || isBeam || isDomain || isUnlimitedPurple200 || isYukiSuperBlackHole)) {
          const checkReach = isBeam ? range : Math.min(range, 14);
          for (const prop of DESTRUCTIBLE_PROPS) {
            if (joinedRoom.destroyedProps.has(prop.id)) continue;
            const isBuildingChunk = prop.id.startsWith('bldg-');
            const hitCheck = isBuildingChunk
              ? (isUnlimitedPurple200 || isYukiSuperBlackHole || isDomain
                  ? Math.hypot(prop.x - effOx, prop.z - effOz)
                  : isBeam
                  ? checkSegmentSphereDist(effOx, 1, effOz, dx, 0, dz, checkReach, prop.x, 1, prop.z)
                  : Math.hypot(prop.x - (effOx + dx * Math.min(4.5, range * 0.55)), prop.z - (effOz + dz * Math.min(4.5, range * 0.55))))
              : (isUnlimitedPurple200 || isYukiSuperBlackHole
                  ? Math.hypot(prop.x - effOx, prop.z - effOz)
                  : isBeam
                  ? checkSegmentSphereDist(effOx, 1, effOz, dx, 0, dz, checkReach, prop.x, 1, prop.z)
                  : Math.hypot(prop.x - (effOx + dx * Math.min(4, range * 0.5)), prop.z - (effOz + dz * Math.min(4, range * 0.5))));
            if (hitCheck <= effRadius + prop.radius + (isBuildingChunk ? 2.2 : 1.5)) {
              joinedRoom.destroyedProps.set(prop.id, Date.now() + (isBuildingChunk ? 28000 : 18000));
              brokenNow.push(prop.id);
            }
          }
          if (brokenNow.length > 0) {
            broadcastRoom(joinedRoom, {
              type: 'prop_destroy',
              propIds: brokenNow,
              origin: isUnlimitedPurple200 ? [effOx, effOy, effOz] : [effOx + dx * 3, effOy, effOz + dz * 3],
            });
          }
        }

        // Hit detection against players & dummies
        const hits: Array<{
          targetId: string;
          damage: number;
          guardBroken: boolean;
          label?: string;
          newHp: number;
          maxHp: number;
          kb: [number, number, number];
        }> = [];
        let targetPos: [number, number, number] | undefined = redShotOrigin;
        let spawnedBlueSingularity: { x: number; y: number; z: number; expiresAt: number } | null = null;

        const candidates = [...joinedRoom.players.values(), ...joinedRoom.dummies.values()];
        for (const t of candidates) {
          if (t.id === actor.id || t.hp <= 0 || t.invulnerable) continue;

          let hit = false;
          if (isUnlimitedPurple200 || isYukiSuperBlackHole) {
            hit = Math.hypot(t.x - effOx, t.z - effOz) <= effRadius;
          } else if (isDomain) {
            hit = Math.hypot(t.x - actor.x, t.z - actor.z) <= 19;
          } else if (isVerticalBeam || effMoveKind === 'target-swarm' || effMoveKind === 'target-pull' || effMoveKind === 'target-slash' || effMoveKind === 'swarm-bite' || effMoveKind === 'crush-doors' || effMoveKind === 'meteor-drop') {
            const dist = Math.hypot(t.x - effOx, t.z - effOz);
            hit = dist <= Math.max(range, effRadius + 3.5);
          } else if (isBeam || effMoveKind === 'slash-wave' || effMoveKind === 'world-slash' || effMoveKind === 'fuga-arrow' || effMoveKind === 'repel-blast' || effMoveKind === 'pull-orb' || effMoveKind === 'volley' || effMoveKind === 'supernova-burst') {
            const dist = checkSegmentSphereDist(effOx, effOy, effOz, dx, dy, dz, range, t.x, t.y + 1.3, t.z);
            hit = dist <= effRadius + 1.6;
          } else {
            // Melee cone / sphere in front of actor
            const tx = t.x - effOx;
            const ty = (t.y + 1.2) - effOy;
            const tz = t.z - effOz;
            const d = Math.hypot(tx, ty, tz);
            if (d <= range + 1.2) {
              const dot = d > 0.01 ? (tx * dx + ty * dy + tz * dz) / d : 1;
              hit = dot >= 0.15 || d <= 2.4;
            }
          }

          if (!hit || effDamage <= 0) continue;

          if (!isUnlimitedPurple200) {
            targetPos = [t.x, t.y + 1.4, t.z];
          }
          let dmg = effDamage;
          let guardBroken = false;
          let label: string | undefined = isUnlimitedPurple200
            ? '200% PURPLE!'
            : isYukiSuperBlackHole
            ? 'BLACK HOLE!'
            : undefined;

          const atkDotVictimFwd = Math.sin(t.yaw) * dx + Math.cos(t.yaw) * dz;
          const isPivotFlank = !isBeam && !isDomain && !isUnlimitedPurple200 && atkDotVictimFwd > 0.45 && Math.hypot(t.x - actor.x, t.z - actor.z) <= 6.5;

          if (t.blocking && !effUnblockable && !isPivotFlank) {
            if (effGuardBreak) {
              t.blocking = false;
              t.guardBrokenTimer = 1.2;
              t.hitstunTimer = 1.2;
              dmg = effDamage * 0.75;
              guardBroken = true;
              label = 'GUARD BREAK!';
            } else {
              dmg = effDamage * 0.15;
              label = 'BLOCKED';
            }
          } else {
            if (t.blocking && isPivotFlank) {
              t.blocking = false;
              label = 'PIVOT FLANK!';
            }
            if (t.critMarkedTimer > 0) {
              dmg *= 1.35;
              t.critMarkedTimer = 0;
              label = 'CRITICAL!';
            }
            t.hitstunTimer = Math.max(t.hitstunTimer, effMoveKind === 'downslam' ? 0.72 : 0.55);
          }

          if (effMoveKind === 'downslam' || effMoveId === 'downslam') {
            label = label || 'DOWNSLAM!';
          }

          if (effMoveId === 'frost-calm' || effMoveId === 'max-frost-calm' || effMoveId === 'subzero-pillar' || effMoveId === 'icefall-smash' || effMoveId === 'flash-freezing' || effMoveId === 'super-uraume' || effMoveKind === 'speech-freeze') {
            t.framedTimer = Math.max(t.framedTimer, 1.3);
            label = effMoveId.includes('frost') || effMoveId.includes('subzero') || effMoveId.includes('icefall') || effMoveId === 'super-uraume' ? 'FROZEN!' : 'FREEZE!';
          }
          if (effMoveId === 'hairpin-detonation') {
            t.critMarkedTimer = 4.5;
          }
          if (effMoveId === 'die-speech') {
            dmg = 999;
            label = '...DIE!';
          }

          if (t.hitstunTimer > 0.1 && !effUnblockable && effMoveId !== 'die-speech') {
            dmg *= 0.85;
          }

          const prevHp = t.hp;
          t.hp = Math.max(0, t.hp - dmg);
          if (!actor.awakened) {
            actor.ult = clamp(actor.ult + dmg * 1.15, 0, 100);
          }

          const pushOriginX = isUnlimitedPurple200 ? effOx : actor.x;
          const pushOriginZ = isUnlimitedPurple200 ? effOz : actor.z;
          const pushDirX = t.x - pushOriginX;
          const pushDirZ = t.z - pushOriginZ;
          const pushLen = Math.hypot(pushDirX, pushDirZ) || 1;
          const isDownslam = effMoveKind === 'downslam' || effMoveId === 'downslam';
          const kbScale = isUnlimitedPurple200 ? 28 : isDownslam ? 8 : effDamage >= 52 ? 18 : effDamage >= 24 ? 11 : 5;
          const kbY = isUnlimitedPurple200
            ? 14
            : isDownslam
            ? -20
            : effMoveKind === 'launcher-kick' || effMoveKind === 'uppercut-surge' || effMoveId === 'uppercut'
            ? 14
            : effDamage >= 38
            ? 7
            : 2;
          const kb: [number, number, number] = isYukiSuperBlackHole
            ? [
                (effOx - t.x) * 2.2,
                2,
                (effOz - t.z) * 2.2,
              ]
            : [
                (pushDirX / pushLen) * kbScale,
                kbY,
                (pushDirZ / pushLen) * kbScale,
              ];
          if (t.isBot) {
            t.vx += kb[0];
            t.vy = isDownslam ? -16 : Math.max(t.vy, kb[1]);
            t.vz += kb[2];
          }

          if (t.hp <= 0) {
            t.deaths += 1;
            t.respawnTimer = 2.6;
            actor.kills += 1;
            if (
              prevHp > 0 &&
              actor.characterId === 'gojo' &&
              (actor.awakened || actor.superAwakened) &&
              (effMoveId === 'max-blue' || effMoveId === 'lapse-blue') &&
              !spawnedBlueSingularity
            ) {
              spawnedBlueSingularity = {
                x: t.x,
                y: Math.max(2.6, t.y + 2.6),
                z: t.z,
                expiresAt: Date.now() + 12000,
              };
              actor.blueSingularity = spawnedBlueSingularity;
            }
          }

          hits.push({
            targetId: t.id,
            damage: Math.round(dmg),
            guardBroken,
            label,
            newHp: Number(t.hp.toFixed(1)),
            maxHp: t.maxHp,
            kb,
          });
        }

        if (isYukiSuperBlackHole) {
          actor.hp = 0;
          actor.awakened = false;
          actor.superAwakened = false;
          actor.ult = 0;
          actor.deaths += 1;
          actor.respawnTimer = 2.8;
        }

        broadcastRoom(joinedRoom, {
          type: 'vfx_event',
          actorId: actor.id,
          actorName: actor.name,
          characterId: actor.characterId,
          moveId: effMoveId,
          moveKind: effMoveKind,
          moveName: effMoveName,
          color: effColor,
          accentColor: effAccent,
          origin: [effOx, effOy, effOz],
          dir: [dx, dy, dz],
          targetPos,
          radius: effRadius,
          range: isUnlimitedPurple200 || isYukiSuperBlackHole ? effRadius : range,
          duration: isYukiSuperBlackHole ? 2.35 : isUnlimitedPurple200 ? 1.85 : duration,
          isBeam: isUnlimitedPurple200 || isYukiSuperBlackHole ? false : isBeam,
          isVerticalBeam: isUnlimitedPurple200 || isYukiSuperBlackHole ? false : isVerticalBeam,
          isDomain,
          isBlackFlash: effBlackFlash,
          hits,
        });

        if (spawnedBlueSingularity) {
          broadcastRoom(joinedRoom, {
            type: 'blue_singularity',
            active: true,
            actorId: actor.id,
            x: spawnedBlueSingularity.x,
            y: spawnedBlueSingularity.y,
            z: spawnedBlueSingularity.z,
            expiresAt: spawnedBlueSingularity.expiresAt,
          });
          broadcastRoom(joinedRoom, {
            type: 'vfx_event',
            actorId: actor.id,
            actorName: actor.name,
            characterId: actor.characterId,
            moveId: 'blue-singularity-spawn',
            moveKind: 'special',
            moveName: 'Maximum Blue Singularity',
            color: '#0EA5E9',
            accentColor: '#E0F2FE',
            origin: [spawnedBlueSingularity.x, spawnedBlueSingularity.y, spawnedBlueSingularity.z],
            dir: [0, 1, 0],
            radius: 2.2,
            range: 2.2,
            duration: 12.0,
            hits: [],
          });
        }
        return;
      }

      if (type === 'toggle_bots_fight') {
        joinedRoom.psSettings.botsFight = !joinedRoom.psSettings.botsFight;
        broadcastRoom(joinedRoom, {
          type: 'chat_msg',
          id: `sys-${joinedRoom.chatSeq++}`,
          sender: 'ARENA MODE',
          text: joinedRoom.psSettings.botsFight
            ? `${actor.name} switched AI Sorcerers to ACTIVE COMBAT.`
            : `${actor.name} switched AI Sorcerers to PASSIVE PRACTICE.`,
          color: joinedRoom.psSettings.botsFight ? '#F43F5E' : '#38BDF8',
          system: true,
        });
        return;
      }

      if (type === 'ps_command') {
        if (joinedRoom.kind !== 'private' || joinedRoom.ownerId !== playerId) {
          sendJson(ws, { type: 'error_msg', message: 'Only the Private Server host can run PS+ commands.' });
          return;
        }
        const cmd = String(msg.command || '');
        if (cmd === 'toggle_no_cd') {
          joinedRoom.psSettings.noCooldowns = !joinedRoom.psSettings.noCooldowns;
        } else if (cmd === 'toggle_inf_ult') {
          joinedRoom.psSettings.infiniteUlt = !joinedRoom.psSettings.infiniteUlt;
          if (joinedRoom.psSettings.infiniteUlt) {
            for (const p of joinedRoom.players.values()) p.ult = 100;
          }
        } else if (cmd === 'toggle_low_grav') {
          joinedRoom.psSettings.lowGravity = !joinedRoom.psSettings.lowGravity;
        } else if (cmd === 'toggle_bots_fight') {
          joinedRoom.psSettings.botsFight = !joinedRoom.psSettings.botsFight;
        } else if (cmd === 'spawn_dummy') {
          if (joinedRoom.dummies.size < 8) {
            const idx = joinedRoom.dummies.size;
            const d = createDummy(idx);
            d.x = clamp(actor.x + (Math.random() - 0.5) * 6, -35, 35);
            d.z = clamp(actor.z + (Math.random() - 0.5) * 6, -35, 35);
            joinedRoom.dummies.set(d.id, d);
          }
        } else if (cmd === 'clear_dummies') {
          joinedRoom.dummies.clear();
        } else if (cmd === 'heal_all') {
          for (const p of joinedRoom.players.values()) p.hp = p.maxHp;
          for (const d of joinedRoom.dummies.values()) d.hp = d.maxHp;
        } else if (cmd === 'cycle_domain_time') {
          const cycle = [10, 14, 20, 30];
          const cur = joinedRoom.psSettings.domainDuration || 14;
          const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
          joinedRoom.psSettings.domainDuration = next;
          if (joinedRoom.domainActive) {
            joinedRoom.domainActive.timer = Math.min(joinedRoom.domainActive.timer, next);
            joinedRoom.domainActive.maxTimer = next;
          }
        } else if (cmd === 'break_domain') {
          if (joinedRoom.domainActive) {
            const oldDom = joinedRoom.domainActive;
            broadcastRoom(joinedRoom, {
              type: 'domain_shatter',
              x: oldDom.x,
              z: oldDom.z,
              radius: oldDom.radius,
              color: oldDom.color,
              title: oldDom.title,
              reason: 'DOMAIN SHATTERED BY HOST!',
            });
            joinedRoom.domainActive = null;
          }
        } else if (cmd === 'reset_map') {
          const restored = Array.from(joinedRoom.destroyedProps.keys());
          joinedRoom.destroyedProps.clear();
          joinedRoom.domainActive = null;
          if (restored.length > 0) {
            broadcastRoom(joinedRoom, { type: 'prop_restore', propIds: restored });
          }
        }

        broadcastRoom(joinedRoom, {
          type: 'chat_msg',
          id: `sys-${joinedRoom.chatSeq++}`,
          sender: 'PS+ ADMIN',
          text: `${actor.name} executed ${cmd.replace(/_/g, ' ').toUpperCase()}.`,
          color: '#A855F7',
          system: true,
        });
        return;
      }

      if (type === 'chat') {
        const text = String(msg.text || '').trim().slice(0, 140);
        if (!text) return;
        broadcastRoom(joinedRoom, {
          type: 'chat_msg',
          id: `c-${joinedRoom.chatSeq++}`,
          sender: actor.name,
          text,
          color: '#E2E8F0',
        });
      }
    });

    ws.on('close', () => {
      if (joinedRoom && playerId) {
        // Ignore stale close if a newer socket replaced this playerId during reconnect
        const activeSocket = joinedRoom.sockets.get(playerId);
        if (activeSocket && activeSocket !== ws) return;

        const leaving = joinedRoom.players.get(playerId);
        joinedRoom.players.delete(playerId);
        joinedRoom.sockets.delete(playerId);
        if (joinedRoom.ownerId === playerId) {
          const nextOwner = joinedRoom.players.keys().next().value;
          joinedRoom.ownerId = nextOwner || null;
          if (nextOwner) {
            const nextPlayer = joinedRoom.players.get(nextOwner);
            joinedRoom.ownerClientId = nextPlayer?.clientId ?? null;
          }
          // Preserve ownerClientId when room becomes temporarily empty so returning host regains PS+
        }
        if (joinedRoom.kind === 'private' && joinedRoom.players.size === 0) {
          joinedRoom.emptySince = Date.now();
        }
        if (leaving) {
          broadcastRoom(joinedRoom, {
            type: 'chat_msg',
            id: `sys-${joinedRoom.chatSeq++}`,
            sender: 'SHIBUYA SERVER',
            text: `${leaving.name} left the server.`,
            color: '#94A3B8',
            system: true,
          });
        }
        if (joinedRoom.sockets.size > 0) {
          broadcastRoom(joinedRoom, {
            type: 'room_state',
            ...buildSnapshot(joinedRoom),
          });
        }
      }
    });
  });

  // Dedicated live multiplayer room relay for 3D Mini-Games (Shubua Shooting, Bey Reyvles, Blue Lock)
  const mgRooms = new Map<string, Map<string, { ws: WebSocket; name: string; joinedAt: number }>>();
  const mgWss = new WebSocketServer({ server, path: '/ws-minigame' });
  mgWss.on('connection', (ws) => {
    let curRoomKey: string | null = null;
    let curPlayerId: string | null = null;
    let curGameId = 'shubua_shooting';
    let curRoomCode = '';

    const broadcastMgPresence = (key: string) => {
      const rm = mgRooms.get(key);
      if (!rm) return;
      const entries = Array.from(rm.entries()).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
      const hostId = entries[0]?.[0] ?? null;
      for (const [pid, member] of entries) {
        if (member.ws.readyState === WebSocket.OPEN) {
          const peers = entries
            .filter(([id]) => id !== pid)
            .map(([id, m]) => ({ id, name: m.name }));
          member.ws.send(JSON.stringify({ type: 'mg_presence', peers, isHost: pid === hostId }));
        }
      }
    };

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg.type === 'mg_join') {
          const gId = String(msg.gameId || 'shubua_shooting').replace(/[^a-z0-9_]/gi, '').slice(0, 24);
          const code = String(msg.roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
          if (!code) return;
          if (curRoomKey && curPlayerId) {
            const old = mgRooms.get(curRoomKey);
            old?.delete(curPlayerId);
            if (old && old.size === 0) mgRooms.delete(curRoomKey);
            else if (curRoomKey) broadcastMgPresence(curRoomKey);
          }
          curGameId = gId;
          curRoomCode = code;
          curRoomKey = `${gId}:${code}`;
          curPlayerId = `mg-${crypto.randomBytes(4).toString('hex')}`;
          const name = String(msg.name || 'Player').slice(0, 18);
          if (!mgRooms.has(curRoomKey)) mgRooms.set(curRoomKey, new Map());
          const rm = mgRooms.get(curRoomKey)!;
          rm.set(curPlayerId, { ws, name, joinedAt: Date.now() });
          const entries = Array.from(rm.entries()).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
          const hostId = entries[0]?.[0] ?? curPlayerId;
          const peers = entries.filter(([id]) => id !== curPlayerId).map(([id, m]) => ({ id, name: m.name }));
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
              type: 'mg_joined',
              gameId: curGameId,
              roomCode: curRoomCode,
              playerId: curPlayerId,
              peers,
              isHost: curPlayerId === hostId,
            }));
          }
          broadcastMgPresence(curRoomKey);
        } else if (msg.type === 'mg_state' && curRoomKey && curPlayerId) {
          const rm = mgRooms.get(curRoomKey);
          const me = rm?.get(curPlayerId);
          if (!rm || !me) return;
          const payload = JSON.stringify({
            type: 'mg_state',
            state: { ...(msg.state || {}), id: curPlayerId, name: me.name, ts: Date.now() },
          });
          for (const [pid, member] of rm.entries()) {
            if (pid !== curPlayerId && member.ws.readyState === WebSocket.OPEN) {
              member.ws.send(payload);
            }
          }
        } else if (msg.type === 'mg_event' && curRoomKey && curPlayerId) {
          const rm = mgRooms.get(curRoomKey);
          if (!rm) return;
          const payload = JSON.stringify({
            type: 'mg_event',
            from: curPlayerId,
            event: String(msg.event || ''),
            payload: msg.payload || {},
          });
          for (const [pid, member] of rm.entries()) {
            if (pid !== curPlayerId && member.ws.readyState === WebSocket.OPEN) {
              member.ws.send(payload);
            }
          }
        }
      } catch {
        // ignore malformed packet
      }
    });

    ws.on('close', () => {
      if (curRoomKey && curPlayerId) {
        const rm = mgRooms.get(curRoomKey);
        rm?.delete(curPlayerId);
        if (rm && rm.size === 0) mgRooms.delete(curRoomKey);
        else broadcastMgPresence(curRoomKey);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Shibuya Shenanigans server listening on http://0.0.0.0:${PORT}`);
  });
}

async function createViteServerModule() {
  return await import('vite');
}

start();
