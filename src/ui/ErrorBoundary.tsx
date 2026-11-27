import { Component, ReactNode } from 'react';

/** Recuperación ante errores: un fallo en una sección no derriba la aplicación ni borra datos. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('[Statistics Lab] Error en la sección:', error);
  }
  render() {
    if (this.state.error)
      return (
        <div className="card" role="alert">
          <h3>Esta sección encontró un problema</h3>
          <p className="muted">Tus datos y tu progreso están a salvo. Puedes volver a intentarlo o ir al inicio.</p>
          <pre className="mono faint" style={{ whiteSpace: 'pre-wrap' }}>{String(this.state.error.message)}</pre>
          <div className="row">
            <button className="btn primary" onClick={() => this.setState({ error: null })}>Reintentar</button>
            <a className="btn" href="#/">Ir al inicio</a>
          </div>
        </div>
      );
    return this.props.children;
  }
}
