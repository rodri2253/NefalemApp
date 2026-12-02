// Barra común: cantidad a producir, orden, auto-actualización y botón de actualizar
export function sortRows(rows, sort) {
  const val = (r) => {
    if (sort === 'margin') return r.margin;
    if (sort === 'focus') return r.silverPerFocus;
    if (sort === 'profit') return r.profitPerUnit;
    return null;
  };
  if (sort === 'none') return rows;
  return [...rows].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1; // sin datos al final
    if (vb == null) return -1;
    return vb - va;
  });
}

export default function ProductionToolbar({ view, setView, settings, setSettings, loading, updatedAt, count, onRefresh, extra }) {
  return (
    <div className="toolbar">
      <label className="field inline">
        <span>Cantidad a producir</span>
        <input
          type="number"
          min="1"
          step="1"
          value={view.quantity}
          onChange={(e) => setView((v) => ({ ...v, quantity: Math.max(1, Math.floor(Number(e.target.value) || 1)) }))}
          style={{ width: 110 }}
        />
      </label>
      <label className="field inline">
        <span>Ordenar por</span>
        <select value={view.sort} onChange={(e) => setView((v) => ({ ...v, sort: e.target.value }))}>
          <option value="profit">Profit por unidad</option>
          <option value="margin">Margen %</option>
          {settings.focus && <option value="focus">Plata por foco</option>}
          <option value="none">Tier</option>
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.autoRefresh}
          onChange={(e) => setSettings((s) => ({ ...s, autoRefresh: e.target.checked }))}
        />
        Actualizar cada 5 min
      </label>
      {extra}
      <span className="toolbar-status">
        {count.toLocaleString('es-ES')} recetas
        {updatedAt && ` · precios de las ${updatedAt.toLocaleTimeString('es-ES')}`}
      </span>
      <button className="btn" onClick={onRefresh} disabled={loading}>
        {loading ? 'Cargando…' : 'Actualizar precios'}
      </button>
    </div>
  );
}
