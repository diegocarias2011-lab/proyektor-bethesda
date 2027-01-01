// local-despues.js — loaded after motor.js. The online version reads images and
// videos with fetch(), which browsers block for pages opened from disk, so here
// they are used by URL directly.
function localUrl(fname) {
  var m = String(fname).match(/imagenes=g&get=([^&]*)/);
  return m ? atob(decodeURIComponent(m[1])) : fname;
}
async function loadImage(fname) {
  vista.$data.fon = localUrl(fname);
  pageupdate();
}
async function loadvideo(fname) {
  return localUrl(fname);
}

// Cambia la Iluminación hasta "objetivo" (0.01 a 1) poco a poco, en "duracion" ms.
var animacionBrillo = null;
function brilloA(objetivo, duracion) {
  var slider = document.getElementById('opa').noUiSlider;
  var inicio = parseFloat(slider.get());
  var t0 = null;
  if (animacionBrillo) cancelAnimationFrame(animacionBrillo);

  function paso(ahora) {
    if (t0 === null) t0 = ahora;
    var avance = duracion > 0 ? Math.min((ahora - t0) / duracion, 1) : 1;
    var suave = avance * avance * (3 - 2 * avance);   // empieza y termina despacio
    slider.set(inicio + (objetivo - inicio) * suave);
    pageupdate();
    if (avance < 1) {
      animacionBrillo = requestAnimationFrame(paso);
    } else {
      animacionBrillo = null;
      config().update({ opa: [slider.get()] });   // recordarlo como al mover el control a mano
    }
  }
  animacionBrillo = requestAnimationFrame(paso);
}

// Botón "Borrar Texto y Subir el Brillo": borra el texto del visor y sube la
// Iluminación hasta el 100% poco a poco.
var DURACION_BRILLO = 3000;   // milisegundos que tarda en llegar al máximo

function borrarYAclarar() {
  cambiartexto('', '');
  brilloA(1, DURACION_BRILLO);
}

// Botón "Brillo automático": si está activado, cada vez que se proyecta un texto
// de la Biblia la Iluminación se pone en BRILLO_BIBLIA. Canciones y anuncios no
// lo cambian.
var BRILLO_BIBLIA = 0.35;        // 35%
var DURACION_BRILLO_AUTO = 800;  // milisegundos; 0 = de golpe

function brilloAutoActivo() {
  return localStorage.getItem('brilloAuto') === '1';
}

function pintarBotonBrilloAuto() {
  var b = document.getElementById('btnBrilloAuto');
  if (!b) return;
  // 'important' porque los colores del tema también usan !important
  if (brilloAutoActivo()) {
    b.style.setProperty('background-color', '#f9a825', 'important');
    b.style.setProperty('color', '#000', 'important');
  } else {
    b.style.removeProperty('background-color');
    b.style.removeProperty('color');
  }
}

function alternarBrilloAuto() {
  localStorage.setItem('brilloAuto', brilloAutoActivo() ? '0' : '1');
  pintarBotonBrilloAuto();
  toast({ type: 'info', title: brilloAutoActivo()
    ? 'Brillo automático activado: textos de la Biblia al ' + Math.round(BRILLO_BIBLIA * 100) + '%'
    : 'Brillo automático desactivado' });
}

// Los textos de la Biblia llegan a cambiartexto con la versión (ej. "RV1960")
// como tercer dato; las canciones y los anuncios no la mandan.
var cambiartextoOriginal = cambiartexto;
cambiartexto = function (texto, versiculo, version) {
  var r = cambiartextoOriginal.apply(this, arguments);
  if (brilloAutoActivo() && texto && version) brilloA(BRILLO_BIBLIA, DURACION_BRILLO_AUTO);
  if (texto && String(texto).replace(/<[^>]*>/g, '').trim()) carruselAvisarTexto();
  return r;
};

