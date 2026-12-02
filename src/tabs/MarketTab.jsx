import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  SERVERS,
  CITIES,
  CITY_SHORT,
  QUALITIES,
  TIERS,
  ENCHANTS,
  CATEGORIES,
  LANGUAGES,
  parseItems,
  compareItems,
  normalize,
  matchesSearch,
  iconUrl,
  fetchPrices,
  formatSilver,
  timeAgo,
  ageClass,
} from '../lib/albion.js';
import TabHeader from '../components/TabHeader.jsx';
import { MarketHelp } from '../components/helpContent.jsx';

const PAGE_SIZE = 30;
const SUGGESTIONS = ['bag', 'planks', 'broadsword', 'healing potion', 'swiftclaw', 'fish sauce'];
const STORAGE_KEY = 'nefalem.market.filters';

const DEFAULTS = {
  server: 'europe',
  search: '',
  category: 'all',
  tier: 'all',
  enchant: 'all',
  quality: 1,
  cities: CITIES,
  lang: 'en',
};

function loadFilters() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') };
  } catch {
    return DEFAULTS;
  }
}

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function MarketTab() {
  const [rawItems, setRawItems] = useState(null);
  const [itemsError, setItemsError] = useState(null);
  const [filters, setFilters] = useState(loadFilters);
  const [page, setPage] = useState(0);
  const [prices, setPrices] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [more, setMore] = useState(false);

  const search = useDebounced(filters.search, 300);

  // Cargar lista de objetos
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}items.json`)
      .then((r) => {
        if (!r.ok) throw new Error('No se pudo cargar la lista de objetos');
        return r.json();
      })
      .then(setRawItems)
      .catch((e) => setItemsError(e.message));
  }, []);

  const items = useMemo(() => (rawItems ? parseItems(rawItems, filters.lang) : null), [rawItems, filters.lang]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
  }, [filters]);

  const set = (key) => (value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(0);
  };

  // Sin búsqueda ni filtros no se lista nada: se muestra una pantalla de inicio con sugerencias
  const idle =
    !search.trim() && filters.category === 'all' && filters.tier === 'all' && filters.enchant === 'all';

  const filtered = useMemo(() => {
    if (!items || idle) return [];
    const words = normalize(search).split(/\s+/).filter(Boolean);
    const res = items.filter(
      (it) =>
        (filters.category === 'all' || it.category === filters.category) &&
        (filters.tier === 'all' || it.tier === Number(filters.tier)) &&
        (filters.enchant === 'all' || it.enchant === Number(filters.enchant)) &&
        matchesSearch(it, words)
    );
    res.sort(compareItems);
    return res;
  }, [items, idle, search, filters.category, filters.tier, filters.enchant]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = useMemo(
    () => filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE),
    [filtered, page]
  );
  const cities = CITIES.filter((c) => filters.cities.includes(c));

  // Pedir precios de la página visible
  useEffect(() => {
    if (!pageItems.length || !cities.length) {
      setPrices({});
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fetchPrices(filters.server, pageItems.map((i) => i.id), cities, filters.quality, ctrl.signal)
      .then((p) => {
        setPrices(p);
        setUpdatedAt(new Date());
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageItems, filters.server, filters.quality, filters.cities.join(','), refreshKey]);

  const toggleCity = useCallback((c) => {
    setFilters((f) => ({
      ...f,
      cities: f.cities.includes(c) ? f.cities.filter((x) => x !== c) : [...f.cities, c],
    }));
  }, []);

  const resetFilters = () => {
    setFilters((f) => ({ ...DEFAULTS, server: f.server, lang: f.lang }));
    setPage(0);
  };

  return (
    <section className="market">
      <TabHeader
        title="Mercado"
        subtitle="Busca cualquier objeto y compara su precio en todas las ciudades."
        help={<MarketHelp />}
      />
      <div className="panel filters">
        <div className="filter-row">
          <label className="field grow">
            <span>Buscar objeto</span>
            <input
              type="search"
              placeholder="En inglés o español. Ej: broadsword, bag, planks, espada..."
              value={filters.search}
              onChange={(e) => set('search')(e.target.value)}
              autoFocus
            />
          </label>
          <label className="field">
            <span>Categoría</span>
            <select value={filters.category} onChange={(e) => set('category')(e.target.value)}>
              <option value="all">Todas</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
              <option value="other">Otros</option>
            </select>
          </label>
        </div>

        <div className="filter-row">
          <div className="field">
            <span>Tier</span>
            <div className="chips">
              <Chip active={filters.tier === 'all'} onClick={() => set('tier')('all')}>
                Todos
              </Chip>
              {TIERS.map((t) => (
                <Chip key={t} active={filters.tier === t} onClick={() => set('tier')(t)}>
                  T{t}
                </Chip>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Encantamiento</span>
            <div className="chips">
              <Chip active={filters.enchant === 'all'} onClick={() => set('enchant')('all')}>
                Todos
              </Chip>
              {ENCHANTS.map((e) => (
                <Chip
                  key={e}
                  className={`ench-${e}`}
                  active={filters.enchant === e}
                  onClick={() => set('enchant')(e)}
                >
                  .{e}
                </Chip>
              ))}
            </div>
          </div>
          <div className="actions">
            <button type="button" className="more-toggle" onClick={() => setMore(!more)} aria-expanded={more}>
              {more ? 'Menos filtros ▲' : 'Más filtros ▼'}
            </button>
            <button className="btn ghost" onClick={resetFilters}>
              Limpiar
            </button>
          </div>
        </div>

        {more && (
          <div className="more-filters">
            <div className="filter-row">
              <label className="field">
                <span>Servidor</span>
                <select value={filters.server} onChange={(e) => set('server')(e.target.value)}>
                  {Object.entries(SERVERS).map(([k, s]) => (
                    <option key={k} value={k}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Calidad</span>
                <select value={filters.quality} onChange={(e) => set('quality')(Number(e.target.value))}>
                  {QUALITIES.map((q) => (
                    <option key={q.value} value={q.value}>
                      {q.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Nombres</span>
                <select value={filters.lang} onChange={(e) => set('lang')(e.target.value)}>
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="field">
              <span>Ciudades</span>
              <div className="chips">
                {CITIES.map((c) => (
                  <Chip key={c} active={filters.cities.includes(c)} onClick={() => toggleCity(c)}>
                    {CITY_SHORT[c]}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="status-bar">
        {itemsError ? (
          <span className="error">{itemsError}</span>
        ) : !items ? (
          <span>Cargando lista de objetos…</span>
        ) : idle ? (
          <span>{items.length.toLocaleString('es-ES')} objetos disponibles</span>
        ) : (
          <span>
            <strong>{filtered.length.toLocaleString('es-ES')}</strong> objetos encontrados
            {updatedAt && ` · precios consultados a las ${updatedAt.toLocaleTimeString('es-ES')}`}
          </span>
        )}
        <span className="legend">
          <i className="dot age-fresh" /> &lt; 6 h <i className="dot age-mid" /> &lt; 24 h{' '}
          <i className="dot age-old" /> más antiguo
          <button className="btn small" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
            {loading ? 'Cargando…' : '↻ Actualizar precios'}
          </button>
        </span>
      </div>

      {error && <div className="panel error-box">{error}</div>}

      {items && filtered.length > 0 && cities.length === 0 && (
        <div className="panel empty">Selecciona al menos una ciudad para ver precios.</div>
      )}

      {items && idle && (
        <div className="panel empty start">
          <p>
            <strong>Escribe el nombre de un objeto</strong> o elige una categoría, un tier o un encantamiento para ver sus
            precios en todas las ciudades.
          </p>
          <div className="chips center">
            <span className="muted">Prueba con:</span>
            {SUGGESTIONS.map((s) => (
              <Chip key={s} onClick={() => set('search')(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {items && !idle && filtered.length === 0 && (
        <div className="panel empty">No hay objetos que coincidan con los filtros.</div>
      )}

      {pageItems.length > 0 && cities.length > 0 && (
        <div className={`panel table-wrap ${loading ? 'is-loading' : ''}`}>
          <table className="price-table">
            <thead>
              <tr>
                <th className="col-item">Objeto</th>
                {cities.map((c) => (
                  <th key={c}>{CITY_SHORT[c]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageItems.map((it) => (
                <PriceRow key={it.id} item={it} cities={cities} data={prices[it.id]} quality={filters.quality} />
              ))}
            </tbody>
          </table>
          <p className="table-hint">
            En cada ciudad: <strong>arriba</strong> precio de venta más bajo, <em>abajo</em> mejor orden de compra.
            Verde = más barato para comprar · Dorado = mejor sitio para vender.
          </p>
        </div>
      )}

      {pageCount > 1 && (
        <div className="pager">
          <button className="btn ghost" disabled={page === 0} onClick={() => setPage(0)}>
            «
          </button>
          <button className="btn ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </button>
          <span>
            Página {page + 1} de {pageCount}
          </span>
          <button className="btn ghost" disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>
            Siguiente
          </button>
          <button className="btn ghost" disabled={page >= pageCount - 1} onClick={() => setPage(pageCount - 1)}>
            »
          </button>
        </div>
      )}
    </section>
  );
}

function Chip({ active, onClick, children, className = '' }) {
  return (
    <button type="button" className={`chip ${className} ${active ? 'active' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

function PriceRow({ item, cities, data, quality }) {
  // Mejor precio de compra (venta más baja) y mejor sitio para vender (orden de compra más alta)
  const sells = cities.map((c) => data?.[c]?.sell || 0).filter(Boolean);
  const buys = cities.map((c) => data?.[c]?.buy || 0).filter(Boolean);
  const minSell = sells.length ? Math.min(...sells) : 0;
  const maxBuy = buys.length ? Math.max(...buys) : 0;

  return (
    <tr>
      <td className="col-item">
        <div className="item-cell">
          <img src={iconUrl(item.id, quality)} alt="" loading="lazy" width="44" height="44" />
          <div>
            <div className="item-name">{item.name}</div>
            {item.alt && <div className="item-alt">{item.alt}</div>}
            <div className="item-meta">
              <span className={`tier-badge ench-${item.enchant}`}>
                T{item.tier}.{item.enchant}
              </span>
              <span className="item-id">{item.id}</span>
            </div>
          </div>
        </div>
      </td>
      {cities.map((c) => {
        const p = data?.[c];
        if (!p || (!p.sell && !p.buy)) {
          return (
            <td key={c} className="price-cell empty-cell">
              —
            </td>
          );
        }
        return (
          <td key={c} className="price-cell">
            <div
              className={`sell ${p.sell && p.sell === minSell && sells.length > 1 ? 'best-sell' : ''}`}
              title={p.sellDate ? `Venta actualizada ${timeAgo(p.sellDate)}` : 'Sin datos de venta'}
            >
              <i className={`dot ${ageClass(p.sellDate)}`} />
              {formatSilver(p.sell)}
            </div>
            <div
              className={`buy ${p.buy && p.buy === maxBuy && buys.length > 1 ? 'best-buy' : ''}`}
              title={p.buyDate ? `Compra actualizada ${timeAgo(p.buyDate)}` : 'Sin órdenes de compra'}
            >
              {formatSilver(p.buy)}
            </div>
          </td>
        );
      })}
    </tr>
  );
}
