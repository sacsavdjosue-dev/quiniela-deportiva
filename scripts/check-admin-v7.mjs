/** QuiniFut Admin V7: prueba sin dependencias ni conexión a Supabase.
 * Ejecutar desde cualquier carpeta: node scripts/check-admin-v7.mjs
 * Verifica integridad exacta de las partes, referencias HTML y sintaxis.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(repo,p),'utf8');
const paths = [
  'public/admin/partidos-v7.js',
  'public/admin/pagos-v7.js',
  'public/admin/resumen-v7.js'
];
const parts = paths.map(read);
const original = read('public/admin-operaciones-v5.js');
const html = read('public/index.html');

assert.equal(parts.join(''), original,
  'El código V7 no reconstruye el V5 original; no debe desplegarse.');
const tags = [
  '/admin/partidos-v7.js?v=7',
  '/admin/pagos-v7.js?v=7',
  '/admin/resumen-v7.js?v=7'
];
let lastIndex = -1;
for (const src of tags) {
  const hits = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)]
    .filter(m=>m[1]===src);
  assert.equal(hits.length,1,`Falta o está duplicado el módulo ${src}.`);
  const offset = html.indexOf(hits[0][0]);
  assert.ok(offset>lastIndex,`Los scripts V7 están fuera de orden: ${src}`);
  lastIndex = offset;
  assert.match(hits[0][0],/\bdefer\b/,`Debe utilizar defer: ${src}`);
}
assert.ok(!html.includes('src="/admin-operaciones-v5.js'), 'V5 continúa cargándose junto a V7.');
for (const legacy of [
  '/partidos-compactos-v2.js','/partidos-ancho-v3.js',
  '/pagos-automatizados-v3.js','/pagos-en-ficha-v4.js'
]) {
  assert.ok(!html.includes(`src="${legacy}`),`Duplicado activo: ${legacy}`);
}
assert.ok(html.includes('href="/pagos-automatizados-v3.css?v=3"'),
  'Se perdió la hoja de estilos utilizada por el panel de pagos.');
assert.ok(parts[0].includes('qf-match-table') && parts[0].includes('qf-editor-wide'),
  'Partidos/escudos incompletos.');
assert.ok(parts[1].includes('REGISTRAR ABONO VALIDADO') && parts[1].includes('qf-inline-editor'),
  'Automatización o formulario de pagos incompleto.');
assert.ok(parts[2].includes('qfAdminOverviewV5'),
  'Falta el resumen administrativo.');
for(const file of paths) {
  const check = spawnSync(process.execPath,['--check',path.join(repo,file)],{encoding:'utf8'});
  assert.equal(check.status,0,`Error de sintaxis en ${file}: ${check.stderr||check.stdout}`);
}
console.log('OK · Administración V7: contenido íntegro, orden correcto, sin duplicados y sintaxis válida.');