// ---- Volver a lo que estaba ----
// El carrusel es una capa encima del visor: lo que había debajo (versículo, canción,
// foto o video de fondo) sigue ahí. "Volver" quita la capa poco a poco.
function volverALoQueEstaba() {
  // Detiene el carrusel con un fundido lento; el visor queda como estaba debajo.
  // Proyektor no cambia de apartado: te quedas donde estás.
  var ui = carruselPanel();
  FUNDIDO_PROX = FUNDIDO_VOLVER;
  if (ui) ui.postMessage({ t: 'proyektor-texto' }, '*');
}

// Lo que hay en el visor debajo del carrusel, para mostrarlo en el botón.
function queHayDebajo() {
  try {
    if (!window.win || window.win.closed) return 'el visor está cerrado';
    var d = vista.$data, sin = function (t) { return String(t || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); };
    var t = sin(d.texto), v = sin(d.versi);
    if (t) return v || (t.length > 40 ? t.slice(0, 40) + '…' : t);
    if (d.videodisplay && d.videodisplay !== 'none') return 'video de fondo';
    return 'foto de fondo';
  } catch (e) { return ''; }
}
var DEBAJO_ENVIADO = null;
setInterval(function () {
  var ui = carruselPanel(); if (!ui) return;
  var q = queHayDebajo();
  if (q !== DEBAJO_ENVIADO) { DEBAJO_ENVIADO = q; ui.postMessage({ t: 'debajo', desc: q }, '*'); }
}, 1000);

// Apartado "Carrusel de Anuncios" (barra izquierda, debajo de Notas y Anuncios).
// El panel es carrusel.html dentro de un iframe. Las fotos se muestran en el MISMO
// visor de Proyektor: una capa (otro carrusel.html, en modo pantalla) encima del
// texto, que solo se ve mientras el carrusel está en marcha. Otra capa igual va en
// la vista previa de abajo. Aquí se pasan los mensajes entre el panel y las capas.
var CARR = { pantallas: [], media: null, estado: null };
// Versión de la capa del carrusel. El visor se reutiliza aunque recargues Proyektor, así que
// su capa podía quedarse con una versión vieja del carrusel: si no es esta, se recarga sola.
var CARR_VERSION = '2026-12-31';

function abrirCarrusel() {
  ocultador('carrusel');
  var f = document.getElementById('carruselframe');
  if (!f.getAttribute('src')) f.setAttribute('src', 'carrusel.html');
}

function carruselPanel() {
  var f = document.getElementById('carruselframe');
  return f && f.getAttribute('src') ? f.contentWindow : null;
}

function abrirVisorProyektor() {
  if (window.win && !window.win.closed) { try { window.win.focus(); } catch (e) {} return; }
  window.win = window.open("", "visor", "width=1280,height=720,scrollbars=no,menubar=no,toolbar=no,status=no");
  setTimeout(function () { visor(); }, 1200);
}

function carruselAvisarTexto() {
  var ui = carruselPanel();
  if (ui) ui.postMessage({ t: 'proyektor-texto' }, '*');
}

// Documentos donde va una capa: el visor y la vista previa.
function carruselDocs() {
  var docs = [];
  try { if (window.win && !window.win.closed && window.win.document.body) docs.push([window.win.document, 'pantalla']); } catch (e) {}
  try { var d = document.getElementById('doble').contentWindow.document; if (d.documentElement) docs.push([d, 'pantalla-previa']); } catch (e) {}
  return docs;
}

function carruselVisible() {
  var S = CARR.estado && CARR.estado.S;
  return !!(S && (S.mode !== 'empty' || S.black));
}

