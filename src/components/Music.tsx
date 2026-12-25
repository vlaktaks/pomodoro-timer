import { useEffect, useRef, useState } from 'react';
import { KEYS, deleteFile, getFile, loadJSON, putFile, saveJSON } from '../lib/storage';
import { uid } from '../types';
import { useT } from '../lib/lang';

interface TrackMeta {
  id: string;
  name: string;
  type?: string; // user audio MIME type (WebKitGTK needs it on blob URLs)
  url?: string; // built-in track served from public/music; user tracks use IndexedDB blobs
}

function audioMime(name: string, declared?: string): string {
  if (declared) return declared;
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'mp3') return 'audio/mpeg';
  if (ext === 'ogg' || ext === 'oga') return 'audio/ogg';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'flac') return 'audio/flac';
  if (ext === 'm4a' || ext === 'aac') return 'audio/mp4';
  return 'audio/mpeg';
}

// Bundled relaxing tracks (Kevin MacLeod, CC BY 4.0 — credited in the panel).
const BUILTIN_TRACKS: TrackMeta[] = [
  { id: 'builtin-morning', name: 'Morning', url: './music/Morning.mp3' },
  { id: 'builtin-evening', name: 'Evening', url: './music/Evening.mp3' },
  { id: 'builtin-dreamer', name: 'Dreamer', url: './music/Dreamer.mp3' },
];

export default function Music() {
  const t = useT();
  const [tracks, setTracks] = useState<TrackMeta[]>(() => loadJSON(KEYS.tracks, [] as TrackMeta[]));
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(70);
  const audioRef = useRef<HTMLAudioElement>(null);
  const urlRef = useRef<string | null>(null);
  const loadSeq = useRef(0);

  useEffect(() => {
    saveJSON(KEYS.tracks, tracks);
  }, [tracks]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume / 100;
  }, [volume]);

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  const allTracks = [...BUILTIN_TRACKS, ...tracks];

  const loadTrack = async (index: number) => {
    const track = allTracks[index];
    if (!track || !audioRef.current) return;
    const seq = ++loadSeq.current;
    let blob: Blob | undefined;
    try {
      if (track.url) {
        // WebKitGTK's GStreamer player rejects Tauri's custom URI scheme;
        // fetching the bundled asset into a blob URL plays in both web and desktop.
        const response = await fetch(track.url);
        if (!response.ok) return;
        blob = await response.blob();
      } else {
        blob = await getFile(track.id);
      }
    } catch {
      return;
    }
    if (!blob || seq !== loadSeq.current || !audioRef.current) return;
    const type = audioMime(track.name, track.type);
    if (blob.type !== type) blob = new Blob([blob], { type });
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(blob);
    urlRef.current = url;
    audioRef.current.src = url;
    void audioRef.current.play().catch(() => {});
    setCurrent(index);
  };

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) audio.pause();
    else if (current >= 0) void audio.play();
    else void loadTrack(0);
  };

  const addFiles = async (files: FileList) => {
    const added: TrackMeta[] = [];
    for (const file of Array.from(files)) {
      const id = uid();
      await putFile(id, file);
      added.push({ id, name: file.name, type: file.type || undefined });
    }
    setTracks((prev) => [...prev, ...added]);
  };

  const remove = async (index: number) => {
    const userIdx = index - BUILTIN_TRACKS.length;
    const track = tracks[userIdx];
    if (!track) return;
    await deleteFile(track.id);
    if (index === current) {
      audioRef.current?.pause();
      setCurrent(-1);
    }
    setTracks((prev) => prev.filter((_, i) => i !== userIdx));
  };

  return (
    <section className="panel">
      <h2>{t('musicTitle')}</h2>
      <p className="hint">{t('musicHint')}</p>
      <input
        type="file"
        accept="audio/*"
        multiple
        onChange={(e) => {
          if (e.target.files) void addFiles(e.target.files);
          e.target.value = '';
        }}
        aria-label={t('musicAdd')}
      />
      <ul className="track-list">
        {allTracks.map((track, i) => (
          <li key={track.id} className={i === current ? 'track active' : 'track'}>
            <button className="btn ghost slim" onClick={() => void loadTrack(i)} aria-label={track.name}>
              {i === current && playing ? '◆' : '▶'}
            </button>
            <span className="track-name">{track.name}</span>
            {i >= BUILTIN_TRACKS.length && (
              <button className="btn ghost danger tiny" onClick={() => void remove(i)} aria-label={`${track.name} ×`}>
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="hint">{t('musicCredit')}</p>
      <div className="music-controls">
        <button className="btn" onClick={toggle}>{playing ? t('musicPause') : t('musicPlay')}</button>
        <button className="btn" onClick={() => void loadTrack((current + 1) % allTracks.length)}>
          {t('musicNext')}
        </button>
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          aria-label={t('musicVolume')}
        />
      </div>
      <audio
        ref={audioRef}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          if (current < allTracks.length - 1) void loadTrack(current + 1);
          else setPlaying(false);
        }}
      />
    </section>
  );
}
