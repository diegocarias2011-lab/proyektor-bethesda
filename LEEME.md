# Proyektor – versión web estática

Copia de https://proyektor.labiblia.in/ que funciona sin internet, en tu computadora.

## Instalarla como aplicación (recomendado)

Se hace **una sola vez** en la computadora de la iglesia:

1. Descomprime el ZIP (clic derecho → "Extraer todo"). Si ya tenías Proyektor,
   descomprímelo **encima** de la carpeta anterior: tus fotos de `fondos/Favoritos` se quedan.
2. Doble clic en **`Instalar Proyektor.bat`**. Te pide la **llave de actualizaciones**
   (ver abajo) y crea el icono **"Proyektor Bethesda"** en el escritorio y en el menú Inicio.
3. Desde ahí abre Proyektor **siempre con ese icono**. Se abre en su propia ventana, como
   un programa, sin barra de direcciones y sin ventana negra. **Funciona sin internet.**

### Actualizaciones

Cuando hay una versión nueva, al abrir Proyektor (con internet) llega una notificación de
Windows y sale un aviso arriba en Proyektor: **"Hay una actualización — Actualizar"**.
Tocas **Actualizar** y listo:

- Baja **solo los archivos que cambiaron** y comprueba que llegaron completos.
- Guarda una copia de la versión anterior. Si algo falla (por ejemplo se va el internet),
  **todo queda como estaba**.
- **Nunca toca** la carpeta `fondos` (tus Favoritos), ni tus notas, historial, configuración
  o las fotos que subiste al carrusel.
- Proyektor se reinicia solo, ya actualizado.

Sin internet no pasa nada: Proyektor abre normal y revisa la próxima vez que haya internet.

### Cómo crear la llave de actualizaciones (una vez)

Las actualizaciones están en un espacio **privado** de GitHub
(`diegocarias2011-lab/proyektor-bethesda`). La llave deja que esta computadora las
descargue; **solo puede leer** ese espacio, no puede cambiar ni borrar nada.

1. Entra a **github.com** con tu cuenta.
2. Toca tu foto (arriba a la derecha) → **Settings**.
3. Abajo a la izquierda: **Developer settings** → **Personal access tokens** →
   **Fine-grained tokens** → **Generate new token**.
4. **Token name:** `Proyektor laptop iglesia`. **Expiration:** la más larga que te deje
   (o *No expiration* si aparece).
5. **Repository access:** *Only select repositories* → elige **proyektor-bethesda**.
6. **Permissions** → *Repository permissions* → **Contents: Read-only**.
7. **Generate token** y **copia** la llave (empieza con `github_pat_`). Pégala cuando
   `Instalar Proyektor.bat` te la pida.

Si la llave vence, Proyektor te avisa: crea otra igual y vuelve a abrir
`Instalar Proyektor.bat` para pegarla.

## Cómo abrirla (sin instalar)

1. **Descomprime todo el ZIP** (clic derecho → "Extraer todo").
2. Abre **`Abrir Proyektor.bat`** con doble clic. Se abre una ventana negra y luego
   Proyektor en el navegador, en la dirección **http://localhost:8780/**.
3. **No cierres la ventana negra** mientras uses Proyektor (puedes minimizarla).
   Cuando termines, ciérrala.

Así Proyektor funciona como "localhost" (un servidor en tu propia computadora, sin
internet): **si pones una foto o video en `fondos/Favoritos` con Proyektor abierto,
aparece sola en unos segundos** en el carrusel (avisa "Nueva en Favoritos") y en
Fondos → Favoritos. No hace falta reiniciar nada. Si la borras de la carpeta, también
desaparece.

Si abres otra vez el `.bat` con Proyektor ya funcionando, solo abre otra pestaña.
Si ya lo tienes abierto, también puedes escribir `localhost:8780` en el navegador.

La primera vez, Windows puede mostrar "Windows protegió su PC" porque el archivo viene
de internet: haz clic en **Más información → Ejecutar de todas formas**.

Si el servidor no puede iniciar, el `.bat` abre Proyektor sin servidor (desde el
disco). En ese caso, o si abres `index.html` directamente, las fotos nuevas de
Favoritos aparecen al volver a abrir el `.bat`. En Mac, `Abrir Proyektor (Mac).command`
funciona de esta otra forma.

**Ojo:** el navegador guarda las cosas por separado según cómo abras Proyektor. Lo
que guardaste abriéndolo desde el disco (fotos subidas al carrusel, cuáles favoritos
elegiste, tus ajustes y "Mi Cancionero") no aparece en `localhost:8780`, y al revés.
Usa siempre el `.bat` para que todo quede en un solo lugar.

Para usarla **en internet**, sube la carpeta completa a cualquier hosting de páginas
estáticas (GitHub Pages, Netlify, etc.). Antes de subirla, ejecuta el `.bat` una vez
para que la lista de fondos esté al día.

## Qué hay en cada carpeta

