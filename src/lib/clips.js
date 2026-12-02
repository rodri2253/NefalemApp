// Clips: reconocimiento de enlaces y reproductores incrustados.
// Sólo se aceptan YouTube, Twitch, Streamable y Medal. El reproductor se construye a partir del
// identificador del vídeo (nunca se incrusta la URL tal cual), así no se puede colar nada raro.

export const CLIP_CATEGORIES = [
  { id: 'pvp', label: 'PvP' },
  { id: 'zvz', label: 'ZvZ' },
  { id: 'gank', label: 'Gank' },
  { id: 'pve', label: 'PvE / Mazmorras' },
  { id: 'recoleccion', label: 'Recolección' },
  { id: 'gracioso', label: 'Gracioso' },
  { id: 'otro', label: 'Otro' },
];

export const CATEGORY_LABEL = Object.fromEntries(CLIP_CATEGORIES.map((c) => [c.id, c.label]));

export const TITLE_MIN = 3;
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 300;
export const URL_MAX = 300;

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const SLUG = /^[A-Za-z0-9_-]{1,120}$/;

/**
 * Analiza un enlace de clip. Devuelve null si no es válido, o
 * { provider, label, id, url, embed: (host) => url | null, thumbnail }
 */
export function parseClipUrl(input) {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (!raw || raw.length > URL_MAX) return null;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
  const parts = u.pathname.split('/').filter(Boolean);

  // YouTube
  if (host === 'youtube.com' || host === 'youtu.be') {
    let id = null;
    if (host === 'youtu.be') id = parts[0];
    else if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'live', 'embed'].includes(parts[0])) id = parts[1];
    if (!id || !YT_ID.test(id)) return null;
    return {
      provider: 'youtube',
      label: 'YouTube',
      id,
      url: `https://www.youtube.com/watch?v=${id}`,
      embed: () => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }

  // Twitch (clips)
  if (host === 'clips.twitch.tv' || host === 'twitch.tv') {
    let slug = null;
    if (host === 'clips.twitch.tv') slug = parts[0] === 'embed' ? u.searchParams.get('clip') : parts[0];
    else if (parts[1] === 'clip') slug = parts[2];
    if (!slug || !SLUG.test(slug)) return null;
    return {
      provider: 'twitch',
      label: 'Twitch',
      id: slug,
      url: `https://clips.twitch.tv/${slug}`,
      // Twitch exige indicar el dominio de la web que incrusta el clip
      embed: (pageHost) =>
        `https://clips.twitch.tv/embed?clip=${encodeURIComponent(slug)}&parent=${encodeURIComponent(pageHost)}&autoplay=true`,
      thumbnail: null,
    };
  }

  // Streamable
  if (host === 'streamable.com') {
    const id = parts[0] === 'e' ? parts[1] : parts[0];
    if (!id || !/^[a-z0-9]{3,20}$/i.test(id)) return null;
    return {
      provider: 'streamable',
      label: 'Streamable',
      id,
      url: `https://streamable.com/${id}`,
      embed: () => `https://streamable.com/e/${id}?autoplay=1`,
      thumbnail: null,
    };
  }

  // Medal: se muestra como enlace (abre el clip en Medal)
  if (host === 'medal.tv') {
    if (!parts.length) return null;
    const safePath = parts.map((p) => encodeURIComponent(decodeURIComponentSafe(p))).join('/');
    return {
      provider: 'medal',
      label: 'Medal',
      id: parts[parts.length - 1],
      url: `https://medal.tv/${safePath}`,
      embed: null,
      thumbnail: null,
    };
  }

  return null;
}

function decodeURIComponentSafe(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/**
 * Aplica (o deshace) un «me gusta» en la lista local de clips y en el conjunto de clips que me gustan.
 * Devuelve { clips, liked } nuevos sin modificar los anteriores.
 */
export function applyLike(clips, liked, clipId, like) {
  const nextLiked = new Set(liked);
  if (like) nextLiked.add(clipId);
  else nextLiked.delete(clipId);
  const delta = like ? 1 : -1;
  const nextClips = clips.map((c) =>
    c.id === clipId ? { ...c, like_count: Math.max(0, (c.like_count || 0) + delta) } : c
  );
  return { clips: nextClips, liked: nextLiked };
}

/** Valida el formulario de publicación. Devuelve el mensaje de error o null. */
export function validateClip({ url, title, description, category }) {
  if (!parseClipUrl(url)) return 'El enlace no es válido. Usa un enlace de YouTube, Twitch (clip), Streamable o Medal.';
  const t = (title || '').trim();
  if (t.length < TITLE_MIN) return `El título debe tener al menos ${TITLE_MIN} caracteres.`;
  if (t.length > TITLE_MAX) return `El título puede tener como máximo ${TITLE_MAX} caracteres.`;
  if ((description || '').trim().length > DESCRIPTION_MAX) return `La descripción puede tener como máximo ${DESCRIPTION_MAX} caracteres.`;
  if (!CATEGORY_LABEL[category]) return 'Elige una categoría.';
  return null;
}

/** Traduce los errores de la base de datos a mensajes claros */
export function friendlyError(err) {
  const msg = String(err?.message || err || '');
  if (/límite de 10 clips/i.test(msg)) return 'Has llegado al límite de 10 clips al día. Prueba mañana.';
  if (/no puede publicar/i.test(msg)) return 'Tu cuenta no puede publicar clips. Habla con un administrador del gremio.';
  if (/duplicate key|clip_likes_pkey/i.test(msg)) return 'Ya le habías dado me gusta a este clip.';
  if (/iniciar sesión|JWT|not authenticated/i.test(msg)) return 'Tu sesión ha caducado. Vuelve a iniciar sesión.';
  if (/clips_url_ok/.test(msg)) return 'El enlace no es válido.';
  if (/clips_title_ok/.test(msg)) return 'El título no es válido.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.';
  return 'Ha ocurrido un error. Inténtalo de nuevo.';
}

export function timeSince(dateStr) {
  const ms = Date.now() - new Date(dateStr).getTime();
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 1) return 'ahora mismo';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `hace ${d} d`;
  return new Date(dateStr).toLocaleDateString('es-ES');
}
