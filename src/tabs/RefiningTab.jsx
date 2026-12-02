import { useEffect, useMemo, useState } from 'react';
import { CITY_SHORT, ENCHANTS } from '../lib/albion.js';
import { loadNames, loadRecipes, tierOf, enchantOf } from '../lib/data.js';
import { REFINE_FAMILIES, evaluate, loadSettings, saveSettings } from '../lib/production.js';
import { usePrices } from '../lib/usePrices.js';
import ProductionSettings from '../components/ProductionSettings.jsx';
import ProfitTable from '../components/ProfitTable.jsx';
import ProductionToolbar, { sortRows } from '../components/ProductionToolbar.jsx';
import { Chip } from '../components/Chip.jsx';

const TIERS = [2, 3, 4, 5, 6, 7, 8];
const VIEW_KEY = 'nefalem.refining.view';

const DEFAULT_VIEW = { family: 'planks', tier: 'all', enchant: 'all', quantity: 1000, sort: 'profit', craftCity: 'auto' };

function loadView() {
  try {
    return { ...DEFAULT_VIEW, ...JSON.parse(localStorage.getItem(VIEW_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_VIEW };
  }
}

export default function RefiningTab() {
  const [names, setNames] = useState(null);
  const [recipes, setRecipes] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [settings, setSettings] = useState(loadSettings);
  const [view, setView] = useState(loadView);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    Promise.all([loadNames(), loadRecipes()])
      .then(([n, r]) => {
        setNames(n);
        setRecipes(r);
      })
      .catch((e) => setLoadError(e.message));
  }, []);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => localStorage.setItem(VIEW_KEY, JSON.stringify(view)), [view]);

  const setV = (k) => (v) => setView((s) => ({ ...s, [k]: v }));
  const family = REFINE_FAMILIES.find((f) => f.id === view.family) || REFINE_FAMILIES[0];

  const products = useMemo(() => {
    if (!recipes) return [];
    return Object.entries(recipes.refine)
      .filter(
        ([id, r]) =>
          r[0] === family.id &&
          (view.tier === 'all' || tierOf(id) === view.tier) &&
          (view.enchant === 'all' || enchantOf(id) === view.enchant)
      )
      .sort(([a], [b]) => tierOf(a) - tierOf(b) || enchantOf(a) - enchantOf(b));
  }, [recipes, family.id, view.tier, view.enchant]);

  const ids = useMemo(() => {
    const set = new Set();
    for (const [id, r] of products) {
      set.add(id);
      for (const [rid] of r[5]) set.add(rid);
    }
    return [...set];
  }, [products]);
  const cities = useMemo(
    () => [...new Set([...settings.buyCities, ...settings.sellCities])],
    [settings.buyCities, settings.sellCities]
  );

  const productIds = useMemo(() => products.map(([id]) => id), [products]);
  const { prices, history, loading, error, updatedAt } = usePrices(
    ids,
    cities,
    settings.server,
    refreshKey,
    settings.autoRefresh,
    productIds,
    settings.sellCities
  );

  const rows = useMemo(
    () =>
      sortRows(
        products.map(([id, r]) => evaluate('refine', id, r, prices, { ...settings, craftCity: view.craftCity }, history)),
        view.sort
      ),
    [products, prices, history, settings, view.sort, view.craftCity]
  );

  return (
    <section className="production">
      <div className="intro">
        <h2>Refinado</h2>
        <p>
          Calcula el beneficio de refinar cada recurso: compra la materia prima y el refinado del tier anterior donde
          estén más baratos, refina en la ciudad con bonus y vende donde más se paga. Pulsa una fila para ver el
          desglose y la lista de la compra.
        </p>
      </div>

      <div className="panel filters">
        <div className="filter-row">
          <div className="field">
            <span>Recurso</span>
            <div className="chips">
              {REFINE_FAMILIES.map((f) => (
                <Chip key={f.id} active={view.family === f.id} onClick={() => setV('family')(f.id)}>
                  {f.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>
        <div className="filter-row">
          <div className="field">
            <span>Tier</span>
            <div className="chips">
              <Chip active={view.tier === 'all'} onClick={() => setV('tier')('all')}>
                Todos
              </Chip>
              {TIERS.map((t) => (
                <Chip key={t} active={view.tier === t} onClick={() => setV('tier')(t)}>
                  T{t}
                </Chip>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Encantamiento</span>
            <div className="chips">
              <Chip active={view.enchant === 'all'} onClick={() => setV('enchant')('all')}>
                Todos
              </Chip>
              {ENCHANTS.map((e) => (
                <Chip key={e} className={`ench-${e}`} active={view.enchant === e} onClick={() => setV('enchant')(e)}>
                  .{e}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ProductionSettings
        settings={settings}
        setSettings={setSettings}
        craftCity={view.craftCity}
        onCraftCity={setV('craftCity')}
        cityHint={`Automático: ${CITY_SHORT[family.city]} (+40 % refinando ${family.raw.toLowerCase()})`}
      />

      <ProductionToolbar
        view={view}
        setView={setView}
        settings={settings}
        setSettings={setSettings}
        loading={loading}
        updatedAt={updatedAt}
        count={rows.length}
        onRefresh={() => setRefreshKey((k) => k + 1)}
      />

      {loadError && <div className="panel error-box">{loadError}</div>}
      {error && <div className="panel error-box">{error}</div>}
      {!recipes && !loadError && <div className="panel empty">Cargando recetas…</div>}
      {recipes && rows.length === 0 && <div className="panel empty">No hay recetas con esos filtros.</div>}
      {settings.buyCities.length === 0 && <div className="panel error-box">Elige al menos una ciudad para comprar.</div>}
      {settings.sellCities.length === 0 && <div className="panel error-box">Elige al menos una ciudad para vender.</div>}

      {rows.length > 0 && (
        <div className={loading ? 'is-loading' : ''}>
          <ProfitTable
            rows={rows}
            names={names}
            lang={settings.lang}
            quantity={view.quantity}
            focus={settings.focus}
            sellMode={settings.sellMode}
            buyMode={settings.buyMode}
          />
        </div>
      )}
    </section>
  );
}
