import TabHeader from '../components/TabHeader.jsx';

const RULES = [
  {
    icon: '⚜️',
    title: 'Respeto ante todo',
    lines: [
      'Trata a todos los miembros con amabilidad.',
      'No se toleran insultos, discriminación, ni actitudes tóxicas.',
    ],
  },
  {
    icon: '🌿',
    title: 'Comunidad chill',
    lines: [
      'Aquí jugamos para divertirnos.',
      'No hay CTAs obligatorias ni horarios estrictos, pero se valora la participación y buena vibra.',
    ],
  },
  {
    icon: '🛡️',
    title: 'Comunicación',
    lines: [
      'Usa los canales correspondientes para cada tema.',
      'Evita el spam, el flood o conversaciones fuera de contexto.',
    ],
  },
  {
    icon: '💬',
    title: 'Voz y texto',
    lines: [
      'En canales de voz, respeta a los demás.',
      'Evita ruidos molestos, música sin permiso o interrupciones constantes.',
    ],
  },
  {
    icon: '⚖️',
    title: 'Disciplina y conflictos',
    lines: [
      'Si surge un problema, contacta a un Reclutador o Líder en privado.',
      'No generes discusiones públicas ni dramas.',
    ],
  },
  {
    icon: '💰',
    title: 'Comercio y loot',
    lines: [
      'Sé justo con el reparto de botines y recursos compartidos.',
      'Nada de estafas o conductas que perjudiquen a otros miembros.',
    ],
  },
  {
    icon: '🕊️',
    title: 'Representa al gremio con honor',
    lines: [
      'Ya sea en zonas rojas, negras o en la ciudad, recuerda que tu actitud refleja a todos los Miembros.',
    ],
  },
];

export default function RulesTab() {
  return (
    <section className="rules">
      <TabHeader
        title="🧾 Reglas del Gremio"
        subtitle="Un gremio se forja con respeto, compañerismo y lealtad. ⚔️"
      />

      <div className="rules-discord" role="note">
        <div className="rules-discord-badge">OBLIGATORIO</div>
        <h3>📢 El uso de Discord es obligatorio</h3>
        <p>
          <strong>Todos los miembros del gremio deben estar en el servidor de Discord del gremio y usarlo.</strong>
        </p>
        <p>
          Discord es nuestro canal oficial: allí se publican los avisos, se organizan las actividades y se gestiona toda
          la comunicación del gremio.
        </p>
      </div>

      <ol className="rules-list">
        {RULES.map((r, i) => (
          <li key={r.title} className="panel rule">
            <h3>
              <span aria-hidden="true">{r.icon}</span> {i + 1}. {r.title}
            </h3>
            {r.lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}
