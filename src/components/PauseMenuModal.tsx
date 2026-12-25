import { useRef, useState } from 'react';
import {
  Flame,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { HYPE_TRACKS, HypeTrackId, hypeMusic } from '../game/hypeMusic';
import { FighterTitleDef } from '../game/progression';
import { CharacterConfig } from '../game/types';

interface PauseMenuModalProps {
  title?: string;
  subtitle?: string;
  activeFighter: CharacterConfig;
  activeTitle?: FighterTitleDef;
  winStreak?: number;
  isLocal2P?: boolean;
  is3D?: boolean;
  sfxMuted: boolean;
  onToggleSfxMute: () => void;
  musicMuted: boolean;
  onToggleMusicMute: () => void;
  musicVolume: number;
  onChangeMusicVolume: (val: number) => void;
  musicTrack: HypeTrackId;
  onSelectTrack: (id: HypeTrackId) => void;
  onResume: () => void;
  onRestart?: () => void;
  onChangeFighter: () => void;
}

export function PauseMenuModal({
  title = 'MATCH PAUSED',
  subtitle,
  activeFighter,
  activeTitle,
  winStreak = 0,
  isLocal2P = false,
  is3D = false,
  sfxMuted,
  onToggleSfxMute,
  musicMuted,
  onToggleMusicMute,
  musicVolume,
  onChangeMusicVolume,
  musicTrack,
  onSelectTrack,
  onResume,
  onRestart,
  onChangeFighter,
}: PauseMenuModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [customLabel, setCustomLabel] = useState<string>(() => hypeMusic.getCustomAudioName());
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleUpload = (file?: File | null) => {
    if (!file) return;
    setUploadError(null);
    const isAudioMime = file.type.startsWith('audio/');
    const isAudioExt = /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.name);
    if (!isAudioMime && !isAudioExt) {
      setUploadError('Please pick a valid MP3, M4A, WAV, or OGG audio file.');
      return;
    }
    hypeMusic.unlock();
    const name = hypeMusic.loadCustomFile(file);
    setCustomLabel(name);
    hypeMusic.startCustom();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700/90 bg-slate-900 p-5 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-white leading-none">
              {title}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              {subtitle && <span>{subtitle}</span>}
              {activeTitle && (
                <span
                  className="rounded px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950"
                  style={{ backgroundColor: activeTitle.color }}
                >
                  {activeTitle.label}
                </span>
              )}
              {winStreak >= 2 && (
                <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                  <Flame className="h-3 w-3" />
                  {winStreak} Streak
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Close pause menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Audio & Hype Music Mixer */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-300">
              <Music className="h-3.5 w-3.5" />
              Arena Music & Sound
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleSfxMute}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer ${
                  sfxMuted
                    ? 'border-rose-500/40 bg-rose-950/60 text-rose-300'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {sfxMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                SFX
              </button>
              <button
                type="button"
                onClick={onToggleMusicMute}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer ${
                  musicMuted
                    ? 'border-rose-500/40 bg-rose-950/60 text-rose-300'
                    : 'border-sky-500/40 bg-sky-950/60 text-sky-200 hover:bg-sky-900/60'
                }`}
              >
                <Music className="h-3 w-3" />
                {musicMuted ? 'Music Off' : 'Music On'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-16 text-[11px] font-semibold text-slate-400">Volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(musicVolume * 100)}
              onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
              className="flex-1 accent-sky-400 cursor-pointer"
            />
            <span className="w-9 text-right font-mono-tabular text-[11px] font-bold text-slate-200">
              {Math.round(musicVolume * 100)}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {HYPE_TRACKS.map((tr) => {
              const selected = !customLabel && musicTrack === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    hypeMusic.unlock();
                    hypeMusic.clearCustomAudio();
                    setCustomLabel('');
                    onSelectTrack(tr.id);
                  }}
                  className={`rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-sky-400 bg-sky-500/15 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="truncate text-[11px] font-extrabold">{tr.name}</div>
                  <div className="text-[10px] text-slate-400">{tr.bpm} BPM</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
            <span className="truncate text-[11px] text-slate-400">
              {customLabel ? `Custom Song: ${customLabel}` : 'Or load your own MP3 / WAV hype track:'}
            </span>
            <input
              ref={fileRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => void handleUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 rounded-md border border-violet-500/40 bg-violet-950/50 px-2.5 py-1 text-[11px] font-bold text-violet-200 hover:bg-violet-900/60 cursor-pointer"
            >
              <Upload className="h-3 w-3" />
              Upload Song
            </button>
          </div>
          {uploadError && <div className="text-[11px] font-semibold text-rose-300">{uploadError}</div>}
        </div>

        {/* Controls & Combo Route */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 text-xs space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            {activeFighter.name.toUpperCase()} Combo Route
          </div>
          <p className="text-slate-200">{activeFighter.comboExample}</p>

          {isLocal2P ? (
            <div className="grid grid-cols-1 gap-2 pt-1.5 sm:grid-cols-2 border-t border-slate-800/80">
              <div className="rounded-lg bg-slate-900/90 p-2.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-rose-300">
                  Left Player (P2)
                </div>
                <div className="mt-1 space-y-0.5 text-[11px] text-slate-300">
                  <div><strong>M J K L</strong> Move (K Jump)</div>
                  <div><strong>0 9 8 7</strong> Moves 1–4</div>
                  <div><strong>N</strong> Punch · <strong>B</strong> Block · <strong>,</strong> Special</div>
                  <div><strong>U</strong> Ult/Domain · <strong>H</strong> Dash</div>
                </div>
              </div>
              <div className="rounded-lg bg-slate-900/90 p-2.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                  Right Player (P1)
                </div>
                <div className="mt-1 space-y-0.5 text-[11px] text-slate-300">
                  <div><strong>W A S D</strong> Move (W Jump)</div>
                  <div><strong>1 2 3 4</strong> Moves 1–4</div>
                  <div><strong>Z</strong> Punch · <strong>X</strong> Block · <strong>C</strong> Special</div>
                  <div><strong>G</strong> Ult/Domain · <strong>Q</strong> Dash</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-1.5 border-t border-slate-800/80 text-[11px] text-slate-400">
              {is3D
                ? 'WASD Move · Mouse/Touch Orbit · Click/Z Punch · F/X Block · 1–4 Skills · R/C Special · Q Dash · G Domain/Ult'
                : 'WASD Move/Jump · Z/J/Click Punch · X/F Block · C/R Special · 1–4 Skills · Q Dash · G Domain/Ult'}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onResume}
            className="flex flex-1 min-w-[120px] items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-sky-400 cursor-pointer"
          >
            <Play className="h-4 w-4" />
            Resume Fight
          </button>
          {onRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="flex flex-1 min-w-[120px] items-center justify-center gap-2 rounded-xl bg-slate-800 py-2.5 text-sm font-bold text-white hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Restart
            </button>
          )}
          <button
            type="button"
            onClick={onChangeFighter}
            className="flex flex-1 min-w-[130px] items-center justify-center gap-2 rounded-xl border border-slate-700 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Users className="h-4 w-4" />
            {is3D ? 'Leave Server' : 'Change Fighter'}
          </button>
        </div>
      </div>
    </div>
  );
}
