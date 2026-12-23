import { CharacterId, MoveKind } from '../game/types';

export type ServerKind = 'public' | 'private';
export type JoinRoomMode = ServerKind | 'auto';

export interface PrivateServerSettings {
  noCooldowns: boolean;
  infiniteUlt: boolean;
  lowGravity: boolean;
  destructibleMap: boolean;
  domainDuration?: number;
  botsFight?: boolean;
}

export interface NetPlayerState {
  id: string;
  name: string;
  characterId: CharacterId;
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
  guardBrokenTimer: number;
  hitstunTimer: number;
  framedTimer: number;
  critMarkedTimer: number;
  actionType: string | null;
  actionMoveId: string | null;
  m1Step?: number;
  actionElapsed: number;
  animTime: number;
  kills: number;
  deaths: number;
  isBot?: boolean;
  invulnerable?: boolean;
  tojiWeapon?: 'katana' | 'spear' | 'playful';
}

export interface NetDomainState {
  ownerId: string;
  ownerName: string;
  characterId: CharacterId;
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
}

export interface NetVfxEvent {
  actorId: string;
  actorName: string;
  characterId: CharacterId;
  moveId: string;
  moveKind: MoveKind | 'm1' | 'uppercut' | 'downslam' | 'dash' | 'special' | 'awaken' | 'emote';
  moveName: string;
  color: string;
  accentColor: string;
  origin: [number, number, number];
  dir: [number, number, number];
  targetPos?: [number, number, number];
  radius: number;
  range: number;
  duration: number;
  isBeam?: boolean;
  isVerticalBeam?: boolean;
  isDomain?: boolean;
  isBlackFlash?: boolean;
  hits: Array<{
    targetId: string;
    damage: number;
    guardBroken: boolean;
    label?: string;
    newHp: number;
    maxHp: number;
    kb: [number, number, number];
  }>;
}

export interface ServerListing {
  roomId: string;
  code: string;
  kind: ServerKind;
  name: string;
  playerCount: number;
  maxPlayers: number;
  dummyCount: number;
}

export interface RoomStatePayload {
  ownerId?: string | null;
  players: NetPlayerState[];
  dummies: NetPlayerState[];
  domainActive: NetDomainState | null;
  destroyedProps: string[];
  psSettings: PrivateServerSettings;
}

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  color: string;
  system?: boolean;
}
