#!/usr/bin/env node
// Prepara una version nueva para las actualizaciones: escribe actualizacion.json con
// el numero de version, las notas y la huella (sha256) de cada archivo del programa.
// La computadora de la iglesia compara esas huellas y baja solo lo que cambio.
//
//   node herramientas/generar-version.js "Que cambio (se muestra en el aviso)"
//
// La carpeta "fondos" y fondos.js no se incluyen: son del usuario y nunca se actualizan.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const raiz = path.resolve(__dirname, '..');
const notas = process.argv.slice(2).join(' ').trim();
const FUERA = (r) => r === 'actualizacion.json' || r === 'fondos.js' || r === 'fondos' || r.startsWith('fondos/') || r.startsWith('.') || r.includes('/.');

const archivos = {};
(function recorrer(dir) {
  for (const n of fs.readdirSync(dir).sort()) {
    const completo = path.join(dir, n), rel = path.relative(raiz, completo).split(path.sep).join('/');
    if (FUERA(rel)) continue;
    const st = fs.statSync(completo);
    if (st.isDirectory()) recorrer(completo);
    else archivos[rel] = { sha: crypto.createHash('sha256').update(fs.readFileSync(completo)).digest('hex'), tam: st.size };
  }
})(raiz);

const destino = path.join(raiz, 'actualizacion.json');
let anterior = { numero: 0 };
try { anterior = JSON.parse(fs.readFileSync(destino, 'utf8')); } catch (e) {}
const cambiaron = Object.keys(archivos).filter(r => !anterior.archivos || !anterior.archivos[r] || anterior.archivos[r].sha !== archivos[r].sha);
const quitados = Object.keys(anterior.archivos || {}).filter(r => !archivos[r]);
if (anterior.archivos && !cambiaron.length && !quitados.length) { console.log('No hay cambios: la version sigue siendo ' + anterior.version); process.exit(0); }

const numero = (anterior.numero || 0) + 1;
const hoy = new Date();
const version = `${hoy.getFullYear()}.${String(hoy.getMonth() + 1).padStart(2, '0')}.${String(hoy.getDate()).padStart(2, '0')}-${numero}`;
const m = { numero, version, fecha: hoy.toISOString(), notas: notas || 'Mejoras y arreglos.', archivos };
fs.writeFileSync(destino, JSON.stringify(m, null, 1) + '\n');
console.log(`Version ${version} (numero ${numero}): ${cambiaron.length} archivo(s) cambiaron, ${quitados.length} quitado(s).`);
cambiaron.slice(0, 30).forEach(r => console.log('  + ' + r)); quitados.forEach(r => console.log('  - ' + r));
