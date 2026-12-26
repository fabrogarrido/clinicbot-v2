// Mini intérprete del flujo completo: recorre las conexiones reales y ejecuta los Code, IF, Switch y Set reales.
// WhatsApp, Gmail, Postgres y SF2/SF3 se simulan; SF1 usa su código real.
const fs = require('fs'), assert = require('assert');
const { DateTime } = require('luxon');
const W = f => { const x = JSON.parse(fs.readFileSync(`${__dirname}/../n8n/${f}`)); return x.workflow || x; };
const fp = W('flujo_principal.json'), sf1 = W('sf1_consultar_disponibilidad.json');
const pre = n => n.split(' ·')[0], by = Object.fromEntries(fp.nodes.map(n => [n.name, n]));
const AHORA = DateTime.fromISO('2027-01-04T08:00:00', { zone: 'America/Argentina/Buenos_Aires' }); DateTime.now = () => AHORA;
const cubiertos = new Set();
const PROF = { id: 1, nombre: 'Dr. Prueba', obras_sociales: ['IOMA', 'OSDE'], valor_consulta: '40000.00', valor_consulta_urgencia: '55000.00', direccion: 'Calle 1', telefono_consultorio: '11 0000-0000', duracion_turno_min: 20 };
let db, turnos, busy, wamid = 0, fallar = {}, forzar = {};
const reset = () => { db = null; turnos = []; busy = []; fallar = {}; forzar = {}; };
const isJ = s => { try { JSON.parse(s); return true; } catch { return false; } };

