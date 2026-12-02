# Nefalem App

Aplicación del gremio **Proyecto Nefalem** (Albion Online).

## Pestañas

- **Mercado**: consulta los precios de cualquier objeto en todas las ciudades. Filtros por nombre, categoría, tier, encantamiento, calidad, ciudades y servidor (Europa / Américas / Asia).

## Cómo arrancarla

Requisito: [Node.js](https://nodejs.org) 18 o superior.

La forma más fácil (Windows): doble clic en **`Iniciar Nefalem App.bat`**. Instala lo necesario la primera vez y abre la app en el navegador.

Desde PowerShell, usa `npm.cmd` en vez de `npm` (Windows bloquea `npm.ps1` por la política de ejecución):

```powershell
npm.cmd run dev
```

Se abre sola en http://localhost:5173

## Mantenimiento

- Tras un parche de Albion con objetos nuevos: `npm run update-items` (regenera `public/items.json`).
- Para publicarla: `npm run build` genera la carpeta `dist/`, que se puede subir a cualquier hosting estático (Netlify, Vercel, GitHub Pages…).
- Para añadir una pestaña: crea el componente en `src/tabs/` y regístralo en `TABS` dentro de `src/App.jsx`.

Los precios vienen del [Albion Online Data Project](https://www.albion-online-data.com), que se alimenta de jugadores con su cliente de datos; pueden tener horas de antigüedad.