// La capa se pone en <html>, fuera de <body>, porque Proyektor reemplaza el <body>.
function carruselCapas(ms) {
  if (!carruselPanel()) return;
  carruselDocs().forEach(function (par) {
    var doc = par[0], c = doc.getElementById('carruselcapa');
    if (c && c.getAttribute('data-version') !== CARR_VERSION) {
      c.setAttribute('data-version', CARR_VERSION);
      c.src = PBASE + 'carrusel.html?v=' + CARR_VERSION + '#' + par[1];
      CARR.pantallas = [];                 // todas vuelven a recibir fotos y estado en su próximo aviso
    }
    if (!c) {
      c = doc.createElement('iframe');
      c.id = 'carruselcapa';
      c.setAttribute('allow', 'autoplay; fullscreen');
      c.setAttribute('data-version', CARR_VERSION);
      c.src = PBASE + 'carrusel.html?v=' + CARR_VERSION + '#' + par[1];
      c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;border:0;margin:0;z-index:2147483000;background:#000;display:none;opacity:0;';
      doc.documentElement.appendChild(c);
    }
    mostrarCapa(c, carruselVisible(), ms || FUNDIDO_NORMAL);
  });
}

// Fundidos: la capa del carrusel aparece y se va poco a poco, no de golpe.
var FUNDIDO_NORMAL = 600;    // al iniciar, al poner un versículo, al detener
var FUNDIDO_VOLVER = 1500;   // con "Volver a lo que estaba"
var FUNDIDO_PROX = FUNDIDO_NORMAL;
function mostrarCapa(c, ver, ms) {
  if (ver) {
    clearTimeout(c._fundido); c._saliendo = false;
    if (c.style.display === 'none') { c.style.transition = 'none'; c.style.opacity = '0'; c.style.display = 'block'; void c.offsetWidth; }
    if (c.style.opacity !== '1') { c.style.transition = 'opacity ' + ms + 'ms ease'; c.style.opacity = '1'; }
  } else if (c.style.display !== 'none' && !c._saliendo) {
    c._saliendo = true;
    c.style.transition = 'opacity ' + ms + 'ms ease'; c.style.opacity = '0';
    c._fundido = setTimeout(function () { c.style.display = 'none'; c._saliendo = false; }, ms);
  }
}
function carruselRepartir(d) {
  CARR.pantallas = CARR.pantallas.filter(function (w) { try { return !w.closed; } catch (x) { return false; } });
  CARR.pantallas.forEach(function (w) { try { w.postMessage(d, '*'); } catch (x) {} });
}
setInterval(function () { carruselCapas(); }, 1000);

window.addEventListener('message', function (e) {
  var d = e.data;
  if (!d || typeof d !== 'object') return;
  var ui = carruselPanel();
  if (d.t === 'pide-slide') {                        // la vista previa pide a la pantalla qué está mostrando
    carruselRepartir(d); return;
  }
  if (ui && e.source === ui) {                       // mensajes del panel
    if (d.t === 'abrir-visor') { abrirVisorProyektor(); return; }
    if (d.t === 'volver') { volverALoQueEstaba(); return; }
    if (d.t === 'listo') DEBAJO_ENVIADO = null;   // el panel se cargó: mandarle otra vez lo que hay debajo
    if (d.t === 'media') CARR.media = d;
    if (d.t === 'media') { carruselRepartir(d); return; }
    if (d.t === 'state') {
      var antes = carruselVisible();
      CARR.estado = d;
      if (!carruselVisible() && (antes || CARR.saliendo)) {
        // Se detiene: la última foto se desvanece y deja ver lo que había debajo.
        // Las capas reciben el nuevo estado cuando ya terminó el fundido.
        if (!CARR.saliendo) {
          var ms = FUNDIDO_PROX; FUNDIDO_PROX = FUNDIDO_NORMAL;
          carruselCapas(ms);
          CARR.saliendo = setTimeout(function () {
            CARR.saliendo = null;
            if (!carruselVisible()) carruselRepartir(CARR.estado);
          }, ms + 50);
        }
      } else {
        if (CARR.saliendo) { clearTimeout(CARR.saliendo); CARR.saliendo = null; }
        carruselCapas();
        carruselRepartir(d);
      }
    }
    return;
  }
  if (d.t === 'slide' || d.t === 'slidepos') {       // la pantalla cambió de foto: la vista previa la sigue
    if (ui) ui.postMessage(d, '*');
    CARR.pantallas.forEach(function (w) { if (w !== e.source) { try { w.postMessage(d, '*'); } catch (x) {} } });
    return;
  }
  if (d.t === 'hello' && d.pantalla) {                // una capa avisa que está lista
    if (CARR.pantallas.indexOf(e.source) < 0) {
      CARR.pantallas.push(e.source);
      if (CARR.media) e.source.postMessage(CARR.media, '*');
      if (CARR.estado) e.source.postMessage(CARR.estado, '*');
    }
    if (d.pantalla === 'visor' && ui) ui.postMessage({ t: 'hello' }, '*');
  }
});

