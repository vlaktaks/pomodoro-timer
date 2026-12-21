import { useEffect, useRef, useState } from 'react';
import { KEYS, deleteFile, getFile, loadJSON, putFile, saveJSON } from '../lib/storage';
import { uid } from '../types';
import { useT } from '../lib/lang';

interface TrackMeta {
  id: string;
  name: string;
}

export default function Music() {
  const t = useT();
  const [tracks, setTracks] = useState<TrackMeta[]>(() => loadJSON(KEYS.tracks, [] as TrackMeta[]));
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(70);
  const audioRef = useRef<HTMLAudioElement>(null);
  const urlRef = useRef<string | null>(null);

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

  const loadTrack = async (index: number) => {
    const track = tracks[index];
    if (!track || !audioRef.current) return;
    const blob = await getFile(track.id);
    if (!blob) return;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(blob);
    audioRef.current.src = urlRef.current;
    void audioRef.current.play();
    setCurrent(index);
  };

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) audio.pause();
    else if (current >= 0) void audio.play();
    else if (tracks.length > 0) void loadTrack(0);
  };

  const addFiles = async (files: FileList) => {
    const added: TrackMeta[] = [];
    for (const file of Array.from(files)) {
      const id = uid();
      await putFile(id, file);
      added.push({ id, name: file.name });
    }
    setTracks((prev) => [...prev, ...added]);
  };

  const remove = async (index: number) => {
    const track = tracks[index];
    await deleteFile(track.id);
    if (index === current) {
      audioRef.current?.pause();
      setCurrent(-1);
    }
    setTracks((prev) => prev.filter((_, i) => i !== index));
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
      {tracks.length === 0 && <p className="empty">{t('musicEmpty')}</p>}
      <ul className="track-list">
        {tracks.map((track, i) => (
          <li key={track.id} className={i === current ? 'track active' : 'track'}>
            <button className="btn ghost slim" onClick={() => void loadTrack(i)} aria-label={track.name}>
              {i === current && playing ? '◆' : '▶'}
            </button>
            <span className="track-name">{track.name}</span>
            <button className="btn ghost danger tiny" onClick={() => void remove(i)} aria-label={`${track.name} ×`}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="music-controls">
        <button className="btn" onClick={toggle}>{playing ? t('musicPause') : t('musicPlay')}</button>
        <button
          className="btn"
          onClick={() => tracks.length > 0 && void loadTrack((current + 1) % tracks.length)}
          disabled={tracks.length === 0}
        >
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
          if (current < tracks.length - 1) void loadTrack(current + 1);
          else setPlaying(false);
        }}
      />
    </section>
  );
}
