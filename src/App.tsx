import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { mountBloomEngine } from './engine/bloomEngine';
import { SplitHeading } from './components/SplitHeading';
import { LoginPhase, type LoginLang } from './components/LoginPhase';

const SCENE_IDS = ['top', 'rosa', 'wind', 'lotus', 'dive', 'nova', 'bouquet', 'table', 'end'] as const;

// Deterministic scatter vectors for the hero title letters
const HERO_LETTERS = [
  { ch: 'B', dx: -18.4, dy: -46.2, rx: -88, ry: -62 },
  { ch: 'L', dx: -8.2, dy: -61.5, rx: 104, ry: -38 },
  { ch: 'O', dx: 2.6, dy: -35.8, rx: -112, ry: 44 },
  { ch: 'O', dx: 11.4, dy: -66.1, rx: 76, ry: 71 },
  { ch: 'M', dx: 20.8, dy: -42.4, rx: -64, ry: 88 },
];

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export default function App() {
  const stageMountRef = useRef<HTMLDivElement>(null);
  const loginSectionRef = useRef<HTMLElement>(null);
  const topBarRef = useRef<HTMLElement>(null);
  const heroTitleRef = useRef<HTMLHeadingElement>(null);
  const diveSectionRef = useRef<HTMLElement>(null);
  const sceneRefs = useRef<(HTMLElement | null)[]>([]);

  const [loadPct, setLoadPct] = useState(0);
  const [loadMsg, setLoadMsg] = useState('Growing 34 petals');
  const [loaded, setLoaded] = useState(false);
  const [lang, setLang] = useState<LoginLang>('ID');

  // Mount Three.js procedural bloom engine once, starting in the floating petal phase
  useEffect(() => {
    const mount = stageMountRef.current;
    if (!mount) return;

    const safetyTimer = window.setTimeout(() => setLoaded(true), 6000);
    const cleanup = mountBloomEngine(mount, {
      onProgress: (pct, msg) => {
        setLoadPct(pct);
        setLoadMsg(msg);
      },
      onReady: () => {
        window.clearTimeout(safetyTimer);
        window.requestAnimationFrame(() => setLoaded(true));
      },
      onError: (msg) => {
        setLoadMsg(msg);
        window.setTimeout(() => setLoaded(true), 1400);
      },
      getGateY: () => {
        const el = loginSectionRef.current;
        return el ? el.offsetTop + el.offsetHeight : 0;
      },
    });

    return () => {
      window.clearTimeout(safetyTimer);
      cleanup();
    };
  }, []);

  // Scroll choreography for the Bloom narrative after login threshold
  useEffect(() => {
    let metrics: Array<{
      el: HTMLElement;
      top: number;
      h: number;
      k: number;
      inside: boolean;
    }> = [];
    let lastY = -1;
    let rafId = 0;

    const measure = () => {
      metrics = sceneRefs.current
        .map((el) => {
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return {
            el,
            top: b.top + window.scrollY,
            h: b.height,
            k: 9,
            inside: el.classList.contains('in'),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      lastY = -1;
    };

    const frame = () => {
      const y = window.scrollY;
      const vh = window.innerHeight;
      if (y !== lastY) {
        lastY = y;
        metrics.forEach((m) => {
          const k = (y + vh / 2 - (m.top + m.h / 2)) / (m.h / 2 + vh / 2);
          const kc = clamp(k, -1.2, 1.2);
          if (Math.abs(kc - m.k) > 0.0004) {
            m.el.style.setProperty('--k', kc.toFixed(4));
            m.el.style.setProperty('--o', (1 - smooth(0.5, 0.92, Math.abs(k))).toFixed(3));
            m.k = kc;
          }
          if (!m.inside && Math.abs(k) < 0.62) {
            m.inside = true;
            m.el.classList.add('in');
          } else if (m.inside && Math.abs(k) > 0.95) {
            m.inside = false;
            m.el.classList.remove('in');
          }
          if (m.el === diveSectionRef.current) {
            m.el.style.setProperty('--dv', clamp((k + 0.05) / 0.62, 0, 1).toFixed(4));
          }
        });

        const gateY = loginSectionRef.current
          ? loginSectionRef.current.offsetTop + loginSectionRef.current.offsetHeight
          : 0;
        const loginFade = gateY > 0 ? 1 - smooth(gateY * 0.12, gateY * 0.92, y) : 0;
        const pastLogin = gateY > 0 ? smooth(gateY * 0.72, gateY * 1.02, y) : 1;

        if (loginSectionRef.current) {
          loginSectionRef.current.style.setProperty('--login-o', loginFade.toFixed(3));
        }

        if (topBarRef.current) {
          topBarRef.current.style.opacity = pastLogin.toFixed(3);
          topBarRef.current.style.pointerEvents = pastLogin > 0.5 ? 'auto' : 'none';
        }

        if (heroTitleRef.current) {
          const localY = Math.max(0, y - gateY);
          heroTitleRef.current.style.setProperty('--hx', clamp(localY / (vh * 0.85), 0, 1).toFixed(4));
        }
      }
      rafId = window.requestAnimationFrame(frame);
    };

    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure);
    }
    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('load', measure);
    };
  }, []);

  const handleEnterExperience = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gateY = loginSectionRef.current
      ? loginSectionRef.current.offsetTop + loginSectionRef.current.offsetHeight
      : window.innerHeight;
    window.scrollTo({ top: gateY, behavior: reduce ? 'auto' : 'smooth' });
  };

  const handleBloomAgain = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gateY = loginSectionRef.current
      ? loginSectionRef.current.offsetTop + loginSectionRef.current.offsetHeight
      : 0;
    window.scrollTo({ top: gateY, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <div className="bloom-fallback">
      {/* Isolated WebGL mount container */}
      <div ref={stageMountRef} />

      {/* Minimal hairline loader */}
      <div
        className={`bloom-loader${loaded ? ' done' : ''}`}
        role="status"
        aria-live="polite"
        aria-hidden={loaded}
      >
        <div className="bloom-loader-inner">
          <div className="bloom-loader-track" aria-hidden="true">
            <div
              className="bloom-loader-bar"
              style={{ transform: `scaleX(${clamp(loadPct / 100, 0, 1)})` }}
            />
          </div>
          <p className="mono">
            <span>{loadMsg}</span> · <span className="bloom-loader-pct">{loadPct}%</span>
          </p>
        </div>
      </div>

      {/* Bloom-story top header (appears after scrolling past Yabes Atelier login) */}
      <header className="bloom-top" ref={topBarRef} style={{ opacity: 0, pointerEvents: 'none' }}>
        <a className="bloom-brand" href="#top" aria-label="NueYabes home">
          NueYabes
        </a>
      </header>

      {/* Corner registration crosshairs */}
      <div className="bloom-plate" aria-hidden="true">
        <i />
        <i />
      </div>

      {/* Phase 1: Directly assembled blush rose + Yabes Atelier login */}
      <LoginPhase
        sectionRef={loginSectionRef}
        onEnterExperience={handleEnterExperience}
        lang={lang}
        onChangeLang={setLang}
      />

      {/* Scroll narrative (activates only after scrolling past the login section) */}
      <main className="bloom-story" id="story">
        {/* 0. Hero */}
        <section
          className="bloom-scene bloom-hero in"
          id={SCENE_IDS[0]}
          ref={(el) => {
            sceneRefs.current[0] = el;
          }}
        >
          <div aria-hidden="true" />
          <div>
            <h1 className="bloom-hero-title" ref={heroTitleRef} aria-label="BLOOM">
              {HERO_LETTERS.map((item, i) => (
                <span
                  className="l"
                  aria-hidden="true"
                  key={`${item.ch}-${i}`}
                  style={
                    {
                      '--dx': item.dx,
                      '--dy': item.dy,
                      '--rx': item.rx,
                      '--ry': item.ry,
                    } as React.CSSProperties
                  }
                >
                  <span className="li" style={{ '--i': i } as React.CSSProperties}>
                    {item.ch}
                  </span>
                </span>
              ))}
            </h1>
            <div className="bloom-hero-foot">
              <p className="bloom-hero-sub">
                Bloom is a flower in three movements. Scroll and it unfurls, gets torn apart by
                the wind, and comes back as something it has never been. Click anywhere to make it
                shiver.
              </p>
              <a className="bloom-cue mono" href="#rosa">
                <span className="bloom-cue-line" aria-hidden="true" />
                Scroll to wake it
              </a>
            </div>
          </div>
        </section>

        {/* 1. Movement I: Rosa */}
        <section
          className="bloom-scene bloom-chapter left"
          id="rosa"
          ref={(el) => {
            sceneRefs.current[1] = el;
          }}
        >
          <div className="bloom-panel">
            <div className="bloom-numeral" aria-hidden="true">
              I
            </div>
            <SplitHeading
              segments={[
                { text: 'Every bloom begins as a ' },
                { text: 'secret.', italic: true },
              ]}
            />
            <p className="body">
              Thirty-four petals wound tight around one idea. Each sits 137.5° from the last — the
              golden angle, the same turn a sunflower uses to pack its seeds — so no two ever line
              up. The outer petals let go first; the heart holds out until the end.
            </p>
            <dl className="bloom-spec">
              <div>
                <dt>Petals</dt>
                <dd>34</dd>
              </div>
              <div>
                <dt>Phyllotaxis</dt>
                <dd>137.5°</dd>
              </div>
              <div>
                <dt>Habit</dt>
                <dd>Bud → bloom</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 2. Interlude: Wind vortex */}
        <section
          className="bloom-scene bloom-scatter"
          id="wind"
          ref={(el) => {
            sceneRefs.current[2] = el;
          }}
        >
          <div className="bloom-marquee" aria-hidden="true">
            <div className="bloom-row r1">
              Then the wind came — then the wind came — then the wind came — then the wind came —
            </div>
            <div className="bloom-row r2">
              Scatter · scatter · scatter · scatter · scatter · scatter ·
            </div>
          </div>
          <p className="bloom-scatter-note">
            Every petal leaves its post and rides the vortex. None of them lands where it started.
          </p>
        </section>

        {/* 3. Movement II: Lotus */}
        <section
          className="bloom-scene bloom-chapter right"
          id="lotus"
          ref={(el) => {
            sceneRefs.current[3] = el;
          }}
        >
          <div className="bloom-panel">
            <div className="bloom-numeral" aria-hidden="true">
              II
            </div>
            <SplitHeading
              segments={[
                { text: 'Rise from ' },
                { text: 'still water.', italic: true },
              ]}
            />
            <p className="body">
              The same thirty-four petals, re-sorted into three whorls of 6, 12 and 16 and
              sharpened to a point. Look down into it: a seed head of seventeen, a ring of
              sixty-four stamens, light spreading across the water in rings.
            </p>
            <dl className="bloom-spec">
              <div>
                <dt>Whorls</dt>
                <dd>6 · 12 · 16</dd>
              </div>
              <div>
                <dt>Stamens</dt>
                <dd>64</dd>
              </div>
              <div>
                <dt>Habit</dt>
                <dd>Floating</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 4. Interlude: Dive */}
        <section
          className="bloom-scene bloom-dive"
          id="dive"
          ref={(el) => {
            sceneRefs.current[4] = el;
            diveSectionRef.current = el;
          }}
        >
          <div className="bloom-dive-stick">
            <h2 className="bloom-dive-title">
              Go <em>deeper.</em>
            </h2>
            <p className="bloom-dive-note mono">
              Through the stamens · past the seed head · into the light
            </p>
          </div>
        </section>

        {/* 5. Movement III: Nova */}
        <section
          className="bloom-scene bloom-chapter left"
          id="nova"
          ref={(el) => {
            sceneRefs.current[5] = el;
          }}
        >
          <div className="bloom-panel">
            <div className="bloom-numeral" aria-hidden="true">
              III
            </div>
            <SplitHeading
              segments={[
                { text: 'What a flower dreams of ' },
                { text: 'becoming.', italic: true },
              ]}
            />
            <p className="body">
              Twelve petals, long as ribbons and curled back on themselves, lit from the inside.
              The other twenty-two broke orbit and now circle the core like a ring around a small
              planet.
            </p>
            <dl className="bloom-spec">
              <div>
                <dt>Petals</dt>
                <dd>12 + 22</dd>
              </div>
              <div>
                <dt>Curl</dt>
                <dd>149°</dd>
              </div>
              <div>
                <dt>Habit</dt>
                <dd>Weightless</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 6. Bouquet assembly in modern glass vase */}
        <section
          className="bloom-scene bloom-chapter left"
          id="bouquet"
          ref={(el) => {
            sceneRefs.current[6] = el;
          }}
        >
          <div className="bloom-panel">
            <div className="bloom-numeral" aria-hidden="true">
              IV
            </div>
            <SplitHeading
              segments={[
                { text: 'Gathered into ' },
                { text: 'quiet harmony.', italic: true },
              ]}
            />
            <p className="body">
              Six ivory and champagne garden roses join the centerpiece inside a minimalist glass
              vessel, framed by arching eucalyptus stems and delicate gold-dusted sprigs.
            </p>
            <dl className="bloom-spec">
              <div>
                <dt>Vessel</dt>
                <dd>Modern glass</dd>
              </div>
              <div>
                <dt>Palette</dt>
                <dd>Ivory · Gold</dd>
              </div>
              <div>
                <dt>Form</dt>
                <dd>Bouquet</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 7. Long Ivory & Gold self-decorating banquet table */}
        <section
          className="bloom-scene bloom-chapter right bloom-table-scene"
          id="table"
          ref={(el) => {
            sceneRefs.current[7] = el;
          }}
        >
          <div className="bloom-panel">
            <div className="bloom-numeral" aria-hidden="true">
              V
            </div>
            <SplitHeading
              segments={[
                { text: 'Dressed for the ' },
                { text: 'evening.', italic: true },
              ]}
            />
            <p className="body">
              Tailored ivory drapery unfolds across the hall as brushed-gold chairs glide into
              place. A champagne silk runner, low floral compotes, eucalyptus garland, gold
              chargers, crystal stems, and flickering tapers complete the table.
            </p>
            <dl className="bloom-spec">
              <div>
                <dt>Seating</dt>
                <dd>8 gold chairs</dd>
              </div>
              <div>
                <dt>Florals</dt>
                <dd>Vase · Compotes</dd>
              </div>
              <div>
                <dt>Light</dt>
                <dd>Candlelit</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 8. Cinematic showcase finale */}
        <section
          className="bloom-scene bloom-finale"
          id="end"
          ref={(el) => {
            sceneRefs.current[8] = el;
          }}
        >
          <div className="bloom-finale-inner">
            <SplitHeading
              segments={[
                { text: 'From one petal to a ' },
                { text: 'full table.', italic: true },
              ]}
            />
            <p className="body">
              Every fold of linen, brushed gold rim, glass stem, and glowing candle arrives in
              choreographed stillness — crafted for timeless Ivory &amp; Gold gatherings.
            </p>
            <div className="bloom-finale-actions">
              <button className="bloom-again" type="button" onClick={handleBloomAgain}>
                <RotateCcw aria-hidden="true" />
                Bloom again
              </button>
            </div>
            <p className="bloom-credit mono">NueYabes · Scroll up to rewind</p>
          </div>
        </section>
      </main>
    </div>
  );
}
