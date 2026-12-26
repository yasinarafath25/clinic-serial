import { Link, NavLink, Outlet } from 'react-router-dom';
import { MapPin, Phone, Monitor, Search, Stethoscope } from 'lucide-react';
import { useLang } from '../i18n';
import { useClinic, useSetting } from '../clinic';
import { LangToggle } from './ui';

export function Layout() {
  const { t, n } = useLang();
  const clinic = useClinic();
  const s = useSetting();
  const nav = 'px-3 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:text-brand-700 hover:bg-brand-50';

  return (
    <div className="min-h-screen flex flex-col">
      {clinic?.demo && (
        <div className="no-print bg-brand-900 text-brand-50 text-xs sm:text-sm text-center px-4 py-2">
          {t('This is a demo built by', 'এটি একটি ডেমো, তৈরি করেছে')}{' '}
          <a href="https://ninestarbd.com" className="font-bold underline underline-offset-2" target="_blank" rel="noopener">Nine Star Technologies</a>
          {t('. All doctors and patients are fictional.', '। সব ডাক্তার ও রোগীর তথ্য কাল্পনিক।')}
        </div>
      )}
      <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-brand-700 text-white grid place-items-center shrink-0"><Stethoscope className="w-5 h-5" /></span>
            <span className="font-bold text-brand-900 leading-tight truncate">{s('clinic_name') || '…'}</span>
          </Link>
          <nav className="hidden md:flex items-center gap-1 ml-auto">
            <a href="/#doctors" className={nav}>{t('Doctors', 'ডাক্তার')}</a>
            <NavLink to="/track" className={nav}>{t('My serial', 'আমার সিরিয়াল')}</NavLink>
            <Link to="/display" className={nav}>{t('TV screen', 'টিভি স্ক্রিন')}</Link>
          </nav>
          <div className="ml-auto md:ml-2"><LangToggle /></div>
        </div>
        <nav className="md:hidden flex border-t border-slate-100 text-sm font-semibold">
          <a href="/#doctors" className="flex-1 text-center py-2.5 text-slate-600">{t('Doctors', 'ডাক্তার')}</a>
          <Link to="/track" className="flex-1 text-center py-2.5 text-slate-600 border-x border-slate-100">{t('My serial', 'আমার সিরিয়াল')}</Link>
          <Link to="/display" className="flex-1 text-center py-2.5 text-slate-600">{t('TV screen', 'টিভি স্ক্রিন')}</Link>
        </nav>
      </header>

      <main className="flex-1"><Outlet /></main>

      <footer className="no-print bg-brand-900 text-brand-50 mt-16">
        <div className="max-w-6xl mx-auto px-4 py-10 grid gap-8 md:grid-cols-3">
          <div>
            <div className="font-bold text-lg text-white">{s('clinic_name')}</div>
            <p className="text-sm text-brand-100/80 mt-2">{s('tagline')}</p>
          </div>
          <div className="space-y-2 text-sm">
            {s('address') && <div className="flex gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0" />{s('address')}</div>}
            {s('phone') && <a href={`tel:${s('phone')}`} className="flex gap-2 hover:underline"><Phone className="w-4 h-4 mt-0.5 shrink-0" />{n(s('phone'))}</a>}
          </div>
          <div className="space-y-2 text-sm">
            <Link to="/track" className="flex gap-2 hover:underline"><Search className="w-4 h-4 mt-0.5" />{t('Check my serial', 'আমার সিরিয়াল দেখুন')}</Link>
            <Link to="/display" className="flex gap-2 hover:underline"><Monitor className="w-4 h-4 mt-0.5" />{t('Waiting-room TV screen', 'ওয়েটিং রুমের টিভি স্ক্রিন')}</Link>
            <Link to="/admin" className="flex gap-2 hover:underline opacity-80">{t('Staff login', 'স্টাফ লগইন')}</Link>
          </div>
        </div>
        <div className="border-t border-white/10 text-center text-xs text-brand-100/70 py-4 px-4">
          {t('Serial system by', 'সিরিয়াল সিস্টেম তৈরি করেছে')}{' '}
          <a href="https://ninestarbd.com" target="_blank" rel="noopener" className="font-semibold text-white hover:underline">Nine Star Technologies</a>
        </div>
      </footer>
    </div>
  );
}
