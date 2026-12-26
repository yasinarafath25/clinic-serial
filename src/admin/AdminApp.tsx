import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { BarChart3, CalendarOff, ListOrdered, LogOut, Monitor, Settings as SettingsIcon, Stethoscope, Users } from 'lucide-react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../api';
import { errorText, useLang } from '../i18n';
import { useClinic, useSetting } from '../clinic';
import { Alert, LangToggle } from '../components/ui';
import Queue from './Queue';
import Doctors from './Doctors';
import Leaves from './Leaves';
import Report from './Report';
import Settings from './Settings';

function Login({ onDone }: { onDone: () => void }) {
  const { t } = useLang();
  const clinic = useClinic();
  const s = useSetting();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api<{ token: string }>('/admin/login', { method: 'POST', body: { email, password } });
      setToken(r.token);
      onDone();
    } catch (err) {
      setError((err as { code: string }).code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-gradient-to-br from-brand-900 to-brand-700 px-4">
      <form onSubmit={submit} className="w-full max-w-sm card p-7 space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-brand-700 text-white grid place-items-center"><Stethoscope className="w-5 h-5" /></span>
          <div>
            <div className="font-bold text-brand-900">{s('clinic_name')}</div>
            <div className="text-sm text-slate-500">{t('Staff login', 'স্টাফ লগইন')}</div>
          </div>
        </div>
        {clinic?.demo && (
          <Alert kind="info">
            <div className="font-semibold">{t('Demo login', 'ডেমো লগইন')}</div>
            <div className="font-num mt-1">{clinic.demo.email}</div>
            <div className="font-num">{clinic.demo.password}</div>
            <button type="button" className="mt-2 text-sm font-semibold underline" onClick={() => { setEmail(clinic.demo!.email); setPassword(clinic.demo!.password); }}>
              {t('Fill in for me', 'ঘরে বসিয়ে দিন')}
            </button>
          </Alert>
        )}
        <div>
          <label className="label" htmlFor="email">{t('Email', 'ইমেইল')}</label>
          <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
        </div>
        <div>
          <label className="label" htmlFor="password">{t('Password', 'পাসওয়ার্ড')}</label>
          <input id="password" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </div>
        {error && <Alert>{errorText(error, t)}</Alert>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? t('Signing in…', 'লগইন হচ্ছে…') : t('Sign in', 'লগইন')}</button>
        <div className="flex justify-between items-center pt-1">
          <Link to="/" className="text-sm text-slate-500 hover:text-brand-700">← {t('Website', 'ওয়েবসাইট')}</Link>
          <LangToggle />
        </div>
      </form>
    </div>
  );
}

export default function AdminApp() {
  const { t } = useLang();
  const s = useSetting();
  const [authed, setAuthed] = useState(!!getToken());
  const [me, setMe] = useState<{ admin: { email: string; name: string }; demo: boolean } | null>(null);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setAuthed(false);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (authed) api<typeof me>('/admin/me', { admin: true }).then(setMe).catch(() => undefined);
  }, [authed]);

  if (!authed) return <Login onDone={() => setAuthed(true)} />;

  const logout = () => {
    setToken(null);
    setAuthed(false);
  };
  const tabs = [
    { to: '/admin', end: true, icon: ListOrdered, label: t('Today’s queue', 'আজকের লাইন') },
    { to: '/admin/doctors', icon: Users, label: t('Doctors', 'ডাক্তার') },
    { to: '/admin/leaves', icon: CalendarOff, label: t('Leave days', 'ছুটি') },
    { to: '/admin/report', icon: BarChart3, label: t('Report', 'রিপোর্ট') },
    { to: '/admin/settings', icon: SettingsIcon, label: t('Settings', 'সেটিংস') },
  ];

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-brand-900 text-white">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-3">
          <Stethoscope className="w-5 h-5 text-brand-100" />
          <span className="font-bold truncate">{s('clinic_name')}</span>
          <span className="hidden sm:inline text-brand-100/70 text-sm">· {t('Admin', 'অ্যাডমিন')}</span>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/display" target="_blank" className="hidden sm:inline-flex btn border border-white/20 text-white hover:bg-white/10 py-1.5 text-sm"><Monitor className="w-4 h-4" />{t('TV screen', 'টিভি স্ক্রিন')}</Link>
            <LangToggle dark />
            <button onClick={logout} className="btn border border-white/20 text-white hover:bg-white/10 py-1.5 text-sm" title={me?.admin.email}><LogOut className="w-4 h-4" /><span className="hidden sm:inline">{t('Log out', 'লগআউট')}</span></button>
          </div>
        </div>
        <nav className="max-w-7xl mx-auto px-2 flex gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) => `flex items-center gap-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 ${isActive ? 'border-white text-white' : 'border-transparent text-brand-100/70 hover:text-white'}`}
            >
              <tab.icon className="w-4 h-4" />{tab.label}
            </NavLink>
          ))}
        </nav>
      </header>
      {me?.demo && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-sm text-center px-4 py-2">
          {t('Demo panel — anyone can try it, so changes may be seen or undone by others.', 'ডেমো প্যানেল — যে কেউ চালিয়ে দেখতে পারে, তাই আপনার পরিবর্তন অন্যরাও দেখতে বা বদলাতে পারে।')}
        </div>
      )}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Routes>
          <Route index element={<Queue />} />
          <Route path="doctors" element={<Doctors />} />
          <Route path="leaves" element={<Leaves />} />
          <Route path="report" element={<Report />} />
          <Route path="settings" element={<Settings demo={!!me?.demo} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </div>
    </div>
  );
}
