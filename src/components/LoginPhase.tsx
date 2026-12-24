import { useState, type FormEvent, type RefObject } from 'react';
import { User, KeyRound, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react';

export type LoginLang = 'ID' | 'EN';

interface LoginPhaseProps {
  sectionRef: RefObject<HTMLElement | null>;
  onEnterExperience: (name: string | null) => void;
  lang: LoginLang;
  onChangeLang: (lang: LoginLang) => void;
}

const COPY = {
  ID: {
    subtitle: 'Portal Operasional',
    eyebrow: 'SELAMAT DATANG DI',
    title: 'Ruang Kerja Dekor.',
    sub: 'Hubungi Owner untuk mendapatkan Access Token',
    opLabel: 'Nama Operator',
    opPlaceholder: 'cth: Arya, Nadia, Siti',
    tokenLabel: 'Access Token',
    tokenPlaceholder: 'Masukkan Access Token (huruf besar)',
    hint: 'Perhatikan huruf kapital (case-sensitive).',
    submit: 'Masuk dengan Access Token',
    divider: 'atau masuk via Google',
    google: 'Masuk dengan Google (Admin & Crew)',
    errOp: 'Masukkan Nama Operator terlebih dahulu.',
    errToken: 'Access Token minimal 4 karakter.',
    errCase: 'Access Token harus menggunakan huruf besar.',
    showPw: 'Tampilkan Access Token',
    hidePw: 'Sembunyikan Access Token',
  },
  EN: {
    subtitle: 'Operations Portal',
    eyebrow: 'WELCOME TO',
    title: 'Decor Workspace.',
    sub: 'Contact the Owner to receive an Access Token',
    opLabel: 'Operator Name',
    opPlaceholder: 'e.g. Arya, Nadia, Siti',
    tokenLabel: 'Access Token',
    tokenPlaceholder: 'Enter Access Token (uppercase)',
    hint: 'Case-sensitive — use uppercase letters.',
    submit: 'Sign in with Access Token',
    divider: 'or sign in via Google',
    google: 'Sign in with Google (Admin & Crew)',
    errOp: 'Please enter an Operator Name first.',
    errToken: 'Access Token must be at least 4 characters.',
    errCase: 'Access Token must be uppercase.',
    showPw: 'Show Access Token',
    hidePw: 'Hide Access Token',
  },
} as const;

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="ya-g-icon">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function LoginPhase({
  sectionRef,
  onEnterExperience,
  lang,
  onChangeLang,
}: LoginPhaseProps) {
  const [operator, setOperator] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = COPY[lang];

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanOp = operator.trim();
    const cleanTok = token.trim();

    if (!cleanOp) {
      setError(t.errOp);
      return;
    }
    if (cleanTok.length < 4) {
      setError(t.errToken);
      return;
    }
    if (cleanTok !== cleanTok.toUpperCase()) {
      setError(t.errCase);
      return;
    }

    setError(null);
    onEnterExperience(cleanOp);
  };

  return (
    <section
      className="ya-login is-assembled"
      id="login"
      ref={sectionRef}
      aria-label="Yabes Atelier Login"
    >
      {/* Atmospheric burgundy velvet glow */}
      <div className="ya-vignette" aria-hidden="true" />

      {/* Top bar matching Yabes Atelier identity */}
      <header className="ya-topbar">
        <div className="ya-brand-lockup">
          <div className="ya-brand-row">
            <span className="ya-brand-name">Yabes Atelier</span>
            <span className="ya-brand-rule" aria-hidden="true" />
          </div>
          <span className="ya-brand-sub">{t.subtitle}</span>
        </div>

        <div className="ya-lang" role="group" aria-label="Language">
          <button
            type="button"
            className={`ya-lang-btn${lang === 'ID' ? ' is-active' : ''}`}
            onClick={() => onChangeLang('ID')}
            aria-pressed={lang === 'ID'}
          >
            ID
          </button>
          <button
            type="button"
            className={`ya-lang-btn${lang === 'EN' ? ' is-active' : ''}`}
            onClick={() => onChangeLang('EN')}
            aria-pressed={lang === 'EN'}
          >
            EN
          </button>
        </div>
      </header>

      {/* Main split: left reserved for 3D assembled blush rose, right login form */}
      <div className="ya-stage-grid">
        <div className="ya-flower-space" aria-hidden="true" />

        <div className="ya-form-panel">
          <p className="ya-eyebrow">{t.eyebrow}</p>
          <h1 className="ya-title">{t.title}</h1>
          <p className="ya-sub">{t.sub}</p>

          <hr className="ya-rule" />

          <form className="ya-form" onSubmit={handleSubmit} noValidate>
            <div className="ya-field">
              <label htmlFor="ya-operator">{t.opLabel}</label>
              <div className="ya-input-wrap">
                <User size={15} className="ya-input-icon" aria-hidden="true" />
                <input
                  id="ya-operator"
                  type="text"
                  autoComplete="name"
                  placeholder={t.opPlaceholder}
                  value={operator}
                  onChange={(e) => {
                    setOperator(e.target.value);
                    if (error) setError(null);
                  }}
                />
              </div>
            </div>

            <div className="ya-field">
              <label htmlFor="ya-token">{t.tokenLabel}</label>
              <div className="ya-input-wrap">
                <KeyRound size={15} className="ya-input-icon" aria-hidden="true" />
                <input
                  id="ya-token"
                  type={showToken ? 'text' : 'password'}
                  autoComplete="off"
                  placeholder={t.tokenPlaceholder}
                  value={token}
                  onChange={(e) => {
                    setToken(e.target.value);
                    if (error) setError(null);
                  }}
                />
                <button
                  type="button"
                  className="ya-eye-btn"
                  aria-label={showToken ? t.hidePw : t.showPw}
                  onClick={() => setShowToken((prev) => !prev)}
                >
                  {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <p className="ya-hint">
                <AlertCircle size={13} aria-hidden="true" />
                <span>{t.hint}</span>
              </p>
            </div>

            {error && (
              <p className="ya-error" role="alert">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}

            <button type="submit" className="ya-btn-primary">
              <span>{t.submit}</span>
              <ArrowRight size={16} aria-hidden="true" className="ya-btn-arrow" />
            </button>
          </form>

          <div className="ya-or-divider">
            <span />
            <p>{t.divider}</p>
            <span />
          </div>

          <button
            type="button"
            className="ya-btn-google"
            onClick={() => onEnterExperience('Admin')}
          >
            <GoogleMark />
            <span>{t.google}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