function correr(msg, perfil = 'María Pérez') {
  const out = {}, enviados = [], ruta = [];
  const $ = n => { if (!out[n]) throw new Error('sin ejecutar: ' + n); const a = out[n]; return { first: () => a[0], all: () => a, item: a[0], itemMatching: i => a[i] }; };
  const ev = (s, $json) => {
    if (typeof s !== 'string' || !s.startsWith('=')) return s;
    s = s.slice(1);
    const f = e => new Function('$json', '$', 'DateTime', '$execution', 'return (' + e + '\n)')($json, $, DateTime, { id: '1' });
    const u = /^\{\{([\s\S]*)\}\}$/.exec(s);
    if (u && !u[1].includes('}}')) return f(u[1]);
    return s.replace(/\{\{([\s\S]*?)\}\}/g, (_, e) => f(e) ?? '');
  };
  const params = (n, $json) => {
    const q = n.parameters.options?.queryReplacement; if (!q) return [];
    if (/^=\{\{ \[/.test(q)) return ev(q, $json);
    // cadena separada por comas: n8n evalúa cada expresión y parte las que no son JSON
    return [...q.matchAll(/\{\{([\s\S]*?)\}\}/g)].flatMap(m => { const v = ev('={{' + m[1] + '}}', $json); const s = v instanceof Date ? v.toISOString() : typeof v === 'object' && v ? JSON.stringify(v) : String(v ?? ''); return isJ(s) ? [s] : s.split(',').map(x => x.trim()).filter(Boolean); });
  };
  const cond = (n, c, $json) => {
    const l = ev(c.leftValue, $json), r = ev(c.rightValue, $json), op = c.operator.operation;
    if (op === 'equals') return String(l) === String(r); if (op === 'notEquals') return String(l) !== String(r);
    if (op === 'true') return l === true || l === 'true'; if (op === 'exists') return l !== undefined && l !== null; throw new Error('op ' + op);
  };
  const eje = (n, items) => {
    const $json = items[0].json, p = pre(n.name), t = n.type.split('.').pop();
    const una = j => [[{ json: j }]];
    if (fallar[p]) { if (n.onError === 'continueErrorOutput') return [[], [{ json: { error: 'x' } }]]; if (n.onError === 'continueRegularOutput') return una({ error: 'x' }); throw new Error('falla simulada ' + p); }
    if (t === 'whatsAppTrigger') return [items];
    if (t === 'noOp') return [items];
    if (t === 'set') { const o = n.parameters.includeOtherFields ? { ...$json } : {}; for (const a of n.parameters.assignments.assignments) o[a.name] = p === '01b' && a.name === 'numeros_bot_permitidos' ? ['1'] : ev(a.value, $json); return una(o); }
    if (t === 'code') return [new Function('$json', '$', 'items', '$input', 'DateTime', n.parameters.jsCode)($json, $, items, { all: () => items, first: () => items[0] }, DateTime)];
    if (t === 'if') { const ok = n.parameters.conditions.conditions.every(c => cond(n, c, $json)); return ok ? [items, []] : [[], items]; }
    if (t === 'switch') { const v = n.parameters.rules.values, i = v.findIndex(r => r.conditions.conditions.every(c => cond(n, c, $json))); const o = Array(v.length + 1).fill().map(() => []); o[i < 0 ? v.length : i] = items; return o; }
    if (t === 'gmail') { enviados.push({ a: 'correo', texto: ev(n.parameters.message, $json) }); return una({}); }
    if (t === 'whatsApp') { const a = ev(n.parameters.recipientPhoneNumber, $json); const x = ev(n.parameters.textBody, $json); assert(x && !/undefined|null|\{\{/.test(x), 'texto malo en ' + n.name + ': ' + x); enviados.push({ a: a === 'T' ? 'paciente' : 'staff', texto: x, n: p }); return una({ messages: [{ id: 'w' + ++wamid }] }); }
    if (t === 'httpRequest') {
      const b = JSON.parse(ev(n.parameters.jsonBody, $json)); assert.equal(b.to, 'T'); validar(b); const id = 'w' + ++wamid;
      enviados.push({ a: 'paciente', id, b, n: p, texto: b.text?.body || b.interactive.body.text, ops: b.interactive ? (b.interactive.action.buttons?.map(x => x.reply) || b.interactive.action.sections[0].rows) : [] }); return una({ messages: [{ id }] });
    }
    if (t === 'executeWorkflow') {
      if (p === '55a' || p === '57a') { const g = x => ({ first: () => ({ json: x === 'Buscar Profesional' ? PROF : $json }) }); return [new Function('$json', '$', 'items', 'DateTime', sf1.nodes.find(x => x.name === 'Calcular Horarios Disponibles').parameters.jsCode)({}, g, busy.concat(turnos.filter(x => x.estado === 'confirmado').map(x => ({ json: { start: x.fecha_hora_inicio, end: x.fecha_hora_fin } }))), DateTime)]; }
      if (forzar[p]) { const r = forzar[p]; delete forzar[p]; return una(r($json)); }
      if (p === '26') { for (const k of ['profesional_id', 'paciente_nombre', 'motivo', 'obra_social', 'fecha_hora_inicio', 'fecha_hora_fin']) assert($json[k], 'SF2 sin ' + k); const x = { id: turnos.length + 1, estado: 'confirmado', ...$json }; turnos.push(x); return una({ resultado: 'ok', turno_id: x.id, fecha_hora_inicio: x.fecha_hora_inicio }); }
      const x = turnos.find(y => y.id === Number($json.turno_id) && y.estado === 'confirmado'); assert(x, 'SF3 sin turno');
      if ($json.accion === 'cancelar') { x.estado = 'cancelado'; return una({ resultado: 'ok' }); }
      x.estado = 'reprogramado'; const y = { ...x, id: turnos.length + 1, estado: 'confirmado', fecha_hora_inicio: $json.nueva_fecha_hora_inicio, fecha_hora_fin: $json.nueva_fecha_hora_fin }; assert(y.fecha_hora_inicio && y.fecha_hora_fin); turnos.push(y); return una({ resultado: 'ok', turno_id: y.id, fecha_hora_inicio: y.fecha_hora_inicio });
    }
    if (t === 'postgres') {
      const v = params(n, $json); if (v.length) { assert.equal(v[0], 'T'); const max = Math.max(...[...n.parameters.query.matchAll(/\$(\d)/g)].map(m => +m[1])); assert.equal(v.length, max, `parámetros de ${n.name}: ${v.length} de ${max}`); }
      const vacio = { etapa: null, datos_paciente: null, ultimo_mensaje_id: null, propuestas: [], turno_id_objetivo: null, accion_pendiente: null, turno_objetivo_fecha_hora: null };
      const J = x => JSON.parse(typeof x === 'string' ? x : JSON.stringify(x));
      if (p === '07') return una({ ...PROF }); if (p === '50') return una(db ? structuredClone(db) : {});
      if (p === '08') { const r = turnos.filter(x => x.estado === 'confirmado' && new Date(x.fecha_hora_inicio) > new Date()).map(x => ({ json: { id: x.id, profesional_id: 1, fecha_hora_inicio: x.fecha_hora_inicio } })); return [r.length ? r : [{ json: {} }]]; }
      if (p === '82') { db = { ...vacio, profesional_id: v[1], propuestas: J(v[2]), etapa: v[3], datos_paciente: J(v[4]), ultimo_mensaje_id: v[5] }; return una({ success: true }); }
      if (p === '54a2') { db = { ...vacio, profesional_id: v[1], datos_paciente: J(v[2]) }; return una({ profesional_id: v[1], datos_paciente: db.datos_paciente }); }
      if (p === '67') { db = { ...vacio, profesional_id: +v[4], turno_id_objetivo: v[1], accion_pendiente: v[2], turno_objetivo_fecha_hora: v[3] }; return una({ turno_id_objetivo: v[1], accion_pendiente: v[2], turno_objetivo_fecha_hora: v[3], profesional_id: +v[4] }); }
      if (p === '55e') { Object.assign(db, { propuestas: J(v[1]), etapa: 'esperando_dia', ultimo_mensaje_id: v[2] }); if (v[3] === 'true') db.datos_paciente.es_urgencia = false; else assert.equal(v[3], 'false'); return una({}); }
      if (p === '57e') { Object.assign(db, { propuestas: J(v[1]), ultimo_mensaje_id: v[2], etapa: v[3] }); return una({}); }
      if (p === '58e') { Object.assign(db, { propuestas: J(v[1]), etapa: 'esperando_confirmacion', ultimo_mensaje_id: v[2] }); return una({}); }
      if (p === '76') { db = { ...(db || vacio), propuestas: J(v[1]), etapa: 'esperando_turno', accion_pendiente: v[2], ultimo_mensaje_id: v[3] }; return una({}); }
      if (p === '59a') { if (db?.etapa !== 'esperando_confirmacion') return una({}); db.etapa = 'procesando'; return una(structuredClone(db)); }
      if (p === '57h') { if (db?.etapa === 'procesando') Object.assign(db, vacio); return una({}); }
      if (['29c', '30c', '35c', '41c', '36f', '42c', '59g', '71b'].includes(p)) { if (db) Object.assign(db, vacio); return una({}); }
      return una({});
    }
    throw new Error('tipo ' + t + ' en ' + n.name);
  };
  // orden v1: cada rama completa, de arriba hacia abajo
  const andar = (name, items) => {
    const n = by[name]; ruta.push(pre(name)); cubiertos.add(pre(name)); assert(ruta.length < 60, 'bucle');
    const r = eje(n, items); out[name] = r.find(x => x.length) || [];
    (fp.connections[name]?.main || []).forEach((o, i) => { if (r[i]?.length) [...o].sort((a, b) => by[a.node].position[1] - by[b.node].position[1] || by[a.node].position[0] - by[b.node].position[0]).forEach(x => andar(x.node, r[i])); });
  };
  andar(fp.nodes.find(n => n.type.endsWith('whatsAppTrigger')).name, [{ json: { metadata: { phone_number_id: '1' }, contacts: [{ wa_id: 'T', profile: { name: perfil } }], messages: [{ from: 'T', ...msg }] } }]);
  enviados.ruta = ruta; return enviados;
}
function validar(b) {
  const i = b.interactive; if (!i) { assert(b.text.body.length <= 4096); return; }
  assert(i.body.text.length <= 1024 && i.body.text.length > 0); assert(!/undefined|null|NaN|Invalid/.test(JSON.stringify(b)), JSON.stringify(b));
  const ids = i.type === 'button' ? i.action.buttons.map(x => { assert(x.reply.title.length <= 20 && x.reply.title, x.reply.title); return x.reply.id; })
    : (assert(i.action.button.length <= 20), i.action.sections.flatMap(s => { assert(s.title.length <= 24); return s.rows; }).map(r => { assert(r.title.length <= 24, r.title); assert(!r.title.endsWith('…'), 'cortado: ' + r.title); assert((r.description || '').length <= 72); return r.id; }));
  assert(ids.length && ids.length <= (i.type === 'button' ? 3 : 10)); assert.equal(new Set(ids).size, ids.length);
}
module.exports = { correr, reset, cubiertos, fp, pre, assert, DateTime, get db() { return db; }, get turnos() { return turnos; }, set busy(v) { busy = v; }, fallar: p => { fallar = p ? { [p]: 1 } : {}; }, forzar: (p, f) => { forzar[p] = f; } };
