// Textos de ayuda de cada pestaña (botón «Cómo funciona»)

function Legend() {
  return (
    <ul className="help-legend">
      <li>
        <i className="dot age-fresh" /> precio de hace menos de 6 h
      </li>
      <li>
        <i className="dot age-mid" /> de 6 a 24 h
      </li>
      <li>
        <i className="dot age-old" /> más antiguo
      </li>
    </ul>
  );
}

export function MarketHelp() {
  return (
    <>
      <p>Consulta el precio de cualquier objeto del juego en todas las ciudades a la vez.</p>
      <h4>Pasos</h4>
      <ol>
        <li>Escribe el nombre del objeto (en inglés o en español) o elige una categoría.</li>
        <li>Afina con el <b>tier</b> (T1–T8) y el <b>encantamiento</b> (.0–.4).</li>
        <li>
          En <b>Más filtros</b> puedes cambiar el servidor, la calidad, el idioma de los nombres y qué ciudades ver.
        </li>
      </ol>
      <h4>Cómo leer la tabla</h4>
      <ul>
        <li>
          En cada ciudad, el número <b>grande</b> es el anuncio de venta más barato (lo que pagas si compras ya) y el
          <i> pequeño</i> es la mejor orden de compra (lo que te pagan si vendes ya).
        </li>
        <li>
          <span className="pos">Verde</span>: la ciudad donde es más barato comprar. <span className="gold">Dorado</span>: donde
          mejor te lo compran.
        </li>
        <li>El punto de color indica lo reciente que es el precio:</li>
      </ul>
      <Legend />
      <p className="note">
        Los precios los suben jugadores con el cliente del Albion Online Data Project: si nadie ha pasado por un mercado
        hace poco, puede faltar el dato o estar desactualizado.
      </p>
    </>
  );
}

function ProductionCommon() {
  return (
    <>
      <h4>Cómo se calcula el beneficio</h4>
      <ul>
        <li>
          <b>Materiales</b>: cada ingrediente se compra en la ciudad donde está más barato (entre las que marques).
        </li>
        <li>
          <b>Retorno de recursos</b>: al fabricar te devuelven parte de los materiales. Base 18 % en ciudad, más el bonus de
          la ciudad especialista, +59 con foco y el bonus diario si lo eliges.
        </li>
        <li>
          <b>Tasa de estación</b>: la que cobra la estación (la ves en el juego, «por 100 de nutrición»). Cámbiala en Ajustes.
        </li>
        <li>
          <b>Venta</b>: se elige la ciudad donde más te queda tras impuestos (4 % con premium, 8 % sin premium, más 2,5 % al
          publicar la orden).
        </li>
      </ul>
      <h4>Cómo leer la tabla</h4>
      <ul>
        <li>
          <b>Coste / u</b>: lo que te cuesta cada unidad (materiales tras el retorno + tasa).
        </li>
        <li>
          <b>Venta / u</b>: el precio, la ciudad, lo que te queda neto y cuántas se venden al día allí.
        </li>
        <li>
          <b>Profit</b> en <span className="pos">verde</span> = ganas; en <span className="neg">rojo</span> = pierdes.
        </li>
        <li>
          <b>Pulsa una fila</b> para ver el desglose: cada ingrediente, dónde comprarlo y la lista de la compra para la
          cantidad que quieras producir.
        </li>
      </ul>
      <h4>Avisos</h4>
      <ul>
        <li>
          <span className="warn">⚠ produces más de lo que se vende</span>: en esa ciudad se vende menos de lo que quieres
          producir en una semana.
        </li>
        <li>
          <span className="warn">precio dudoso</span>: nadie lo ha comprado ahí en 7 días; esas filas van al final.
        </li>
        <li>
          <span className="warn">anuncio inflado</span>: el anuncio está muy por encima de lo que realmente se vende, así
          que se usa el precio medio.
        </li>
      </ul>
      <p className="note">
        En <b>Ajustes de cálculo</b> eliges servidor, premium, foco, bonus diario, tasa de estación, cómo compras y vendes y
        en qué ciudades. Todo se guarda en tu navegador.
      </p>
    </>
  );
}

export function RefiningHelp() {
  return (
    <>
      <p>Te dice qué refinado da más beneficio y dónde comprar, refinar y vender.</p>
      <h4>Pasos</h4>
      <ol>
        <li>Elige el recurso (tablas, lingotes, tela, cuero o bloques).</li>
        <li>Si quieres, filtra por tier y encantamiento.</li>
        <li>Revisa los ajustes (sobre todo foco y tasa de estación) y mira la tabla: arriba lo más rentable.</li>
      </ol>
      <p>
        Cada refinado necesita materia prima del mismo tier y el refinado del tier anterior. Refinando en la ciudad
        especialista (Fort Sterling tablas, Thetford lingotes, Lymhurst tela, Martlock cuero, Bridgewatch bloques) el
        retorno sube al 36,7 % (53,9 % con foco).
      </p>
      <ProductionCommon />
    </>
  );
}

