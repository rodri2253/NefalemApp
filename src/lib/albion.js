// Utilidades de Albion Online: servidores, ciudades, categorías y API de precios
// Datos de precios: Albion Online Data Project (https://www.albion-online-data.com)

export const SERVERS = {
  europe: { label: 'Europa', host: 'https://europe.albion-online-data.com' },
  west: { label: 'Américas', host: 'https://west.albion-online-data.com' },
  east: { label: 'Asia', host: 'https://east.albion-online-data.com' },
};

export const CITIES = [
  'Caerleon',
  'Bridgewatch',
  'Fort Sterling',
  'Lymhurst',
  'Martlock',
  'Thetford',
  'Brecilien',
  'Black Market',
];

export const CITY_SHORT = {
  Caerleon: 'Caerleon',
  Bridgewatch: 'Bridgewatch',
  'Fort Sterling': 'Fort Sterling',
  Lymhurst: 'Lymhurst',
  Martlock: 'Martlock',
  Thetford: 'Thetford',
  Brecilien: 'Brecilien',
  'Black Market': 'Mercado Negro',
};

export const QUALITIES = [
  { value: 1, label: 'Normal' },
  { value: 2, label: 'Buena' },
  { value: 3, label: 'Excepcional' },
  { value: 4, label: 'Excelente' },
  { value: 5, label: 'Obra maestra' },
];

export const TIERS = [1, 2, 3, 4, 5, 6, 7, 8];
export const ENCHANTS = [0, 1, 2, 3, 4];

// Categorías deducidas del identificador del objeto
export const CATEGORIES = [
  { id: 'weapon', label: 'Armas', test: /_(MAIN|2H)_/ },
  { id: 'offhand', label: 'Secundarias', test: /_OFF_/ },
  { id: 'head', label: 'Cascos', test: /_HEAD_/ },
  { id: 'armor', label: 'Armaduras', test: /_ARMOR_/ },
  { id: 'shoes', label: 'Botas', test: /_SHOES_/ },
  { id: 'cape', label: 'Capas', test: /_CAPE/ },
  { id: 'bag', label: 'Bolsas', test: /_BAG/ },
  { id: 'mount', label: 'Monturas', test: /_MOUNT/ },
  { id: 'raw', label: 'Recursos en bruto', test: /^T\d_(WOOD|ORE|FIBER|HIDE|ROCK)(_|$|@)/ },
  { id: 'refined', label: 'Recursos refinados', test: /^T\d_(PLANKS|METALBAR|CLOTH|LEATHER|STONEBLOCK)(_|$|@)/ },
  { id: 'food', label: 'Comida', test: /_MEAL_/ },
  { id: 'potion', label: 'Pociones', test: /_POTION_/ },
  { id: 'artefact', label: 'Artefactos', test: /_ARTEFACT_/ },
  { id: 'farm', label: 'Granja y animales', test: /_FARM_/ },
  { id: 'journal', label: 'Diarios', test: /_JOURNAL_/ },
  { id: 'rune', label: 'Runas, almas y reliquias', test: /^T\d_(RUNE|SOUL|RELIC|SHARD)/ },
  { id: 'furniture', label: 'Muebles', test: /_FURNITUREITEM_/ },
];

export function categoryOf(id) {
  for (const c of CATEGORIES) if (c.test.test(id)) return c.id;
  return 'other';
}

export const LANGUAGES = [
  { value: 'en', label: 'Inglés (como en el juego)' },
  { value: 'es', label: 'Español (traducción oficial)' },
];

/**
 * Convierte la lista compacta [[id, es, en], ...] en objetos enriquecidos.
 * lang: 'en' | 'es' — idioma del nombre principal (el otro se muestra debajo).
 * La búsqueda funciona siempre con ambos idiomas.
 */
export function parseItems(raw, lang = 'en') {
  const list = raw.map(([id, es, en]) => {
    const tier = Number(id[1]);
    const at = id.indexOf('@');
    const enchant = at === -1 ? 0 : Number(id.slice(at + 1)) || 0;
    const name = (lang === 'es' ? es || en : en || es) || id;
    const alt = lang === 'es' ? en : es;
    return {
      id,
      name,
      alt: alt && alt !== name ? alt : '',
      tier,
      enchant,
      category: categoryOf(id),
      search: normalize(`${es} ${en}`),
      idSearch: id.toLowerCase(),
      base: id.replace(/^T\d_/, '').replace(/@\d+$/, ''),
    };
  });

  // Agrupa el mismo objeto de distintos tiers bajo un nombre común para ordenar
  const suffix = lang === 'es' ? TIER_SUFFIX_ES : TIER_PREFIX_EN;
  const groupName = {};
  for (const it of list) {
    const clean = it.name.replace(suffix, '');
    const prev = groupName[it.base];
    if (!prev || it.tier < prev.tier) groupName[it.base] = { tier: it.tier, name: clean };
  }
  for (const it of list) it.group = groupName[it.base].name;
  return list;
}

