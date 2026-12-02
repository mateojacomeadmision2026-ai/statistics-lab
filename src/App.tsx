import { lazy, Suspense, useEffect, useState, ComponentType } from 'react';
import { useRoute, href, navigate } from './ui/router';
import { NAV, TAB_PATHS, activeNav } from './ui/nav';
import { Icon } from './ui/Icon';
import { GlobalSearch } from './ui/GlobalSearch';
import { ToastHost, toast } from './ui/controls';
import { useStore, onSaveStatus, flush, type SaveStatus } from './storage/store';
import { setDefaultDigits } from './core/math/format';
import { ErrorBoundary } from './ui/ErrorBoundary';

// Carga diferida: cada sección es un fragmento de código independiente.
const pages: Record<string, React.LazyExoticComponent<ComponentType>> = {
  '/': lazy(() => import('./pages/Home')),
  '/academia': lazy(() => import('./pages/Academy')),
  '/laboratorio': lazy(() => import('./pages/lab/Lab')),
  '/calculadora': lazy(() => import('./pages/Calculator')),
  '/graficador': lazy(() => import('./pages/Grapher')),
  '/simulador': lazy(() => import('./pages/ProbSim')),
  '/distribuciones': lazy(() => import('./pages/Distributions')),
  '/datos': lazy(() => import('./pages/DataExplorer')),
  '/tutor': lazy(() => import('./pages/Tutor')),
  '/ejercicios': lazy(() => import('./pages/Exercises')),
  '/simulacros': lazy(() => import('./pages/Exams')),
  '/formulario': lazy(() => import('./pages/Formulas')),
  '/medica': lazy(() => import('./pages/Medical')),
  '/cuaderno': lazy(() => import('./pages/Notebook')),
  '/progreso': lazy(() => import('./pages/Progress')),
  '/configuracion': lazy(() => import('./pages/Settings')),
};

function useApplySettings() {
  const s = useStore((st) => st.settings);
  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = s.theme;
    r.dataset.palette = s.palette;
    r.dataset.motion = s.reduceMotion;
    r.style.setProperty('--accent', s.accent);
    r.style.setProperty('--scale', String(s.textScale));
    setDefaultDigits(s.digits);
    const meta = document.querySelector('meta[name="theme-color"]');
    const dark = s.theme === 'oscuro' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    meta?.setAttribute('content', dark ? '#0b0b0d' : '#f5f5f7');
  }, [s]);
}

export default function App() {
  const route = useRoute();
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [save, setSave] = useState<SaveStatus>('guardado');
  useApplySettings();
  useEffect(() => onSaveStatus(setSave), []);
  const nav = activeNav(route.path);
  const Page = pages[nav.path] ?? pages['/'];

  useEffect(() => {
    document.title = (nav.path === '/' ? '' : nav.label + ' · ') + 'Statistics Lab';
    window.scrollTo({ top: 0 });
    setMoreOpen(false);
  }, [route.path, nav]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const item = NAV.find((n) => n.key && (e.code === 'Digit' + n.key || e.key === n.key));
        if (item) {
          e.preventDefault();
          navigate(item.path);
        }
      }
      if (e.key === '/' && !(e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const on = () => toast('Sin conexión: la aplicación sigue funcionando con normalidad.');
    window.addEventListener('offline', on);
    return () => window.removeEventListener('offline', on);
  }, []);

  const groups = ['Aprender', 'Herramientas', 'Practicar', 'Personal'] as const;
  return (
    <div className="app">
      <a className="skip" href="#contenido">Saltar al contenido</a>
      <nav className="sidebar" aria-label="Navegación principal">
        <div className="brand">
          <div className="brand-mark"><Icon name="sigma" size={18} stroke={2.4} /></div>
          <span className="brand-name">Statistics Lab</span>
        </div>
        {groups.map((g) => (
          <div key={g}>
            <div className="nav-group">{g}</div>
            {NAV.filter((n) => n.group === g).map((n) => (
              <a key={n.path} className="nav-item" href={href(n.path)} aria-current={nav.path === n.path ? 'page' : undefined} title={n.label + (n.key ? ` (Alt+${n.key})` : '')}>
                <Icon name={n.icon} size={19} />
                <span className="nav-label">{n.label}</span>
              </a>
            ))}
          </div>
        ))}
        <div className="sidebar-foot">Funciona sin conexión · Datos solo en este dispositivo</div>
      </nav>
      <div className="main">
        <header className="topbar">
          <h1>{nav.label}</h1>
          <div className="spacer" />
          <span className="save-dot" aria-live="polite">{save === 'guardando' && 'Guardando…'}
            {save === 'temporal' && 'Guardado temporal'}
            {save === 'error' && <button type="button" className="btn small" onClick={() => { void flush().catch(() => {}); }}>Error de guardado · Reintentar</button>}</span>
          <button className="search-btn" onClick={() => setSearchOpen(true)} aria-label="Buscar (Ctrl o ⌘ + K)">
            <Icon name="search" size={16} />
            <span className="label">Buscar</span>
            <kbd>⌘K</kbd>
          </button>
        </header>
        <main id="contenido" className={'content' + (['/datos', '/graficador', '/simulador'].includes(nav.path) ? ' wide' : '')} tabIndex={-1}>
          <ErrorBoundary key={route.path}>
            <Suspense fallback={<div className="empty" aria-busy="true">Cargando…</div>}>
              <Page />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <nav className="bottombar" aria-label="Navegación inferior">
        {TAB_PATHS.map((p) => {
          const n = NAV.find((x) => x.path === p)!;
          return (
            <a key={p} className="tab" href={href(p)} aria-current={nav.path === p ? 'page' : undefined}>
              <Icon name={n.icon} size={22} />
              {n.label}
            </a>
          );
        })}
        <button className="tab" onClick={() => setMoreOpen(true)} aria-current={!TAB_PATHS.includes(nav.path) ? 'page' : undefined} aria-haspopup="dialog">
          <Icon name="more" size={22} stroke={3} />
          Más
        </button>
      </nav>
      {moreOpen && (
        <>
          <div className="backdrop" style={{ padding: 0 }} onClick={() => setMoreOpen(false)} />
          <div className="sheet" role="dialog" aria-label="Todas las secciones">
            <div style={{ width: 40, height: 5, borderRadius: 3, background: 'var(--line-strong)', margin: '0 auto 12px' }} />
            <div className="sheet-grid">
              {NAV.filter((n) => !TAB_PATHS.includes(n.path)).map((n) => (
                <button key={n.path} onClick={() => navigate(n.path)}>
                  <Icon name={n.icon} size={22} />
                  {n.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastHost />
    </div>
  );
}
