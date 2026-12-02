# Nefalem App

Aplicación del gremio **Proyecto Nefalem** (Albion Online).

**Web:** https://rodri2253.github.io/NefalemApp/

## Pestañas

- **Mercado**: consulta los precios de cualquier objeto en todas las ciudades. Filtros por nombre, categoría, tier, encantamiento, calidad, ciudades y servidor (Europa / Américas / Asia).
- **Refinado**: beneficio de refinar tablas, lingotes, tela, cuero y bloques (T2–T8, .0–.4). Dice dónde comprar cada material, dónde refinar y dónde vender.
- **Crafteo**: lo mismo para armas, armaduras, secundarias, bolsas, capas, pociones, comida, monturas, herramientas y equipo de recolección (6.900+ recetas).

En Refinado y Crafteo, al pulsar una fila se ve el desglose: ingredientes, ciudad de compra de cada uno, cantidad tras el retorno, tasa de estación, ingreso neto y la lista de la compra para la cantidad que quieras producir.

### Cómo se calcula el profit

- **Retorno de recursos** = B / (100 + B), con B = 18 (ciudad) + 40 (especialidad de refinado) o 15 (especialidad de crafteo) + 59 (foco) + bonus diario (10/20).
- **Ingredientes que no se devuelven** (artefactos, animales, etc.): se toman de los datos oficiales del juego (`maxreturnamount="0"`).
- **Tasa de estación** = valor del objeto × 0,1125 × tasa por 100 de nutrición / 100.
- **Mercado**: orden de venta = 2,5 % + impuesto (4 % premium, 8 % sin premium); venta instantánea = sólo impuesto; orden de compra = +2,5 %.
- **Venta**: al precio actual, a la mejor orden de compra o al precio medio realmente vendido en los últimos 7 días. Se muestra cuántas unidades se venden al día en esa ciudad y se avisa si produces más de lo que se vende en una semana.
- Precios de calidad normal. Los precios más antiguos que el límite elegido se ignoran.

Especialidades de ciudad: Fort Sterling (tablas; martillos, lanzas, bastones sagrados, cascos de placas, túnicas de tela), Thetford (lingotes; mazas, bastones naturales y de fuego, chaquetas de cuero, capuchas de tela), Lymhurst (tela; espadas, arcos, bastones arcanos, capuchas y zapatos de cuero), Martlock (cuero; hachas, bastones, bastones de escarcha, botas de placas, secundarias), Bridgewatch (piedra; ballestas, dagas, bastones malditos, armaduras de placas, sandalias de tela), Caerleon (guanteletes, bastones cambiaformas, comida, herramientas y equipo de recolección), Brecilien (capas, bolsas, pociones).

## Cómo arrancarla en local

Requisito: [Node.js](https://nodejs.org) 18 o superior.

La forma más fácil (Windows): doble clic en **`Iniciar Nefalem App.bat`**. Instala lo necesario la primera vez y abre la app en el navegador.

Desde PowerShell, usa `npm.cmd` en vez de `npm` (Windows bloquea `npm.ps1` por la política de ejecución):

```powershell
npm.cmd run dev
```

## Mantenimiento

- Tras un parche de Albion con objetos o recetas nuevos: `npm run update-data` (regenera `public/items.json` y `public/recipes.json`).
- Pruebas del motor de cálculo: `npm test`.
- Cada `git push` a `main` publica la web automáticamente (GitHub Actions → GitHub Pages).
- Para añadir una pestaña: crea el componente en `src/tabs/` y regístralo en `TABS` dentro de `src/App.jsx`.

## Fuentes

- Precios e historial: [Albion Online Data Project](https://www.albion-online-data.com) (aportados por jugadores; pueden tener horas de antigüedad).
- Recetas, valores de objeto e ingredientes no retornables: [ao-data/ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps) (datos extraídos del juego).
- Bonus de ciudad y retorno: [Albion Free Market – City Bonuses](https://albionfreemarket.com/articles/view/albion-online-crafting-and-refining-city-bonuses) y [Resource Return Rate](https://albionfreemarket.com/articles/view/how-resource-return-rate-is-calculated-in-albion-online).
- Tasa de estación: [Albion Online Database – Crafting Calculator](https://www.albiondatabase.com/tools/crafting-calculator).
