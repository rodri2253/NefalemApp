export function Chip({ active, onClick, children, className = '', title }) {
  return (
    <button type="button" title={title} className={`chip ${className} ${active ? 'active' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}
