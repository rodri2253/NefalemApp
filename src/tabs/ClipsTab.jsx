import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured, appUrl } from '../lib/supabase.js';
import {
  CLIP_CATEGORIES,
  CATEGORY_LABEL,
  TITLE_MAX,
  DESCRIPTION_MAX,
  parseClipUrl,
  validateClip,
  applyLike,
  friendlyError,
  timeSince,
} from '../lib/clips.js';
import TabHeader from '../components/TabHeader.jsx';
import { ClipsHelp } from '../components/helpContent.jsx';
import { Chip } from '../components/Chip.jsx';

const PAGE = 12;
const FIELDS = 'id,user_id,author_name,author_avatar,url,title,description,category,created_at,like_count';

// Sólo se muestran avatares alojados en Discord
const safeAvatar = (url) => (typeof url === 'string' && url.startsWith('https://cdn.discordapp.com/') ? url : null);
// Para la búsqueda en la base de datos: sólo letras, números, espacios y guiones
const cleanQuery = (q) => q.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 50);

export default function ClipsTab() {
  return (
    <section className="clips">
      <TabHeader
        title="Clips"
        subtitle="Las mejores jugadas del gremio. Inicia sesión con Discord para compartir las tuyas."
        help={<ClipsHelp />}
      />
      {isSupabaseConfigured ? <ClipsApp /> : <NotConfigured />}
    </section>
  );
}

function NotConfigured() {
  return (
    <div className="panel empty start">
      <p>
        <strong>Los clips todavía no están activados.</strong>
      </p>
      <p className="muted">
        Falta conectar la base de datos del gremio. En cuanto el administrador la configure, aquí podréis subir y ver los
        clips.
      </p>
    </div>
  );
}

