import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Maximize, Volume2, VolumeX } from 'lucide-react';
import { api } from '../api';
import { useLang } from '../i18n';
import { useSetting } from '../clinic';
import { LangToggle } from '../components/ui';

type Row = { id: string; name_bn: string; name_en: string; specialty_bn: string; specialty_en: string; room: string; start_time: string; now_serving: number | null; next: number[]; waiting: number };

// Two-tone chime made with Web Audio (no sound file needed).
function chime() {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  [880, 660].forEach((freq, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = freq;
    o.connect(g).connect(ctx.destination);
    const t0 = ctx.currentTime + i * 0.35;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    o.start(t0);
    o.stop(t0 + 0.65);
  });
  setTimeout(() => ctx.close(), 1500);
}

export default function Display() {
  const { t, n, f, time, dateLabel } = useLang();
  const s = useSetting();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [today, setToday] = useState('');
  const [now, setNow] = useState(new Date());
  const [sound, setSound] = useState(false);
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const prev = useRef<Map<string, number | null>>(new Map());
  const soundRef = useRef(sound);
  soundRef.current = sound;

  useEffect(() => {
    const load = () =>
      api<{ today: string; doctors: Row[] }>('/display')
        .then((r) => {
          const changed = new Set<string>();
          for (const d of r.doctors) {
            if (prev.current.has(d.id) && prev.current.get(d.id) !== d.now_serving && d.now_serving !== null) changed.add(d.id);
            prev.current.set(d.id, d.now_serving);
          }
          if (changed.size) {
            setFlash(changed);
            if (soundRef.current) chime();
            setTimeout(() => setFlash(new Set()), 4000);
          }
          setRows(r.doctors);
          setToday(r.today);
        })
        .catch(() => undefined);
    load();
    const a = setInterval(load, 8_000);
    const b = setInterval(() => setNow(new Date()), 1_000);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  const clock = time(now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit', hour12: false }));

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <header className="flex flex-wrap items-center gap-4 px-6 py-4 border-b border-white/10">
        <Link to="/" className="text-white/60 hover:text-white" aria-label={t('Back', 'ফিরে যান')}><ArrowLeft className="w-6 h-6" /></Link>
        <div>
          <div className="text-2xl md:text-3xl font-bold">{s('clinic_name')}</div>
          <div className="text-white/60">{today && dateLabel(today)}</div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <button onClick={() => { setSound((v) => !v); if (!sound) chime(); }} className="btn border border-white/20 text-white hover:bg-white/10">
            {sound ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />} {sound ? t('Sound on', 'শব্দ চালু') : t('Turn sound on', 'শব্দ চালু করুন')}
          </button>
          <button onClick={() => document.documentElement.requestFullscreen?.()} className="btn border border-white/20 text-white hover:bg-white/10" aria-label={t('Full screen', 'পুরো স্ক্রিন')}><Maximize className="w-5 h-5" /></button>
          <LangToggle dark />
          <div className="text-2xl md:text-3xl font-bold tabular-nums whitespace-nowrap">{clock}</div>
        </div>
      </header>

      <main className="flex-1 p-6 grid gap-6 content-start sm:grid-cols-2 xl:grid-cols-3">
        {rows?.length === 0 && <div className="col-span-full text-center text-2xl text-white/60 py-24">{t('No doctor is sitting today.', 'আজ কোনো ডাক্তার বসছেন না।')}</div>}
        {rows?.map((d) => (
          <section key={d.id} className={`rounded-3xl bg-white/5 border p-6 transition ${flash.has(d.id) ? 'border-teal-400 bg-teal-500/15' : 'border-white/10'}`}>
            <div className="flex justify-between gap-3">
              <div>
                <h2 className="text-xl md:text-2xl font-bold">{f(d, 'name')}</h2>
                <div className="text-teal-300">{f(d, 'specialty')}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-white/50 text-sm">{t('Room', 'রুম')}</div>
                <div className="text-2xl font-bold font-num">{n(d.room)}</div>
              </div>
            </div>
            <div className="mt-6 text-center">
              <div className="text-white/60 uppercase tracking-widest text-sm">{t('Now serving', 'এখন চলছে')}</div>
              {d.now_serving !== null ? (
                <div className={`text-8xl md:text-9xl font-extrabold font-num leading-none mt-2 ${flash.has(d.id) ? 'pop text-teal-300' : ''}`}>{n(d.now_serving)}</div>
              ) : (
                <div className="mt-6 mb-4 text-2xl md:text-3xl font-bold text-white/70">{t(`Starts at ${time(d.start_time)}`, `শুরু ${time(d.start_time)}`)}</div>
              )}
            </div>
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div className="flex gap-2 items-center">
                <span className="text-white/50 text-sm">{t('Next', 'পরবর্তী')}</span>
                {d.next.length ? d.next.map((x) => <span key={x} className="rounded-lg bg-white/10 px-2.5 py-1 font-num font-bold text-lg">{n(x)}</span>) : <span className="text-white/40">—</span>}
              </div>
              <div className="text-white/50 text-sm whitespace-nowrap">{t(`${d.waiting} waiting`, `${n(d.waiting)} জন অপেক্ষায়`)}</div>
            </div>
          </section>
        ))}
      </main>
      <footer className="text-center text-white/40 text-sm pb-4">
        {t('Book your serial online:', 'অনলাইনে সিরিয়াল নিন:')} <span className="text-white/70 font-semibold">{location.host}</span>
      </footer>
    </div>
  );
}
