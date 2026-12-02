import { useEffect, useMemo, useState } from 'react';
import { CITIES, CITY_SHORT, ENCHANTS, iconUrl, formatSilver, timeAgo, ageClass } from '../lib/albion.js';
import { loadNames, loadRecipes, displayName, altName, tierOf, enchantOf } from '../lib/data.js';
import { evaluate, loadSettings, saveSettings, INFLATED_FACTOR } from '../lib/production.js';
import {
  analyzeFish,
  analyzeSauces,
  compareByCity,
  fishZone,
  FISH_FILTERS,
  CHOPS,
  SEAWEED,
  SAUCE_IDS,
  SAUCE_LEVEL,
} from '../lib/fishing.js';
import { usePrices } from '../lib/usePrices.js';
import ProductionSettings from '../components/ProductionSettings.jsx';
import ProfitTable from '../components/ProfitTable.jsx';
import ProductionToolbar, { sortRows } from '../components/ProductionToolbar.jsx';
import { Chip } from '../components/Chip.jsx';
import TabHeader from '../components/TabHeader.jsx';
import { FishingHelp } from '../components/helpContent.jsx';

const VIEW_KEY = 'nefalem.fishing.view';
const DEFAULT_VIEW = {
  rrr: 15.25,
  fishFilter: 'all',
  fishSort: 'tier',
  dishes: 'fish',
  enchant: 'all',
  quantity: 10,
  sort: 'profit',
  craftCity: 'auto',
};
const RRR_PRESETS = [
  { value: 15.25, label: 'Ciudad real (15,25 %)' },
  { value: 0, label: 'Isla o refugio (0 %)' },
];

