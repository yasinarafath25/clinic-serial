import { Link } from 'react-router-dom';
import { useLang } from '../i18n';

export default function NotFound() {
  const { t } = useLang();
  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center">
      <h1 className="text-2xl font-bold text-brand-900">{t('Page not found', 'পেজটি পাওয়া যায়নি')}</h1>
      <Link to="/" className="btn-primary mt-6">{t('Go home', 'হোমে ফিরে যান')}</Link>
    </div>
  );
}
