// Bunkai · cálculos y datos. No toca la pantalla: así se puede probar por separado.
// Los importes son siempre céntimos enteros. Las fechas son textos 'aaaa-mm-dd' en hora local.
(function (root) {
  'use strict';
  const VERSION = 4;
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
      cats: G.map(cat('gasto')).concat(I.map(cat('ingreso'))), contacts: [], movs: [], recs: [], budgets: [], savings: [] };
  }
  // Pone al día datos guardados con una versión anterior, sin perder nada
  function migrar(d) {
    if (d.v < 2) { d.recs = d.recs || []; for (const c of d.cats) if (c.shift === undefined) c.shift = c.kind === 'ingreso' && c.name === 'Paga' ? 1 : 0; d.v = 2; }
    if (d.v < 3) { d.budgets = d.budgets || []; for (const m of d.movs) if (m.alloc === undefined) m.alloc = null; d.v = 3; }
    if (d.v < 4) {
      d.savings = d.savings || [];
      for (const m of d.movs) if (m.rec) m.recK = m.recK || m.month;
      for (const r of d.recs) {
        const l = d.movs.filter((m) => m.rec === r.id), u = l[l.length - 1]; r.every = 1; r.paused = false; r.accTo = null; r.ret = false; r.alloc = u ? u.alloc : null;
        // Lo que ya se borró a mano no debe volver a aparecer
        const ya = new Set(l.map((m) => m.recK)); for (const k of periodos(r, r.end || r.start)) if (!ya.has(k.k) && !r.skip.includes(k.k)) r.skip.push(k.k); r.skip.sort();
      }
      d.v = 4;
    }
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
    const fin = finMes(t); let real = a.balance, retenido = 0, pend = 0; const reservado = suma(st.savings.filter((s) => s.acc === a.id), (s) => Math.max(0, ahorro(st, s).disponible));
    for (const m of st.movs) {
      const e = efecto(m, a.id); if (!e) continue;
      if (m.status === 'realizado') { if (a.balance !== null && cuenta(m, a, t)) real += e; }
      else if (vivo(m)) { if (m.status === 'retenido' || (m.ef || m.op) <= fin) pend += e; if (m.status === 'retenido' && e < 0) retenido -= e; }
    }
    if (a.balance === null) return { real: null, retenido, reservado, disponible: null, previsto: null };
    return { real, retenido, reservado, disponible: real - retenido - reservado, previsto: real + pend };
  }
  // Saldo al acabar un día futuro: el real de hoy más todo lo pendiente hasta entonces (también lo atrasado)
  function prevision(st, a, d, t) {
    t = t || hoy(); const r = saldos(st, a, t).real; if (r === null) return null;
    return r + suma(st.movs.filter((m) => (m.status === 'previsto' || m.status === 'retenido') && (m.ef || m.op) <= d), (m) => efecto(m, a.id));
  }
  function totales(st, t) {
    const r = { real: 0, retenido: 0, reservado: 0, disponible: 0, previsto: 0, faltan: 0 };
    for (const a of st.accounts) { if (a.archived) continue; const s = saldos(st, a, t); r.retenido += s.retenido; r.reservado += s.reservado;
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
      if (f.month && (f.month.length === 4 ? !(m.month || '').startsWith(f.month) : m.month !== (f.month === 'sin' ? null : f.month))) return false;
      if (f.alloc && (f.alloc === 'sin' ? m.alloc || m.type !== 'gasto' || !vivo(m) : m.alloc !== f.alloc)) return false;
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

  // ---- Presupuestos ----
  // Un gasto apunta a un solo destino: m.alloc = 'b:<id del presupuesto>' o null (sin asignar).
  // Mensual: 'desde' guarda el importe a partir de un mes y 'solo' el de un mes suelto. Puntual: un importe entre dos fechas.
  function plan(b, ym) {
    if (b.tipo === 'puntual') return { amount: b.amount, limits: b.limits };
    if (b.solo[ym]) return b.solo[ym];
    let r = null; for (const d of b.desde) if (d.from <= ym && (!r || d.from > r.from)) r = d; return r;
  }
  // Destino que se propone: el de la subcategoría, el de la categoría o el presupuesto de los corrientes o extras
  function propuesta(st, m) {
    if (m.type !== 'gasto') return null;
    const vale = (k) => k && (st.budgets.some((b) => 'b:' + b.id === k && !b.archived) || st.savings.some((b) => 'a:' + b.id === k && !b.archived)), c = st.cats.find((x) => x.id === m.cat), s = c && c.subs.find((x) => x.id === m.sub);
    if (s && vale(s.alloc)) return s.alloc; if (c && vale(c.alloc)) return c.alloc;
    const b = st.budgets.find((x) => x.auto === m.block && !x.archived); return b ? 'b:' + b.id : null;
  }
  function usoPres(st, b, ym) {
    const p = plan(b, ym), l = st.movs.filter((m) => m.alloc === 'b:' + b.id && m.type === 'gasto' && vivo(m) && (b.tipo === 'puntual' || m.month === ym)), hechos = l.filter((m) => m.status !== 'previsto');
    const gastado = suma(hechos, mio), previsto = suma(l, mio) - gastado, amount = p ? p.amount : null, limits = (p ? p.limits : []).map((x) => ({ cat: x.cat, sub: x.sub, amount: x.amount, gastado: suma(hechos.filter((m) => m.cat === x.cat && (!x.sub || m.sub === x.sub)), mio) }));
    return { amount, limits, gastado, previsto, resta: amount === null ? null : amount - gastado, lista: l };
  }
  // ---- Ahorros ----
  // Aportar y retirar son transferencias con alloc 'a:<id>'; m.ret indica que es una retirada. Si las dos cuentas son la misma,
  // el dinero no se mueve de banco: solo queda reservado. Un gasto con ese alloc es dinero dispuesto.
  function ahorro(st, s) {
    const l = st.movs.filter((m) => m.alloc === 'a:' + s.id), t = l.filter((m) => m.type === 'transferencia' && m.status === 'realizado');
    const ahorrado = suma(t, (m) => (m.ret ? -m.amount : m.amount)), dispuesto = suma(l.filter((m) => m.type === 'gasto' && vivo(m) && m.status !== 'previsto'), mio);
    return { ahorrado, dispuesto, disponible: ahorrado - dispuesto, falta: s.meta ? Math.max(0, s.meta - ahorrado) : null, lista: l };
  }
  const difDias = (a, b) => serieDia(b) - serieDia(a), serieDia = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  // Cuánto hay que apartar al mes, si se va por delante y cuándo se llegaría
  function ritmo(st, s, t) {
    t = t || hoy(); const a = ahorro(st, s), r = { mensual: null, meses: 0, dif: null, llega: null, como: '' }; if (!s.meta || !a.falta) return r;
    if (s.fin && s.fin > t) {
      const [y1, m1] = t.split('-').map(Number), [y2, m2] = s.fin.split('-').map(Number); r.meses = Math.max(1, (y2 - y1) * 12 + m2 - m1); r.mensual = Math.ceil(a.falta / r.meses);
      const tot = difDias(s.ini, s.fin); if (tot > 0 && s.ini < t) r.dif = a.ahorrado - (s.base || 0) - Math.round((s.meta - (s.base || 0)) * difDias(s.ini, t) / tot);
    }
    const rec = st.recs.find((x) => x.alloc === 'a:' + s.id && x.type === 'transferencia' && !x.ret && !x.paused && x.amount);
    if (rec) { const n = Math.ceil(a.falta / rec.amount) * rec.every; r.llega = addMonths(t.slice(0, 7), n); r.como = 'rec'; }
    else { const ap = a.lista.filter((m) => m.type === 'transferencia' && m.status === 'realizado').sort((x, y) => (x.op < y.op ? -1 : 1)); if (ap.length) { const d0 = ap[0].op, d = difDias(d0, t), v = suma(ap.filter((m) => m.op > d0), (m) => (m.ret ? -m.amount : m.amount)); if (d >= 30 && v > 0) { const q = Math.ceil(a.falta / (v / d)); if (q < 36500) { r.llega = addDays(t, q).slice(0, 7); r.como = 'ritmo'; } } } }
    return r;
  }

  // ---- Recurrentes ----
  // Cada vez que toca es un periodo, con el nombre de su mes de presupuesto. shift: 1 si se paga o cobra el mes anterior, -1 si el siguiente.
  const enMes = (ym, d) => { const [y, m] = ym.split('-').map(Number); return ym + '-' + p2(Math.min(d, new Date(y, m, 0).getDate())); };
  const nDias = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  function periodos(r, hasta) {
    const o = []; let i = 0; for (let k = r.start; k <= hasta && i++ < 1200; k = addMonths(k, r.every || 1)) { if (r.end && k > r.end) break; o.push({ k, op: enMes(addMonths(k, -(r.shift || 0)), r.day), amount: r.mode === 'dias' ? Math.round((r.amount * nDias(k)) / 30) : r.amount }); } return o;
  }
  const horizonte = (r, t) => { const y = t.slice(0, 7); return r.end ? (r.end < addMonths(y, 36) ? r.end : addMonths(y, 36)) : addMonths(y, 13); };
  const datosRec = (r) => ({ type: r.type, cat: r.cat, sub: r.sub, contact: r.contact, block: r.block, acc: r.acc, accTo: r.accTo, alloc: r.alloc, ret: !!r.ret, desc: r.desc });
  // Apunta como previstos los que falten. Devuelve cuántos ha añadido
  function generar(st, t) {
    t = t || hoy(); let n = 0, t0 = Date.now();
    for (const r of st.recs) {
      if (r.paused) continue; const ya = new Set(st.movs.filter((m) => m.rec === r.id).map((m) => m.recK));
      for (const p of periodos(r, horizonte(r, t))) if (!ya.has(p.k) && !r.skip.includes(p.k)) { st.movs.push(Object.assign({ id: id(), created: t0++, realizedAt: null, amount: p.amount, op: p.op, ef: p.op, month: p.k, adv: null, status: 'previsto', refundOf: null, rec: r.id, recK: p.k, src: null }, datosRec(r))); n++; }
    } return n;
  }
  // Lleva los cambios de un recurrente a lo que ya estaba apuntado. Lo cambiado a mano (recEd) se respeta
  function aplicaRec(st, r, o) {
    const t = o.t || hoy(), g = new Map(r.paused ? [] : periodos(r, addMonths(horizonte(r, t), 60)).filter((p) => !r.skip.includes(p.k)).map((p) => [p.k, p]));
    st.movs = st.movs.filter((m) => m.rec !== r.id || m.status !== 'previsto' || (o.desde && m.recK < o.desde) || m.recEd || g.has(m.recK) || (r.paused && m.op <= t));
    for (const m of st.movs) {
      if (m.rec !== r.id || (o.desde && m.recK < o.desde)) continue; const p = g.get(m.recK) || periodos(r, m.recK).find((x) => x.k === m.recK);
      if (m.status === 'previsto') { if (!m.recEd && g.has(m.recK)) Object.assign(m, datosRec(r), { amount: p.amount, op: p.op, ef: p.op, month: p.k }); }
      else if (o.hechos && vivo(m)) { Object.assign(m, datosRec(r)); if (p && !(m.adv && m.adv.amount > p.amount)) m.amount = p.amount; }
    } generar(st, t);
  }

  // Totales por mes de presupuesto. Lo previsto va aparte
  function agrega(st) {
    const r = {}; for (const m of st.movs) { if (!m.month || !vivo(m)) continue; const g = gasto(m), i = ingreso(m); if (!g && !i) continue; const t = (r[m.month] = r[m.month] || { g: 0, i: 0, gp: 0, ip: 0, corriente: 0, extra: 0, cats: {} });
      if (m.status === 'previsto') { t.gp += g; t.ip += i; } else { t.g += g; t.i += i; if (g) { t[m.block === 'extra' ? 'extra' : 'corriente'] += g; const k = m.cat || ''; t.cats[k] = (t.cats[k] || 0) + g; } } } return r;
  }
  const VACIO = () => ({ g: 0, i: 0, gp: 0, ip: 0, corriente: 0, extra: 0, cats: {} });
  function anual(ag, y) { const r = VACIO(); for (const k in ag) if (k.startsWith(y)) { for (const q of ['g', 'i', 'gp', 'ip', 'corriente', 'extra']) r[q] += ag[k][q]; for (const c in ag[k].cats) r.cats[c] = (r.cats[c] || 0) + ag[k].cats[c]; } return r; }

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
    for (const k of ['accounts', 'cats', 'contacts', 'movs', 'recs', 'budgets', 'savings']) if (!Array.isArray(d[k])) mal('faltan datos');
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
    const YM = /^\d{4}-\d{2}$/, lim = (p) => p && Number.isInteger(p.amount) && p.amount >= 0 && Array.isArray(p.limits) && p.limits.every((x) => okId(x.cat) && (!x.sub || okId(x.sub)) && Number.isInteger(x.amount));
    for (const b of d.budgets) if (!okId(b.id) || !C.test(b.color) || !(b.tipo === 'puntual' ? lim(b) && F.test(b.ini) && F.test(b.fin) : Array.isArray(b.desde) && b.desde.every((p) => YM.test(p.from) && lim(p)) && b.solo && Object.keys(b.solo).every((k) => YM.test(k) && lim(b.solo[k])))) mal('un presupuesto no es válido');
    for (const s of d.savings) if (!okId(s.id) || !C.test(s.color) || !acc.has(s.acc) || !(s.meta === null || (Number.isInteger(s.meta) && s.meta > 0)) || !(s.fin === null || F.test(s.fin)) || !F.test(s.ini)) mal('un ahorro no es válido');
    const bs = new Set(d.budgets.map((b) => 'b:' + b.id).concat(d.savings.map((s) => 'a:' + s.id))); for (const m of d.movs) if (m.type === 'transferencia' && m.acc === m.accTo && !/^a:/.test(m.alloc || '')) mal('una transferencia tiene la misma cuenta dos veces'); for (const m of d.movs) if (m.alloc && !bs.has(m.alloc)) mal('un gasto está asignado a algo que no existe');
    for (const r of d.recs) if (!okId(r.id) || !acc.has(r.acc) || !Number.isInteger(r.amount) || !(r.day >= 1 && r.day <= 31) || !/^\d{4}-\d{2}$/.test(r.start) || !(r.every >= 1) || (r.type === 'transferencia' && !acc.has(r.accTo)) || (r.alloc && !bs.has(r.alloc)) || !Array.isArray(r.skip)) mal('un recurrente no es válido');
    return d;
  }

  const api = { VERSION, id, hoy, iso, addDays, addMonths, euros, centimos, inicial, vivo, mio, gasto, ingreso, efecto, cuenta, saldos, totales, evolucion, vencido, debe, realizar, bloque, filtrar, suma, norm, copia, leerCopia, validar, migrar, finMes, COLC, plan, propuesta, usoPres, agrega, anual, VACIO, ahorro, ritmo, periodos, generar, aplicaRec, enMes, prevision };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BK = api;
})(typeof self !== 'undefined' ? self : this);
