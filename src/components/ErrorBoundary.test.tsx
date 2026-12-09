import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ErrorBoundary, ErrorFallback } from './ErrorBoundary'

describe('ErrorBoundary', () => {
  test('turns a render error into the fallback state', () => {
    const error = new Error('falla de render')

    expect(ErrorBoundary.getDerivedStateFromError(error)).toEqual({ error })
  })

  test('renders its children when nothing failed', () => {
    expect(renderToStaticMarkup(<ErrorBoundary><p>Pacientes</p></ErrorBoundary>)).toContain('Pacientes')
  })

  test('the fallback explains the problem in Spanish and offers a reload', () => {
    const html = renderToStaticMarkup(<ErrorFallback />)

    expect(html).toContain('Algo salió mal')
    expect(html).toContain('Recargar')
    expect(html).toContain('role="alert"')
  })
})
