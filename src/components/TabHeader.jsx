import HelpButton from './HelpButton.jsx';

// Cabecera de cada pestaña: título, frase corta y botón de ayuda
export default function TabHeader({ title, subtitle, helpTitle, help }) {
  return (
    <div className="tab-header">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {help && <HelpButton title={helpTitle || `Cómo funciona: ${title}`}>{help}</HelpButton>}
    </div>
  );
}
