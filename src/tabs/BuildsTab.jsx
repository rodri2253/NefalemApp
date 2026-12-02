import { useState } from 'react';
import TabHeader from '../components/TabHeader.jsx';
import { Chip } from '../components/Chip.jsx';

const img = (name) => `${import.meta.env.BASE_URL}builds/${name}.webp`;

// Cada modo tiene sus roles; cada rol es un recorte de la imagen original
const MODES = [
  {
    id: 'gank',
    label: 'Gankeo',
    full: img('gank-completo'),
    credit: 'Imagen de Cuchillo007',
    roles: [
      { id: 'dps', label: 'DPS', image: img('gank-dps') },
      { id: 'healer', label: 'Healer', image: img('gank-healer') },
      { id: 'cc', label: 'CC', image: img('gank-cc') },
      { id: 'opcionales', label: 'Opcionales', image: img('gank-opcionales') },
      { id: 'monturas', label: 'Monturas', image: img('gank-monturas') },
    ],
  },
  {
    id: 'zvz',
    label: 'ZvZ',
    full: img('zvz-completo'),
    roles: [
      { id: 'clapper', label: 'Clapper', image: img('zvz-clapper') },
      { id: 'stopper', label: 'Stopper', image: img('zvz-stopper') },
      { id: 'support', label: 'Support', image: img('zvz-support') },
      { id: 'healer', label: 'Healer', image: img('zvz-healer') },
      { id: 'melee', label: 'Melee DPS', image: img('zvz-melee') },
      { id: 'ranged', label: 'Ranged DPS', image: img('zvz-ranged') },
    ],
  },
];

export default function BuildsTab() {
  const [modeId, setModeId] = useState(MODES[0].id);
  const [roleId, setRoleId] = useState(MODES[0].roles[0].id);

  const mode = MODES.find((m) => m.id === modeId);
  const role = mode.roles.find((r) => r.id === roleId) || mode.roles[0];

  const changeMode = (id) => {
    setModeId(id);
    setRoleId(MODES.find((m) => m.id === id).roles[0].id);
  };

  return (
    <section className="builds">
      <TabHeader title="Builds" subtitle="Equipos recomendados del gremio para cada tipo de contenido y rol." />

      <div className="panel builds-controls">
        <label className="field">
          <span>Contenido</span>
          <select value={modeId} onChange={(e) => changeMode(e.target.value)}>
            {MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <div className="field grow">
          <span>Rol</span>
          <div className="chips" role="tablist">
            {mode.roles.map((r) => (
              <Chip key={r.id} active={r.id === role.id} onClick={() => setRoleId(r.id)}>
                {r.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <div className="panel builds-view">
        <h3>
          {mode.label} · {role.label}
        </h3>
        <a href={role.image} target="_blank" rel="noopener noreferrer" title="Abrir en grande">
          <img src={role.image} alt={`Builds de ${mode.label}: ${role.label}`} className="builds-img" />
        </a>
        <div className="builds-foot muted">
          <span>{mode.credit || ""}</span>
          <a href={mode.full} target="_blank" rel="noopener noreferrer">
            Ver imagen completa de {mode.label}
          </a>
        </div>
      </div>
    </section>
  );
}
