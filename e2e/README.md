# Pruebas end-to-end

Tres recorridos en Chromium (Playwright): login por rol y menú, agendar una cita y registrar un pago.
La API se simula con `page.route`: no se llama a ningún backend ni se escribe en una base de datos.

## Ejecutar

1. Construir y servir el frontend: `bun run build` y `node node_modules/vite/bin/vite.js preview --port 4173 --strictPort`.
2. En otra terminal: `bun run e2e`.

Variables opcionales: `E2E_BASE` (por defecto `http://localhost:4173`) y `E2E_CHROMIUM` (ruta de un navegador basado en Chromium;
si no se indica, se usa Microsoft Edge instalado). El comando termina con código 1 si falla algún recorrido.
