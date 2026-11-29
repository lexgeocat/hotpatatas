import { Component } from 'react'

const ERROR_DE_CHUNK =
  /dynamically imported module|importing a module script failed|loading chunk|ChunkLoadError/i

/**
 * Evita la pantalla en blanco: si un componente falla (o un chunk lazy no carga
 * por falta de conexión / despliegue nuevo), muestra una salida clara.
 * `clave` permite reiniciarlo al cambiar de ruta.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[Foxpatata] Error de interfaz:', error, info?.componentStack)
  }

  componentDidUpdate(previas) {
    if (this.state.error && previas.clave !== this.props.clave) {
      this.setState({ error: null })
    }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    const esChunk = ERROR_DE_CHUNK.test(String(error?.message ?? error))

    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-2xl">
          ⚠️
        </span>
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            {esChunk ? 'No se pudo cargar esta pantalla' : 'Algo salió mal'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {esChunk
              ? 'Puede que no tengas conexión o que haya una versión nueva de la app.'
              : 'Tus registros guardados no se perdieron. Puedes reintentar o recargar la app.'}
          </p>
          <p className="mt-2 break-all text-xs text-red-600">
            {String(error?.message ?? error)}
          </p>
        </div>
        <div className="flex w-full max-w-xs flex-col gap-2">
          <button type="button" className="btn-primary" onClick={() => this.setState({ error: null })}>
            Reintentar
          </button>
          <button type="button" className="btn-secondary" onClick={() => window.location.reload()}>
            Recargar la app
          </button>
        </div>
      </div>
    )
  }
}