const TIER_PREFIX_EN =
  /^(Beginner's|Novice's|Journeyman's|Adept's|Expert's|Master's|Grandmaster's|Elder's)\s+/;

const TIER_SUFFIX_ES =
  /\s+(del|de la|de)\s+(principiante|novato|novata|aprendiz|iniciado|iniciada|adepto|adepta|experto|experta|maestro|maestra|gran maestro|gran maestra|anciano|anciana)$/i;

export function compareItems(a, b) {
  return (
    a.group.localeCompare(b.group) ||
    a.base.localeCompare(b.base) ||
    a.tier - b.tier ||
    a.enchant - b.enchant
  );
}

/**
 * ¿Coincide el objeto con las palabras buscadas? Se busca en los nombres (inglés y español).
 * Si una palabra parece un identificador interno (lleva «_», p. ej. «t4_bag»), se busca también en el id.
 */
export function matchesSearch(item, words) {
  return words.every((w) => item.search.includes(w) || (w.includes('_') && item.idSearch.includes(w)));
}

export function normalize(s) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function iconUrl(id, quality = 1, size = 64) {
  return `https://render.albiononline.com/v1/item/${encodeURIComponent(id)}.png?quality=${quality}&size=${size}`;
}

const EMPTY_DATE = '0001-01-01T00:00:00';

/** Pide precios de varios objetos. Devuelve un mapa id -> ciudad -> datos */
export async function fetchPrices(server, ids, cities, quality, signal) {
  const out = {};
  const CHUNK = 80; // evita URLs demasiado largas
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const url =
      `${SERVERS[server].host}/api/v2/stats/prices/${chunk.map(encodeURIComponent).join(',')}.json` +
      `?locations=${encodeURIComponent(cities.join(','))}&qualities=${quality}`;
    const res = await fetch(url, { signal });
    if (res.status === 429) throw new Error('Demasiadas peticiones a la API. Espera un minuto y vuelve a intentarlo.');
    if (!res.ok) throw new Error(`Error de la API de precios (${res.status})`);
    const data = await res.json();
    for (const row of data) {
      const byCity = (out[row.item_id] ||= {});
      byCity[row.city] = {
        sell: row.sell_price_min || 0,
        sellDate: row.sell_price_min_date === EMPTY_DATE ? null : row.sell_price_min_date,
        buy: row.buy_price_max || 0,
        buyDate: row.buy_price_max_date === EMPTY_DATE ? null : row.buy_price_max_date,
      };
    }
  }
  return out;
}

/**
 * Historial de ventas reales (últimos `days` días, calidad normal).
 * Devuelve id -> ciudad -> { avg (precio medio ponderado), perDay (unidades vendidas al día), sold, days }
 */
export async function fetchHistory(server, ids, cities, signal, days = 7) {
  const out = {};
  const CHUNK = 40;
  const since = Date.now() - days * 86400000;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const url =
      `${SERVERS[server].host}/api/v2/stats/history/${chunk.map(encodeURIComponent).join(',')}.json` +
      `?locations=${encodeURIComponent(cities.join(','))}&qualities=1&time-scale=24`;
    const res = await fetch(url, { signal });
    if (res.status === 429) throw new Error('Demasiadas peticiones a la API. Espera un minuto y vuelve a intentarlo.');
    if (!res.ok) throw new Error(`Error de la API de historial (${res.status})`);
    const data = await res.json();
    for (const row of data) {
      let sold = 0;
      let value = 0;
      for (const d of row.data || []) {
        if (new Date(d.timestamp + 'Z').getTime() < since) continue;
        sold += d.item_count;
        value += d.avg_price * d.item_count;
      }
      if (!sold) continue;
      (out[row.item_id] ||= {})[row.location] = { avg: value / sold, perDay: sold / days, sold, days };
    }
  }
  return out;
}

export function formatSilver(n) {
  if (!n) return '—';
  return n.toLocaleString('es-ES');
}

/** "hace 3 h" a partir de una fecha UTC de la API */
export function timeAgo(dateStr) {
  if (!dateStr) return '';
  const ms = Date.now() - new Date(dateStr + 'Z').getTime();
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}

export function ageClass(dateStr) {
  if (!dateStr) return 'age-none';
  const h = (Date.now() - new Date(dateStr + 'Z').getTime()) / 3600000;
  if (h < 6) return 'age-fresh';
  if (h < 24) return 'age-mid';
  return 'age-old';
}