// ---- Buscador de la Biblia: cuándo se busca ----
// Antes solo buscaba con más de 3 letras (no encontraba "paz", "luz", "fe").
// Ahora busca desde 2 letras, cuando dejas de escribir, y al momento con Enter.
var BUSQ = { t: null, ultima: '' };
function busquedaParte() { return $('#at').is(':checked') ? 'AT' : $('#nt').is(':checked') ? 'NT' : 'todo'; }
function busquedaYa(forzar) {
  clearTimeout(BUSQ.t);
  var v = $('#texto').val() || '';
  if (v.replace(/[^0-9A-Za-z\u00c0-\u024f]/g, '').length < 2) return;
  var clave = v.trim().replace(/\s+/g, ' ').toLowerCase() + '|' + busquedaParte();
  if (!forzar && clave === BUSQ.ultima) return;   // flechas, Shift...: no repetir la misma búsqueda
  BUSQ.ultima = clave;
  proceso(v.length);
}
buscar = function () {
  clearTimeout(BUSQ.t);
  BUSQ.t = setTimeout(function () { busquedaYa(false); }, 450);
};
$('#texto').on('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); busquedaYa(true); } });

// ---- Reloj, cronómetro y cuenta regresiva ----
// Comparten un solo interruptor: antes, si el reloj estaba en pantalla y tocabas
// "Cronómetro", solo se apagaba el reloj. Ahora cambia directamente al que tocaste.
var CONTADOR_ACTIVO = null;
(function () {
  if (typeof internet === 'undefined' || !internet.$methods) return;
  ['reloj', 'cronometro', 'cuentatras'].forEach(function (k) {
    var original = internet.$methods[k];
    if (typeof original !== 'function') return;
    internet.$methods[k] = function () {
      var self = this, args = arguments;
      var corriendo = supervar !== undefined && supervar !== '' && supervar !== null;
      if (corriendo && CONTADOR_ACTIVO && CONTADOR_ACTIVO !== k) {
        // apagar el que está corriendo y, cuando termine su último ciclo, prender el nuevo
        supervar = undefined;
        CONTADOR_ACTIVO = k;
        setTimeout(function () { original.apply(self, args); }, 700);
        return;
      }
      CONTADOR_ACTIVO = corriendo ? null : k;
      return original.apply(self, args);
    };
  });
})();

// ---- Tocar una foto o video de fondo detiene el carrusel ----
// Antes, con el carrusel en pantalla, tocar una foto (Cambiar Fondo, Favoritos o
// el panel ★ de imágenes favoritas) no se veía porque el carrusel quedaba encima.
// Ahora el carrusel se va con su fundido y queda la foto que tocaste.
(function () {
  var grupos = [];
  try { if (fondos && fondos.$methods) grupos.push(fondos.$methods); } catch (e) {}
  try { if (indice && indice.$methods) grupos.push(indice.$methods); } catch (e) {}
  grupos.forEach(function (m) {
    ['cambiarimg', 'cambiarvide', 'cambiarvideo', 'videoplay'].forEach(function (k) {
      var original = m[k];
      if (typeof original !== 'function' || original._paraCarrusel) return;
      m[k] = function () {
        try { carruselAvisarTexto(); } catch (e) {}
        return original.apply(this, arguments);
      };
      m[k]._paraCarrusel = true;
    });
  });
})();

// ---- Mini pantalla de abajo: espejo en vivo del visor ----
// Antes era una copia que solo se tomaba en ciertos momentos, y sus videos no corrían:
// se quedaba en negro o atrasada (fondos de video, fotos, reloj, al recargar Proyektor).
// Ahora revisa el visor varias veces por segundo, copia lo que cambió y hace correr los
// videos al mismo tiempo que en el proyector.
var ESPEJO = { ultimo: null, win: null };
function espejoVentana() {
  try { if (window.win && !window.win.closed && window.win.document && window.win.document.body) return window.win; } catch (e) {}
  try { if (ESPEJO.win && !ESPEJO.win.closed && ESPEJO.win.document.body) return ESPEJO.win; } catch (e) {}
  return null;
}
function espejoCopia(html) {
  html = html.replace('?autoplay=1"></iframe>', '/hqdefault.jpg"></img>');
  html = html.replace('<iframe style="height:100vh;width:100%" frameborder="0" allowfullscreen="1" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" title="YouTube video player" src="https://www.youtube.com/embed/', '<img style="height:100vh;width:70%" src="https://i.ytimg.com/vi/');
  return html.replace(/\sautoplay(="[^"]*")?/g, '');
}
function espejoIgualar(dst, src) {
  var a = dst.childNodes, b = src.childNodes;
  if (a.length !== b.length) { while (dst.firstChild) dst.removeChild(dst.firstChild); for (var k = 0; k < b.length; k++) dst.appendChild(dst.ownerDocument.importNode(b[k], true)); return; }
  for (var i = 0; i < b.length; i++) {
    var x = a[i], y = b[i];
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { dst.replaceChild(dst.ownerDocument.importNode(y, true), x); continue; }
    if (y.nodeType === 3 || y.nodeType === 8) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
    if (y.nodeType !== 1) continue;
    for (var j = x.attributes.length - 1; j >= 0; j--) { var n = x.attributes[j].name; if (!y.hasAttribute(n)) x.removeAttribute(n); }
    for (var j2 = 0; j2 < y.attributes.length; j2++) { var at = y.attributes[j2]; if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value); }
    espejoIgualar(x, y);
  }
}
function espejo() {
  var w = espejoVentana(); if (!w) return;
  try {
    var dd = document.getElementById('doble').contentWindow.document;
    if (!dd.body) return;
    // estilos del visor (la mini pantalla empieza sin ellos al recargar Proyektor)
    if (!dd.head.querySelector('link[href*="material.css"]') && w.document.head.querySelector('link[href*="material.css"]')) dd.head.innerHTML = w.document.head.innerHTML;
    // alto completo: sin esto la foto de fondo medía 0 de alto y no se veía (pasaba también en el original)
    if (!dd.getElementById('espejo-alto')) { var st = dd.createElement('style'); st.id = 'espejo-alto'; st.textContent = 'html,body{height:100%;margin:0;overflow:hidden;background:#000} #bod{height:100vh}'; dd.head.appendChild(st); }
    var co = espejoCopia(w.document.body.innerHTML);
    if (dd.body.getAttribute('data-espejo') !== '1') {
      dd.body.innerHTML = co; dd.body.setAttribute('data-espejo', '1'); ESPEJO.ultimo = co;
    } else if (co !== ESPEJO.ultimo) {
      // solo se cambia lo que cambió (la hora, un estilo...): así no se reinician los efectos
      // ni se cortan los videos de la mini pantalla
      var t = dd.createElement('template'); t.innerHTML = co;
      espejoIgualar(dd.body, t.content); ESPEJO.ultimo = co;
    }
    var vv = w.document.body.querySelectorAll('video'), mm = dd.body.querySelectorAll('video');
    for (var i = 0; i < mm.length && i < vv.length; i++) {
      var v = vv[i], m = mm[i];
      m.muted = true; m.playsInline = true;
      if (v.readyState > 0 && m.readyState > 0 && Math.abs((m.currentTime || 0) - (v.currentTime || 0)) > 0.7) { try { m.currentTime = v.currentTime; } catch (e) {} }
      if (!v.paused && m.paused) m.play().catch(function () {});
      if (v.paused && !m.paused) m.pause();
    }
  } catch (e) {}
}
pageupdate = function () { espejo(); latidoVisor(); };
// El visor avisa cada segundo que está abierto (con un pequeño código que vive en el propio
// visor, así sigue avisando aunque recargues Proyektor). Con eso la mini pantalla lo encuentra.
function latidoVisor() {
  try {
    var w = window.win; if (!w || w.closed || w.__latidoProyektor) return;
    w.__latidoProyektor = true;
    w.eval("setInterval(function(){try{opener&&opener.postMessage({t:'soy-visor'},'*')}catch(e){}},1000)");
  } catch (e) {}
}
setInterval(espejo, 300);
// Si recargaste Proyektor con el visor abierto, el carrusel del visor avisa dónde está:
// así la mini pantalla sigue mostrando el proyector (solo lo mira, no lo cambia).
window.addEventListener('message', function (e) {
  var d = e.data;
  if (d && d.t === 'hello' && d.pantalla === 'visor') { try { if (!espejoVentana()) ESPEJO.win = e.source.parent; } catch (x) {} }
  if (d && d.t === 'soy-visor') { try { if (!espejoVentana()) ESPEJO.win = e.source; } catch (x) {} }
});

// ---- Actualizaciones: aviso y botón "Actualizar" ----
// Al abrir Proyektor (con internet) se revisa si hay una versión nueva. Si la hay, sale
// un aviso arriba con el botón "Actualizar": baja solo lo que cambió, no toca la carpeta
// fondos (Favoritos) ni tus notas, y Proyektor se reinicia solo. Sin internet no pasa nada.
var ACT = { ocupado: false, cada: 3 * 60 * 60 * 1000 };
function actPedir(ruta, metodo) {
  return fetch(ruta, { method: metodo || 'GET', headers: { 'X-Proyektor': '1' }, cache: 'no-store' }).then(function (r) { return r.json(); });
}
function actInstancia() {
  return fetch('proyektor-ping?' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.headers.get('X-Proyektor-Instancia') || ''; }, function () { return null; });
}
function actTexto(t) { var d = document.createElement('span'); d.textContent = t == null ? '' : String(t); return d.innerHTML; }
function actBarra(html) {
  var b = document.getElementById('barra-actualizacion');
  if (!b) {
    b = document.createElement('div'); b.id = 'barra-actualizacion';
    b.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483600;background:#0d2654;color:#fff;border:1px solid #c9a24a;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:12px 16px;font:14px/1.4 "Segoe UI",Roboto,sans-serif;display:flex;align-items:center;gap:14px;width:max-content;max-width:min(900px,94vw);';
    document.body.appendChild(b);
  }
  b.innerHTML = html; b.style.display = 'flex';
  return b;
}
(function () {
  var st = document.createElement('style');
  st.textContent = '#barra-actualizacion button{border:0!important;border-radius:8px!important;padding:8px 16px!important;height:auto!important;line-height:1.3!important;font:600 14px "Segoe UI",Roboto,sans-serif!important;cursor:pointer!important;box-shadow:none!important;text-transform:none!important;white-space:nowrap}' +
    '#barra-actualizacion button.act-si{background:#c9a24a!important;color:#0d2654!important}#barra-actualizacion button.act-si:hover{background:#e0b85a!important}' +
    '#barra-actualizacion button.act-no{background:transparent!important;color:#fff!important;border:1px solid rgba(255,255,255,.45)!important}#barra-actualizacion button.act-no:hover{background:rgba(255,255,255,.1)!important}';
  document.head.appendChild(st);
})();
function actCerrar() { var b = document.getElementById('barra-actualizacion'); if (b) b.style.display = 'none'; }
var ACT_BOTON = 'border:0;border-radius:8px;padding:8px 16px;font:600 14px "Segoe UI",Roboto,sans-serif;cursor:pointer;';
function actMostrarHay(r) {
  var b = actBarra(
    '<span style="font-size:26px">🔔</span>' +
    '<div style="flex:1;min-width:0"><b style="color:#e6c97f">Hay una actualización de Proyektor</b>' +
    (r.notas ? '<div>' + actTexto(r.notas) + '</div>' : '') +
    '<div style="opacity:.75;font-size:12.5px">Tus fotos de Favoritos y tus notas no se tocan. Si estás proyectando, puedes actualizar después del servicio.</div></div>' +
    '<button id="actSi" class="act-si">Actualizar</button>' +
    '<button id="actNo" class="act-no">Después</button>');
  b.querySelector('#actSi').onclick = actAplicar;
  b.querySelector('#actNo').onclick = function () { try { sessionStorage.setItem('act-despues', r.version); } catch (e) {} actCerrar(); };
}
function actAplicar() {
  if (ACT.ocupado) return; ACT.ocupado = true;
  actBarra('<span style="font-size:24px">⏳</span><div><b>Actualizando Proyektor…</b><div style="opacity:.8;font-size:12.5px">Bajando solo lo que cambió. No cierres Proyektor.</div></div>');
  var antes = null;
  actInstancia().then(function (i) { antes = i; return actPedir('proyektor-actualizacion?accion=aplicar', 'POST'); }).then(function (r) {
    if (r.estado === 'al-dia') { actBarra('<span style="font-size:24px">✅</span><b>Proyektor ya está al día.</b>'); ACT.ocupado = false; setTimeout(actCerrar, 4000); return; }
    if (r.estado !== 'listo') throw new Error(r.detalle || 'No se pudo actualizar.');
    actBarra('<span style="font-size:24px">✅</span><div><b>¡Listo! Proyektor se actualizó.</b><div style="opacity:.8;font-size:12.5px">Reiniciando…</div></div>');
    return actPedir('proyektor-reiniciar', 'POST').catch(function () {}).then(function () {
      var inicio = Date.now();
      (function esperar() {
        actInstancia().then(function (i) {
          if ((i && i !== antes) || Date.now() - inicio > 30000) location.reload();
          else setTimeout(esperar, 700);
        });
      })();
    });
  }).catch(function (e) {
    ACT.ocupado = false;
    var b = actBarra('<span style="font-size:24px">⚠️</span><div style="flex:1"><b>No se pudo actualizar.</b><div>' + actTexto(e.message) + '</div><div style="opacity:.75;font-size:12.5px">Todo quedó como estaba. Puedes intentar de nuevo más tarde.</div></div>' +
      '<button id="actOtra" class="act-si">Intentar de nuevo</button><button id="actNo" class="act-no">Cerrar</button>');
    b.querySelector('#actOtra').onclick = actAplicar; b.querySelector('#actNo').onclick = actCerrar;
  });
}
function actRevisar() {
  if (ACT.ocupado || !/^https?:$/.test(location.protocol)) return;
  actPedir('proyektor-actualizacion').then(function (r) {
    if (r.estado === 'hay') {
      var despues = null; try { despues = sessionStorage.getItem('act-despues'); } catch (e) {}
      if (despues !== r.version) actMostrarHay(r);
    } else if (r.estado === 'llave-mala') {
      var ya = null; try { ya = sessionStorage.getItem('act-llave'); } catch (e) {}
      if (ya) return; try { sessionStorage.setItem('act-llave', '1'); } catch (e) {}
      var b = actBarra('<span style="font-size:24px">⚠️</span><div style="flex:1"><b>No se pudieron revisar las actualizaciones.</b><div>' + actTexto(r.detalle) + '</div><div style="opacity:.75;font-size:12.5px">Abre "Instalar Proyektor" y pega una llave nueva. Proyektor sigue funcionando normal.</div></div><button id="actNo" class="act-no">Cerrar</button>');
      b.querySelector('#actNo').onclick = actCerrar;
    }
    // sin internet, sin llave o al día: no se muestra nada
  }, function () {});
}
setTimeout(actRevisar, 6000);
setInterval(actRevisar, ACT.cada);