function ClipsApp() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [clips, setClips] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(false);
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState(null);
  const [sort, setSort] = useState('recent');
  const [liked, setLiked] = useState(() => new Set());
  const [pendingLikes, setPendingLikes] = useState(() => new Set());

  const user = session?.user || null;

  // Sesión
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setAuthReady(true);
      // Limpia el ?code= que deja Discord en la barra de direcciones
      if (event === 'SIGNED_IN' && window.location.search.includes('code=')) {
        window.history.replaceState({}, '', appUrl());
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // ¿Es administrador?
  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  // Búsqueda con pequeño retardo
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(cleanQuery(query)), 350);
    return () => clearTimeout(t);
  }, [query]);

  const buildQuery = useCallback(
    (from) => {
      let q = supabase.from('clips').select(FIELDS);
      if (sort === 'top') q = q.order('like_count', { ascending: false });
      q = q.order('created_at', { ascending: false }).order('id', { ascending: true }).range(from, from + PAGE - 1);
      if (category !== 'all') q = q.eq('category', category);
      if (mine && user) q = q.eq('user_id', user.id);
      // En los filtros de PostgREST «*» hace de comodín (equivale a %)
      if (debounced) q = q.or(`title.ilike.*${debounced}*,author_name.ilike.*${debounced}*`);
      return q;
    },
    [category, mine, user, debounced, sort]
  );

  // Qué clips de los cargados me gustan
  const clipIdsKey = clips.map((c) => c.id).join(',');
  useEffect(() => {
    if (!user || !clips.length) {
      if (!user) setLiked(new Set());
      return;
    }
    let active = true;
    supabase
      .from('clip_likes')
      .select('clip_id')
      .eq('user_id', user.id)
      .in('clip_id', clips.map((c) => c.id))
      .then(({ data, error: err }) => {
        if (!active || err) return;
        setLiked(new Set(data.map((d) => d.clip_id)));
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, clipIdsKey]);

  const toggleLike = async (clip) => {
    if (!user) {
      setNotice('Inicia sesión con Discord para dar me gusta.');
      setTimeout(() => setNotice(null), 4000);
      return;
    }
    if (pendingLikes.has(clip.id)) return; // evita doble clic
    const like = !liked.has(clip.id);
    // Se actualiza al momento y, si falla, se deshace
    const optimistic = applyLike(clips, liked, clip.id, like);
    setClips(optimistic.clips);
    setLiked(optimistic.liked);
    setPendingLikes((p) => new Set(p).add(clip.id));
    const { error: err } = like
      ? await supabase.from('clip_likes').insert({ clip_id: clip.id })
      : await supabase.from('clip_likes').delete().eq('clip_id', clip.id).eq('user_id', user.id);
    setPendingLikes((p) => {
      const n = new Set(p);
      n.delete(clip.id);
      return n;
    });
    if (err && !(like && /duplicate key/i.test(err.message))) {
      setClips((c) => applyLike(c, new Set(), clip.id, !like).clips);
      setLiked((l) => applyLike([], l, clip.id, !like).liked);
      setError(friendlyError(err));
    }
  };

  // Carga inicial / al cambiar filtros
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    buildQuery(0).then(({ data, error: err }) => {
      if (!active) return;
      setLoading(false);
      if (err) {
        setError(friendlyError(err));
        setClips([]);
        setHasMore(false);
        return;
      }
      setClips(data);
      setHasMore(data.length === PAGE);
    });
    return () => {
      active = false;
    };
  }, [buildQuery, reload]);

  const loadMore = async () => {
    setLoading(true);
    const { data, error: err } = await buildQuery(clips.length);
    setLoading(false);
    if (err) return setError(friendlyError(err));
    setClips((c) => [...c, ...data.filter((d) => !c.some((x) => x.id === d.id))]);
    setHasMore(data.length === PAGE);
  };

  const signIn = async () => {
    localStorage.setItem('nefalem.tab', 'clips');
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo: appUrl() },
    });
    if (err) setError(friendlyError(err));
  };
  const signOut = async () => {
    await supabase.auth.signOut();
    setMine(false);
  };

  const onPublished = (clip) => {
    setNotice('¡Clip publicado!');
    setTimeout(() => setNotice(null), 4000);
    if ((category === 'all' || category === clip.category) && !debounced) setClips((c) => [clip, ...c]);
    else setReload((r) => r + 1);
  };

  const remove = async (clip) => {
    const own = clip.user_id === user?.id;
    const ok = window.confirm(
      own ? `¿Borrar tu clip «${clip.title}»? No se puede deshacer.` : `¿Borrar el clip «${clip.title}» de ${clip.author_name}? No se puede deshacer.`
    );
    if (!ok) return;
    const { data, error: err } = await supabase.from('clips').delete().eq('id', clip.id).select('id');
    if (err || !data?.length) return setError(err ? friendlyError(err) : 'No tienes permiso para borrar ese clip.');
    setClips((c) => c.filter((x) => x.id !== clip.id));
  };

  const ban = async (clip) => {
    const reason = window.prompt(
      `¿Vetar a ${clip.author_name}? No podrá publicar más clips (sus clips actuales no se borran).\n\nMotivo (opcional):`,
      ''
    );
    if (reason === null) return;
    const { error: err } = await supabase.from('banned').insert({ user_id: clip.user_id, reason: reason.slice(0, 200) || null });
    if (err && !/duplicate/i.test(err.message)) return setError(friendlyError(err));
    setNotice(`${clip.author_name} ya no puede publicar clips.`);
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <>
      <div className="panel clips-account">
        {!authReady ? (
          <span className="muted">Comprobando sesión…</span>
        ) : user ? (
          <>
            <div className="who">
              {safeAvatar(user.user_metadata?.avatar_url) && (
                <img src={safeAvatar(user.user_metadata.avatar_url)} alt="" width="32" height="32" className="avatar" />
              )}
              <div>
                <div className="item-name">
                  {user.user_metadata?.custom_claims?.global_name || user.user_metadata?.full_name || 'Jugador'}
                  {isAdmin && <span className="badge admin">Admin</span>}
                </div>
                <div className="sub muted">Sesión iniciada con Discord</div>
              </div>
            </div>
            <button className="btn ghost" onClick={signOut}>
              Cerrar sesión
            </button>
          </>
        ) : (
          <>
            <span>Para subir clips, inicia sesión con tu cuenta de Discord. Para verlos no hace falta.</span>
            <button className="btn discord" onClick={signIn}>
              Iniciar sesión con Discord
            </button>
          </>
        )}
      </div>

      {user && <PublishForm onPublished={onPublished} />}

      {notice && <div className="panel notice ok">{notice}</div>}
      {error && (
        <div className="panel error-box">
          {error}{' '}
          <button className="btn small ghost" onClick={() => setError(null)}>
            Cerrar
          </button>
        </div>
      )}

      <div className="clips-filters">
        <div className="chips">
          <Chip active={category === 'all'} onClick={() => setCategory('all')}>
            Todos
          </Chip>
          {CLIP_CATEGORIES.map((c) => (
            <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
              {c.label}
            </Chip>
          ))}
        </div>
        <div className="clips-filters-right">
          {user && (
            <label className="check">
              <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Sólo los míos
            </label>
          )}
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar clips">
            <option value="recent">Más recientes</option>
            <option value="top">Más gustados</option>
          </select>
          <input
            type="search"
            placeholder="Buscar por título o autor"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={50}
          />
          <button className="btn small" onClick={() => setReload((r) => r + 1)} disabled={loading}>
            ↻
          </button>
        </div>
      </div>

      {!loading && clips.length === 0 && !error && (
        <div className="panel empty">
          {category !== 'all' || debounced || mine ? 'No hay clips con esos filtros.' : 'Todavía no hay clips. ¡Sé el primero en subir uno!'}
        </div>
      )}

      <div className="clip-grid">
        {clips.map((clip) => (
          <ClipCard
            key={clip.id}
            clip={clip}
            canDelete={!!user && (clip.user_id === user.id || isAdmin)}
            canBan={isAdmin && clip.user_id !== user?.id}
            onDelete={() => remove(clip)}
            onBan={() => ban(clip)}
            liked={liked.has(clip.id)}
            likePending={pendingLikes.has(clip.id)}
            loggedIn={!!user}
            onLike={() => toggleLike(clip)}
          />
        ))}
      </div>

      {loading && <div className="panel empty">Cargando clips…</div>}
      {!loading && hasMore && (
        <div className="pager">
          <button className="btn ghost" onClick={loadMore}>
            Cargar más clips
          </button>
        </div>
      )}
    </>
  );
}

