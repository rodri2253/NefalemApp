import { useEffect, useState } from 'react';
import { fetchPrices, fetchHistory } from './albion.js';

const AUTO_REFRESH_MS = 5 * 60 * 1000;

/**
 * Pide precios (calidad normal) de una lista de objetos en unas ciudades.
 * Se vuelve a pedir al cambiar los ids, las ciudades, el servidor o refreshKey,
 * y cada 5 minutos si autoRefresh está activo.
 */
export function usePrices(ids, cities, server, refreshKey, autoRefresh, historyIds = [], historyCities = []) {
  const [prices, setPrices] = useState({});
  const [history, setHistory] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [tick, setTick] = useState(0);

  const idsKey = ids.join(',');
  const citiesKey = cities.join(',');
  const hIdsKey = historyIds.join(',');
  const hCitiesKey = historyCities.join(',');

  useEffect(() => {
    if (!autoRefresh) return;
    const t = setInterval(() => setTick((x) => x + 1), AUTO_REFRESH_MS);
    return () => clearInterval(t);
  }, [autoRefresh]);

  useEffect(() => {
    if (!ids.length || !cities.length) {
      setPrices({});
      setHistory({});
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    Promise.all([
      fetchPrices(server, ids, cities, 1, ctrl.signal),
      historyIds.length && historyCities.length
        ? fetchHistory(server, historyIds, historyCities, ctrl.signal)
        : Promise.resolve({}),
    ])
      .then(([p, h]) => {
        setPrices(p);
        setHistory(h);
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
  }, [idsKey, citiesKey, hIdsKey, hCitiesKey, server, refreshKey, tick]);

  return { prices, history, loading, error, updatedAt };
}
