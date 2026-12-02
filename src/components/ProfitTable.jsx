import { Fragment, useState } from 'react';
import { CITY_SHORT, iconUrl, formatSilver, timeAgo, ageClass } from '../lib/albion.js';
import { displayName, altName, tierOf, enchantOf } from '../lib/data.js';

const fmt = (n) => (n == null || !isFinite(n) ? '—' : Math.round(n).toLocaleString('es-ES'));
const pct = (n) => (n == null || !isFinite(n) ? '—' : `${(n * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`);

function Price({ p, children }) {
  if (!p) return <span className="muted">sin datos</span>;
  return (
    <span title={p.date ? `Actualizado ${timeAgo(p.date)}` : ''}>
      <i className={`dot ${ageClass(p.date)}`} /> {children}
    </span>
  );
}

// Unidades vendidas al día en esa ciudad (media de 7 días) y aviso si produces más de lo que se vende en una semana
function Volume({ perDay, avg, quantity }) {
  if (perDay == null)
    return (
      <div className="sub vol warn" title="Nadie lo ha comprado en esa ciudad en los últimos 7 días: el precio puede no ser real. Se ordena después de los que sí se venden.">
        ⚠ sin ventas: precio dudoso
      </div>
    );
  const n = perDay >= 10 ? Math.round(perDay).toLocaleString('es-ES') : perDay.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  const slow = quantity > perDay * 7;
  return (
    <div className={`sub vol ${slow ? 'warn' : ''}`} title={slow ? 'Produces más de lo que se vende en una semana en esa ciudad' : 'Unidades vendidas al día (media de 7 días)'}>
      ~{n} vendidas/día{slow ? ' ⚠' : ''}
      {avg ? ` · media ${Math.round(avg).toLocaleString('es-ES')}` : ''}
    </div>
  );
}

