import { useState } from 'react';
import { ExternalLink, Play, ShieldAlert, Sparkles, Tv, X } from 'lucide-react';

interface WatchJjkModalProps {
  onOpenAIBuilder?: () => void;
  onClose: () => void;
}

interface VideoEntry {
  id: string;
  youtubeId: string;
  title: string;
  arc: string;
  tag: string;
  description: string;
}

const OFFICIAL_VIDEOS: VideoEntry[] = [
  {
    id: 'shibuya-trailer',
    youtubeId: '9OhV3IWUsxE',
    title: 'Shibuya Incident — Official Trailer',
    arc: 'Season 2',
    tag: 'Arc Trailer',
    description: 'Halloween night in Shibuya: Gojo, Yuji, Sukuna, Mahito, Choso, and the Disaster Curses collide.',
  },
  {
    id: 's1-trailer',
    youtubeId: 'pkKu9hLT-t8',
    title: 'Jujutsu Kaisen — Season 1 Trailer',
    arc: 'Season 1',
    tag: 'Official',
    description: 'Yuji Itadori swallows Sukuna’s finger and enters Tokyo Jujutsu High under Satoru Gojo.',
  },
  {
    id: 'op-kaikai',
    youtubeId: 'GwaRztMaoY0',
    title: 'Opening 1 — "Kaikai Kitan" (Eve)',
    arc: 'Opening',
    tag: 'Theme',
    description: 'Official Crunchyroll upload of the iconic Season 1 opening sequence.',
  },
  {
    id: 'jjk0-trailer',
    youtubeId: 'Yl_f0sYMaGk',
    title: 'Jujutsu Kaisen 0 — Official Trailer 2',
    arc: 'Movie',
    tag: 'Prequel',
    description: 'Yuta Okkotsu, Rika Orimoto, Gojo, and Geto in the prequel theatrical film.',
  },
  {
    id: 'culling-game',
    youtubeId: 'MPfZhgLiK6w',
    title: 'The Culling Game — Official Trailer',
    arc: 'Season 3',
    tag: 'New Arc',
    description: 'Official Crunchyroll preview of the high-stakes survival arc after Shibuya.',
  },
];

const WATCH_ORDER = [
  { step: '1', name: 'Season 1', eps: 'Ep 1–24', highlight: 'Yuji, Megumi, Gojo, Todo, Mahito, Sukuna' },
  { step: '2', name: 'JJK 0 Movie', eps: 'Film', highlight: 'Yuta, Rika, Geto, Gojo' },
  { step: '3', name: 'Hidden Inventory', eps: 'S2 Ep 1–5', highlight: 'Young Gojo, Geto, Toji Fushiguro' },
  { step: '4', name: 'Shibuya Incident', eps: 'S2 Ep 6–23', highlight: 'Sukuna vs Jogo & Mahoraga, Yuji vs Choso & Mahito' },
  { step: '5', name: 'The Culling Game', eps: 'Season 3', highlight: 'Hakari, Kashimo, Higuruma, Yuki, Yorozu' },
];

