import { SERVERS, CITIES, CITY_SHORT, LANGUAGES } from '../lib/albion.js';
import { BUY_CITIES, PRODUCTION_CITIES } from '../lib/production.js';
import { Chip } from './Chip.jsx';

export default function ProductionSettings({ settings, setSettings, craftCity, onCraftCity, cityHint }) {
  const set = (k) => (v) => setSettings((s) => ({ ...s, [k]: v }));
  const toggle = (k, c) =>
    setSettings((s) => ({ ...s, [k]: s[k].includes(c) ? s[k].filter((x) => x !== c) : [...s[k], c] }));

  return (
    <div className="panel filters settings">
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
        <div className="field">
          <span>Foco</span>
          <div className="chips">
            <Chip active={!settings.focus} onClick={() => set('focus')(false)}>
              Sin foco
            </Chip>
            <Chip active={settings.focus} onClick={() => set('focus')(true)}>
              Con foco (+59)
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
      </div>

      <div className="filter-row">
        <label className="field" title="La ves en la estación de crafteo: tasa de uso por cada 100 de nutrición">
          <span>Tasa de estación (por 100 nutrición)</span>
          <input
            type="number"
            min="0"
            max="5000"
            step="10"
            value={settings.stationFee}
            onChange={(e) => set('stationFee')(Math.max(0, Number(e.target.value) || 0))}
            style={{ width: 130 }}
          />
        </label>
        <label className="field">
          <span>Compro materiales</span>
          <select value={settings.buyMode} onChange={(e) => set('buyMode')(e.target.value)}>
            <option value="instant">Al instante (precio de venta más bajo)</option>
            <option value="order">Con orden de compra (+2,5 %)</option>
          </select>
        </label>
        <label className="field">
          <span>Vendo el producto</span>
          <select value={settings.sellMode} onChange={(e) => set('sellMode')(e.target.value)}>
            <option value="order">Orden de venta al precio actual (2,5 % + impuesto)</option>
            <option value="history">Orden de venta al precio medio vendido en 7 días</option>
            <option value="instant">Al instante a órdenes de compra (impuesto)</option>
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
  );
}
