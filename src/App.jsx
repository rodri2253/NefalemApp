import { useState } from 'react';
import MarketTab from './tabs/MarketTab.jsx';

// Para añadir una pestaña nueva: crea el componente en src/tabs y añádelo aquí
const TABS = [{ id: 'market', label: 'Mercado', component: MarketTab }];

export default function App() {
  const [active, setActive] = useState(TABS[0].id);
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
      </header>
      <main className="content">
        <Current />
      </main>
      <footer className="footer">
        Precios aportados por la comunidad a través de{' '}
        <a href="https://www.albion-online-data.com" target="_blank" rel="noreferrer">
          Albion Online Data Project
        </a>
        . Pueden no estar actualizados.
      </footer>
    </div>
  );
}