| Archivo / carpeta | Para qué sirve |
|---|---|
| `index.html` | La página principal (estructura y menús). |
| `css.css` | Los estilos de la página. |
| `assets/motor.js` | La lógica de la aplicación (Biblia, canciones, visor...). |
| `assets/` | Iconos, imágenes, la fuente de iconos y los estilos del visor. |
| `local.js` | Reemplaza al servidor: responde, dentro del navegador, a lo que antes se pedía al sitio original. |
| `carrusel.html` | El Carrusel de Anuncios (apartado de la barra izquierda, debajo de Notas y Anuncios). También se puede abrir solo. |
| `local-despues.js` | Ajustes para que las imágenes y videos carguen al abrir la página desde el disco. |
| `datos.js` | La lista de Biblias y cancioneros disponibles. |
| `fondos.js` | La lista de fondos; la crea `Abrir Proyektor.bat`, no hace falta editarla. |
| `herramientas/` | `servidor.ps1` (el servidor local que abre el `.bat`) y los scripts que crean la lista de `fondos/`. |
| `biblias/` | Las 19 versiones de la Biblia, en texto. |
| `cancioneros/` | Los 9 cancioneros (más de 2.700 canciones). |
| `fondos/` | Las imágenes y videos de fondo, una subcarpeta por categoría. |
| `css/font/` | Las fuentes de letra del visor. |

## Buscador de la Biblia

Escribe en "Buscar en la Biblia" y espera un momento, o presiona **Enter**:

- **Una frase o unas palabras**, como "todo lo puedo en Cristo que me fortalece". Primero
  salen los versículos con la frase exacta. Después salen los que tienen todas las
  palabras en otro orden. Al final salen los más parecidos, aunque la frase esté escrita
  un poco distinta en tu versión. Por ejemplo, "el señor es mi pastor" encuentra
  Salmos 23:1 ("Jehová es mi pastor").
- **Una cita**: "Juan 3:16", "jn 3 16", "1 juan 4:8", "salmo 23", "Génesis 1:1-3".
- **Palabras cortas** como "paz", "luz" o "fe" también funcionan.
- No importan los acentos, la ñ ni las mayúsculas: "senor jesus" encuentra "Señor Jesús".

## Cómo agregar cosas

**Una canción suelta:** en la sección Canciones, escoge "Mi Cancionero" y usa el botón **+**.
Se guarda en el navegador (no en los archivos).

**Canciones a un cancionero:** abre `cancioneros/<nombre>.js` y agrega una entrada como:

```js
{"id":"9999","ti":"Título","le":"Primera estrofa\n\nSegunda estrofa","tono":"G","estilo":"1"},
```

Cada `id` debe ser único dentro del cancionero.

**Un cancionero nuevo:** copia uno de `cancioneros/`, cámbiale el nombre y el contenido
(debe empezar con `var jscanciones=[`), y agrégalo a la lista `"cancioneros"` de `datos.js`:
`{"n": "Mi nuevo cancionero", "t": "js"}`.

**Fondos (imágenes y videos):** ponlos en `fondos/Favoritos` o en cualquier carpeta dentro
de `fondos/` (puedes crear carpetas nuevas; cada una aparece como un directorio). Luego
abre la página con `Abrir Proyektor.bat`. Si la página ya estaba abierta, vuelve a ejecutar
el `.bat`. Formatos: jpg, jpeg, png, gif, webp, bmp, mp4, webm, ogg, mov, m4v.

**Anuncios en carrusel:** en la barra izquierda, debajo de Notas y Anuncios, está el
**Carrusel de Anuncios**. Sube fotos o videos y toca **Iniciar**: se muestran en el mismo
visor de Proyektor (si está cerrado, se abre). Para volver a la Biblia o a las canciones,
solo proyecta un versículo o una canción: el carrusel se detiene solo. Las fotos que subas
se guardan en el navegador de esta computadora.

**↩ Volver a lo que estaba:** este botón del carrusel lo detiene y deja en pantalla lo
último que había antes (la foto de fondo, el video, el versículo o la canción), con un
fundido suave. Proyektor no te cambia de apartado. Debajo del botón dice qué va a quedar.

En el carrusel también aparecen **todas las fotos y videos de `fondos/Favoritos`**, en la
sección "Fotos de Favoritos". Toca las que quieras para ponerlas o quitarlas del carrusel
(o usa **Todas** / **Ninguna**); lo que elijas queda guardado. Si agregas fotos a Favoritos
con Proyektor abierto, aparecen solas (con el `.bat`). **↻ Actualizar** vuelve a leer la carpeta al momento.

**Cambiar el aspecto:** los colores y tamaños están en `css.css`; los textos y menús en
`index.html`; el comportamiento en `assets/motor.js`.

## Lo que no funciona en esta versión

- **Búsqueda de YouTube** e **importar letras de internet**: necesitan un servidor con
  claves de API, así que aquí devuelven resultados vacíos.
- **Botón "Descargar"**: enlaza a la versión portable del sitio original, que no está
  incluida.
- Solo trae las categorías de fondos de la versión portable (Biblias, Colores, Videos,
  Favoritos); el sitio en línea tiene más.

## Nota

El contenido (código, Biblias, cancioneros, imágenes) es de labiblia.in. Úsalo para tu
iglesia o para aprender; si lo publicas, no lo presentes como el sitio original.