export function WatchJjkModal({ onOpenAIBuilder, onClose }: WatchJjkModalProps) {
  const [selected, setSelected] = useState<VideoEntry>(OFFICIAL_VIDEOS[0]);
  const [tryEmbed, setTryEmbed] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-rose-500/40 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 sm:px-5 sm:py-3.5 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
              <Tv className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-black leading-none text-white">
                WATCH JUJUTSU KAISEN
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                Full episodes are copyrighted and stream exclusively on official platforms like Crunchyroll.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://www.crunchyroll.com/series/GRDV001VR/jujutsu-kaisen"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-black text-slate-950 transition-colors hover:bg-orange-400"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Watch Full Episodes
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Close Watch JJK"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-6">
          {/* Why not full episodes note */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-100">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                I can&apos;t host or embed full <em>Jujutsu Kaisen</em> episodes here due to copyright, and some school/Workspace networks restrict YouTube embeds (Error 151). Use the direct links below to watch cleanly in a new tab.
              </span>
            </div>
            <a
              href="https://www.crunchyroll.com/series/GRDV001VR/jujutsu-kaisen"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950 hover:bg-amber-300"
            >
              Open Crunchyroll
            </a>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Video Preview / Optional Embed */}
            <div className="lg:col-span-2 flex flex-col gap-3">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-xl">
                {tryEmbed ? (
                  <iframe
                    key={selected.youtubeId}
                    src={`https://www.youtube-nocookie.com/embed/${selected.youtubeId}?rel=0&modestbranding=1&playsinline=1`}
                    title={selected.title}
                    className="h-full w-full"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : (
                  <>
                    <img
                      src={`https://i.ytimg.com/vi/${selected.youtubeId}/hqdefault.jpg`}
                      alt={selected.title}
                      className="h-full w-full object-cover opacity-75"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/25 flex flex-col items-center justify-center p-4 text-center">
                      <span className="rounded bg-rose-600/90 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                        {selected.arc} · {selected.tag}
                      </span>
                      <h3 className="mt-2 font-display text-xl sm:text-2xl font-black text-white max-w-md leading-tight">
                        {selected.title}
                      </h3>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                        <a
                          href={`https://www.youtube.com/watch?v=${selected.youtubeId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-black text-white shadow-lg hover:bg-rose-500"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          Watch on YouTube
                        </a>
                        <button
                          type="button"
                          onClick={() => setTryEmbed(true)}
                          className="flex items-center gap-1.5 rounded-xl border border-slate-500/80 bg-black/60 px-3.5 py-2.5 text-xs font-bold text-slate-100 hover:bg-slate-800 cursor-pointer"
                        >
                          Try Inline Player
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-black uppercase text-rose-300">
                        {selected.arc}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        {selected.tag}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-black text-white">
                      {selected.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {tryEmbed && (
                      <button
                        type="button"
                        onClick={() => setTryEmbed(false)}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
                      >
                        Back to Poster
                      </button>
                    )}
                    <a
                      href={`https://www.youtube.com/watch?v=${selected.youtubeId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:border-slate-500 hover:text-white"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open on YouTube
                    </a>
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-slate-300">{selected.description}</p>
              </div>
            </div>

            {/* Playlist */}
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                Official Trailers &amp; OP ({OFFICIAL_VIDEOS.length})
              </div>
              {OFFICIAL_VIDEOS.map((vid) => {
                const active = vid.id === selected.id;
                return (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => {
                      setSelected(vid);
                      setTryEmbed(false);
                    }}
                    className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-rose-400 bg-rose-950/35'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        active ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-extrabold text-white">{vid.title}</div>
                      <div className="mt-0.5 text-[10px] font-semibold text-slate-400">
                        {vid.arc} · {vid.tag}
                      </div>
                    </div>
                  </button>
                );
              })}

              {onOpenAIBuilder && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAIBuilder();
                  }}
                  className="mt-2 flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3 py-2.5 text-xs font-black text-white hover:brightness-110 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Build a Moveset from What You Watch
                </button>
              )}
            </div>
          </div>

          {/* Watch Order */}
          <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                Recommended JJK Watch Order
              </h3>
              <span className="text-[10px] text-slate-400">
                Stream full episodes legally on Crunchyroll (Netflix/Hulu availability varies by region).
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {WATCH_ORDER.map((item) => (
                <div key={item.step} className="rounded-lg border border-slate-800 bg-slate-950/90 p-2.5">
                  <div className="text-[10px] font-black text-rose-400">STEP {item.step} · {item.eps}</div>
                  <div className="mt-0.5 text-xs font-extrabold text-white">{item.name}</div>
                  <div className="mt-1 text-[10px] leading-snug text-slate-400">{item.highlight}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
