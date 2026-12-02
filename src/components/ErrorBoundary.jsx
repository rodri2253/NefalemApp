import { Component } from 'react';

// Si una pestaña falla, muestra un aviso en vez de dejar la app en blanco
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Error en la pestaña:', error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <div className="panel error-box">
          <p>Algo ha fallado en esta pestaña: {String(this.state.error.message || this.state.error)}</p>
          <button
            className="btn"
            onClick={() => {
              Object.keys(localStorage)
                .filter((k) => k.startsWith('nefalem.') && k !== 'nefalem.tab')
                .forEach((k) => localStorage.removeItem(k));
              this.reset();
            }}
          >
            Restablecer ajustes y reintentar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
