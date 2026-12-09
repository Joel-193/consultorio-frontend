import { RotateCcwIcon, TriangleAlertIcon } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

/** Atrapa un error de render para que una pantalla rota no deje la aplicación en blanco. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error al mostrar la pantalla:', error, info.componentStack)
  }

  render() {
    return this.state.error ? <ErrorFallback /> : this.props.children
  }
}

/** Mensaje en español con un botón para recargar la página. */
export function ErrorFallback() {
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-muted text-destructive">
        <TriangleAlertIcon className="size-7" />
      </div>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Algo salió mal</h1>
        <p className="max-w-md text-muted-foreground">
          No se pudo mostrar esta pantalla. Sus datos no se han perdido; intente recargar la página.
        </p>
      </div>
      <Button onClick={() => window.location.reload()}>
        <RotateCcwIcon />
        Recargar
      </Button>
    </div>
  )
}
