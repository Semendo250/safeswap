import { useT } from '../i18n/LanguageContext';
import { useLowData, setLowData } from '../utils/lowData';

// Small SW / EN button for the top bar
export function LangToggle() {
  const { lang, setLang } = useT();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'sw' ? 'en' : 'sw')}
      aria-label="Language / Lugha"
      title="Language / Lugha"
      style={{
        minWidth: 0,
        width: 36,
        height: 36,
        padding: 0,
        alignSelf: 'center',
        border: 'none',
        background: 'transparent',
        color: 'var(--color-ink)',
        fontSize: 12,
        fontWeight: 700,
        cursor: 'pointer',
      }}
    >
      {lang === 'sw' ? 'EN' : 'SW'}
    </button>
  );
}

// Language and low-data settings (Footer and Profile)
export default function Preferences() {
  const { lang, setLang, t } = useT();
  const low = useLowData();
  return (
    <div style={{ display: 'grid', gap: 10, padding: '12px 0' }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
        <span style={{ minWidth: 80, fontWeight: 600 }}>{t('Language')}</span>
        <select value={lang} onChange={(e) => setLang(e.target.value)} style={{ width: 'auto', padding: '6px 10px' }}>
          <option value="en">English</option>
          <option value="sw">Kiswahili</option>
        </select>
      </label>
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13 }}>
        <input
          type="checkbox"
          checked={low}
          onChange={(e) => setLowData(e.target.checked)}
          style={{ width: 'auto', minWidth: 0, marginTop: 3 }}
        />
        <span>
          <strong>{t('Low-data mode')}</strong>
          <span style={{ display: 'block', color: 'var(--color-muted)', fontSize: 12 }}>
            {t('Saves data: smaller pictures, fewer listings at a time.')}
          </span>
        </span>
      </label>
    </div>
  );
}