import { useEffect, useRef, useState } from 'react';

// Botón "¿Cómo funciona?" que abre una ventana con la explicación de la herramienta
export default function HelpButton({ title, children }) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <>
      <button type="button" className="help-btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="help-icon" aria-hidden="true">
          ?
        </span>
        Cómo funciona
      </button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <h3>{title}</h3>
              <button ref={closeRef} type="button" className="modal-close" onClick={() => setOpen(false)} aria-label="Cerrar">
                ✕
              </button>
            </div>
            <div className="modal-body">{children}</div>
            <div className="modal-foot">
              <button type="button" className="btn" onClick={() => setOpen(false)}>
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
