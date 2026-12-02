import { useEffect, useMemo, useState } from 'react';
import { TIERS, ENCHANTS, normalize } from '../lib/albion.js';
import { loadNames, loadRecipes, tierOf, enchantOf } from '../lib/data.js';
import { CRAFT_CATEGORIES, evaluate, loadSettings, saveSettings } from '../lib/production.js';
import { usePrices } from '../lib/usePrices.js';
import ProductionSettings from '../components/ProductionSettings.jsx';
import ProfitTable from '../components/ProfitTable.jsx';
import ProductionToolbar, { sortRows } from '../components/ProductionToolbar.jsx';
import { Chip } from '../components/Chip.jsx';

// Límite de recetas que se comparan a la vez (para no saturar la API de precios)
const MAX_ROWS = 250;
const VIEW_KEY = 'nefalem.crafting.view';
const DEFAULT_VIEW = { search: '', category: 'weapons', tier: 4, enchant: 0, quantity: 10, sort: 'profit', craftCity: 'auto' };

function loadView() {
  try {
    return { ...DEFAULT_VIEW, ...JSON.parse(localStorage.getItem(VIEW_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_VIEW };
  }
}

const baseOf = (id) => id.replace(/^T\d_/, '').replace(/@\d+$/, '');

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function CraftingTab() {
  const [names, setNames] = useState(null);
  const [recipes, setRecipes] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [settings, setSettings] = useState(loadSettings);
  const [view, setView] = useState(loadView);
  const [refreshKey, setRefreshKey] = useState(0);
  const search = useDebounced(view.search, 350);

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

  // Todas las recetas que cumplen los filtros
  const matching = useMemo(() => {
    if (!recipes || !names) return [];
    const cat = CRAFT_CATEGORIES.find((c) => c.id === view.category);
    const words = normalize(search).split(/\s+/).filter(Boolean);
    return Object.entries(recipes.craft).filter(([id, r]) => {
      if (cat && !cat.test(r[0])) return false;
      if (view.tier !== 'all' && tierOf(id) !== view.tier) return false;
      if (view.enchant !== 'all' && enchantOf(id) !== view.enchant) return false;
      if (words.length) {
        const n = names.get(id);
        const hay = normalize(`${n?.en || ''} ${n?.es || ''} ${id}`);
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    }).sort(([a, ra], [b, rb]) => ra[0].localeCompare(rb[0]) || baseOf(a).localeCompare(baseOf(b)) || tierOf(a) - tierOf(b) || enchantOf(a) - enchantOf(b));
  }, [recipes, names, view.category, view.tier, view.enchant, search]);

  const products = useMemo(() => matching.slice(0, MAX_ROWS), [matching]);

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
        products.map(([id, r]) => evaluate('craft', id, r, prices, { ...settings, craftCity: view.craftCity }, history)),
        view.sort
      ),
    [products, prices, history, settings, view.sort, view.craftCity]
  );

  return (
    <section className="production">
      <div className="intro">
        <h2>Crafteo</h2>
        <p>
          Compara el beneficio de fabricar cada objeto: materiales comprados donde estén más baratos, fabricación en la
          ciudad con bonus de esa categoría y venta donde más se paga. Los artefactos y otros ingredientes especiales no
          se devuelven. Pulsa una fila para ver el desglose.
        </p>
      </div>

      <div className="panel filters">
        <div className="filter-row">
          <label className="field grow">
            <span>Buscar objeto</span>
            <input
              type="search"
              placeholder="En inglés o español. Ej: bear paws, claymore, bolsa..."
              value={view.search}
              onChange={(e) => setV('search')(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Categoría</span>
            <select value={view.category} onChange={(e) => setV('category')(e.target.value)}>
              <option value="all">Todas</option>
              {CRAFT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="filter-row">
          <div className="field">
            <span>Tier</span>
            <div className="chips">
              <Chip active={view.tier === 'all'} onClick={() => setV('tier')('all')}>
                Todos
              </Chip>
              {TIERS.filter((t) => t >= 2).map((t) => (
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
        cityHint="Automático: ciudad con bonus de cada objeto"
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

      {matching.length > MAX_ROWS && (
        <div className="panel notice">
          Hay {matching.length.toLocaleString('es-ES')} recetas con estos filtros; se comparan las primeras {MAX_ROWS}.
          Afina con el buscador, la categoría, el tier o el encantamiento para ver el resto.
        </div>
      )}
      {loadError && <div className="panel error-box">{loadError}</div>}
      {error && <div className="panel error-box">{error}</div>}
      {(!recipes || !names) && !loadError && <div className="panel empty">Cargando recetas…</div>}
      {recipes && names && rows.length === 0 && <div className="panel empty">No hay recetas con esos filtros.</div>}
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
