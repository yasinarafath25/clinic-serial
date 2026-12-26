import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, Clock, Info, Radio, Search, Smartphone, Ticket, Users } from 'lucide-react';
import { api, type PublicDoctor } from '../api';
import { errorText, useLang } from '../i18n';
import { useSetting } from '../clinic';
import { Alert, DoctorAvatar, Spinner } from '../components/ui';

export default function Home() {
  const { t, n, f, time, weekday } = useLang();
  const s = useSetting();
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState<PublicDoctor[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let alive = true;
    const load = () =>
      api<{ doctors: PublicDoctor[] }>('/doctors')
        .then((r) => alive && (setDoctors(r.doctors), setError('')))
        .catch((e) => alive && setError(e.code));
    load();
    const id = setInterval(load, 30_000); // keep "now serving" fresh
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const track = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim().replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/[\s-]/g, '');
    if (!q) return;
    navigate(/^[A-Za-z2-9]{6}$/.test(q) ? `/track?code=${q.toUpperCase()}` : `/track?phone=${q}`);
  };

  const today = doctors?.[0]?.availability[0];
  const sittingToday = doctors?.filter((d) => d.availability[0]?.sitting) ?? [];
  const bookedToday = sittingToday.reduce((a, d) => a + d.availability[0].booked, 0);

  return (
    <>
      <section className="bg-gradient-to-br from-brand-800 via-brand-700 to-teal-600 text-white">
        <div className="max-w-6xl mx-auto px-4 py-14 md:py-20 grid gap-10 md:grid-cols-[1.2fr_1fr] items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
              <Radio className="w-4 h-4" /> {t('Live serial updates', 'লাইভ সিরিয়াল আপডেট')}
            </span>
            <h1 className="mt-4 text-3xl md:text-5xl font-bold leading-tight">{s('tagline')}</h1>
            <p className="mt-4 text-brand-50/90 text-lg">
              {t(
                'Pick a doctor and a day, get your serial number in seconds, and see from home which number is being seen right now.',
                'ডাক্তার আর দিন বেছে নিন, কয়েক সেকেন্ডে সিরিয়াল নম্বর পান, আর ঘরে বসেই দেখুন এখন কত নম্বর চলছে।',
              )}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#doctors" className="btn bg-white text-brand-800 hover:bg-brand-50 text-lg px-6 py-3">
                <CalendarCheck className="w-5 h-5" /> {t('Book a serial', 'সিরিয়াল নিন')}
              </a>
              <Link to="/track" className="btn border border-white/40 text-white hover:bg-white/10 text-lg px-6 py-3">
                <Search className="w-5 h-5" /> {t('Check my serial', 'আমার সিরিয়াল দেখুন')}
              </Link>
            </div>
          </div>

          <form onSubmit={track} className="rounded-2xl bg-white text-ink p-6 shadow-xl">
            <h2 className="font-bold text-lg text-brand-900 flex items-center gap-2"><Ticket className="w-5 h-5 text-brand-600" />{t('Already have a serial?', 'সিরিয়াল আগেই নিয়েছেন?')}</h2>
            <p className="text-sm text-slate-500 mt-1">{t('Enter your serial code or mobile number to see your turn live.', 'সিরিয়াল কোড বা মোবাইল নম্বর দিন — লাইভ দেখুন আপনার পালা কখন।')}</p>
            <label htmlFor="track-q" className="sr-only">{t('Serial code or mobile number', 'সিরিয়াল কোড বা মোবাইল নম্বর')}</label>
            <input id="track-q" value={query} onChange={(e) => setQuery(e.target.value)} className="input mt-4 text-lg" placeholder={t('e.g. K7M3QX or 017XXXXXXXX', 'যেমন K7M3QX বা 017XXXXXXXX')} inputMode="text" autoComplete="off" />
            <button className="btn-primary w-full mt-3 py-3">{t('See my turn', 'আমার পালা দেখুন')}</button>
            {today && (
              <div className="mt-5 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-brand-50 py-3">
                  <div className="text-2xl font-bold text-brand-800">{n(sittingToday.length)}</div>
                  <div className="text-xs text-slate-600">{t('doctors today', 'জন ডাক্তার আজ বসবেন')}</div>
                </div>
                <div className="rounded-xl bg-brand-50 py-3">
                  <div className="text-2xl font-bold text-brand-800">{n(bookedToday)}</div>
                  <div className="text-xs text-slate-600">{t('serials today', 'টি সিরিয়াল আজ')}</div>
                </div>
              </div>
            )}
          </form>
        </div>
      </section>

      {s('notice') && (
        <div className="max-w-6xl mx-auto px-4 mt-6">
          <Alert kind="info"><span className="inline-flex gap-2"><Info className="w-4 h-4 mt-0.5 shrink-0" />{s('notice')}</span></Alert>
        </div>
      )}

      <section id="doctors" className="max-w-6xl mx-auto px-4 pt-12 scroll-mt-20">
        <h2 className="text-2xl md:text-3xl font-bold text-brand-900">{t('Our doctors', 'আমাদের ডাক্তারগণ')}</h2>
        <p className="text-slate-500 mt-1">{t('Choose a doctor to book a serial.', 'সিরিয়াল নিতে ডাক্তার বেছে নিন।')}</p>
        {error && <div className="mt-6"><Alert>{errorText(error, t)}</Alert></div>}
        {!doctors && !error && <Spinner label={t('Loading doctors…', 'ডাক্তারদের তালিকা আসছে…')} />}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {doctors?.map((d) => {
            const a = d.availability[0];
            const nextOpen = d.availability.find((x) => x.remaining > 0);
            return (
              <article key={d.id} className="card p-5 flex flex-col">
                <div className="flex gap-4">
                  <DoctorAvatar id={d.id} name={f(d, 'name')} photo={d.photo_url} />
                  <div className="min-w-0">
                    <h3 className="font-bold text-lg text-brand-900 leading-snug">{f(d, 'name')}</h3>
                    <div className="text-brand-700 font-semibold text-sm">{f(d, 'specialty')}</div>
                    {d.degrees && <div className="text-xs text-slate-500 mt-0.5">{d.degrees}</div>}
                  </div>
                </div>
                <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
                  <div className="flex gap-2"><Clock className="w-4 h-4 mt-0.5 text-slate-400" />{t('From', 'শুরু')} {time(d.start_time)} · {t('Room', 'রুম')} {n(d.room)}</div>
                  <div className="flex gap-2"><CalendarCheck className="w-4 h-4 mt-0.5 text-slate-400" />{d.days.map((x) => weekday(`2026-01-${String(4 + x).padStart(2, '0')}`, true)).join(', ')}</div>
                  <div className="flex gap-2"><Users className="w-4 h-4 mt-0.5 text-slate-400" />{t('Fee', 'ফি')} ৳{n(d.fee)}</div>
                </dl>
                <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
                  {a?.sitting ? (
                    a.over ? (
                      <span className="text-slate-500">{t('Today’s chamber is over.', 'আজকের চেম্বার শেষ।')}</span>
                    ) : (
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />{t('Sitting today', 'আজ বসবেন')}</span>
                        {d.now_serving !== null && <span>{t('Now:', 'এখন চলছে:')} <b className="text-brand-800">#{n(d.now_serving)}</b></span>}
                        <span className="text-slate-500">{a.remaining > 0 ? t(`${a.remaining} serials left`, `${n(a.remaining)}টি সিরিয়াল বাকি`) : t('Full', 'সব সিরিয়াল শেষ')}</span>
                      </span>
                    )
                  ) : a?.leave ? (
                    <span className="text-rose-600 font-semibold">{t('On leave today', 'আজ ছুটিতে আছেন')}</span>
                  ) : (
                    <span className="text-slate-500">{t('Not sitting today', 'আজ বসবেন না')}</span>
                  )}
                </div>
                <div className="mt-auto pt-4">
                  {nextOpen ? (
                    <Link to={`/book/${d.id}`} className="btn-primary w-full py-3">
                      <CalendarCheck className="w-5 h-5" /> {t('Book a serial', 'সিরিয়াল নিন')}
                    </Link>
                  ) : (
                    <button disabled className="btn-ghost w-full py-3">{t('No serials left for 2 weeks', 'আগামী ২ সপ্তাহের সিরিয়াল শেষ')}</button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 pt-16">
        <h2 className="text-2xl md:text-3xl font-bold text-brand-900 text-center">{t('How it works', 'কীভাবে কাজ করে')}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            { icon: Users, en: ['Choose a doctor and day', 'See which days the doctor sits and how many serials are left.'], bn: ['ডাক্তার ও দিন বেছে নিন', 'কোন দিন ডাক্তার বসবেন আর কয়টা সিরিয়াল বাকি — সব দেখা যায়।'] },
            { icon: Ticket, en: ['Get your serial number', 'Give your name and mobile number — your serial and the expected time appear at once.'], bn: ['সিরিয়াল নম্বর পান', 'নাম আর মোবাইল নম্বর দিলেই সাথে সাথে সিরিয়াল নম্বর আর আনুমানিক সময় পাবেন।'] },
            { icon: Smartphone, en: ['Watch your turn live', 'See which number is being seen now, and come to the clinic just in time.'], bn: ['লাইভ দেখুন আপনার পালা', 'এখন কত নম্বর চলছে দেখে ঠিক সময়মতো ক্লিনিকে আসুন — লাইনে বসে থাকতে হবে না।'] },
          ].map((step, i) => (
            <div key={i} className="card p-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-brand-50 text-brand-700 grid place-items-center"><step.icon className="w-6 h-6" /></div>
              <div className="mt-3 text-sm font-bold text-brand-600">{t(`Step ${i + 1}`, `ধাপ ${n(i + 1)}`)}</div>
              <h3 className="font-bold text-lg text-brand-900 mt-1">{t(step.en[0], step.bn[0])}</h3>
              <p className="text-sm text-slate-600 mt-2">{t(step.en[1], step.bn[1])}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
