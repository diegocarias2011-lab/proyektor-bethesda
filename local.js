// local.js — answers, inside the browser, the requests that the online version
// sends to its server (Bible text, songbooks, backgrounds...). The data comes
// from the files in biblias/, cancioneros/ and fondos/, listed in datos.js.
// Thanks to this file the page works opened straight from disk (file://) or
// from any plain static host, with no server code.

// Folder of index.html, with and without the protocol ("//host/dir/" or "///C:/dir/").
var PBASE = location.href.replace(/[?#].*$/, '').replace(/[^\/]*$/, '');
var PBASE_SP = PBASE.replace(/^[a-z]+:/, '');

(function () {
  var D = window.PROYEKTOR_DATA;
  // fondos.js (generado por "Abrir Proyektor.bat") tiene la lista al día; si no está, se usa la de datos.js.
  if (window.PROYEKTOR_FONDOS) D.fondos = window.PROYEKTOR_FONDOS;
  var bibleCache = {};    // version name -> Promise of rows [lib, cap, ver, text]
  var bibleWaiting = {};  // version name -> resolve function

  // Loads a .js file with a <script> tag: unlike fetch(), it also works from file://.
  function loadScript(src) {
    return new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { s.remove(); ok(); };
      s.onerror = function () { s.remove(); fail(new Error('No se pudo cargar ' + src)); };
      document.head.appendChild(s);
    });
  }

  // Called by each biblias/*.js file, with the text as "libro|capítulo|versículo|texto" lines.
  window.PROYEKTOR_BIBLIA = function (name, text) {
    var rows = text.split('\n').map(function (l) {
      var p = l.split('|');
      return [p[0], p[1], p[2], p.slice(3).join('|')];
    });
    if (bibleWaiting[name]) bibleWaiting[name](rows);
  };

  function avisar(msg) {
    console.error(msg);
    try { toast({ type: 'error', title: msg }); } catch (e) { alert(msg); }
  }

  function bible(name) {
    var info = D.biblias.filter(function (b) { return b.n === name; })[0] || D.biblias[0];
    if (!bibleCache[info.n]) {
      bibleCache[info.n] = new Promise(function (ok, fail) {
        bibleWaiting[info.n] = ok;
        loadScript('biblias/' + info.f + '.js').catch(function () {
          delete bibleCache[info.n];
          avisar('No se pudo cargar la Biblia "' + info.n + '". Revisa que la carpeta "biblias" esté junto a index.html (descomprime todo el ZIP antes de abrirlo).');
          fail();
        });
      });
    }
    return bibleCache[info.n];
  }

  function row(r) { return { cap: r[1], lib: r[0], tex: r[3], ver: r[2] }; }

  function params(data) {
    if (!data || typeof data !== 'string') return data || {};
    var o = {};
    data.split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) o[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' '));
    });
    return o;
  }

  // Dirección segura de un archivo de fondos/: los nombres pueden traer # ' & ( ) % ñ acentos...
  // (antes con "#" la dirección se cortaba y con "'" la foto de fondo no se veía).
  function rutaFondo(dir, nombre) {
    return 'fondos/' + [dir, nombre].map(function (s) {
      return encodeURIComponent(s).replace(/['()!*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); });
    }).join('/');
  }

  function fondo(dir) {
    dir = decodeURIComponent(dir).replace(/^(\.\.\/|\/)*fondos\/?/, '').replace(/\/$/, '');
    return (D.fondos[dir] || []).map(function (f) {
      return { i: PBASE_SP + rutaFondo(dir, f[0]), m: f[1], s: 0, tt: f[0] };
    });
  }

  function firstOf(type) {
    for (var d in D.fondos)
      for (var i = 0; i < D.fondos[d].length; i++)
        if (D.fondos[d][i][1] === type) return rutaFondo(d, D.fondos[d][i][0]);
    return '';
  }

  // Returns the answer for a request, or undefined to let jQuery send it normally.
  function route(url, data, opt) {
    url = String(url);
    if (url.indexOf(PBASE) === 0) url = url.slice(PBASE.length);
    url = url.replace(/^\.?\//, '');
    var q = url.indexOf('?') >= 0 ? url.slice(url.indexOf('?') + 1) : '';
    var path = url.split('?')[0];
    var p = params(q);
    var d = params(data);

    if (path.indexOf('cancioneros/') === 0)
      return loadScript(decodeURI(path).replace(/^cancioneros\//, 'cancioneros/')).then(function () { return ''; });
    if (path !== '' && path !== 'index.html') return undefined;

    if ('biblias' in p) return D.biblias.map(function (b) { return { n: b.n, t: b.t }; });
    if (p.data === 'can') return opt.dataType === 'json' ? D.cancioneros : JSON.stringify(D.cancioneros);
    if ('biblia' in p) {
      return bible(d.version).then(function (rows) {
        if (d.buscar !== undefined) return window.buscarEnBiblia(rows, d.buscar, String(d.para || '0')).map(row);
        return rows.filter(function (r) { return r[0] == d.libro && r[1] == d.capitulo; }).map(row);
      });
    }
    if ('imagenes' in p) {
      // Con el servidor local (http://localhost) la lista se vuelve a leer cada vez:
      // así aparece al momento una foto que se acaba de poner en fondos/.
      if (/^https?:/.test(location.protocol) && !opt._fondosFrescos) {
        return loadScript('fondos.js?' + Date.now()).then(function () {
          if (window.PROYEKTOR_FONDOS) D.fondos = window.PROYEKTOR_FONDOS;
        }, function () {}).then(function () { return route(url, data, { dataType: opt.dataType, _fondosFrescos: 1 }); });
      }
      if (p.imagenes === 'dirs') return Object.keys(D.fondos).map(function (n) { return { n: n }; });
      if (p.imagenes === 'i') return { i: firstOf('i') };
      if (p.imagenes === 'v') return { i: firstOf('v') };
      return fondo(p.l || '');
    }
    if ('ver' in p) return '<h5 class="center light">Proyektor</h5><p class="center">Versión estática local.</p>';
    if ('youtube' in p) return { items: [] };   // needs a YouTube API key on a server
    if ('letras' in p) return [];               // lyrics search needs a server
    // ?patro, ?cookie, ?db, ?archivotexto, ?data, ?update...: nothing to do here
    return '';
  }

  var realAjax = jQuery.ajax;
  jQuery.ajax = function (url, options) {
    if (typeof url === 'object') { options = url; url = options.url; }
    options = options || {};
    var answer = route(url || options.url, options.data, options);
    if (answer === undefined) return realAjax.apply(this, arguments);
    var dfd = jQuery.Deferred();
    Promise.resolve(answer).then(function (res) {
      if (options.success) options.success.call(options.context || options, res, 'success', {});
      dfd.resolve(res, 'success', {});
      if (options.complete) options.complete({}, 'success');
    }, function (err) {
      console.error(err);
      if (options.error) options.error({}, 'error', err);
      dfd.reject({}, 'error', err);
    });
    return dfd.promise();
  };
})();

// ---------------- Búsqueda en la Biblia ----------------
// - Sin importar acentos, ñ ni mayúsculas ("senor jesus" encuentra "Señor Jesús").
// - Palabras cortas (paz, luz, fe) también; las de 3 letras o menos, como palabra entera.
// - Cada palabra se busca al comienzo de una palabra: "amor" no encuentra "clamor".
// - Varias palabras: primero los versículos con la frase tal cual, después los que
//   tienen todas las palabras en cualquier orden.
// - Citas: "Juan 3:16", "jn 3 16", "1 juan 4:8", "salmo 23", "Génesis 1:1-3".
(function () {
  var PLIEGUE = {};
  // Minúsculas sin acentos, con el mismo largo que el texto original.
  function plegar(s) {
    s = String(s || '');
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), m = PLIEGUE[c];
      if (m === undefined) {
        m = c;
        try { var n = c.normalize('NFD').charAt(0).toLowerCase(); if (n.length === 1) m = n; } catch (e) { m = c.toLowerCase(); }
        if (m.length !== 1) m = c;
        PLIEGUE[c] = m;
      }
      o += m;
    }
    return o;
  }
  var LETRA = /[a-z0-9\u00c0-\u024f\u0370-\u03ff\u0400-\u04ff]/;
  function esLetra(c) { return !!c && LETRA.test(c); }
  function palabras(q) {
    return plegar(q).replace(/[^a-z0-9\u00c0-\u024f\u0370-\u03ff\u0400-\u04ff]+/g, ' ').trim().split(' ').filter(Boolean);
  }
  // El texto de la búsqueda llega convertido por tildes() de motor.js; se recupera tal cual.
  function textoOriginal(b) {
    return String(b || '').replace(/\((.)\|.\)/g, '$1').replace(/\\s/g, ' ');
  }

  // ----- citas -----
  var ALIAS = {
    gn:1, gen:1, ex:2, exo:2, lv:3, lev:3, nm:4, num:4, dt:5, deut:5, deu:5, jos:6, jue:7, jc:7, rt:8,
    '1s':9, '1sa':9, '1sam':9, '2s':10, '2sa':10, '2sam':10, '1r':11, '1re':11, '1rey':11, '2r':12, '2re':12, '2rey':12,
    '1cr':13, '1cro':13, '2cr':14, '2cro':14, esd:15, neh:16, est:17, job:18, sal:19, salmo:19, sl:19, ps:19,
    pr:20, pro:20, prov:20, ec:21, ecl:21, ecles:21, cnt:22, cant:22, cantar:22, cantardeloscantares:22, is:23, isa:23,
    jer:24, lm:25, lam:25, ez:26, eze:26, dn:27, dan:27, os:28, jl:29, am:30, abd:31, jon:32, mi:33, miq:33, nah:34,
    hab:35, sof:36, hag:37, zac:38, mal:39, mt:40, mat:40, mr:41, mc:41, mar:41, lc:42, luc:42, jn:43, jua:43,
    hch:44, hech:44, he:58, ro:45, rom:45, '1co':46, '1cor':46, '2co':47, '2cor':47, ga:48, gal:48, ef:49, efe:49,
    fil:50, flp:50, col:51, '1ts':52, '1tes':52, '2ts':53, '2tes':53, '1ti':54, '1tim':54, '2ti':55, '2tim':55,
    tit:56, flm:57, film:57, heb:58, stg:59, sant:59, stgo:59, '1p':60, '1pe':60, '1ped':60, '2p':61, '2pe':61, '2ped':61,
    '1jn':62, '1jua':62, '2jn':63, '2jua':63, '3jn':64, '3jua':64, jud:65, ap:66, apoc:66, apo:66, revelacion:66
  };
  var LIBROS = null;   // clave sin acentos ni espacios -> número de libro
  function libros() {
    if (LIBROS) return LIBROS;
    LIBROS = {};
    (window.libros || []).forEach(function (l) { LIBROS[plegar(String(l.ti).trim()).replace(/[\s.]/g, '')] = +l.i; });
    return LIBROS;
  }
  function libroDe(nombre) {
    var k = plegar(nombre).trim()
      .replace(/^(primera|primero|primer|1ra|1ro|1era|1er|1a|1o|i)\s*(de\s+)?(?=[a-z])/, '1')
      .replace(/^(segunda|segundo|2da|2do|2a|2o|ii)\s*(de\s+)?(?=[a-z])/, '2')
      .replace(/^(tercera|tercero|3ra|3ro|3era|3er|3a|3o|iii)\s*(de\s+)?(?=[a-z])/, '3')
      .replace(/\bsan\s+/, '').replace(/[\s.]/g, '');
    if (!k) return 0;
    var L = libros();
    if (L[k]) return L[k];
    if (ALIAS[k]) return ALIAS[k];
    if (k.length >= 3) {   // comienzo de un nombre, si es uno solo: "lame", "filip"
      var hay = Object.keys(L).filter(function (n) { return n.indexOf(k) === 0; });
      if (hay.length === 1) return L[hay[0]];
    }
    return 0;
  }
  function cita(q) {
    var m = plegar(q).replace(/\s+/g, ' ').trim().match(/^(.+?)\s*(\d{1,3})(?:\s*[:.,\s]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?)?$/);
    if (!m) return null;
    var lib = libroDe(m[1]);
    if (!lib) return null;
    var info = (window.libros || [])[lib - 1];
    var cap = +m[2];
    if (!cap || (info && cap > +info.n)) return null;
    var v1 = m[3] ? +m[3] : 0, v2 = m[4] ? +m[4] : v1;
    if (v2 < v1) { var t = v1; v1 = v2; v2 = t; }
    return { lib: lib, cap: cap, v1: v1, v2: v2 };
  }

  // ----- texto -----
  function preparar(rows) {
    if (rows._plegado) return;
    for (var i = 0; i < rows.length; i++)
      rows[i].f = ' ' + plegar(rows[i].slice(3).join('|').replace(/<[^>]*>/g, ' ')).replace(/[^a-z0-9\u00c0-\u024f\u0370-\u03ff\u0400-\u04ff]+/g, ' ') + ' ';
    rows._plegado = true;
  }

  // Palabras muy comunes: cuentan poco para decidir qué versículo es.
  var COMUNES = {};
  ('el la los las lo un una unos unas de del al a ante con contra en entre hacia hasta para por segun sin sobre tras ' +
   'y e o u ni que se me te le les nos os mi mis tu tus su sus es son era fue ser no si ya mas muy como pero ' +
   'yo el ella ellos ellas este esta esto estos estas ese esa eso aquel cual quien porque pues asi tambien todo toda todos todas')
    .split(' ').forEach(function (w) { COMUNES[w] = 1; });
  function raiz(w) { return w.length >= 6 ? w.slice(0, w.length - 2) : w; }   // fortalece ~ fortalecerá, amaba ~ amabais
  function palabraEn(f, w, flexible) {
    if (w.length <= 3) return f.indexOf(' ' + w + ' ') >= 0;
    return f.indexOf(' ' + (flexible ? raiz(w) : w)) >= 0;
  }

  // Busca como un buscador: primero la frase tal cual, después los versículos que
  // tienen todas las palabras, y después los que tienen la mayoría (los más
  // parecidos primero). Así encuentra el versículo aunque lo escribas un poco
  // distinto a como está en esta versión de la Biblia.
  window.buscarEnBiblia = function (rows, buscar, para) {
    var q = textoOriginal(buscar).trim();
    var parte = function (r) { var l = +r[0]; return !(para === '39' && l > 39) && !(para === '40' && l < 40); };
    var c = cita(q);
    if (c) {
      var res = rows.filter(function (r) { return +r[0] === c.lib && +r[1] === c.cap && (!c.v1 || (+r[2] >= c.v1 && +r[2] <= c.v2)); });
      if (res.length) return res;
    }
    var ws = palabras(q);
    if (!ws.length) return [];
    preparar(rows);
    var frase = ' ' + ws.join(' ') + ' ', inicioFrase = ' ' + ws.join(' ');
    var clave = ws.filter(function (w) { return !COMUNES[w]; });
    if (!clave.length) clave = ws;
    var g1 = [], g2 = [], parecidos = [];
    var ultima = ws[ws.length - 1];
    // Peso de cada palabra según qué tan rara es en la Biblia: "pastor" decide más que "señor".
    var peso = {}, pesoTotal = 0;
    clave.forEach(function (w) {
      var df = 0;
      for (var j = 0; j < rows.length; j++) if (palabraEn(rows[j].f, w, true)) df++;
      peso[w] = Math.log((rows.length + 1) / (df + 1)) + 0.5;
      pesoTotal += peso[w];
    });
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!parte(r)) continue;
      var f = r.f;
      if (f.indexOf(frase) >= 0) { g1.push(r); continue; }                                   // frase exacta
      if (ultima.length > 3 && f.indexOf(inicioFrase) >= 0) { g2.push(r); continue; }       // "amor" -> "amores"
      if (ws.length === 1) continue;
      // Parecidos: cuántas palabras importantes tiene (entera vale más que parecida),
      // cuántas comunes, y el tramo más largo de palabras seguidas como las escribiste.
      var kEnt = 0, kPar = 0, pk = 0;
      for (var k = 0; k < clave.length; k++) {
        var w = clave[k];
        if (f.indexOf(' ' + w + ' ') >= 0) { kEnt++; pk += peso[w]; }
        else if (w.length > 3 && palabraEn(f, w, true)) { kPar++; pk += 0.7 * peso[w]; }
      }
      if (!kEnt && !kPar) continue;
      var com = 0;
      if (clave !== ws) ws.forEach(function (w) { if (COMUNES[w] && f.indexOf(' ' + w + ' ') >= 0) com++; });
      var tramo = 1, tramoClave = false;
      // solo se prueban tramos más largos que el mejor encontrado
      for (var x = 0; x + tramo < ws.length; x++) {
        var y = x + tramo + 1;
        while (y <= ws.length && f.indexOf(' ' + ws.slice(x, y).join(' ') + ' ') >= 0) {
          tramo = y - x;
          tramoClave = ws.slice(x, y).some(function (w) { return !COMUNES[w]; });
          y++;
        }
      }
      var kTodas = kEnt + kPar;
      var todas = kTodas === clave.length && ws.every(function (w) { return palabraEn(f, w, false); });
      var entra = todas || (kTodas >= 2 && kTodas / clave.length >= 0.6) || pk / pesoTotal >= 0.5 || (tramo >= 3 && kTodas >= 1);
      if (!entra) continue;
      var puntos = pk + 0.2 * com + (tramo >= 2 ? 0.7 * tramo : 0) + (tramo >= 3 && tramoClave ? 3.5 : 0) + (todas ? 1.5 : 0);
      parecidos.push([puntos, i, r]);
    }
    parecidos.sort(function (x, y) { return y[0] - x[0] || x[1] - y[1]; });
    return g1.concat(g2, parecidos.slice(0, 120).map(function (x) { return x[2]; }));
  };

  // Marca en amarillo lo buscado (lo usa motor.js): la frase si está entera;
  // si no, las palabras importantes.
  window.resaltarBusqueda = function (texto, q) {
    texto = String(texto || '');
    if (cita(q)) return texto;
    var ws = palabras(q);
    if (!ws.length) return texto;
    var f = plegar(texto), marcas = [];
    function marcar(trozo, flexible) {
      var i = -1, buscarT = flexible ? raiz(trozo) : trozo;
      while ((i = f.indexOf(buscarT, i + 1)) >= 0) {
        if (esLetra(f.charAt(i - 1))) continue;
        var fin = i + buscarT.length;
        if (trozo.length <= 3 && esLetra(f.charAt(fin))) continue;
        while (fin < f.length && esLetra(f.charAt(fin))) fin++;
        marcas.push([i, fin]);
      }
    }
    // la frase: en el texto puede haber comas o signos entre las palabras
    var re = new RegExp('(^|[^a-z0-9\\u00c0-\\u024f])(' + ws.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('[^a-z0-9\\u00c0-\\u024f]+') + ')', 'g');
    var m;
    while ((m = re.exec(f))) {
      var ini = m.index + m[1].length, fin = ini + m[2].length;
      while (fin < f.length && esLetra(f.charAt(fin))) fin++;
      marcas.push([ini, fin]);
    }
    if (!marcas.length) {
      var clave = ws.filter(function (w) { return !COMUNES[w]; });
      (clave.length ? clave : ws).forEach(function (w) { marcar(w, clave.length > 0 && ws.length > 1); });
    }
    if (!marcas.length) return texto;
    marcas.sort(function (a, b) { return a[0] - b[0]; });
    var out = '', pos = 0;
    marcas.forEach(function (mk) {
      if (mk[0] < pos) return;
      out += texto.slice(pos, mk[0]) + "<span class='resaltador'>" + texto.slice(mk[0], mk[1]) + '</span>';
      pos = mk[1];
    });
    return out + texto.slice(pos);
  };
  window.citaBiblica = cita;
})();
