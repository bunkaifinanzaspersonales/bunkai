// Bunkai · cálculos y datos. No toca la pantalla: así se puede probar por separado.
// Los importes son siempre céntimos enteros. Las fechas son textos 'aaaa-mm-dd' en hora local.
(function (root) {
  'use strict';
  const VERSION = 2;
  let n = 0;
  const id = () => Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 7);
  const p2 = (x) => String(x).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const hoy = () => iso(new Date());
  const addDays = (s, k) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + k)); };
  const addMonths = (ym, k) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + k, 1); return d.getFullYear() + '-' + p2(d.getMonth() + 1); };

  function euros(c, signo) {
    const a = Math.abs(c), e = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (c < 0 ? '−' : signo && c > 0 ? '+' : '') + e + ',' + p2(a % 100) + ' €';
  }
  // '1.234,56' -> 123456. Devuelve null si no se entiende. Nunca usa decimales de coma flotante.
  function centimos(t) {
    t = String(t).trim().replace(/[€\s]/g, '').replace('−', '-');
    const neg = t[0] === '-'; if (neg) t = t.slice(1);
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const m = /^(\d{0,9})(?:\.(\d{0,2}))?$/.exec(t);
    if (!m || (!m[1] && !m[2])) return null;
    const c = Number(m[1] || 0) * 100 + Number((m[2] || '').padEnd(2, '0'));
    return neg ? -c : c;
  }

  // ---- Datos iniciales ----
  const G = [
    ['Alquiler', 'corriente', 'casa', '#7FA7D9', 'Mensualidad,Reserva,Fianza'],
    ['Consumos', 'corriente', 'rayo', '#D9B56C', 'Todo junto,Luz,Agua,Internet'],
    ['Alimentación', 'corriente', 'cesta', '#7BBF9E', 'Supermercado,Tienda asiática,Cafetería y facultad,Otras tiendas'],
    ['Transporte', 'corriente', 'tren', '#6FB3C4', 'Abono y metro,Tren,Autobús,Taxi'],
    ['Hogar', 'corriente', 'sofa', '#A8926F', 'Cocina,Dormitorio,Orden y ropa,Llaves,Decoración y varios'],
    ['Farmacia', 'corriente', 'cruz', '#D07A78', 'Medicinas'],
    ['Otros', 'corriente', 'papel', '#A9B4C4', 'Trámites'],
    ['Comida fuera', 'extra', 'cubiertos', '#E39A86', 'Restaurante,Cafetería y dulces,A domicilio,Copas'],
    ['Ropa', 'extra', 'percha', '#B49CDA', 'Prendas,Ropa interior y calcetines,Calzado'],
    ['Suscripciones', 'extra', 'nota', '#7FA7D9', 'Música,IA'],
    ['Gimnasio', 'extra', 'pesa', '#7BBF9E', 'Cuota,Suplementos'],
    ['Cosmética', 'extra', 'gota', '#D795B4', 'Pelo,Piel,Maquillaje y uñas'],
    ['Ocio', 'extra', 'entrada', '#D9B56C', 'Cine y teatro,Conciertos,Actividades,Fiesta,Lotería'],
    ['Libros', 'extra', 'libro', '#A8926F', 'Libro nuevo,Segunda mano,Manga'],
    ['Papelería', 'extra', 'lapiz', '#6FB3C4', 'Material,Papel de regalo'],
    ['Regalos', 'extra', 'regalo', '#D07A78', 'Navidad,Cumpleaños,Detalles']];
  const I = [
    ['Paga', 'corriente', 'billete', '#7BBF9E', 'Mensual'],
    ['Ayuda puntual', 'extra', 'mano', '#6FB3C4', 'Dinero extra,Viajes'],
    ['Regalo', 'extra', 'regalo', '#D795B4', 'Cumpleaños,Santo,Navidad'],
    ['Reembolso', 'extra', 'vuelta', '#7FA7D9', 'Compras compartidas'],
    ['Intereses', 'extra', 'grafica', '#D9B56C', 'Remuneración cuenta'],
    ['Otros ingresos', 'extra', 'papel', '#A9B4C4', '']];
  // Colores que van tomando las cuentas nuevas
  const COLC = ['#D07A78', '#6A9FD0', '#DDA066', '#A9B4C4', '#7BBF9E', '#B49CDA'];
  function inicial() {
    const cat = (kind) => ([name, block, icon, color, subs]) => ({ id: id(), kind, name, block, icon, color, shift: name === 'Paga' ? 1 : 0, archived: false,
      subs: subs ? subs.split(',').map((s) => ({ id: id(), name: s, block: null, archived: false })) : [] });
    return { v: VERSION, settings: { theme: 'oscuro', lastBackup: null, defaultAccount: null }, accounts: [],
      cats: G.map(cat('gasto')).concat(I.map(cat('ingreso'))), contacts: [], movs: [], recs: [] };
  }
  // Pone al día datos guardados con una versión anterior, sin perder nada
  function migrar(d) {
    if (d.v < 2) { d.recs = d.recs || []; for (const c of d.cats) if (c.shift === undefined) c.shift = c.kind === 'ingreso' && c.name === 'Paga' ? 1 : 0; d.v = 2; }
    return d;
  }

  // ---- Movimientos ----
  // tipo: gasto | ingreso | transferencia. estado: previsto | retenido | realizado | cancelado.
  // adv = {contact, amount}: parte que me deben. refundOf: esta entrada es la devolución de ese adelanto.
  const vivo = (m) => m.status !== 'cancelado';
  const mio = (m) => m.amount - (m.adv ? m.adv.amount : 0);
  const gasto = (m) => (m.type === 'gasto' && vivo(m) ? mio(m) : 0);
  const ingreso = (m) => (m.type === 'ingreso' && !m.refundOf && vivo(m) ? m.amount : 0);
  // Efecto de un movimiento en una cuenta, con signo
  function efecto(m, acc) {
    if (m.type === 'transferencia') return (m.accTo === acc ? m.amount : 0) - (m.acc === acc ? m.amount : 0);
    return m.acc === acc ? (m.type === 'gasto' ? -m.amount : m.amount) : 0;
  }
  // ¿Mueve el saldo real, o ya estaba dentro del saldo que se indicó? El mismo día decide el orden en que se hizo.
  const cuenta = (m, a, t) => m.status === 'realizado' && !!m.ef && m.ef <= t && (m.ef > a.balanceDate || (m.ef === a.balanceDate && (m.realizedAt || 0) > a.setAt));
  const finMes = (t) => { const [y, m] = t.split('-').map(Number); return iso(new Date(y, m, 0)); };
  // El previsto llega hasta el último día del mes en curso
  function saldos(st, a, t) {
    t = t || hoy();
    const fin = finMes(t); let real = a.balance, retenido = 0, pend = 0;
    for (const m of st.movs) {
      const e = efecto(m, a.id); if (!e) continue;
      if (m.status === 'realizado') { if (a.balance !== null && cuenta(m, a, t)) real += e; }
      else if (vivo(m)) { if (m.status === 'retenido' || (m.ef || m.op) <= fin) pend += e; if (m.status === 'retenido' && e < 0) retenido -= e; }
    }
    if (a.balance === null) return { real: null, retenido, disponible: null, previsto: null };
    return { real, retenido, disponible: real - retenido, previsto: real + pend };
  }
  function totales(st, t) {
    const r = { real: 0, retenido: 0, disponible: 0, previsto: 0, faltan: 0 };
    for (const a of st.accounts) { if (a.archived) continue; const s = saldos(st, a, t); r.retenido += s.retenido;
      if (s.real === null) { r.faltan++; continue; } r.real += s.real; r.disponible += s.disponible; r.previsto += s.previsto; }
    return r;
  }
  function evolucion(st, a, t) {
    t = t || hoy(); if (a.balance === null) return [];
    let d = a.balanceDate; const lim = addDays(t, -90); const out = [];
    const ms = st.movs.filter((m) => efecto(m, a.id) && cuenta(m, a, t));
    let guard = 0;
    while (d <= t && guard++ < 4000) { if (d >= lim) { const x = d; out.push([d, a.balance + ms.reduce((s, m) => s + (m.ef <= x ? efecto(m, a.id) : 0), 0)]); } d = addDays(d, 1); }
    return out;
  }
  // Un movimiento previsto o retenido cuya fecha efectiva ya ha llegado
  const vencido = (m, t) => (m.status === 'previsto' || m.status === 'retenido') && !!m.ef && m.ef <= (t || hoy());
  const debe = (st, m) => (m.adv && vivo(m) ? m.adv.amount - st.movs.reduce((s, r) => s + (r.refundOf === m.id && vivo(r) ? r.amount : 0), 0) : 0);
  function realizar(m, ef, amount) { if (m.status !== 'realizado') m.realizedAt = Date.now(); m.status = 'realizado'; m.ef = ef || m.ef || hoy(); if (amount) m.amount = amount; return m; }

  function bloque(st, catId, subId) {
    const c = st.cats.find((x) => x.id === catId); if (!c) return 'corriente';
    const s = c.subs.find((x) => x.id === subId); return (s && s.block) || c.block;
  }
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function filtrar(st, f) {
    const name = (l, i) => { const x = l.find((y) => y.id === i); return x ? x.name : ''; };
    const q = norm(f.q).split(/\s+/).filter(Boolean);
    return st.movs.filter((m) => {
      if (f.month && m.month !== (f.month === 'sin' ? null : f.month)) return false;
      if (f.from && m.op < f.from) return false;
      if (f.to && m.op > f.to) return false;
      if (f.type && m.type !== f.type) return false;
      if (f.cat && m.cat !== f.cat) return false;
      if (f.sub && m.sub !== f.sub) return false;
      if (f.contact && m.contact !== f.contact) return false;
      if (f.acc && m.acc !== f.acc && m.accTo !== f.acc) return false;
      if (f.block && m.block !== f.block) return false;
      if (f.adv && !m.adv) return false;
      if (f.ven && !vencido(m)) return false;
      if (f.status && m.status !== f.status) return false;
      if (q.length) {
        const c = st.cats.find((x) => x.id === m.cat);
        const h = norm([m.desc, name(st.contacts, m.contact), c && c.name, c && name(c.subs, m.sub), name(st.accounts, m.acc), name(st.accounts, m.accTo), euros(m.amount), m.refundOf ? 'devolucion' : ''].join(' '));
        if (!q.every((w) => h.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => (a.op < b.op ? 1 : a.op > b.op ? -1 : b.created - a.created));
  }
  const suma = (l, fn) => l.reduce((s, m) => s + fn(m), 0);

  // ---- Copia de seguridad ----
  const copia = (st) => JSON.stringify({ app: 'bunkai', formato: VERSION, fecha: new Date().toISOString(), datos: st });
  function leerCopia(txt) {
    let j; try { j = JSON.parse(txt); } catch (e) { throw new Error('Este archivo no es una copia de Bunkai, o está dañado.'); }
    if (!j || j.app !== 'bunkai' || !j.datos) throw new Error('Este archivo no es una copia de Bunkai.');
    if (j.formato > VERSION) throw new Error('La copia es de una versión más nueva de Bunkai. Actualiza la app y vuelve a intentarlo.');
    return { fecha: j.fecha, datos: validar(migrar(j.datos)) };
  }
  function validar(d) {
    const mal = (t) => { throw new Error('La copia está incompleta: ' + t + '. No se ha cambiado nada.'); };
    for (const k of ['accounts', 'cats', 'contacts', 'movs', 'recs']) if (!Array.isArray(d[k])) mal('faltan datos');
    if (!d.settings) mal('faltan los ajustes');
    const F = /^\d{4}-\d{2}-\d{2}$/, C = /^#[0-9a-f]{6}$/i, K = /^[a-z0-9]+$/, okId = (x) => typeof x === 'string' && K.test(x);
    const acc = new Set(d.accounts.map((a) => a.id)), ids = new Set();
    for (const a of d.accounts) if (!okId(a.id) || !C.test(a.color) || !(a.balance === null || (Number.isInteger(a.balance) && F.test(a.balanceDate)))) mal('una cuenta no es válida');
    for (const c of d.cats) if (!okId(c.id) || !C.test(c.color) || !Array.isArray(c.subs) || !c.subs.every((s) => okId(s.id))) mal('una categoría no es válida');
    for (const c of d.contacts) if (!okId(c.id)) mal('un contacto no es válido');
    for (const m of d.movs) {
      if (!okId(m.id) || ids.has(m.id)) mal('hay un movimiento repetido o sin identificador'); ids.add(m.id);
      if (!Number.isInteger(m.amount) || m.amount < 0 || !F.test(m.op) || !(m.ef === null || F.test(m.ef)) || !(m.month === null || /^\d{4}-\d{2}$/.test(m.month))) mal('un movimiento tiene mal el importe o la fecha');
      if (!acc.has(m.acc) || (m.type === 'transferencia' && !acc.has(m.accTo))) mal('un movimiento no tiene cuenta');
      if (!['gasto', 'ingreso', 'transferencia'].includes(m.type) || !['previsto', 'retenido', 'realizado', 'cancelado'].includes(m.status)) mal('un movimiento no es válido');
      if (m.adv && !Number.isInteger(m.adv.amount)) mal('un adelanto no es válido');
    }
    for (const r of d.recs) if (!okId(r.id) || !acc.has(r.acc) || !Number.isInteger(r.amount) || !(r.day >= 1 && r.day <= 31) || !/^\d{4}-\d{2}$/.test(r.start) || !Array.isArray(r.skip)) mal('un recurrente no es válido');
    return d;
  }

  const api = { VERSION, id, hoy, iso, addDays, addMonths, euros, centimos, inicial, vivo, mio, gasto, ingreso, efecto, cuenta, saldos, totales, evolucion, vencido, debe, realizar, bloque, filtrar, suma, norm, copia, leerCopia, validar, migrar, finMes, COLC };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BK = api;
})(typeof self !== 'undefined' ? self : this);
