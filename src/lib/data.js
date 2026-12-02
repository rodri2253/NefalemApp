// Carga (una sola vez) los datos estáticos de la app: nombres de objetos y recetas
const base = import.meta.env.BASE_URL;
let namesPromise = null;
let recipesPromise = null;

function getJson(file) {
  return fetch(`${base}${file}`).then((r) => {
    if (!r.ok) throw new Error(`No se pudo cargar ${file}`);
    return r.json();
  });
}

/** Mapa id -> { es, en } */
export function loadNames() {
  namesPromise ||= getJson('items.json').then((raw) => {
    const map = new Map();
    for (const [id, es, en] of raw) map.set(id, { es, en });
    return map;
  });
  return namesPromise;
}

/** { refine: {id: receta}, craft: {id: receta} } — ver scripts/update-recipes.mjs */
export function loadRecipes() {
  recipesPromise ||= getJson('recipes.json');
  return recipesPromise;
}

export function displayName(names, id, lang) {
  const n = names?.get(id);
  if (!n) return id;
  return (lang === 'es' ? n.es || n.en : n.en || n.es) || id;
}

export function altName(names, id, lang) {
  const n = names?.get(id);
  if (!n) return '';
  const alt = lang === 'es' ? n.en : n.es;
  return alt && alt !== displayName(names, id, lang) ? alt : '';
}

export function tierOf(id) {
  return Number(id[1]);
}

export function enchantOf(id) {
  const at = id.indexOf('@');
  return at === -1 ? 0 : Number(id.slice(at + 1)) || 0;
}