function ItemCell({ id, names, lang, small }) {
  const t = tierOf(id);
  const e = enchantOf(id);
  return (
    <div className={`item-cell ${small ? 'small' : ''}`}>
      <img src={iconUrl(id, 1, small ? 32 : 64)} alt="" loading="lazy" width={small ? 28 : 40} height={small ? 28 : 40} />
      <div>
        <div className="item-name">{displayName(names, id, lang)}</div>
        {!small && altName(names, id, lang) && <div className="item-alt">{altName(names, id, lang)}</div>}
        <div className="item-meta">
          <span className={`tier-badge ench-${e}`}>
            T{t}.{e}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ProfitTable({ rows, names, lang, quantity, focus, sellMode, buyMode }) {
  const [open, setOpen] = useState(null);

  return (
    <div className="panel table-wrap">
      <table className="price-table profit-table">
        <thead>
          <tr>
            <th className="col-item">Producto</th>
            <th>Producir en</th>
            <th>Coste / u</th>
            <th>Venta / u</th>
            <th>Profit / u</th>
            <th>Margen</th>
            <th title={`Profit estimado produciendo ${quantity} unidades`}>Profit × {quantity.toLocaleString('es-ES')}</th>
            {focus && <th title="Plata extra que ganas por cada punto de foco gastado">Plata / foco</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isOpen = open === r.id;
            const good = r.profit != null && r.profit > 0;
            return (
              <Fragment key={r.id}>
                <tr className={`clickable ${isOpen ? 'open' : ''}`} onClick={() => setOpen(isOpen ? null : r.id)}>
                  <td className="col-item">
                    <ItemCell id={r.id} names={names} lang={lang} />
                  </td>
                  <td className="num">
                    <div>{CITY_SHORT[r.city]}</div>
                    <div className="sub">retorno {pct(r.rrr)}</div>
                  </td>
                  <td className="num">
                    {r.missing ? <span className="muted">faltan precios</span> : formatSilver(Math.round(r.costPerUnit))}
                  </td>
                  <td className="num">
                    {r.sell ? (
                      <>
                        <div>
                          {sellMode === 'history' ? (
                            <span title="Precio medio de las ventas reales de los últimos 7 días">
                              {formatSilver(Math.round(r.sell.listed))} <span className="sub">media</span>
                            </span>
                          ) : (
                            <Price p={r.sell}>{formatSilver(r.sell.listed)}</Price>
                          )}
                        </div>
                        <div className="sub">
                          {CITY_SHORT[r.sell.city]} · neto {fmt(r.sell.net)}
                        </div>
                        <Volume perDay={r.sell.perDay} avg={sellMode === 'history' ? null : r.sell.avg} quantity={quantity} />
                        {r.sell.inflated && (
                          <div className="sub warn" title={`El anuncio más barato (${formatSilver(r.sell.inflated)}) está muy por encima de lo que se vende de verdad; se usa la media de 7 días`}>
                            anuncio inflado ({formatSilver(r.sell.inflated)}): se usa la media
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="muted">sin datos</span>
                    )}
                  </td>
                  <td className={`num strong ${r.profit == null ? '' : good ? 'pos' : 'neg'}`}>{fmt(r.profitPerUnit)}</td>
                  <td className={`num ${r.margin == null ? '' : good ? 'pos' : 'neg'}`}>{pct(r.margin)}</td>
                  <td className={`num ${r.profit == null ? '' : good ? 'pos' : 'neg'}`}>
                    {r.profitPerUnit == null ? '—' : fmt(r.profitPerUnit * quantity)}
                  </td>
                  {focus && <td className="num">{r.silverPerFocus == null ? '—' : r.silverPerFocus.toFixed(1)}</td>}
                </tr>
                {isOpen && (
                  <tr className="detail-row">
                    <td colSpan={focus ? 8 : 7}>
                      <Detail r={r} names={names} lang={lang} quantity={quantity} sellMode={sellMode} buyMode={buyMode} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Detail({ r, names, lang, quantity, sellMode, buyMode }) {
  const crafts = Math.ceil(quantity / r.amount);
  return (
    <div className="detail">
      <div className="detail-grid">
        <div>
          <h4>Materiales por fabricación{r.amount > 1 ? ` (salen ${r.amount} unidades)` : ''}</h4>
          <div className="mini-wrap">
          <table className="mini">
            <thead>
              <tr>
                <th className="left">Ingrediente</th>
                <th>Cantidad</th>
                <th>Tras retorno</th>
                <th>Comprar en</th>
                <th>Precio {buyMode === 'order' ? '(orden + 2,5 %)' : ''}</th>
                <th>Coste</th>
              </tr>
            </thead>
            <tbody>
              {r.ingredients.map((ing) => (
                <tr key={ing.id}>
                  <td className="left">
                    <ItemCell id={ing.id} names={names} lang={lang} small />
                  </td>
                  <td>{ing.count}</td>
                  <td>
                    {ing.returnable ? (
                      ing.effective.toLocaleString('es-ES', { maximumFractionDigits: 2 })
                    ) : (
                      <span className="warn" title="Este ingrediente no se devuelve con la tasa de retorno">
                        {ing.count} (no se devuelve)
                      </span>
                    )}
                  </td>
                  <td>{ing.buy ? CITY_SHORT[ing.buy.city] : <span className="muted">sin datos</span>}</td>
                  <td>{ing.buy ? <Price p={ing.buy}>{fmt(ing.buy.unit)}</Price> : '—'}</td>
                  <td>{ing.buy ? fmt(ing.cost) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>

        <div className="summary">
          <h4>Resumen de una fabricación</h4>
          <dl>
            <dt>Producir en</dt>
            <dd>
              {CITY_SHORT[r.city]} · bonus {r.bonus} % · retorno {pct(r.rrr)}
            </dd>
            <dt>Materiales (tras retorno)</dt>
            <dd>{fmt(r.matCost)}</dd>
            <dt>Tasa de estación</dt>
            <dd>{fmt(r.stationFee)}</dd>
            <dt>Ingreso neto ({r.amount} u)</dt>
            <dd>{r.sell ? fmt(r.revenue) : '—'}</dd>
            <dt>Profit</dt>
            <dd className={r.profit == null ? '' : r.profit > 0 ? 'pos' : 'neg'}>{fmt(r.profit)}</dd>
            {r.focusCost > 0 && (
              <>
                <dt>Foco (sin especialización)</dt>
                <dd>{r.focusCost.toLocaleString('es-ES')}</dd>
              </>
            )}
          </dl>
          {r.sell && (
            <p className="note">
              Vender en <strong>{CITY_SHORT[r.sell.city]}</strong>{' '}
              {sellMode === 'instant'
                ? `a la mejor orden de compra, ${formatSilver(r.sell.listed)} (${timeAgo(r.sell.date)})`
                : sellMode === 'history'
                  ? `con orden de venta al precio medio de 7 días, ${formatSilver(Math.round(r.sell.listed))}`
                  : `con orden de venta a ${formatSilver(r.sell.listed)} (${timeAgo(r.sell.date)})`}
              .
              {r.sell.perDay != null
                ? ` Allí se venden unas ${r.sell.perDay.toLocaleString('es-ES', { maximumFractionDigits: 1 })} unidades al día` +
                  (r.sell.avg ? ` a una media de ${formatSilver(Math.round(r.sell.avg))}.` : '.')
                : ' No hay ventas registradas allí en los últimos 7 días: puede costar venderlo.'}
            </p>
          )}
          <h4>Para {quantity.toLocaleString('es-ES')} unidades ({crafts.toLocaleString('es-ES')} fabricaciones)</h4>
          <ul className="shopping">
            {r.ingredients.map((ing) => (
              <li key={ing.id}>
                {Math.ceil(ing.effective * crafts).toLocaleString('es-ES')} × {displayName(names, ing.id, lang)}
                {ing.buy && <span className="muted"> — {CITY_SHORT[ing.buy.city]}</span>}
              </li>
            ))}
          </ul>
          <p className="note">
            Cantidades aproximadas contando con el retorno medio: compra al menos lo de la primera tanda y reutiliza lo
            que te devuelvan.
          </p>
        </div>
      </div>
    </div>
  );
}
