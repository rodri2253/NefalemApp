# Nefalem App

Aplicación del gremio **Proyecto Nefalem** (Albion Online).

**Web:** https://rodri2253.github.io/NefalemApp/

## Pestañas

- **Mercado**: consulta los precios de cualquier objeto en todas las ciudades. Filtros por nombre, categoría, tier, encantamiento, calidad, ciudades y servidor (Europa / Américas / Asia).
- **Refinado**: beneficio de refinar tablas, lingotes, tela, cuero y bloques (T2–T8, .0–.4). Dice dónde comprar cada material, dónde refinar y dónde vender.
- **Crafteo**: lo mismo para armas, armaduras, secundarias, bolsas, capas, pociones, comida, monturas, herramientas y equipo de recolección (6.900+ recetas).

- **Pesca**: para los 41 peces (16 comunes, 24 raros y el tiburón) indica si conviene **trocearlos o venderlos enteros**, las tres salsas de pescado (.1 Básica = 15 trozos + 1 alga, .2 Elaborada = 45 + 3, .3 Especial = 135 + 9) con su coste y profit, y el beneficio de los platos de pescado y de toda la comida que usa salsa (.1/.2/.3).

- **Clips**: muro de clips del gremio (YouTube, Twitch, Streamable y Medal). Cualquiera los ve; para subir hay que iniciar sesión con Discord. Cada uno borra los suyos; los administradores borran cualquiera y pueden vetar. Límite de 10 clips al día por persona. Necesita Supabase (ver «Configurar los clips»).

- **Reglas**: las normas del gremio, con un aviso destacado de que el uso de Discord es obligatorio.
- **Builds**: builds recomendadas del gremio. Desplegable para elegir Gankeo o ZvZ y subpestañas por rol.

En Refinado, Crafteo y Pesca, al pulsar una fila se ve el desglose: ingredientes, ciudad de compra de cada uno, cantidad tras el retorno, tasa de estación, ingreso neto y la lista de la compra para la cantidad que quieras producir.

### Cómo se calcula el profit

- **Retorno de recursos** = B / (100 + B), con B = 18 (ciudad) + 40 (especialidad de refinado) o 15 (especialidad de crafteo) + 59 (foco) + bonus diario (10/20).
- **Ingredientes que no se devuelven** (artefactos, animales, etc.): se toman de los datos oficiales del juego (`maxreturnamount="0"`).
- **Tasa de estación** = valor del objeto × 0,1125 × tasa por 100 de nutrición / 100.
- **Mercado**: orden de venta = 2,5 % + impuesto (4 % premium, 8 % sin premium); venta instantánea = sólo impuesto; orden de compra = +2,5 %.
- **Venta**: al precio actual, a la mejor orden de compra o al precio medio realmente vendido en los últimos 7 días. Se muestra cuántas unidades se venden al día en esa ciudad y se avisa si produces más de lo que se vende en una semana.
- Precios de calidad normal. Los precios más antiguos que el límite elegido se ignoran.
- **Mejor sitio para vender**: se elige entre las ciudades donde el producto se ha vendido de verdad en los últimos 7 días. Si el anuncio más barato de una ciudad supera 1,5× el precio medio vendido allí, se considera **inflado** y se usa la media.
- **Pesca · comparativa por ciudad**: precios de trozos, algas y las 3 salsas en cada ciudad (anuncio, orden de compra, media vendida y volumen), coste y profit de fabricar cada salsa y venderla en la misma ciudad sin viajar, y la mejor compra-reventa entre ciudades.
- En los rankings, los productos sin ventas en los últimos 7 días van detrás de los que sí se venden y se marcan como «precio dudoso» (evita anuncios absurdos que nadie compra).
- **Pesca**: trozos por pez según el juego (comunes T1–T8: 1, 2, 3, 4, 6, 8, 10, 14; raros T3/T5/T7: 10, 20, 30; tiburón: 200). Trocear y hacer salsas no usan foco; su tasa de retorno es configurable (por defecto 15,25 % de ciudad real, 0 % en isla o refugio) porque las fuentes no coinciden. «Troceándolo» = trozos por pez × lo que más rinde un trozo (venderlo o hacer la mejor salsa) − tasa de estación, comparado con el neto de vender el pez entero.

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

## Configurar los clips (Supabase + Discord)

1. Crea un proyecto en [supabase.com](https://supabase.com) (gratis).
2. **SQL Editor → New query**: pega el contenido de `supabase/schema.sql` y pulsa **Run**.
3. En [Discord Developer Portal](https://discord.com/developers/applications) crea una aplicación → **OAuth2** → copia *Client ID* y *Client Secret* y añade como *Redirect* `https://<tu-proyecto>.supabase.co/auth/v1/callback`.
4. En Supabase → **Authentication → Sign In / Providers → Discord**: actívalo y pega el Client ID y el Client Secret.
5. En Supabase → **Authentication → URL Configuration**: *Site URL* `https://rodri2253.github.io/NefalemApp/` y en *Redirect URLs* añade también `http://localhost:5173/`.
6. Copia *Project URL* y la clave *anon public* (Project Settings → API) en `src/config.js`. Son públicas por diseño; **nunca** pongas la clave `service_role` ni el secreto de Discord.
7. Inicia sesión una vez en la app y hazte administrador con el SQL del final de `supabase/schema.sql`.

## Fuentes

- Precios e historial: [Albion Online Data Project](https://www.albion-online-data.com) (aportados por jugadores; pueden tener horas de antigüedad).
- Recetas, valores de objeto e ingredientes no retornables: [ao-data/ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps) (datos extraídos del juego).
- Bonus de ciudad y retorno: [Albion Free Market – City Bonuses](https://albionfreemarket.com/articles/view/albion-online-crafting-and-refining-city-bonuses) y [Resource Return Rate](https://albionfreemarket.com/articles/view/how-resource-return-rate-is-calculated-in-albion-online).
- Tasa de estación: [Albion Online Database – Crafting Calculator](https://www.albiondatabase.com/tools/crafting-calculator).
