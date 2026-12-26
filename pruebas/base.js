// Prueba el esquema y las consultas reales de SF2 y SF3 en un PostgreSQL en memoria (PGlite).
const fs = require('fs'), path = require('path'), assert = require('assert');
const leer = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
const consulta = (flujo, nodo) => JSON.parse(leer('n8n', flujo)).nodes.find(n => n.name === nodo).parameters.query;

(async () => {
  const { PGlite } = await import('@electric-sql/pglite');
  const { btree_gist } = await import('@electric-sql/pglite/contrib/btree_gist');
  const db = new PGlite({ extensions: { btree_gist } });
  await db.exec(leer('sql', '01_esquema.sql'));
  await db.exec(leer('sql', '02_datos_de_ejemplo.sql'));

  const REGISTRAR = consulta('sf2_crear_evento_turno.json', 'Registrar Turno');
  const REPROGRAMAR = consulta('sf3_cancelar_reprogramar_turno.json', 'Reprogramar en Base (atómico)');
  const CANCELAR = consulta('sf3_cancelar_reprogramar_turno.json', 'Marcar Cancelado');
  const h = x => `2099-01-05T${x}:00-03:00`;
  const alta = async (desde, hasta) => (await db.query(REGISTRAR, [1, 'Ana, de prueba', '000', 'Control', 'Particular', false, h(desde), h(hasta), 'evento'])).rows[0].id;
  const mover = async (id, desde, hasta) => (await db.query(REPROGRAMAR, [id, h(desde), h(hasta)])).rows;
  const estado = async id => (await db.query('SELECT estado FROM turnos WHERE id = $1', [id])).rows[0].estado;
  const choca = p => assert.rejects(p, e => /turnos_sin_solape/.test(e.message));

  const casos = [];
  const caso = (n, f) => casos.push([n, f]);
  let a, b;
  caso('acepta dos turnos consecutivos', async () => { a = await alta('10:00', '10:20'); b = await alta('10:20', '10:40'); });
  caso('rechaza el mismo horario', () => choca(alta('10:00', '10:20')));
  caso('rechaza un horario que se pisa en parte', () => choca(alta('10:10', '10:30')));
  caso('reprogramar sobre otro turno falla y conserva el original', async () => { await choca(mover(a, '10:20', '10:40')); assert.equal(await estado(a), 'confirmado'); });
  caso('reprogramar a un horario que se pisa con el propio funciona', async () => {
    const [n] = await mover(b, '10:30', '10:50'); assert(n.id); assert.equal(await estado(b), 'reprogramado'); assert.equal(await estado(n.id), 'confirmado');
  });
  caso('reprogramar un turno ya reprogramado devuelve una fila con id nulo', async () => { const r = await mover(b, '12:00', '12:20'); assert.equal(r.length, 1); assert.equal(r[0].id, null); });
  caso('un turno cancelado libera el horario', async () => { await db.query(CANCELAR, [a]); assert(await alta('10:00', '10:20')); });

  let mal = 0;
  for (const [n, f] of casos) { try { await f(); console.log('✓', n); } catch (e) { mal++; console.log('✗', n, '→', e.message); } }
  console.log(casos.length - mal, 'de', casos.length);
  await db.close();
  process.exitCode = mal ? 1 : 0;
})();
