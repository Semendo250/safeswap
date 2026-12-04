import { useNavigate } from 'react-router-dom';
import { useT } from '../i18n/LanguageContext';

export default function BackButton() {
  const navigate = useNavigate();
  const { t } = useT();
  return (
    <button onClick={() => navigate(-1)} className="btn-outline" style={{ marginBottom: '16px' }}>
      &larr; {t('Back')}
    </button>
  );
}