function loadView() {
  try {
    return { ...DEFAULT_VIEW, ...JSON.parse(localStorage.getItem(VIEW_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_VIEW };
  }
}

const fmt = (n) => (n == null || !isFinite(n) ? '—' : Math.round(n).toLocaleString('es-ES'));
const fmt1 = (n) => (n == null || !isFinite(n) ? '—' : n.toLocaleString('es-ES', { maximumFractionDigits: 1 }));
const pct = (n) => (n == null || !isFinite(n) ? '—' : `${(n * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`);

function Icon({ id, size = 40 }) {
  return <img src={iconUrl(id, 1, 64)} alt="" loading="lazy" width={size} height={size} />;
}

function PriceLine({ p, history }) {
  if (!p) return <span className="muted">sin datos</span>;
  return (
    <>
      <div>
        {history ? (
          <span title="Precio medio vendido en 7 días">{formatSilver(Math.round(p.listed))} <span className="sub">media</span></span>
        ) : (
          <span title={p.date ? `Actualizado ${timeAgo(p.date)}` : ''}>
            <i className={`dot ${ageClass(p.date)}`} /> {formatSilver(p.listed)}
          </span>
        )}
      </div>
      <div className="sub">
        {CITY_SHORT[p.city]} · neto {fmt(p.net)}
      </div>
      {p.inflated && (
        <div className="sub warn" title="El anuncio más barato está muy por encima de lo que se vende de verdad; se usa la media de 7 días">
          anuncio inflado ({fmt(p.inflated)}): se usa la media
        </div>
      )}
      {p.perDay != null ? (
        <div className="sub vol">~{fmt1(p.perDay)} vendidas/día</div>
      ) : (
        <div className="sub vol warn">sin ventas registradas</div>
      )}
    </>
  );
}

export default function FishingTab() {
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

  const fishing = recipes?.fishing;
  const rrr = Math.min(Math.max(Number(view.rrr) || 0, 0), 95) / 100;

  // Platos que usan pescado o salsas
  const dishes = useMemo(() => {
    if (!recipes) return [];
    const usesFish = (r) => r[5].some(([i]) => /_FISH_|FISHCHOPS|SEAWEED/.test(i));
    const usesSauce = (r) => r[5].some(([i]) => /FISHSAUCE/.test(i));
    return Object.entries(recipes.craft)
      .filter(([, r]) => (view.dishes === 'fish' ? usesFish(r) : usesSauce(r)))
      .filter(([id]) => view.enchant === 'all' || enchantOf(id) === view.enchant)
      .sort(([a], [b]) => a.replace(/@\d$/, '').localeCompare(b.replace(/@\d$/, '')) || enchantOf(a) - enchantOf(b));
  }, [recipes, view.dishes, view.enchant]);

  const fishIds = useMemo(() => (fishing ? Object.keys(fishing.fish) : []), [fishing]);
  const historyIds = useMemo(
    () => [...fishIds, CHOPS, SEAWEED, ...SAUCE_IDS, ...dishes.map(([id]) => id)],
    [fishIds, dishes]
  );
  const ids = useMemo(() => {
    const set = new Set(historyIds);
    for (const [, r] of dishes) for (const [rid] of r[5]) set.add(rid);
    return [...set];
  }, [historyIds, dishes]);

  // En Pesca se piden todas las ciudades para poder compararlas; los cálculos de "mejor ciudad"
  // siguen respetando las ciudades elegidas para comprar y vender.
  const { prices, history, loading, error, updatedAt } = usePrices(
    ids,
    CITIES,
    settings.server,
    refreshKey,
    settings.autoRefresh,
    historyIds,
    CITIES
  );

  const sauces = useMemo(
    () => (fishing ? analyzeSauces(fishing, prices, settings, history, rrr) : []),
    [fishing, prices, settings, history, rrr]
  );
  const byCity = useMemo(
    () => (fishing ? compareByCity(fishing, prices, settings, history, rrr) : null),
    [fishing, prices, settings, history, rrr]
  );
  const fishRows = useMemo(() => {
    if (!fishing) return [];
    const f = FISH_FILTERS.find((x) => x.id === view.fishFilter);
    let rows = analyzeFish(fishing, prices, settings, history, rrr, sauces).filter(
      (r) => !f?.test || f.test(r.id, r.type)
    );
    if (view.fishSort === 'gain') {
      rows = [...rows].sort((a, b) => (b.difference ?? -Infinity) - (a.difference ?? -Infinity));
    } else if (view.fishSort === 'chopcost') {
      rows = [...rows].sort((a, b) => (a.costPerChop ?? Infinity) - (b.costPerChop ?? Infinity));
    } else {
      const order = { common: 0, rare: 1, boss: 2 };
      rows = [...rows].sort((a, b) => order[a.type] - order[b.type] || a.id.localeCompare(b.id));
    }
    return rows;
  }, [fishing, prices, settings, history, rrr, sauces, view.fishFilter, view.fishSort]);

  const dishRows = useMemo(
    () =>
      sortRows(
        dishes.map(([id, r]) => evaluate('craft', id, r, prices, { ...settings, craftCity: view.craftCity }, history)),
        view.sort
      ),
    [dishes, prices, history, settings, view.sort, view.craftCity]
  );

  const chopsSell = sauces[0]?.chopsSell;
  const chopsBuy = sauces[0]?.chopsBuy;
  const cheapestFishChop = fishRows.reduce((b, r) => (r.costPerChop != null && (!b || r.costPerChop < b.costPerChop) ? r : b), null);
  const isHistory = settings.sellMode === 'history';
  const lang = settings.lang;

  return (
    <section className="production fishing">
      <TabHeader
        title="Pesca"
        subtitle="Qué peces trocear y cuáles vender, las salsas .1, .2 y .3 en cada ciudad y los platos de pescado."
        help={<FishingHelp />}
      />

      <ProductionSettings
        settings={settings}
        setSettings={setSettings}
        craftCity={view.craftCity}
        onCraftCity={setV('craftCity')}
        cityHint="Automático: Caerleon (bonus de comida) para los platos"
        extraSummary={`Retorno troceo ${fmt1(Number(view.rrr) || 0)} %`}
        extra={
          <div className="filter-row" style={{ marginTop: 12 }}>
            <div className="field">
              <span title="Ni trocear ni hacer salsas usan foco">Retorno al trocear y hacer salsas</span>
              <div className="chips">
                {RRR_PRESETS.map((p) => (
                  <Chip key={p.value} active={Number(view.rrr) === p.value} onClick={() => setV('rrr')(p.value)}>
                    {p.label}
                  </Chip>
                ))}
                <label className="inline-input">
                  Otro:
                  <input
                    type="number"
                    min="0"
                    max="95"
                    step="0.01"
                    value={view.rrr}
                    onChange={(e) => setV('rrr')(e.target.value === '' ? 0 : Number(e.target.value))}
                    style={{ width: 80 }}
                  />
                  %
                </label>
              </div>
            </div>
          </div>
        }
      />

      <nav className="section-nav" aria-label="Secciones de pesca">
        {[
          ['pesca-salsas', 'Salsas'],
          ['pesca-ciudades', 'Por ciudad'],
          ['pesca-peces', 'Peces: trocear o vender'],
          ['pesca-platos', 'Platos'],
        ].map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            {label}
          </a>
        ))}
      </nav>

      <ProductionToolbar
        view={view}
        setView={setView}
        settings={settings}
        setSettings={setSettings}
        loading={loading}
        updatedAt={updatedAt}
        count={fishRows.length + sauces.length + dishRows.length}
        onRefresh={() => setRefreshKey((k) => k + 1)}
      />

      {loadError && <div className="panel error-box">{loadError}</div>}
      {error && <div className="panel error-box">{error}</div>}
      {!fishing && !loadError && <div className="panel empty">Cargando datos de pesca…</div>}

      {fishing && (
        <div className={loading ? 'is-loading' : ''}>
          {/* ---------- SALSAS ---------- */}
          <h3 id="pesca-salsas" className="section-title fish-section">Salsas de pescado</h3>
          <div className="panel table-wrap">
            <table className="price-table profit-table">
              <thead>
                <tr>
                  <th className="col-item">Salsa</th>
                  <th>Receta</th>
                  <th>Tras retorno</th>
                  <th>Coste comprando todo</th>
                  <th>Venta</th>
                  <th>Profit / salsa</th>
                  <th>Margen</th>
                  <th title="Lo que vale cada trozo de pescado si lo conviertes en esta salsa">Valor por trozo</th>
                </tr>
              </thead>
              <tbody>
                {sauces.map((s) => (
                  <tr key={s.id}>
                    <td className="col-item">
                      <div className="item-cell">
                        <Icon id={s.id} />
                        <div>
                          <div className="item-name">{displayName(names, s.id, lang)}</div>
                          {altName(names, s.id, lang) && <div className="item-alt">{altName(names, s.id, lang)}</div>}
                          <div className="item-meta">
                            <span className={`tier-badge ench-${s.level}`}>Encanta comida a .{s.level}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="num">
                      <div>{s.nChops} trozos</div>
                      <div className="sub">+ {s.nSeaweed} alga{s.nSeaweed > 1 ? 's' : ''}</div>
                    </td>
                    <td className="num">
                      <div>{fmt1(s.chopsUsed)} trozos</div>
                      <div className="sub">+ {fmt1(s.seaweedUsed)} algas</div>
                    </td>
                    <td className="num">
                      {s.buyCost != null ? fmt(s.buyCost) : <span className="muted">faltan precios</span>}
                      <div className="sub">
                        {s.chopsBuy ? `trozos en ${CITY_SHORT[s.chopsBuy.city]}` : 'trozos: sin datos'}
                        {' · '}
                        {s.seaweedBuy ? `algas en ${CITY_SHORT[s.seaweedBuy.city]}` : 'algas: sin datos'}
                      </div>
                    </td>
                    <td className="num">
                      <PriceLine p={s.sell} history={isHistory} />
                    </td>
                    <td className={`num strong ${s.profit == null ? '' : s.profit > 0 ? 'pos' : 'neg'}`}>{fmt(s.profit)}</td>
                    <td className={`num ${s.profit == null ? '' : s.profit > 0 ? 'pos' : 'neg'}`}>{pct(s.margin)}</td>
                    <td className="num">{s.perChop != null ? fmt1(s.perChop) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-hint">
              Trozo de pescado: se compra a {chopsBuy ? `${fmt(chopsBuy.unit)} en ${CITY_SHORT[chopsBuy.city]}` : '—'} y
              se vende a {chopsSell ? `${fmt(chopsSell.net)} neto en ${CITY_SHORT[chopsSell.city]}` : '—'}.
              {cheapestFishChop && (
                <>
                  {' '}
                  Trozo más barato troceando peces comprados: <strong>{displayName(names, cheapestFishChop.id, lang)}</strong>{' '}
                  en {CITY_SHORT[cheapestFishChop.buy.city]} ({fmt1(cheapestFishChop.costPerChop)} por trozo).
                </>
              )}{' '}
              Las salsas se usan para encantar comida: 3 / 9 / 27 salsas en los platos de pescado y 10 / 30 / 90 en el resto
              de comidas (.1 / .2 / .3).
            </p>
          </div>

          {/* ---------- COMPARATIVA POR CIUDAD ---------- */}
          {byCity && <CityComparison data={byCity} names={names} lang={lang} settings={settings} rrr={rrr} />}

          {/* ---------- PECES ---------- */}
          <h3 id="pesca-peces" className="section-title fish-section">Peces: ¿trocear o vender?</h3>
          <div className="toolbar">
            <div className="chips">
              {FISH_FILTERS.map((f) => (
                <Chip key={f.id} active={view.fishFilter === f.id} onClick={() => setV('fishFilter')(f.id)}>
                  {f.label}
                </Chip>
              ))}
            </div>
            <label className="field inline">
              <span>Ordenar peces por</span>
              <select value={view.fishSort} onChange={(e) => setV('fishSort')(e.target.value)}>
                <option value="tier">Tipo y tier</option>
                <option value="gain">Lo que ganas troceando</option>
                <option value="chopcost">Trozo más barato al comprar el pez</option>
              </select>
            </label>
          </div>
          <div className="panel table-wrap">
            <table className="price-table profit-table">
              <thead>
                <tr>
                  <th className="col-item">Pez</th>
                  <th title="Trozos que da al trocearlo (y media contando el retorno)">Trozos</th>
                  <th>Venderlo entero</th>
                  <th>Troceándolo</th>
                  <th>Qué hacer</th>
                  <th title="Coste de cada trozo si compras este pez para trocearlo">Coste del trozo comprando el pez</th>
                </tr>
              </thead>
              <tbody>
                {fishRows.map((r) => (
                  <tr key={r.id}>
                    <td className="col-item">
                      <div className="item-cell">
                        <Icon id={r.id} />
                        <div>
                          <div className="item-name">{displayName(names, r.id, lang)}</div>
                          {altName(names, r.id, lang) && <div className="item-alt">{altName(names, r.id, lang)}</div>}
                          <div className="item-meta">
                            <span className="tier-badge ench-0">T{tierOf(r.id)}</span>
                            <span className="zone">
                              {r.type === 'rare' ? 'Raro · ' : r.type === 'boss' ? '' : 'Común · '}
                              {fishZone(r.id)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="num">
                      <div>{r.chops}</div>
                      {rrr > 0 && <div className="sub">≈ {fmt1(r.chopsPerFish)} con retorno</div>}
                    </td>
                    <td className="num">
                      <PriceLine p={r.sell} history={isHistory} />
                    </td>
                    <td className="num">
                      {r.chopValue != null ? (
                        <>
                          <div>{fmt(r.chopValue)}</div>
                          <div className="sub">
                            {r.route.label} ({CITY_SHORT[r.route.city]})
                          </div>
                        </>
                      ) : (
                        <span className="muted">sin datos</span>
                      )}
                    </td>
                    <td className="num">
                      <Decision r={r} />
                    </td>
                    <td className="num">
                      {r.costPerChop != null ? (
                        <>
                          <div>{fmt1(r.costPerChop)}</div>
                          <div className="sub">pez en {CITY_SHORT[r.buy.city]} a {fmt(r.buy.unit)}</div>
                        </>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-hint">
              «Troceándolo» = trozos por pez (con retorno) × lo que más rinde cada trozo (venderlo o convertirlo en la
              mejor salsa), menos la tasa de estación. Se compara con el precio neto de vender el pez entero, ya
              descontados los impuestos.
            </p>
          </div>

          {/* ---------- PLATOS ---------- */}
          <h3 id="pesca-platos" className="section-title fish-section">Platos de pescado y comida con salsa</h3>
          <div className="toolbar">
            <div className="chips">
              <Chip active={view.dishes === 'fish'} onClick={() => setV('dishes')('fish')}>
                Platos de pescado
              </Chip>
              <Chip active={view.dishes === 'sauce'} onClick={() => setV('dishes')('sauce')}>
                Toda la comida que usa salsa
              </Chip>
            </div>
            <div className="chips">
              <Chip active={view.enchant === 'all'} onClick={() => setV('enchant')('all')}>
                Todos
              </Chip>
              {ENCHANTS.slice(0, 4).map((e) => (
                <Chip key={e} className={`ench-${e}`} active={view.enchant === e} onClick={() => setV('enchant')(e)}>
                  .{e}
                </Chip>
              ))}
            </div>
          </div>
          {dishRows.length > 0 ? (
            <ProfitTable
              rows={dishRows}
              names={names}
              lang={lang}
              quantity={view.quantity}
              focus={settings.focus}
              sellMode={settings.sellMode}
              buyMode={settings.buyMode}
            />
          ) : (
            <div className="panel empty">No hay platos con esos filtros.</div>
          )}
        </div>
      )}
    </section>
  );
}

const ITEM_LABEL = {
  [CHOPS]: 'Trozos',
  [SEAWEED]: 'Algas',
  T1_FISHSAUCE_LEVEL1: 'Salsa .1',
  T1_FISHSAUCE_LEVEL2: 'Salsa .2',
  T1_FISHSAUCE_LEVEL3: 'Salsa .3',
};

function CityComparison({ data, names, lang, settings, rrr }) {
  const { cities, items, cells, best, local, summary } = data;
  if (!cities.length) return null;
  const buyLabel = settings.buyMode === 'order' ? 'orden de compra' : 'compra al instante';

  return (
    <>
      <h3 id="pesca-ciudades" className="section-title fish-section">Salsas, trozos y algas: precios en cada ciudad</h3>

      {/* Resumen de cada salsa */}
      <div className="cards">
        {SAUCE_IDS.map((id) => {
          const s = summary[id];
          return (
            <div key={id} className="panel card">
              <div className="card-head">
                <Icon id={id} size={32} />
                <div>
                  <div className="item-name">{displayName(names, id, lang)}</div>
                  <span className={`tier-badge ench-${SAUCE_LEVEL[id]}`}>.{SAUCE_LEVEL[id]}</span>
                </div>
              </div>
              <dl>
                <dt>Más barata ({buyLabel})</dt>
                <dd>{s.buy ? `${CITY_SHORT[s.buy.city]} · ${fmt(s.buy.unit)}` : '—'}</dd>
                <dt>Mejor sitio para venderla</dt>
                <dd>
                  {s.sell ? `${CITY_SHORT[s.sell.city]} · neto ${fmt(s.sell.net)}` : '—'}
                  {s.sell && <span className="sub"> ({s.sell.perDay != null ? `~${fmt1(s.sell.perDay)}/día` : 'sin ventas'})</span>}
                </dd>
                <dt title="Precio medio de las ventas reales de los últimos 7 días">Más cara de media (7 días)</dt>
                <dd>
                  {s.topAvg ? `${CITY_SHORT[s.topAvg.city]} · ${fmt(s.topAvg.avg)}` : '—'}
                  {s.topAvg && <span className="sub"> (~{fmt1(s.topAvg.perDay)}/día)</span>}
                </dd>
                <dt title="Comprar los trozos y algas en una ciudad, fabricar y vender allí mismo">Fabricar y vender sin viajar</dt>
                <dd className={s.bestLocal ? (s.bestLocal.profit > 0 ? 'pos' : 'neg') : ''}>
                  {s.bestLocal ? `${CITY_SHORT[s.bestLocal.city]} · ${s.bestLocal.profit > 0 ? '+' : ''}${fmt(s.bestLocal.profit)}/salsa` : '—'}
                </dd>
                <dt title="Comprar la salsa ya hecha en una ciudad y revenderla en otra">Comprar y revender</dt>
                <dd className={s.flip ? (s.flip.gain > 0 ? 'pos' : 'neg') : ''}>
                  {s.flip
                    ? `${CITY_SHORT[s.flip.from]} → ${CITY_SHORT[s.flip.to]} · ${s.flip.gain > 0 ? '+' : ''}${fmt(s.flip.gain)}/salsa`
                    : '—'}
                </dd>
              </dl>
            </div>
          );
        })}
      </div>

      {/* Matriz de precios ciudad × objeto */}
      <div className="panel table-wrap">
        <table className="price-table profit-table city-matrix">
          <thead>
            <tr>
              <th className="col-item">Ciudad</th>
              {items.map((id) => (
                <th key={id}>
                  <div className="th-item">
                    <Icon id={id} size={24} /> {ITEM_LABEL[id]}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cities.map((city) => (
              <tr key={city}>
                <td className="col-item city-name">{CITY_SHORT[city]}</td>
                {items.map((id) => {
                  const c = cells[id][city];
                  const isBuy = best[id].buy?.city === city;
                  const isSell = best[id].sell?.city === city;
                  if (!c.sell && !c.buy && c.avg == null)
                    return (
                      <td key={id} className="num empty-cell">
                        —
                      </td>
                    );
                  return (
                    <td key={id} className={`num ${isBuy ? 'cell-buy' : ''} ${isSell ? 'cell-sell' : ''}`}>
                      <div title={c.sellDate ? `Precio de venta más bajo, ${timeAgo(c.sellDate)}` : 'Sin anuncios de venta'}>
                        <i className={`dot ${ageClass(c.sell ? c.sellDate : null)}`} /> {c.sell ? fmt(c.sell) : '—'}
                        {c.sell && c.avg && c.sell > INFLATED_FACTOR * c.avg && (
                          <span className="warn" title="Anuncio muy por encima del precio medio vendido aquí">
                            {' '}
                            ⚠
                          </span>
                        )}
                      </div>
                      <div className="sub" title="Orden de compra más alta">
                        compra {c.buy ? fmt(c.buy) : '—'}
                      </div>
                      <div className="sub" title="Precio medio y unidades vendidas al día (7 días)">
                        {c.avg != null ? `media ${fmt(c.avg)} · ${fmt1(c.perDay)}/día` : 'sin ventas'}
                      </div>
                      {(isBuy || isSell) && (
                        <div className="cell-tags">
                          {isBuy && <span className="tag buy">comprar aquí</span>}
                          {isSell && <span className="tag sell">vender aquí</span>}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="table-hint">
          Arriba: anuncio de venta más bajo (lo que pagas comprando al instante) · «compra»: orden de compra más alta (lo
          que te pagan vendiendo al instante) · «media»: precio medio realmente vendido y unidades al día en los últimos 7
          días. Verde = sitio más barato para comprar, dorado = sitio donde más neto te queda al vender (según tus ajustes y
          ciudades elegidas).
        </p>
      </div>

      {/* Fabricar en cada ciudad sin viajar */}
      <div className="panel table-wrap">
        <table className="price-table profit-table">
          <thead>
            <tr>
              <th className="col-item">Fabricar y vender en…</th>
              {SAUCE_IDS.map((id) => (
                <th key={id}>Salsa .{SAUCE_LEVEL[id]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.cities.map((city) => (
              <tr key={city}>
                <td className="col-item city-name">{CITY_SHORT[city]}</td>
                {SAUCE_IDS.map((id) => {
                  const l = local[id][city];
                  const top = summary[id].bestLocal?.city === city;
                  return (
                    <td key={id} className={`num ${top ? 'cell-sell' : ''}`}>
                      {l.profit != null ? (
                        <>
                          <div className={`strong ${l.profit > 0 ? 'pos' : 'neg'}`}>
                            {l.profit > 0 ? '+' : ''}
                            {fmt(l.profit)}
                          </div>
                          <div className="sub">
                            coste {fmt(l.cost)} · neto {fmt(l.net)}
                          </div>
                        </>
                      ) : (
                        <span className="muted">
                          {l.cost == null ? 'faltan trozos o algas' : 'no se vende aquí'}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="table-hint">
          Profit por salsa comprando los trozos y las algas en esa ciudad, fabricando allí (retorno {pct(rrr)}) y
          vendiéndola en la misma ciudad: útil para no transportar nada.
        </p>
      </div>
    </>
  );
}

function Decision({ r }) {
  // Si el pez no se ha vendido en 7 días, su precio de venta es sólo un anuncio y puede no ser realista
  const unsold = r.sell && r.sell.perDay == null;
  const warn = unsold ? (
    <div className="sub warn" title="Nadie ha comprado este pez a ese precio en los últimos 7 días">
      ⚠ sin ventas: precio dudoso
    </div>
  ) : null;
  if (r.decision === 'chop')
    return (
      <div>
        <span className="badge chop">Trocear</span>
        <div className="sub pos">+{fmt(r.difference)} por pez</div>
      </div>
    );
  if (r.decision === 'sell')
    return (
      <div>
        <span className="badge sell">Vender</span>
        <div className="sub">+{fmt(-r.difference)} por pez</div>
        {warn}
      </div>
    );
  if (r.decision === 'chop-nodata')
    return (
      <div>
        <span className="badge chop">Trocear</span>
        <div className="sub muted">no hay precio del pez</div>
      </div>
    );
  if (r.decision === 'sell-nodata')
    return (
      <div>
        <span className="badge sell">Vender</span>
        <div className="sub muted">no hay precio de trozos</div>
      </div>
    );
  return <span className="muted">sin datos</span>;
}
