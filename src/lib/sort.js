// Orden de las tablas de producción
export function sortRows(rows, sort) {
  const val = (r) => {
    if (sort === 'margin') return r.margin;
    if (sort === 'focus') return r.silverPerFocus;
    if (sort === 'profit') return r.profitPerUnit;
    return null;
  };
  if (sort === 'none') return rows;
  // Primero las recetas cuyo producto se vende de verdad (hay ventas en los últimos 7 días):
  // un anuncio a precio absurdo que nadie compra no debe salir arriba del ranking.
  const sold = (r) => (r.sell && r.sell.perDay != null ? 0 : 1);
  return [...rows].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1; // sin datos al final
    if (vb == null) return -1;
    return sold(a) - sold(b) || vb - va;
  });
}
