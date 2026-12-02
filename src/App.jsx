import { useState, lazy, Suspense } from 'react';
import MarketTab from './tabs/MarketTab.jsx';
import RefiningTab from './tabs/RefiningTab.jsx';
import CraftingTab from './tabs/CraftingTab.jsx';
import FishingTab from './tabs/FishingTab.jsx';
// Clips se carga sólo al abrir la pestaña (incluye la librería de Supabase)
const ClipsTab = lazy(() => import('./tabs/ClipsTab.jsx'));
import ErrorBoundary from './components/ErrorBoundary.jsx';

// Para añadir una pestaña nueva: crea el componente en src/tabs y añádelo aquí
const TABS = [
  { id: 'market', label: 'Mercado', component: MarketTab },
  { id: 'refining', label: 'Refinado', component: RefiningTab },
  { id: 'crafting', label: 'Crafteo', component: CraftingTab },
  { id: 'fishing', label: 'Pesca', component: FishingTab },
  { id: 'clips', label: 'Clips', component: ClipsTab },
];
const TAB_KEY = 'nefalem.tab';
const KOFI_URL = 'https://ko-fi.com/rodri2253';

function KofiButton({ className = '' }) {
  return (
    <a
      className={`kofi-btn ${className}`}
      href={KOFI_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span aria-hidden="true">☕</span> Apóyame en Ko-fi
    </a>
  );
}

export default function App() {
  const [active, setActiveState] = useState(() => {
    const saved = localStorage.getItem(TAB_KEY);
    return TABS.some((t) => t.id === saved) ? saved : TABS[0].id;
  });
  const setActive = (id) => {
    localStorage.setItem(TAB_KEY, id);
    setActiveState(id);
  };
  const Current = TABS.find((t) => t.id === active).component;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="brand-logo" />
          <div>
            <div className="brand-name">Nefalem App</div>
            <div className="brand-sub">Gremio Proyecto Nefalem · Albion Online</div>
          </div>
        </div>
        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={active === t.id}
              className={`tab ${active === t.id ? 'active' : ''}`}
              onClick={() => setActive(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <KofiButton className="topbar-kofi" />
      </header>
      <main className="content">
        <ErrorBoundary key={active}>
          <Suspense fallback={<div className="panel empty">Cargando…</div>}>
            <Current />
          </Suspense>
        </ErrorBoundary>
      </main>
      <footer className="footer">
        <div className="footer-support">
          <span>¿Te ayuda Nefalem App? Es gratis y sin anuncios; si quieres apoyar su desarrollo, puedes invitarme a un café.</span>
          <KofiButton />
        </div>
        <div>
          Precios aportados por la comunidad a través de{' '}
          <a href="https://www.albion-online-data.com" target="_blank" rel="noreferrer">
            Albion Online Data Project
          </a>
          . Pueden no estar actualizados.
        </div>
      </footer>
    </div>
  );
}
