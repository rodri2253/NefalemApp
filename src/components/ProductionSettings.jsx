import { useState } from 'react';
import { SERVERS, CITIES, CITY_SHORT, LANGUAGES } from '../lib/albion.js';
import { BUY_CITIES, PRODUCTION_CITIES } from '../lib/production.js';
import { Chip } from './Chip.jsx';

const OPEN_KEY = 'nefalem.settings.open';

const BUY_LABEL = { instant: 'Compra al instante', order: 'Compra con orden' };
const SELL_LABEL = { order: 'Venta con orden', history: 'Venta a precio medio', instant: 'Venta al instante' };

/**
 * Ajustes de cálculo plegables. Cerrados muestran un resumen de una línea.
 * `extra` / `extraSummary`: ajustes propios de una pestaña (p. ej. el retorno de la pesca).
 */
export default function ProductionSettings({ settings, setSettings, craftCity, onCraftCity, cityHint, extra, extraSummary }) {
  const [open, setOpenState] = useState(() => localStorage.getItem(OPEN_KEY) === '1');
  const setOpen = (v) => {
    localStorage.setItem(OPEN_KEY, v ? '1' : '0');
    setOpenState(v);
  };
  const set = (k) => (v) => setSettings((s) => ({ ...s, [k]: v }));
  const toggle = (k, c) =>
    setSettings((s) => ({ ...s, [k]: s[k].includes(c) ? s[k].filter((x) => x !== c) : [...s[k], c] }));

  const summary = [
    SERVERS[settings.server]?.label,
    settings.premium ? 'Premium' : 'Sin premium',
    settings.focus ? 'Con foco' : 'Sin foco',
    Number(settings.daily) ? `Bonus diario +${settings.daily} %` : null,
    `Tasa ${settings.stationFee}`,
    BUY_LABEL[settings.buyMode],
    SELL_LABEL[settings.sellMode],
    craftCity && craftCity !== 'auto' ? `Producir en ${CITY_SHORT[craftCity]}` : null,
    settings.buyCities.length < BUY_CITIES.length ? `Compra en ${settings.buyCities.length} ciudades` : null,
    settings.sellCities.length < CITIES.length ? `Venta en ${settings.sellCities.length} ciudades` : null,
    extraSummary,
  ].filter(Boolean);

  return (
    <div className={`panel settings ${open ? 'open' : ''}`}>
      <button type="button" className="settings-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="settings-title">
          <span aria-hidden="true">⚙</span> Ajustes de cálculo
        </span>
        <span className="settings-summary">{summary.join(' · ')}</span>
        <span className="settings-caret" aria-hidden="true">
          {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div className="settings-body">
          <div className="settings-group">
            <h4>Cuenta</h4>
            <div className="filter-row">
              <label className="field">
                <span>Servidor</span>
                <select value={settings.server} onChange={(e) => set('server')(e.target.value)}>
                  {Object.entries(SERVERS).map(([k, s]) => (
                    <option key={k} value={k}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="field">
                <span>Premium</span>
                <div className="chips">
                  <Chip active={settings.premium} onClick={() => set('premium')(true)}>
                    Sí (impuesto 4 %)
                  </Chip>
                  <Chip active={!settings.premium} onClick={() => set('premium')(false)}>
                    No (8 %)
                  </Chip>
                </div>
              </div>
              <label className="field">
                <span>Nombres</span>
                <select value={settings.lang} onChange={(e) => set('lang')(e.target.value)}>
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="settings-group">
            <h4>Producción</h4>
            <div className="filter-row">
              <div className="field">
                <span>Foco</span>
                <div className="chips">
                  <Chip active={!settings.focus} onClick={() => set('focus')(false)}>
                    Sin foco
                  </Chip>
                  <Chip active={settings.focus} onClick={() => set('focus')(true)}>
                    Con foco
                  </Chip>
                </div>
              </div>
              <div className="field">
                <span title="Bonus de producción del día, si coincide con lo que produces">Bonus diario</span>
                <div className="chips">
                  {[0, 10, 20].map((d) => (
                    <Chip key={d} active={Number(settings.daily) === d} onClick={() => set('daily')(d)}>
                      {d ? `+${d} %` : 'Ninguno'}
                    </Chip>
                  ))}
                </div>
              </div>
              <label className="field" title="La ves en la estación de crafteo: tasa de uso por cada 100 de nutrición">
                <span>Tasa de estación</span>
                <input
                  type="number"
                  min="0"
                  max="5000"
                  step="10"
                  value={settings.stationFee}
                  onChange={(e) => set('stationFee')(Math.max(0, Number(e.target.value) || 0))}
                  style={{ width: 110 }}
                />
              </label>
              {onCraftCity && (
                <label className="field">
                  <span>Producir en</span>
                  <select value={craftCity} onChange={(e) => onCraftCity(e.target.value)}>
                    <option value="auto">{cityHint || 'Automático: ciudad con bonus'}</option>
                    {PRODUCTION_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {CITY_SHORT[c]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {extra}
          </div>

          <div className="settings-group">
            <h4>Mercado</h4>
            <div className="filter-row">
              <label className="field">
                <span>Compro materiales</span>
                <select value={settings.buyMode} onChange={(e) => set('buyMode')(e.target.value)}>
                  <option value="instant">Al instante (anuncio más barato)</option>
                  <option value="order">Con orden de compra (+2,5 %)</option>
                </select>
              </label>
              <label className="field">
                <span>Vendo el producto</span>
                <select value={settings.sellMode} onChange={(e) => set('sellMode')(e.target.value)}>
                  <option value="order">Con orden de venta al precio actual</option>
                  <option value="history">Con orden de venta al precio medio (7 días)</option>
                  <option value="instant">Al instante a órdenes de compra</option>
                </select>
              </label>
              <label className="field">
                <span>Ignorar precios con más de</span>
                <select value={settings.maxAge} onChange={(e) => set('maxAge')(Number(e.target.value))}>
                  <option value={6}>6 horas</option>
                  <option value={12}>12 horas</option>
                  <option value={24}>24 horas</option>
                  <option value={48}>48 horas</option>
                  <option value={168}>7 días</option>
                  <option value={0}>No ignorar ninguno</option>
                </select>
              </label>
            </div>
            <div className="filter-row">
              <div className="field grow">
                <span>Comprar materiales en</span>
                <div className="chips">
                  {BUY_CITIES.map((c) => (
                    <Chip key={c} active={settings.buyCities.includes(c)} onClick={() => toggle('buyCities', c)}>
                      {CITY_SHORT[c]}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="field grow">
                <span>Vender en</span>
                <div className="chips">
                  {CITIES.map((c) => (
                    <Chip key={c} active={settings.sellCities.includes(c)} onClick={() => toggle('sellCities', c)}>
                      {CITY_SHORT[c]}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