export function CraftingHelp() {
  return (
    <>
      <p>Compara el beneficio de fabricar armas, armaduras, secundarias, bolsas, capas, pociones, comida, monturas y herramientas.</p>
      <h4>Pasos</h4>
      <ol>
        <li>Busca un objeto o elige categoría, tier y encantamiento.</li>
        <li>Revisa los ajustes y ordena por profit, margen o plata por foco.</li>
        <li>Pulsa una fila para ver los ingredientes y la lista de la compra.</li>
      </ol>
      <p>
        Cada objeto se fabrica por defecto en su ciudad especialista (+15 % de bonus); puedes forzar otra en «Producir en».
        Los <b>artefactos</b> y otros ingredientes especiales no se devuelven con el retorno. Se usan precios de calidad
        normal. Para no saturar la API se comparan como máximo 250 recetas a la vez: si te sale el aviso, filtra más.
      </p>
      <ProductionCommon />
    </>
  );
}

export function ClipsHelp() {
  return (
    <>
      <p>Un muro con las mejores jugadas del gremio. Cualquiera puede verlos; para subir hace falta iniciar sesión con Discord.</p>
      <h4>Cómo subir un clip</h4>
      <ol>
        <li>
          Sube tu vídeo a <b>YouTube</b>, saca un <b>clip de Twitch</b>, o súbelo a <b>Streamable</b> o <b>Medal</b>.
        </li>
        <li>Pulsa «Iniciar sesión con Discord» y acepta.</li>
        <li>Pulsa «＋ Subir un clip», pega el enlace, ponle un título y una categoría y publícalo.</li>
      </ol>
      <h4>Ver clips</h4>
      <ul>
        <li>Pulsa ▶ para reproducirlo aquí mismo (los de Medal se abren en su web).</li>
        <li>Filtra por categoría (PvP, ZvZ, Gank…), busca por título o autor, o marca «Sólo los míos».</li>
        <li>
          Pulsa <b>♡</b> para dar me gusta (y otra vez para quitarlo). Ordena por «Más gustados» para ver los mejores.
          Hace falta iniciar sesión; cada persona cuenta una vez por clip.
        </li>
      </ul>
      <h4>Normas</h4>
      <ul>
        <li>Máximo 10 clips al día por persona.</li>
        <li>Puedes borrar tus propios clips. Los administradores del gremio pueden borrar cualquiera y vetar a quien no respete las normas.</li>
        <li>Tu nombre y avatar salen de tu cuenta de Discord; la app no guarda tu correo ni tu contraseña.</li>
      </ul>
    </>
  );
}

export function FishingHelp() {
  return (
    <>
      <p>Todo lo que necesitas para sacar dinero a la pesca. La pestaña tiene cuatro partes (usa el menú para saltar):</p>
      <ol>
        <li>
          <b>Salsas</b>: coste y beneficio de las salsas .1 (15 trozos + 1 alga), .2 (45 + 3) y .3 (135 + 9), y cuánto vale
          cada trozo si lo conviertes en salsa.
        </li>
        <li>
          <b>Por ciudad</b>: precios de trozos, algas y salsas en cada ciudad, dónde comprarlas y venderlas, el beneficio de
          fabricarlas y venderlas sin viajar, y la mejor compra-reventa.
        </li>
        <li>
          <b>Peces</b>: para cada pez te dice si conviene <span className="pos">trocearlo</span> o{' '}
          <span className="gold">venderlo entero</span>, comparando su precio con lo que sacarías de sus trozos (vendiéndolos
          o haciendo la mejor salsa).
        </li>
        <li>
          <b>Platos</b>: beneficio de los platos de pescado y de toda la comida que usa salsa, en .0 a .3.
        </li>
      </ol>
      <h4>Trozos por pez</h4>
      <p>Comunes T1–T8: 1, 2, 3, 4, 6, 8, 10 y 14 · Raros T3/T5/T7: 10, 20 y 30 · Tiburón: 200.</p>
      <h4>Retorno al trocear y hacer salsas</h4>
      <p>
        No usan foco. Por defecto se cuenta el 15,25 % de una ciudad real; en islas y refugios es 0 %. Si en el juego ves
        otro valor, cámbialo en los ajustes.
      </p>
      <p className="note">
        Los avisos de «precio dudoso» y «anuncio inflado» funcionan igual que en Refinado y Crafteo: evitan que un anuncio
        absurdo que nadie compra te engañe.
      </p>
    </>
  );
}