function PublishForm({ onPublished }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('pvp');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const parsed = useMemo(() => parseClipUrl(url), [url]);

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const problem = validateClip({ url, title, description, category });
    if (problem) return setError(problem);
    setSending(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('clips')
      .insert({ url: parsed.url, title: title.trim(), description: description.trim() || null, category })
      .select(FIELDS)
      .single();
    setSending(false);
    if (err) return setError(friendlyError(err));
    setUrl('');
    setTitle('');
    setDescription('');
    setOpen(false);
    onPublished(data);
  };

  if (!open)
    return (
      <button className="btn upload-btn" onClick={() => setOpen(true)}>
        ＋ Subir un clip
      </button>
    );

  return (
    <form className="panel filters publish" onSubmit={submit} noValidate>
      <div className="filter-row">
        <label className="field grow">
          <span>Enlace del clip</span>
          <input
            type="url"
            placeholder="https://youtu.be/… · https://clips.twitch.tv/… · https://streamable.com/… · https://medal.tv/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            maxLength={300}
            autoFocus
          />
          {url.trim() && (
            <small className={parsed ? 'pos' : 'warn'}>
              {parsed ? `✓ Clip de ${parsed.label} reconocido` : 'Enlace no reconocido: usa YouTube, Twitch (clip), Streamable o Medal'}
            </small>
          )}
        </label>
      </div>
      <div className="filter-row">
        <label className="field grow">
          <span>
            Título <em className="muted">({title.trim().length}/{TITLE_MAX})</em>
          </span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} placeholder="Ej: Gank en Red Zone 3 contra 1" />
        </label>
        <label className="field">
          <span>Categoría</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CLIP_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>
          Descripción (opcional) <em className="muted">({description.trim().length}/{DESCRIPTION_MAX})</em>
        </span>
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={DESCRIPTION_MAX} />
      </label>
      {error && <div className="error">{error}</div>}
      <div className="actions">
        <button type="button" className="btn ghost" onClick={() => setOpen(false)} disabled={sending}>
          Cancelar
        </button>
        <button type="submit" className="btn" disabled={sending || !parsed}>
          {sending ? 'Publicando…' : 'Publicar clip'}
        </button>
      </div>
    </form>
  );
}

function ClipCard({ clip, canDelete, canBan, onDelete, onBan, liked, likePending, loggedIn, onLike }) {
  const parsed = useMemo(() => parseClipUrl(clip.url), [clip.url]);
  const [playing, setPlaying] = useState(false);
  const embedUrl = parsed?.embed ? parsed.embed(window.location.hostname) : null;
  const avatar = safeAvatar(clip.author_avatar);

  return (
    <article className="panel clip-card">
      <div className="clip-media">
        {playing && embedUrl ? (
          <iframe
            src={embedUrl}
            title={clip.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : embedUrl ? (
          <button className="clip-poster" onClick={() => setPlaying(true)} aria-label={`Reproducir ${clip.title}`}>
            {parsed.thumbnail ? <img src={parsed.thumbnail} alt="" loading="lazy" /> : <span className="poster-label">{parsed.label}</span>}
            <span className="play">▶</span>
          </button>
        ) : (
          <a className="clip-poster" href={parsed?.url || '#'} target="_blank" rel="noopener noreferrer">
            <span className="poster-label">{parsed ? `Ver en ${parsed.label} ↗` : 'Enlace no disponible'}</span>
          </a>
        )}
      </div>
      <div className="clip-body">
        <div className="clip-title-row">
          <h3 className="clip-title">{clip.title}</h3>
          <span className="tag cat">{CATEGORY_LABEL[clip.category] || 'Otro'}</span>
        </div>
        {clip.description && <p className="clip-desc">{clip.description}</p>}
        <div className="clip-meta">
          {avatar && <img src={avatar} alt="" width="20" height="20" className="avatar" />}
          <span>{clip.author_name}</span>
          <span className="muted">· {timeSince(clip.created_at)}</span>
          {parsed && (
            <a className="clip-link" href={parsed.url} target="_blank" rel="noopener noreferrer">
              {parsed.label} ↗
            </a>
          )}
        </div>
        <div className="clip-actions">
          <button
            type="button"
            className={`like-btn ${liked ? 'liked' : ''}`}
            onClick={onLike}
            disabled={likePending}
            aria-pressed={liked}
            title={loggedIn ? (liked ? 'Quitar me gusta' : 'Me gusta') : 'Inicia sesión para dar me gusta'}
          >
            <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {(clip.like_count || 0).toLocaleString('es-ES')}
            <span className="sr-only"> me gusta</span>
          </button>
          <span className="spacer" />
          {canDelete && (
            <button className="btn small ghost" onClick={onDelete}>
              Borrar
            </button>
          )}
          {canBan && (
            <button className="btn small ghost danger" onClick={onBan}>
              Vetar autor
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
