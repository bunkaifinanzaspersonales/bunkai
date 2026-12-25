// Bunkai · pantallas
(function () {
  'use strict';
  const B = self.BK, $ = (s) => document.querySelector(s);
  let st = null;                       // todos los datos
  let S = [{ v: 'inicio' }];           // pantallas abiertas; la última es la visible
  let sheet = null;                    // panel inferior abierto
  let F = null;                        // formulario de movimiento
  let flt = { month: B.hoy().slice(0, 7) }, limite = 100;
  let I = null;                        // importación en marcha
  let guardaAtras = false, toastT = 0, memoria = false, anterior = false;

  // ---- Utilidades de dibujo ----
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n, s = 22, w = 1.8) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ICONS.papel}</svg>`;
  const E = B.euros;
  const fecha = (s) => (s ? s.split('-').reverse().join('/') : 'Pendiente');
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const mes = (ym) => { if (!ym) return 'Sin mes todavía'; if (ym === 'sin') return 'Sin mes'; const [y, m] = ym.split('-'); const t = MES[m - 1]; return t[0].toUpperCase() + t.slice(1) + ' ' + y; };
  const diaSem = (s) => { const [y, m, d] = s.split('-').map(Number); return DIA[new Date(y, m - 1, d).getDay()]; };
  const by = (l, id) => l.find((x) => x.id === id);
  const acc = (id) => by(st.accounts, id) || { name: '—', color: '#A9B4C4' };
  const cat = (id) => by(st.cats, id);
  const con = (id) => by(st.contacts, id);
  const catTxt = (c, s) => { const x = cat(c); if (!x) return 'Sin categoría'; const y = by(x.subs, s); return x.name + (y ? ' · ' + y.name : ''); };
  const ESTADO = { previsto: 'Previsto', retenido: 'Retenido', realizado: 'Realizado', cancelado: 'Cancelado' };
  const estado = (m) => (m.status === 'retenido' && m.type === 'ingreso' ? 'Pendiente' : ESTADO[m.status]);
  const TIPO = { gasto: ['Gasto', 'out', 'gas'], ingreso: ['Ingreso', 'into', 'inc'], transferencia: ['Transferencia', 'trans', 'tra'] };
  const COL = ['#D07A78', '#E39A86', '#DDA066', '#D9B56C', '#A8926F', '#7BBF9E', '#6FB3C4', '#6A9FD0', '#7FA7D9', '#B49CDA', '#D795B4', '#A9B4C4'];
  const kv = (a, b, c = '') => `<div class="kv"><span>${a}</span><span class="${c}">${b}</span></div>`;
  const cab = (t, back, extra = '') => `<header>${back ? `<button class="ic" data-a="atras" aria-label="Volver">${ic('left', 26, 2)}</button>` : ''}<h1>${t}</h1>${extra}</header>`;
  const chip = (t, a, arg, on) => `<button class="chip ${on ? 'on' : ''}" ${on !== undefined ? `aria-pressed="${!!on}"` : ''} data-a="${a}" data-v="${esc(arg)}">${t}</button>`;
  const fila = (icon, t, val, a, arg = '') => `<button class="li" data-a="${a}" data-v="${esc(arg)}"><span class="mut">${ic(icon)}</span><span class="t">${t}</span><span class="mut sm">${val}</span><span class="mut">${ic('right', 18)}</span></button>`;

  function titulo(m) {
    if (m.refundOf) { const c = con(m.contact); return 'Devolución' + (c ? ' de ' + c.name : ''); }
    if (m.type === 'transferencia') return m.desc || acc(m.acc).name + ' a ' + acc(m.accTo).name;
    const c = con(m.contact), x = cat(m.cat), s = x && by(x.subs, m.sub);
    return m.desc || (c && c.name) || (s && s.name) || (x && x.name) || TIPO[m.type][0];
  }
  function movFila(m, desde) {
    const [, i, k] = TIPO[m.type], x = cat(m.cat), pend = m.status === 'previsto' || m.status === 'retenido';
    const e = desde ? B.efecto(m, desde) : m.type === 'gasto' ? -m.amount : m.amount;
    const sub = m.refundOf ? 'Adelanto devuelto' : m.type === 'transferencia' ? (m.desc ? acc(m.acc).name + ' a ' + acc(m.accTo).name : 'Transferencia') : (x ? x.name : 'Sin categoría') + ' · ' + (m.block === 'extra' ? 'Extra' : 'Corriente');
    return `<div class="li ${m.status === 'cancelado' ? 'off' : ''}">
      <button class="li" data-a="ver" data-v="${m.id}"><span class="ci" style="color:${x ? x.color : 'var(--tra)'}">${ic(m.type === 'transferencia' ? 'trans' : m.refundOf ? 'vuelta' : x ? x.icon : 'papel', 19)}${m.type === 'transferencia' ? '' : `<i class="${k}">${ic(i, 12, 2.6)}</i>`}</span>
      <span class="t"><span class="n">${esc(titulo(m))}</span><small>${esc(sub)}${m.status !== 'realizado' ? ` · <b>${estado(m).toLowerCase()}</b>` : ''}</small></span>
      <span class="v ${k}">${m.type === 'transferencia' && !desde ? E(m.amount) : E(e, true)}${m.adv ? `<small>mío ${E(B.mio(m))}</small>` : ''}</span></button>
      ${pend ? `<button class="chk" data-a="confirmar" data-v="${m.id}" aria-label="Confirmar ${esc(titulo(m))}"><span>${ic('check', 15, 2.6)}</span></button>` : ''}</div>`;
  }

  // ---- Guardar, deshacer y avisar ----
  function commit(msg, fn) {
    const prev = structuredClone(st); fn(); persistir(); pintar();
    if (msg) toast(msg, () => { st = prev; persistir(); pintar(); toast('Deshecho'); });
  }
  function persistir() {
    if (memoria) return;
    Store.guardar('datos', st).then(() => { if ($('#aviso').dataset.k === 'g') aviso(''); }).catch(() => aviso('No se ha podido guardar en el móvil. Haz una copia de seguridad ahora y comprueba si queda espacio libre.', 'g'));
  }
  function aviso(t, k = '') { $('#aviso').textContent = t; $('#aviso').dataset.k = k; }
  function toast(t, undo) {
    clearTimeout(toastT); toast.undo = undo;
    $('#toast').innerHTML = `<div>${esc(t)}${undo ? '<button data-a="deshacer">Deshacer</button>' : ''}</div>`;
    toastT = setTimeout(() => { $('#toast').innerHTML = ''; toast.undo = null; }, undo ? 7000 : 3500);
  }

  // ---- Navegación. El botón «atrás» del móvil cierra lo que esté abierto ----
  const hondo = () => sheet || S.length > 1;
  function vigila() { if (hondo() && !guardaAtras) { try { history.pushState({ b: 1 }, ''); guardaAtras = true; } catch (e) { /* no disponible */ } } }
  function atras() { if (sheet) sheet = sheet.prev || null; else if (S.length > 1) { if (S[S.length - 1].v === 'form') F = null; if (/^(inicial|reimp)$/.test(S[S.length - 1].v)) I = null; S.pop(); } pintar(); }
  addEventListener('popstate', () => { guardaAtras = false; if (hondo()) atras(); });
  const abrir = (v, arg) => { sheet = null; S.push({ v, arg, y: 0 }); if (S.length > 1) S[S.length - 2].y = scrollY; pintar(); scrollTo(0, 0); };
  const panel = (k, arg, apila) => { sheet = { k, arg, prev: apila ? sheet : null }; pintar(); };
  const cerrar = () => { sheet = null; };

  // ---- Pantallas ----
  const P = {
    inicio() {
      const h = B.hoy(), ym = h.slice(0, 7), ms = st.movs.filter((m) => m.month === ym && m.status !== 'previsto');
      const g = B.suma(ms, B.gasto), i = B.suma(ms, B.ingreso), t = B.totales(st), ven = st.movs.filter((m) => B.vencido(m)), act = st.accounts.filter((a) => !a.archived);
      const ult = B.filtrar(st, {}).filter((m) => m.op <= h).slice(0, 5);
      return cab(mes(ym)) + `<section class="card"><div><div class="mut sm">Balance del mes</div><div class="big">${E(i - g)}</div></div><div class="two">
        <div class="row" style="justify-content:flex-start"><span class="inc">${ic('into', 22, 2)}</span><div><div class="mut sm">Ingresos</div><div class="inc nw">${E(i, true)}</div></div></div>
        <div class="row" style="justify-content:flex-start"><span class="gas">${ic('out', 22, 2)}</span><div><div class="mut sm">Gastos</div><div class="gas nw">${E(-g)}</div></div></div></div></section>`
      + (ven.length ? `<section class="card"><div class="row"><h2>Por confirmar</h2><span class="sav sm">${ven.length === 1 ? 'Ya le tocaba' : 'Ya les tocaba'}</span></div>${ven.slice(0, 5).map((m) => movFila(m)).join('')}${ven.length > 5 ? `<button class="link" data-a="verPend">Ver los ${ven.length}</button>` : ''}</section>` : '')
      + `<section class="card"><div class="row"><h2>Cuentas</h2>${act.length ? '<button class="link" data-a="ir" data-v="cuentas">Ver cuentas</button>' : ''}</div>
        ${act.length ? '' : '<div class="mut">Añade los bancos y el efectivo que uses. Si vas a importar tu Excel, se crean solas las que aparezcan en él.</div><button class="btn" data-a="editCuenta" data-v="">Añadir cuenta</button>'}${t.faltan < act.length ? `<div class="row" style="align-items:baseline"><div><div class="mid">${E(t.disponible)}</div><div class="mut sm">Disponible</div></div><div class="mut sm r">Real ${E(t.real)}<br>Retenido ${E(t.retenido)}</div></div>` : ''}
        <div>${act.map((a) => { const s = B.saldos(st, a); return `<button class="li" data-a="ir" data-v="cuenta:${a.id}"><span class="dot" style="background:${a.color}"></span><span class="t">${esc(a.name)}</span><span class="v">${s.real === null ? '<span class="link">Poner saldo</span>' : E(s.disponible) + (s.retenido ? `<small>real ${E(s.real)}</small>` : '')}</span></button>`; }).join('')}</div></section>`
      + `<section class="card"><div class="row"><h2>Últimos movimientos</h2>${ult.length ? '<button class="link" data-a="tab" data-v="movs">Ver todos</button>' : ''}</div>${ult.length ? '<div>' + ult.map((m) => movFila(m)).join('') + '</div>' : '<div class="mut">Aquí verás lo que vayas apuntando. Pulsa + para añadir el primero.</div>'}</section>`;
    },
    movs(s) {
      const p = s.p || 'lista';
      const top = cab('Movimientos') + `<div class="seg">${[['lista', 'Lista'], ['rec', 'Recurrentes'], ['cal', 'Calendario']].map(([k, t]) => `<button class="${k === p ? 'on' : ''}" aria-pressed="${k === p}" data-a="subtab" data-v="${k}">${t}</button>`).join('')}</div>`;
      if (p === 'rec') return top + (st.recs.length ? recs() : pronto('rec', 'Gastos e ingresos recurrentes', 'Alquiler, suscripciones y pagas se añadirán solos. Llega en la fase 6.'));
      if (p === 'cal') return top + pronto('cal', 'Calendario', 'Pagos y cobros previstos, con el saldo que tendrás. Llega en la fase 6.');
      const nf = ['from', 'to', 'cat', 'contact', 'acc', 'block', 'adv', 'status', 'ven'].filter((k) => flt[k]).length;
      return top + `<label class="srch"><span class="mut">${ic('search', 20)}</span><input id="q" type="search" placeholder="Buscar" aria-label="Buscar movimientos" value="${esc(flt.q || '')}" data-i="q"></label>
        <div class="chips"><span class="chip ${flt.month ? 'on' : ''}">${flt.month ? mes(flt.month) : 'Todos los meses'}${ic('down', 14, 2)}<select class="over" data-i="fmes" aria-label="Mes de presupuesto"><option value="">Todos los meses</option><option value="sin" ${flt.month === 'sin' ? 'selected' : ''}>Sin mes</option>${mesesOpt(flt.month)}</select></span>
        <span class="chip ${flt.type ? 'on' : ''}">${flt.type ? TIPO[flt.type][0] : 'Tipo'}${ic('down', 14, 2)}<select class="over" data-i="ftipo" aria-label="Tipo"><option value="">Todos los tipos</option>${Object.keys(TIPO).map((k) => `<option value="${k}" ${k === flt.type ? 'selected' : ''}>${TIPO[k][0]}</option>`).join('')}</select></span>
        ${chip(ic('filter', 16) + (nf ? `Filtros (${nf})` : 'Filtros'), 'filtros', '', !!nf)}</div><div id="lista">${lista()}</div>`;
    },
    pres: () => cab('Presupuestos') + pronto('pie', 'Tus presupuestos', 'Corriente, Extra y los que quieras crear, con importes puestos por ti. Llega en la fase 4.'),
    aho: () => cab('Ahorros') + pronto('pig', 'Tus ahorros', 'Huchas y objetivos, con lo ahorrado y lo que falta. Llega en la fase 5.'),
    mas() {
      const d = st.movs.reduce((s, m) => s + B.debe(st, m), 0), lb = st.settings.lastBackup;
      const dias = lb ? Math.floor((Date.now() - Date.parse(lb)) / 864e5) : null, viejo = st.movs.length && (dias === null || dias >= 7);
      return cab('Más') + `<section class="card stack">${fila('user', 'Me deben', E(d), 'ir', 'deben')}</section><div class="mut sm" style="padding:8px 4px 0">Configuración</div><section class="card stack">
        ${fila('card', 'Cuentas', st.accounts.length, 'ir', 'cuentas')}${fila('tag', 'Categorías', st.cats.length, 'ir', 'cats')}${fila('user', 'Destinatarios y orígenes', st.contacts.length, 'ir', 'contactos')}${fila('sun', 'Apariencia', st.settings.theme === 'claro' ? 'Claro' : 'Oscuro', 'tema')}</section>
        <section class="card stack">${fila('papel', 'Importar y exportar Excel', '', 'ir', 'excel')}${fila('save', 'Copia de seguridad', '', 'ir', 'copia')}<div class="sm ${viejo ? 'sav' : 'mut'}">${dias === null ? 'Todavía no has hecho ninguna copia' : 'Última copia: ' + (dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : 'hace ' + dias + ' días')}</div></section>`;
    },
    cuentas() {
      const t = B.totales(st), f = (a) => { const s = B.saldos(st, a); return `<button class="li" data-a="ir" data-v="cuenta:${a.id}"><span class="dot" style="background:${a.color}"></span><span class="t">${esc(a.name)}<small>${esc(a.desc || a.type)}</small></span><span class="v">${s.real === null ? '<small>Sin saldo</small>' : E(s.disponible) + `<small>real ${E(s.real)}</small>`}</span></button>`; };
      const ar = st.accounts.filter((a) => a.archived);
      return cab('Cuentas', 1) + `<section class="card" ${st.accounts.length ? '' : 'hidden'}><div><div class="mut sm">Disponible</div><div class="big">${E(t.disponible)}</div></div>${kv('Saldo real', E(t.real))}${kv('Retenido', E(-t.retenido), t.retenido ? 'sav' : '')}${kv('Previsto a ' + fecha(B.finMes(B.hoy())), E(t.previsto))}${t.faltan ? `<div class="sm sav">${t.faltan === 1 ? 'Una cuenta no tiene' : t.faltan + ' cuentas no tienen'} saldo y no se incluye${t.faltan === 1 ? '' : 'n'}.</div>` : ''}</section>
        <section class="card stack" ${st.accounts.length ? '' : 'hidden'}>${st.accounts.filter((a) => !a.archived).map(f).join('')}</section><button class="btn b2" data-a="editCuenta" data-v="">Nueva cuenta</button>${ar.length ? `<div class="mut sm" style="padding:8px 4px 0">Archivadas</div><section class="card stack">${ar.map(f).join('')}</section>` : ''}`;
    },
    cuenta(s) {
      if (!by(st.accounts, s.arg)) return P.cuentas();
      const a = acc(s.arg), x = B.saldos(st, a), todos = B.filtrar(st, { acc: a.id }), ret = todos.filter((m) => m.status === 'retenido'), h = B.hoy(), fut = todos.filter((m) => m.status === 'previsto' && m.op > h).reverse(), ms = todos.filter((m) => m.status !== 'retenido' && !fut.includes(m));
      return cab(esc(a.name), 1, `<button class="ic" data-a="editCuenta" data-v="${a.id}" aria-label="Editar cuenta">${ic('lapiz', 20)}</button>`)
      + (x.real === null ? `<section class="card"><h2>¿Cuánto hay ahora?</h2><div class="mut">Mira el saldo en la app del banco y escríbelo aquí. Los movimientos anteriores quedan en el histórico sin cambiarlo.</div><button class="btn" data-a="saldo" data-v="${a.id}">Poner saldo</button></section>`
        : `<section class="card"><div><div class="mut sm">Disponible</div><div class="big">${E(x.disponible)}</div></div>${kv('Saldo real', E(x.real))}${kv('Retenido', E(-x.retenido), x.retenido ? 'sav' : '')}${kv('Previsto a ' + fecha(B.finMes(B.hoy())), E(x.previsto))}<div class="row"><span class="mut sm">Partiendo de ${E(a.balance)} el ${fecha(a.balanceDate)}</span><button class="link nw" data-a="saldo" data-v="${a.id}">Actualizar</button></div></section>` + linea(a))
      + (ret.length ? `<section class="card"><div class="row"><h2>Retenidos y pendientes</h2><span class="mut sm">${ret.length}</span></div><div>${ret.map((m) => movFila(m, a.id)).join('')}</div></section>` : '')
      + (fut.length ? `<section class="card"><div class="row"><h2>Próximos</h2><span class="mut sm">${fut.length > 3 ? '3 de ' + fut.length : ''}</span></div><div>${fut.slice(0, 3).map((m) => movFila(m, a.id).replace(' · <b>previsto', ' · ' + fecha(m.op) + ' <b>previsto')).join('')}</div></section>` : '')
      + (ms.length ? porDias(ms.slice(0, limite), a.id) + mas(ms.length) : ret.length || fut.length ? '' : `<div class="empty"><b>Sin movimientos</b>Lo que apuntes en esta cuenta aparecerá aquí.</div>`);
    },
    deben() {
      const ad = st.movs.filter((m) => m.adv && B.vivo(m)).sort((a, b) => (a.op < b.op ? 1 : -1)), g = {};
      for (const m of ad) if (B.debe(st, m) > 0) (g[m.adv.contact] = g[m.adv.contact] || []).push(m);
      const ok = ad.filter((m) => B.debe(st, m) <= 0), ks = Object.keys(g), f = (m) => { const d = B.debe(st, m); return `<button class="li" data-a="ver" data-v="${m.id}"><span class="t">${esc(titulo(m))}<small>${fecha(m.op)}${d > 0 && d < m.adv.amount ? ' · te ha devuelto ' + E(m.adv.amount - d) : ''}</small></span><span class="v ${d > 0 ? 'inc' : 'mut'}">${E(d > 0 ? d : m.adv.amount)}</span></button>`; };
      return cab('Me deben', 1) + (ks.length ? `<section class="card"><div class="mut sm">En total</div><div class="big">${E(B.suma(ad, (m) => B.debe(st, m)))}</div></section>` + ks.map((k) => `<section class="card"><div class="row"><h2>${esc((con(k) || { name: 'Sin nombre' }).name)}</h2><span class="inc">${E(B.suma(g[k], (m) => B.debe(st, m)))}</span></div><div>${g[k].map(f).join('')}</div></section>`).join('') : `<div class="empty"><b>Nadie te debe nada</b>Cuando pagues algo por otra persona, abre «Más opciones» en el gasto y marca «Es un adelanto».</div>`)
      + (ok.length ? `<div class="mut sm" style="padding:8px 4px 0">Saldados</div><section class="card stack">${ok.map(f).join('')}</section>` : '');
    },
    cats(s) {
      const k = s.p || 'gasto', l = st.cats.filter((c) => c.kind === k), n = (c) => st.movs.filter((m) => m.cat === c.id).length;
      const f = (c) => `<button class="li" data-a="ir" data-v="cat:${c.id}"><span class="ci" style="color:${c.color}">${ic(c.icon, 19)}</span><span class="t">${esc(c.name)}<small>${c.block === 'extra' ? 'Extra' : 'Corriente'} · ${c.subs.filter((x) => !x.archived).length} subcategorías</small></span><span class="mut sm">${n(c) || ''}</span></button>`;
      const ar = l.filter((c) => c.archived);
      return cab('Categorías', 1) + `<div class="seg">${[['gasto', 'Gastos'], ['ingreso', 'Ingresos']].map(([a, t]) => `<button class="${a === k ? 'on' : ''}" aria-pressed="${a === k}" data-a="subtab" data-v="${a}">${t}</button>`).join('')}</div><section class="card stack">${l.filter((c) => !c.archived).map(f).join('')}</section><button class="btn b2" data-a="nuevaCat" data-v="${k}">Nueva categoría</button>${ar.length ? `<div class="mut sm" style="padding:8px 4px 0">Archivadas</div><section class="card stack">${ar.map(f).join('')}</section>` : ''}`;
    },
    cat(s) {
      const c = cat(s.arg); if (!c) return cab('Categoría', 1);
      return cab(esc(c.name), 1) + `<section class="card"><label class="field"><span class="k">Nombre</span><input type="text" id="cn" maxlength="40" value="${esc(c.name)}" data-c="catNombre"></label>
        <div class="seg">${['corriente', 'extra'].map((b) => `<button class="${c.block === b ? 'on' : ''}" aria-pressed="${c.block === b}" data-a="catBloque" data-v="${b}">${b === 'extra' ? 'Extra' : 'Corriente'}</button>`).join('')}</div>${fila(c.icon, 'Icono y color', '<span class="dot" style="display:inline-block;background:' + c.color + '"></span>', 'aspecto')}</section>
        <section class="card"><h2>Subcategorías</h2><div>${c.subs.map((x) => `<button class="li" data-a="sub" data-v="${x.id}"><span class="t">${esc(x.name)}<small>${x.archived ? 'Archivada' : x.block && x.block !== c.block ? (x.block === 'extra' ? 'Extra' : 'Corriente') : ''}</small></span><span class="mut">${ic('right', 18)}</span></button>`).join('') || '<div class="mut">Todavía no hay ninguna.</div>'}</div><button class="btn b2" data-a="sub" data-v="">Añadir subcategoría</button></section>
        <div class="two"><button class="btn b2" data-a="mueveCat" data-v="-1">Subir</button><button class="btn b2" data-a="mueveCat" data-v="1">Bajar</button></div><button class="btn b2" data-a="archivaCat">${c.archived ? 'Recuperar' : 'Archivar'}</button><button class="btn del" data-a="borraCat">Eliminar categoría</button>`;
    },
    contactos() {
      const l = [...st.contacts].sort((a, b) => a.name.localeCompare(b.name, 'es'));
      return cab('Destinatarios y orígenes', 1) + (l.length ? `<section class="card stack">${l.map((c) => `<button class="li" data-a="contacto" data-v="${c.id}"><span class="t">${esc(c.name)}</span><span class="mut sm">${st.movs.filter((m) => m.contact === c.id || (m.adv && m.adv.contact === c.id)).length}</span><span class="mut">${ic('right', 18)}</span></button>`).join('')}</section>` : `<div class="empty"><b>Aún no hay ninguno</b>Se guardan solos cuando los escribes en un movimiento.</div>`) + `<button class="btn b2" data-a="contacto" data-v="">Añadir</button>`;
    },
    copia() {
      return cab('Copia de seguridad', 1) + `<section class="card"><h2>Guardar una copia</h2><div class="mut">Crea un archivo con todo: movimientos, cuentas, categorías y ajustes. Guárdalo fuera del móvil, por ejemplo en tu nube o en el ordenador.</div><button class="btn" data-a="haceCopia">Guardar copia</button><div class="mut sm">El archivo no lleva contraseña: quien lo abra puede leer tus datos.</div></section>
        <section class="card"><h2>Restaurar</h2><div class="mut">Sustituye lo que hay ahora por lo que guardaste. Antes de cambiar nada verás qué contiene.</div><label class="btn b2" style="position:relative;display:flex;align-items:center;justify-content:center">Elegir archivo<input type="file" class="over" accept=".json,application/json" data-c="restaura" aria-label="Elegir archivo de copia"></label>${anterior ? '<button class="btn b2" data-a="vuelveAntes">Volver a lo que había antes de restaurar</button>' : ''}</section>`;
    },
    excel: () => pExcel(), inicial: () => pInicial(), reimp: () => pReimp(),
    form: () => formulario()
  };
  const pronto = (i, t, d) => `<div class="empty"><span class="mut">${ic(i === 'rec' ? 'vuelta' : i === 'cal' ? 'entrada' : i, 36, 1.5)}</span><b>${t}</b>${d}</div>`;
  const mas = (n) => (n > limite ? '<button class="btn b2" data-a="mas">Ver más</button>' : '');
  function mesesOpt(sel) {
    const h = B.hoy().slice(0, 7); let a = B.addMonths(h, -3), b = B.addMonths(h, 13);
    if (sel === 'sin') sel = null; for (const m of st.movs) { if (!m.month) continue; if (m.month < a) a = m.month; if (m.month > b) b = m.month; } if (sel && sel < a) a = sel; if (sel && sel > b) b = sel;
    let o = ''; for (let x = b, i = 0; x >= a && i < 600; x = B.addMonths(x, -1), i++) o += `<option value="${x}" ${x === sel ? 'selected' : ''}>${mes(x)}</option>`; return o;
  }
  function porDias(l, desde) {
    let o = '', d = null, g = [];
    const suelta = () => { if (!g.length) return; const n = B.suma(g, (m) => (desde ? (B.vivo(m) ? B.efecto(m, desde) : 0) : B.ingreso(m) - B.gasto(m))); o += `<div class="day"><span>${diaSem(d)} ${fecha(d)}</span><span>${n ? E(n, true) : ''}</span></div><section class="card stack">${g.map((m) => movFila(m, desde)).join('')}</section>`; };
    for (const m of l) { if (m.op !== d) { suelta(); d = m.op; g = []; } g.push(m); } suelta(); return o;
  }
  function lista() {
    const l = B.filtrar(st, flt);
    if (!l.length) return `<div class="empty"><b>${st.movs.length ? 'Nada con estos filtros' : 'Aún no hay movimientos'}</b>${st.movs.length ? '<button class="link" data-a="limpia">Quitar filtros</button>' : 'Pulsa + para apuntar el primero.'}</div>`;
    return `<section class="card"><div class="row"><span class="mut">${l.length} ${l.length === 1 ? 'movimiento' : 'movimientos'}</span><span class="r"><span class="inc nw">${E(B.suma(l, B.ingreso), true)}</span>&ensp;<span class="gas nw">${E(-B.suma(l, B.gasto))}</span></span></div></section>` + porDias(l.slice(0, limite)) + mas(l.length);
  }
  function linea(a) {
    const p = B.evolucion(st, a); if (p.length < 2) return '';
    const v = p.map((x) => x[1]), lo = Math.min(...v), hi = Math.max(...v), W = 320, H = 90, y = (z) => (hi === lo ? H / 2 : 6 + (H - 12) * (1 - (z - lo) / (hi - lo))), k = W / (p.length - 1);
    let d = 'M0 ' + y(v[0]).toFixed(1); for (let i = 1; i < v.length; i++) d += `H${(i * k).toFixed(1)}V${y(v[i]).toFixed(1)}`;
    return `<section class="card"><div class="row"><h2>Evolución del saldo real</h2></div><svg role="img" aria-label="Saldo real entre ${E(lo)} y ${E(hi)}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" width="100%" height="90" fill="none"><path d="${d}" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="row mut sm"><span>${fecha(p[0][0])}</span><span>${E(lo)} a ${E(hi)}</span><span>${fecha(p[p.length - 1][0])}</span></div></section>`;
  }

  // ---- Formulario de movimiento ----
  function nuevoForm(base) {
    const h = B.hoy(), y = S[S.length - 1], a0 = y.v === 'cuenta' ? y.arg : st.settings.defaultAccount;
    const ac = st.accounts.filter((a) => !a.archived), ok = ac.some((a) => a.id === a0) ? a0 : ac[0] && ac[0].id;
    return Object.assign({ id: null, type: 'gasto', amt: '', op: h, ef: h, efT: false, month: h.slice(0, 7), monthT: false, cat: null, sub: null, contact: null, block: 'corriente', blockT: false, acc: ok, accTo: null, adv: false, advC: null, advAmt: '', desc: '', status: 'realizado', more: false, err: '' }, base);
  }
  const txtImporte = (c) => (c % 100 ? Math.floor(c / 100) + ',' + String(c % 100).padStart(2, '0') : String(c / 100));
  function formDe(m, dup) {
    const f = nuevoForm({ id: dup ? null : m.id, type: m.type, amt: txtImporte(m.amount), cat: m.cat, sub: m.sub, contact: m.contact, block: m.block, blockT: true, acc: m.acc, accTo: m.accTo, adv: !!m.adv, advC: m.adv ? m.adv.contact : null, advAmt: m.adv ? txtImporte(m.adv.amount) : '', desc: m.desc, more: !dup });
    if (!dup) Object.assign(f, { op: m.op, ef: m.ef, efT: true, month: m.month, monthT: true, status: m.status });
    return f;
  }
  function frecuentes() {
    const n = {}; for (const m of st.movs) if (m.type === F.type && m.cat) { const k = m.cat + ':' + (m.sub || ''); n[k] = (n[k] || 0) + 1; }
    const vale = (k) => { const [c, s] = k.split(':'), x = cat(c); return x && !x.archived && (!s || (by(x.subs, s) && !by(x.subs, s).archived)); };
    const l = Object.keys(n).filter(vale).sort((a, b) => n[b] - n[a]);
    const base = F.type === 'gasto' ? ['Supermercado', 'Cafetería y facultad', 'Restaurante', 'Abono y metro'] : ['Mensual', 'Dinero extra', 'Cumpleaños', 'Compras compartidas'];
    for (const b of base) for (const c of st.cats) { if (c.kind !== F.type || c.archived) continue; const s = c.subs.find((x) => x.name === b && !x.archived); if (s && !l.includes(c.id + ':' + s.id)) { l.push(c.id + ':' + s.id); break; } }
    const cur = F.cat ? F.cat + ':' + (F.sub || '') : null, t = l.slice(0, 4); if (cur && !t.includes(cur)) t[t.length < 4 ? t.length : 3] = cur; return t;
  }
  const campo = (k, v, a, arg = '', c = '') => `<button class="field" data-a="${a}" data-v="${esc(arg)}"><span class="k">${k}</span><span class="val ${c}">${v}</span><span class="mut">${ic('right', 16)}</span></button>`;
  const campoF = (k, v, i, extra = '') => `<div class="field"><span class="k">${k}</span><span class="val ${v ? '' : 'sav'}">${fecha(v)}</span><input class="over" type="date" id="f-${i}" aria-label="${k}" value="${v || ''}" data-c="${i}">${extra}</div>`;
  const nomAcc = (id) => (id ? `<span class="dot" style="display:inline-block;background:${acc(id).color}"></span> ${esc(acc(id).name)}` : 'Elegir');
  function formulario() {
    const t = F.type === 'transferencia', c = con(F.contact), a = by(st.accounts, F.acc);
    const antes = a && a.balance !== null && F.status === 'realizado' && F.ef && F.ef < a.balanceDate;
    const teclas = '1 2 3 4 5 6 7 8 9 , 0'.split(' ').map((k) => `<button data-a="tecla" data-v="${k}">${k}</button>`).join('') + `<button data-a="tecla" data-v="b" aria-label="Borrar">${ic('back', 24)}</button>`;
    return `<header><h1>${F.id ? 'Editar movimiento' : 'Nuevo movimiento'}</h1><button class="ic" data-a="atras" aria-label="Cerrar">${ic('x', 24)}</button></header>
      <div class="seg">${Object.keys(TIPO).map((k) => `<button class="${k === F.type ? 'on ' + k : ''}" aria-pressed="${k === F.type}" data-a="ftype" data-v="${k}">${ic(TIPO[k][1], 17, 2)}${TIPO[k][0]}</button>`).join('')}</div>
      <button class="amt ${F.amt ? '' : 'z'}" data-a="importe" aria-label="Importe: ${esc(F.amt || '0')} euros">${esc(verImporte(F.amt))} €</button>
      ${t ? `<section class="card stack">${campo('Sale de', nomAcc(F.acc), 'elige', 'acc')}${campo('Entra en', nomAcc(F.accTo), 'elige', 'accTo', F.accTo ? '' : 'sav')}</section>`
        : `<div class="chips">${frecuentes().map((k) => { const [x, s] = k.split(':'), y = cat(x), z = by(y.subs, s); return chip(`<span style="color:${y.color}">${ic(y.icon, 16)}</span>` + esc(z ? z.name : y.name), 'cat', k, F.cat === x && (F.sub || '') === s); }).join('')}${chip('Todas…', 'elige', 'cat')}</div>
        <section class="card stack">${campo(F.type === 'gasto' ? 'Destinatario' : 'Origen', c ? esc(c.name) : 'Elegir', 'elige', 'contact', c ? '' : 'mut')}${campo('Cuenta', nomAcc(F.acc), 'elige', 'acc')}</section>`}
      ${F.more ? `<section class="card stack">${campoF('Fecha de operación', F.op, 'op')}
        ${campoF('Fecha efectiva', F.ef, 'ef')}${F.ef && F.status !== 'realizado' ? '<button class="link" data-a="efPend" style="align-self:flex-end">Aún no la sé</button>' : ''}
        <div class="field"><span class="k">Mes de presupuesto</span><span class="val">${mes(F.month)}</span><select class="over" data-c="month" aria-label="Mes de presupuesto"><option value="" ${F.month ? '' : 'selected'}>Sin mes todavía</option>${mesesOpt(F.month)}</select></div>
        <div class="field"><span class="k">Estado</span><span class="val ${F.status === 'realizado' ? '' : 'sav'}">${estado(F)}</span><select class="over" data-c="status" aria-label="Estado">${Object.keys(ESTADO).map((k) => `<option value="${k}" ${k === F.status ? 'selected' : ''}>${estado({ status: k, type: F.type })}</option>`).join('')}</select></div>
        ${t ? '' : campo('Tipo', F.block === 'extra' ? 'Extra' : 'Corriente', 'fblock')}
        <label class="field"><span class="k">Descripción</span><input type="text" id="f-desc" maxlength="120" placeholder="Opcional" value="${esc(F.desc)}" data-i="desc"></label></section>
        ${F.type === 'gasto' ? `<section class="card stack"><label class="field"><span class="grow">Es un adelanto</span><input type="checkbox" id="f-adv" data-c="adv" ${F.adv ? 'checked' : ''}></label>${F.adv ? campo('Me lo debe', con(F.advC) ? esc(con(F.advC).name) : 'Elegir', 'elige', 'advC', F.advC ? '' : 'sav') + `<label class="field"><span class="k">Parte que me debe</span><input type="text" id="f-advamt" inputmode="decimal" placeholder="0,00" value="${esc(F.advAmt)}" data-i="advAmt"></label><div class="mut sm" id="miparte">${miParte()}</div>` : ''}</section>` : ''}`
        : `<button class="link" style="justify-content:center;gap:6px;min-height:44px" data-a="masOp">Más opciones ${ic('down', 16, 2)}</button><div class="keys">${teclas}</div>`}
      ${!F.more && F.month !== F.op.slice(0, 7) ? `<div class="mut sm" style="text-align:center">Entra en la cuenta el ${fecha(F.op)} y cuenta en ${mes(F.month).toLowerCase()}</div>` : ''}
      ${antes ? `<div class="mut sm" style="text-align:center">Es anterior al saldo que pusiste el ${fecha(a.balanceDate)}: queda en el histórico y no lo cambia.</div>` : ''}
      <div class="err" role="alert">${esc(F.err)}</div><button class="btn" data-a="guarda">${F.id ? 'Guardar cambios' : 'Guardar ' + TIPO[F.type][0].toLowerCase()}</button>`;
  }
  function verImporte(t) { if (!t) return '0'; const [e, d] = t.split(','); return e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d !== undefined ? ',' + d : ''); }
  function miParte() { const a = B.centimos(F.amt || '0') || 0, d = B.centimos(F.advAmt || '0'); return d === null ? 'Escribe un importe, por ejemplo 15,00' : d > a ? 'Es más de lo que has pagado' : 'Cuenta como gasto mío: ' + E(a - d); }
  function guarda() {
    const no = (e) => { F.err = e; pintar(); const x = $('.err'); if (x) x.scrollIntoView({ block: 'center' }); };
    const a = B.centimos(F.amt || '0'), h = B.hoy();
    if (!a) return no('Escribe el importe.');
    if (!F.acc) return no('Elige una cuenta.');
    if (F.type === 'transferencia' && !F.accTo) return no('Elige en qué cuenta entra el dinero.');
    if (F.type === 'transferencia' && F.accTo === F.acc) return no('Las dos cuentas tienen que ser distintas.');
    const ef = F.status === 'realizado' ? F.ef || h : F.ef;
    if (F.status === 'realizado' && ef > h) return no('La fecha efectiva aún no ha llegado. Cámbiala o marca el movimiento como previsto o retenido.');
    let adv = null; const old = F.id && by(st.movs, F.id);
    if (F.type === 'gasto' && F.adv) {
      const d = B.centimos(F.advAmt || '0'); if (!F.advC) return no('Elige quién te lo debe.'); if (!d || d < 0) return no('Escribe cuánto te debe.'); if (d > a) return no('No te puede deber más de lo que has pagado.'); adv = { contact: F.advC, amount: d };
    }
    const dev = old ? B.suma(st.movs.filter((m) => m.refundOf === old.id && B.vivo(m)), (m) => m.amount) : 0;
    if (dev && (!adv || adv.amount < dev)) return no('Ya te han devuelto ' + E(dev) + ' de este adelanto. Elimina antes esas devoluciones.');
    const t = F.type === 'transferencia', f = F;
    const d = { type: F.type, amount: a, op: F.op, ef, month: F.month, cat: t ? null : F.cat, sub: t ? null : F.sub, contact: t ? null : F.contact, block: t ? null : F.block, acc: F.acc, accTo: t ? F.accTo : null, adv, desc: F.desc.trim(), status: F.status };
    F = null; S.pop();
    commit(old ? 'Cambios guardados' : TIPO[f.type][0] + (t ? ' guardada' : ' guardado'), () => {
      if (old) { if (d.status === 'realizado' && old.status !== 'realizado') d.realizedAt = Date.now(); Object.assign(old, d); }
      else st.movs.push(Object.assign({ id: B.id(), created: Date.now(), realizedAt: d.status === 'realizado' ? Date.now() : null, refundOf: null }, d));
    });
  }

  // ---- Paneles inferiores ----
  const top = (t) => `<div class="top"><h2 id="sht">${t}</h2><button class="ic" data-a="cierra" aria-label="Cerrar">${ic('x')}</button></div>`;
  const H = {
    ver(id) {
      const m = by(st.movs, id); if (!m) return '';
      const [n, , k] = TIPO[m.type], d = B.debe(st, m), dv = st.movs.filter((r) => r.refundOf === m.id), pend = m.status === 'previsto' || m.status === 'retenido';
      return top(esc(titulo(m))) + `<div class="mid ${k}">${m.type === 'gasto' ? '−' : m.type === 'ingreso' ? '+' : ''}${E(m.amount)}</div><div class="card" style="padding:0;gap:9px">${kv('Tipo', m.refundOf ? 'Devolución de un adelanto' : n)}${kv('Estado', estado(m), m.status === 'realizado' ? '' : 'sav')}${kv('Fecha de operación', fecha(m.op))}${kv('Fecha efectiva', fecha(m.ef))}${m.refundOf ? '' : kv('Mes de presupuesto', mes(m.month))}
        ${m.type === 'transferencia' ? kv('Sale de', esc(acc(m.acc).name)) + kv('Entra en', esc(acc(m.accTo).name)) : (m.refundOf ? '' : kv('Categoría', esc(catTxt(m.cat, m.sub))) + kv('Corriente o extra', m.block === 'extra' ? 'Extra' : 'Corriente')) + (con(m.contact) ? kv(m.type === 'gasto' ? 'Destinatario' : 'Origen', esc(con(m.contact).name)) : '') + kv('Cuenta', esc(acc(m.acc).name))}
        ${m.desc ? kv('Descripción', esc(m.desc)) : ''}${m.adv ? kv('Me lo debe', esc((con(m.adv.contact) || { name: '—' }).name) + ' · ' + E(m.adv.amount)) + kv('Gasto mío', E(B.mio(m))) + dv.map((r) => kv('Devuelto el ' + fecha(r.op), E(r.amount), 'inc')).join('') + kv('Queda por devolver', E(d), d > 0 ? 'sav' : '') : ''}</div>
        ${pend ? `<div class="two"><button class="btn" data-a="confirmar" data-v="${id}">${m.type === 'gasto' ? 'Ya cobrado' : 'Ya hecho'}</button><button class="btn b2" data-a="cancela" data-v="${id}">Cancelar pago</button></div>`.replace('Cancelar pago', m.type === 'gasto' ? 'Se ha cancelado' : 'No va a llegar') : ''}
        ${d > 0 ? `<button class="btn" data-a="devol" data-v="${id}">Me lo han devuelto</button>` : ''}
        <div class="two"><button class="btn b2" data-a="edita" data-v="${id}">Editar</button>${m.refundOf ? `<button class="btn b2" data-a="ver" data-v="${esc(m.refundOf)}">Ver el adelanto</button>` : `<button class="btn b2" data-a="duplica" data-v="${id}">Duplicar</button>`}</div><button class="btn del" data-a="borra" data-v="${id}">Eliminar</button>`;
    },
    confirma(a) {
      const m = by(st.movs, a.id);
      return top('Confirmar ' + esc(titulo(m))) + `<div class="mut">Corrige el importe o la fecha si no coinciden con el banco.</div><label class="field"><span class="k">Importe final</span><input type="text" id="s-amt" inputmode="decimal" value="${esc(a.amt)}" data-i="s.amt"></label>${campoF('Fecha efectiva', a.ef, 's.ef')}<div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="confirmaOk">Confirmar</button>`;
    },
    devol(a) { return top(a.edit ? 'Editar devolución' : 'Me lo han devuelto') + `<label class="field"><span class="k">Importe</span><input type="text" id="s-amt" inputmode="decimal" value="${esc(a.amt)}" data-i="s.amt"></label>${campoF('Fecha', a.ef, 's.ef')}<div class="field"><span class="k">Entra en</span><span class="val">${nomAcc(a.acc)}</span><select class="over" data-c="s.acc" aria-label="Cuenta">${optAcc(a.acc)}</select></div><div class="mut sm">Sube el saldo, pero no cuenta como ingreso.</div><div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="devolOk">Guardar</button>`; },
    elige(k) {
      if (k === 'acc' || k === 'accTo') return top(k === 'accTo' ? 'Entra en' : F.type === 'transferencia' ? 'Sale de' : 'Cuenta') + `<div>${st.accounts.filter((a) => !a.archived || a.id === F[k]).map((a) => `<button class="li" data-a="pon" data-v="${k}:${a.id}"><span class="dot" style="background:${a.color}"></span><span class="t">${esc(a.name)}</span>${F[k] === a.id ? `<span class="link">${ic('check', 20, 2.4)}</span>` : ''}</button>`).join('')}</div>`;
      if (k === 'cat') return top('Categoría') + st.cats.filter((c) => c.kind === F.type && !c.archived).map((c) => `<div><button class="li" data-a="cat" data-v="${c.id}:"><span class="ci" style="color:${c.color}">${ic(c.icon, 19)}</span><span class="t">${esc(c.name)}</span></button><div class="chips">${c.subs.filter((s) => !s.archived).map((s) => chip(esc(s.name), 'cat', c.id + ':' + s.id, F.cat === c.id && F.sub === s.id)).join('')}</div></div>`).join('');
      return top(k === 'advC' ? '¿Quién te lo debe?' : F.type === 'gasto' ? 'Destinatario' : 'Origen') + `<input class="inp" id="s-q" type="text" autocomplete="off" maxlength="60" placeholder="Busca o escribe uno nuevo" aria-label="Nombre" value="${esc(sheet.q || '')}" data-i="cq"><div id="cl">${contactosLista(k)}</div>`;
    },
    filtros() {
      const c = cat(flt.cat), sel = (k, t, v, o) => `<div class="field"><span class="k">${t}</span><span class="val ${flt[k] ? '' : 'mut'}">${v}</span><select class="over" data-c="flt.${k}" aria-label="${t}"><option value="">Todos</option>${o}</select></div>`, op = (l, k) => l.map((x) => `<option value="${x.id}" ${x.id === flt[k] ? 'selected' : ''}>${esc(x.name)}</option>`).join(''), en = (o, k) => Object.keys(o).map((x) => `<option value="${x}" ${x === flt[k] ? 'selected' : ''}>${o[x]}</option>`).join('');
      const BL = { corriente: 'Corriente', extra: 'Extra' };
      return top('Filtros') + `<div>${campoF('Desde', flt.from, 'flt.from').replace('Pendiente', 'Sin límite').replace('val sav', 'val mut')}${campoF('Hasta', flt.to, 'flt.to').replace('Pendiente', 'Sin límite').replace('val sav', 'val mut')}
        ${sel('cat', 'Categoría', c ? esc(c.name) : 'Todas', op(st.cats.map((x) => ({ id: x.id, name: x.name + (x.kind === 'ingreso' ? ' (ingreso)' : '') })), 'cat'))}${c && c.subs.length ? sel('sub', 'Subcategoría', by(c.subs, flt.sub) ? esc(by(c.subs, flt.sub).name) : 'Todas', op(c.subs, 'sub')) : ''}
        ${sel('contact', 'Destinatario u origen', con(flt.contact) ? esc(con(flt.contact).name) : 'Todos', op([...st.contacts].sort((a, b) => a.name.localeCompare(b.name, 'es')), 'contact'))}${sel('acc', 'Cuenta', flt.acc ? esc(acc(flt.acc).name) : 'Todas', op(st.accounts, 'acc'))}${sel('block', 'Corriente o extra', BL[flt.block] || 'Todos', en(BL, 'block'))}${sel('status', 'Estado', ESTADO[flt.status] || 'Todos', en(ESTADO, 'status'))}
        <label class="field"><span class="grow">Solo adelantos</span><input type="checkbox" data-c="flt.adv" ${flt.adv ? 'checked' : ''}></label><label class="field"><span class="grow">Solo por confirmar</span><input type="checkbox" data-c="flt.ven" ${flt.ven ? 'checked' : ''}></label></div><button class="btn" data-a="cierra">Ver ${B.filtrar(st, flt).length} movimientos</button><button class="btn b2" data-a="limpia">Quitar filtros</button>`;
    },
    saldo(a) { return top('Saldo de ' + esc(acc(a.id).name)) + `<div class="mut">Escribe el saldo que ves en el banco. Lo que apuntes a partir de ahora lo irá cambiando; lo anterior no.</div><label class="field"><span class="k">Saldo</span><input type="text" id="s-amt" inputmode="${a.neg ? 'text' : 'decimal'}" placeholder="0,00" value="${esc(a.amt)}" data-i="s.amt"></label>${campoF('Fecha', a.ef, 's.ef')}<div class="mut sm">Si hay compras retenidas, el banco suele enseñar dos cifras: usa la que todavía no las descuenta.</div><div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="saldoOk">Guardar saldo</button>`; },
    cuenta(a) {
      const x = a.id && acc(a.id);
      return top(a.id ? 'Editar cuenta' : 'Nueva cuenta') + `<label class="field"><span class="k">Nombre</span><input type="text" id="s-name" maxlength="40" value="${esc(a.name)}" data-i="s.name"></label><div class="field"><span class="k">Tipo</span><span class="val">${esc(a.type)}</span><select class="over" data-c="s.type" aria-label="Tipo">${['Día a día', 'Ahorro', 'Efectivo'].map((t) => `<option ${t === a.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div><label class="field"><span class="k">Descripción</span><input type="text" id="s-desc" maxlength="80" placeholder="Opcional" value="${esc(a.desc)}" data-i="s.desc"></label>${colores(a.color)}<div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="cuentaOk">Guardar</button>
        ${x ? `<label class="field"><span class="grow">Usar por defecto al añadir</span><input type="checkbox" data-c="defecto" ${st.settings.defaultAccount === a.id ? 'checked disabled' : ''}></label><div class="two"><button class="btn b2" data-a="mueveCta" data-v="-1">Subir</button><button class="btn b2" data-a="mueveCta" data-v="1">Bajar</button></div><button class="btn b2" data-a="archivaCta">${x.archived ? 'Recuperar' : 'Archivar'}</button>` : ''}`;
    },
    aspecto() { const c = cat(S[S.length - 1].arg); return top('Icono y color') + `<div class="chips">${CAT_ICONS.map((i) => `<button class="ig ${i === c.icon ? 'on' : ''}" aria-label="Icono ${i}" aria-pressed="${i === c.icon}" data-a="catIcono" data-v="${i}">${ic(i)}</button>`).join('')}</div>${colores(c.color, 'catColor')}<button class="btn" data-a="cierra">Listo</button>`; },
    nuevaCat(a) { return top('Nueva categoría') + `<input class="inp" id="s-name" type="text" maxlength="40" placeholder="Nombre" aria-label="Nombre" value="${esc(a.name)}" data-i="s.name"><div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="nuevaCatOk">Crear</button>`; },
    sub(a) {
      const c = cat(S[S.length - 1].arg);
      return top(a.id ? 'Editar subcategoría' : 'Nueva subcategoría') + `<input class="inp" id="s-name" type="text" maxlength="40" placeholder="Nombre" aria-label="Nombre" value="${esc(a.name)}" data-i="s.name"><div class="seg">${[['', 'Como la categoría'], ['corriente', 'Corriente'], ['extra', 'Extra']].map(([k, t]) => `<button class="${(a.block || '') === k ? 'on' : ''}" aria-pressed="${(a.block || '') === k}" data-a="subBloque" data-v="${k}">${t}</button>`).join('')}</div><div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="subOk">Guardar</button>${a.id ? `<div class="two"><button class="btn b2" data-a="mueveSub" data-v="-1">Subir</button><button class="btn b2" data-a="mueveSub" data-v="1">Bajar</button></div><button class="btn b2" data-a="archivaSub">${by(c.subs, a.id).archived ? 'Recuperar' : 'Archivar'}</button><button class="btn del" data-a="borraSub">Eliminar subcategoría</button>` : ''}`;
    },
    mueve(a) { const l = st.cats.filter((c) => c.kind === a.kind); return top('¿Dónde pongo sus movimientos?') + `<div class="mut">${a.n === 1 ? 'Hay 1 movimiento' : 'Hay ' + a.n + ' movimientos'} en «${esc(a.name)}». Elige a dónde van antes de eliminarla.</div>` + l.map((c) => (c.id === a.cat && !a.sub ? '' : `<div><button class="li" data-a="mueveA" data-v="${c.id}:"><span class="ci" style="color:${c.color}">${ic(c.icon, 19)}</span><span class="t">${esc(c.name)}</span></button><div class="chips">${c.subs.filter((s) => s.id !== a.sub).map((s) => chip(esc(s.name), 'mueveA', c.id + ':' + s.id)).join('')}</div></div>`)).join(''); },
    contacto(a) { return top(a.id ? 'Editar' : 'Añadir destinatario u origen') + `<input class="inp" id="s-name" type="text" maxlength="60" placeholder="Nombre" aria-label="Nombre" value="${esc(a.name)}" data-i="s.name"><div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="contactoOk">Guardar</button>${a.id ? '<button class="btn del" data-a="borraCon">Eliminar</button>' : ''}`; },
    pregunta(a) { return top(esc(a.t)) + `<div class="mut">${esc(a.d)}</div>${a.b.map((b, i) => `<button class="btn ${b.c || ''}" data-a="resp" data-v="${i}">${esc(b.t)}</button>`).join('')}`; }
  };
  const optAcc = (v) => st.accounts.filter((a) => !a.archived || a.id === v).map((a) => `<option value="${a.id}" ${a.id === v ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
  const colores = (v, a = 'color') => `<div class="chips" style="gap:4px">${COL.map((c, i) => `<button class="sw ${c === v ? 'on' : ''}" aria-label="Color ${i + 1}" aria-pressed="${c === v}" data-a="${a}" data-v="${c}"><span style="background:${c}"></span></button>`).join('')}</div>`;
  function contactosLista(k) {
    const q = B.norm(sheet.q).trim(), usos = {}; for (const m of st.movs) if (m.contact) usos[m.contact] = (usos[m.contact] || 0) + 1;
    const l = st.contacts.filter((c) => B.norm(c.name).includes(q)).sort((a, b) => (usos[b.id] || 0) - (usos[a.id] || 0) || a.name.localeCompare(b.name, 'es')).slice(0, 30), igual = st.contacts.some((c) => B.norm(c.name) === q);
    return (q && !igual ? `<button class="li" data-a="creaCon" data-v="${k}"><span class="link">${ic('plus', 20, 2)}</span><span class="t">Crear «${esc(sheet.q.trim())}»</span></button>` : '') + l.map((c) => `<button class="li" data-a="pon" data-v="${k}:${c.id}"><span class="t">${esc(c.name)}</span>${F[k] === c.id ? `<span class="link">${ic('check', 20, 2.4)}</span>` : ''}</button>`).join('') + (F[k] ? `<button class="li mut" data-a="pon" data-v="${k}:"><span class="t">Dejar vacío</span></button>` : '') + (!q && !l.length ? '<div class="mut" style="padding:8px 0">Escribe un nombre para crear el primero.</div>' : '');
  }
  const pregunta = (t, d, b) => { sheet = { k: 'pregunta', arg: { t, d, b } }; pintar(); };

  // ---- Dibujar ----
  let ultimo = '';
  function pintar() {
    const s = S[S.length - 1], solo = /^(form|inicial|reimp)$/.test(s.v), app = $('#app'), nueva = S.length + s.v + (s.arg || '') + (s.p || '');
    app.innerHTML = P[s.v](s); app.className = solo ? 'solo' : '';
    const raiz = S[0].v, nav = $('#nav'); nav.hidden = solo;
    nav.innerHTML = `<div class="cap">${[['inicio', 'casa', 'Inicio'], ['movs', 'movs', 'Movimientos'], ['pres', 'pie', 'Presupuestos'], ['aho', 'pig', 'Ahorros'], ['mas', 'mas', 'Más']].map(([v, i, t]) => `<button class="${raiz === v ? 'on' : ''}" ${raiz === v ? 'aria-current="page"' : ''} aria-label="${t}" title="${t}" data-a="tab" data-v="${v}">${ic(i, 24, raiz === v ? 2 : 1.7)}</button>`).join('')}</div><button class="plus" data-a="nuevo" aria-label="Añadir movimiento" title="Añadir movimiento">${ic('plus', 28, 2.4)}</button>`;
    const box = $('#sheet'), y = box.querySelector('.sh') ? box.querySelector('.sh').scrollTop : 0, antes = box.dataset.k;
    if (sheet) {
      box.innerHTML = `<div class="veil" data-a="cierra"></div><div class="sh" role="dialog" aria-modal="true" aria-labelledby="sht" tabindex="-1" ${antes === sheet.k ? 'style="animation:none"' : ''}>${H[sheet.k](sheet.arg)}</div>`;
      const d = box.querySelector('.sh'); if (antes === sheet.k) d.scrollTop = y; else d.focus({ preventScroll: true });
      box.dataset.k = sheet.k; document.documentElement.style.overflow = 'hidden'; app.inert = nav.inert = true;
    } else { box.innerHTML = ''; box.dataset.k = ''; document.documentElement.style.overflow = ''; app.inert = nav.inert = false; }
    document.documentElement.dataset.tema = st.settings.theme; const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = st.settings.theme === 'claro' ? '#EEF2F6' : '#12161C';
    $('#toast').className = sheet || solo ? 'arriba' : '';
    if (ultimo && nueva !== ultimo) scrollTo(0, s.y || 0); ultimo = nueva; vigila();
  }

  // ---- Acciones ----
  const err = (t) => { sheet.arg.err = t; pintar(); };
  const swap = (l, x, k, ok = () => true) => { let i = l.indexOf(x), j = i + k; while (l[j] && !ok(l[j])) j += k; if (l[j]) { l.splice(i, 1); l.splice(j, 0, x); } };
  const ponCat = (k) => { const [c, s] = k.split(':'); F.cat = c; F.sub = s || null; if (!F.blockT) F.block = B.bloque(st, c, F.sub); mesF(); };
  const mesF = () => { if (F.monthT) return; const c = cat(F.cat); F.month = B.addMonths(F.op.slice(0, 7), c && c.shift ? c.shift : 0); };
  const A = {
    tab(v) { sheet = null; F = I = null; if (S.length === 1 && S[0].v === v) scrollTo(0, 0); limite = 100; S = [{ v }]; pintar(); scrollTo(0, 0); },
    ir(v) { const [a, b] = v.split(':'); limite = 100; abrir(a, b); }, atras, cierra() { cerrar(); pintar(); },
    subtab(v) { S[S.length - 1].p = v; pintar(); }, mas() { limite += 200; pintar(); },
    verPend() { flt = { ven: true }; A.tab('movs'); },
    deshacer() { const u = toast.undo; $('#toast').innerHTML = ''; toast.undo = null; if (u) { cerrar(); if (F) { F = null; S.pop(); } u(); } },
    tema() { st.settings.theme = st.settings.theme === 'claro' ? 'oscuro' : 'claro'; persistir(); pintar(); },
    // Formulario
    nuevo() { if (!st.accounts.some((a) => !a.archived)) return pregunta('Primero, una cuenta', 'Crea la cuenta desde la que pagas. Puede ser un banco o el dinero en efectivo.', [{ t: 'Crear cuenta', f() { A.editCuenta(''); } }]); F = nuevoForm(); abrir('form'); },
    ftype(v) { if (F.id && by(st.movs, F.id).type !== v && st.movs.some((m) => m.refundOf === F.id)) { F.err = 'Este adelanto ya tiene devoluciones: no puede cambiar de tipo.'; return pintar(); } if (v !== F.type) { F.type = v; F.cat = F.sub = null; F.blockT = false; F.block = v === 'ingreso' ? 'extra' : 'corriente'; mesF(); if (v === 'transferencia' && !F.accTo) { const o = st.accounts.filter((a) => !a.archived && a.id !== F.acc); if (o.length === 1) F.accTo = o[0].id; } } F.err = ''; pintar(); },
    tecla(k) {
      let t = F.amt; F.err = '';
      if (k === 'b') t = t.slice(0, -1); else if (k === ',') { if (!t.includes(',')) t = (t || '0') + ','; }
      else { const [e, d] = t.split(','); if (d !== undefined ? d.length < 2 : e.length < 7) t = (t === '0' ? '' : t) + k; }
      F.amt = t; const a = $('.amt'); a.textContent = verImporte(t) + ' €'; a.classList.toggle('z', !t); a.setAttribute('aria-label', 'Importe: ' + (t || '0') + ' euros'); const er = $('.err'); if (er) er.textContent = '';
    },
    importe() { F.more = false; pintar(); }, masOp() { F.more = true; pintar(); },
    cat(k) { ponCat(k); if (sheet) cerrar(); pintar(); }, elige(k) { panel('elige', k); const q = $('#s-q'); if (q) q.focus(); },
    pon(v) { const [k, i] = v.split(':'); F[k] = i || null; cerrar(); pintar(); },
    creaCon(k) { const c = { id: B.id(), name: sheet.q.trim() }; st.contacts.push(c); persistir(); F[k] = c.id; cerrar(); pintar(); },
    fblock() { F.block = F.block === 'extra' ? 'corriente' : 'extra'; F.blockT = true; pintar(); },
    efPend() { F.ef = null; F.efT = true; pintar(); }, guarda,
    // Movimiento
    ver(id) { panel('ver', id); },
    edita(id) { const m = by(st.movs, id); if (m.refundOf) { sheet = { k: 'devol', arg: { edit: id, id: m.refundOf, amt: txtImporte(m.amount), ef: m.op, acc: m.acc } }; return pintar(); } F = formDe(m); abrir('form'); },
    duplica(id) { F = formDe(by(st.movs, id), true); abrir('form'); },
    confirmar(id) { const m = by(st.movs, id), h = B.hoy(); panel('confirma', { id, amt: txtImporte(m.amount), ef: m.ef && m.ef < h ? m.ef : h }); },
    confirmaOk() {
      const a = sheet.arg, c = B.centimos(a.amt), m = by(st.movs, a.id); if (!c || c < 0) return err('Escribe el importe, por ejemplo 36,50.'); if (a.ef > B.hoy()) return err('Esa fecha todavía no ha llegado.');
      if (m.adv && c < m.adv.amount) return err('No puede ser menos de lo que te deben: ' + E(m.adv.amount) + '.');
      cerrar(); commit('Confirmado', () => B.realizar(m, a.ef, c));
    },
    cancela(id) { const m = by(st.movs, id); if (st.movs.some((r) => r.refundOf === id && B.vivo(r))) return pregunta('Ya te han devuelto dinero', 'Elimina antes las devoluciones de este adelanto.', [{ t: 'Entendido', c: 'b2', f() {} }]); cerrar(); commit('Cancelado: ya no cuenta', () => { m.status = 'cancelado'; }); },
    borra(id) {
      const n = st.movs.filter((m) => m.refundOf === id).length, f = () => commit('Movimiento eliminado', () => { st.movs = st.movs.filter((m) => m.id !== id && m.refundOf !== id); });
      if (n) return pregunta('¿Eliminar también las devoluciones?', `Este adelanto tiene ${n === 1 ? 'una devolución apuntada' : n + ' devoluciones apuntadas'}. Se eliminarán a la vez.`, [{ t: 'Eliminar todo', f }, { t: 'No eliminar', c: 'b2', f() {} }]);
      cerrar(); f();
    },
    devol(id) { const m = by(st.movs, id); sheet = { k: 'devol', arg: { id, amt: txtImporte(B.debe(st, m)), ef: B.hoy(), acc: m.acc } }; pintar(); },
    devolOk() {
      const a = sheet.arg, m = by(st.movs, a.id), c = B.centimos(a.amt), old = a.edit && by(st.movs, a.edit), max = B.debe(st, m) + (old && B.vivo(old) ? old.amount : 0);
      if (!c || c < 0) return err('Escribe el importe, por ejemplo 15,00.'); if (c > max) return err('Solo quedaban ' + E(max) + ' por devolver.'); if (a.ef > B.hoy()) return err('Esa fecha todavía no ha llegado.');
      cerrar(); commit('Devolución guardada', () => { const d = { amount: c, op: a.ef, ef: a.ef, month: a.ef.slice(0, 7), acc: a.acc }; if (old) Object.assign(old, d); else st.movs.push(Object.assign({ id: B.id(), created: Date.now(), realizedAt: Date.now(), type: 'ingreso', cat: null, sub: null, contact: m.adv.contact, block: null, accTo: null, adv: null, desc: '', status: 'realizado', refundOf: m.id }, d)); });
    },
    filtros() { panel('filtros'); }, limpia() { flt = {}; cerrar(); pintar(); },
    // Cuentas
    saldo(id) { const a = acc(id); panel('saldo', { id, amt: a.balance === null ? '' : (B.saldos(st, a).real < 0 ? '-' : '') + txtImporte(Math.abs(B.saldos(st, a).real)), ef: B.hoy(), neg: a.balance !== null && a.balance < 0 }); },
    saldoOk() { const a = sheet.arg, c = B.centimos(a.amt); if (c === null) return err('Escribe el saldo, por ejemplo 742,10.'); if (a.ef > B.hoy()) return err('La fecha no puede ser futura.'); cerrar(); commit('Saldo guardado', () => Object.assign(acc(a.id), { balance: c, balanceDate: a.ef, setAt: Date.now() })); },
    editCuenta(id) { const a = id ? acc(id) : { name: '', type: 'Día a día', desc: '', color: B.COLC[st.accounts.length % B.COLC.length] }; panel('cuenta', { id, name: a.name, type: a.type, desc: a.desc, color: a.color }); },
    cuentaOk() { const a = sheet.arg, n = a.name.trim(); if (!n) return err('Ponle un nombre.'); if (st.accounts.some((x) => x.id !== a.id && B.norm(x.name) === B.norm(n))) return err('Ya hay una cuenta con ese nombre.'); const nid = B.id(); cerrar(); commit('Cuenta guardada', () => { const d = { name: n, type: a.type, desc: a.desc.trim(), color: a.color }; if (a.id) Object.assign(acc(a.id), d); else { st.accounts.push(Object.assign({ id: nid, balance: null, balanceDate: null, setAt: 0, archived: false }, d)); if (!st.accounts.some((x) => x.id === st.settings.defaultAccount)) st.settings.defaultAccount = nid; } }); if (!a.id) abrir('cuenta', nid); },
    mueveCta(k) { const a = acc(sheet.arg.id); swap(st.accounts, a, +k, (x) => x.archived === a.archived); persistir(); pintar(); toast('Orden cambiado'); },
    archivaCta() { const a = acc(sheet.arg.id); if (!a.archived && a.id === st.settings.defaultAccount) return err('Es tu cuenta por defecto. Elige antes otra.'); cerrar(); commit(a.archived ? 'Cuenta recuperada' : 'Cuenta archivada: sus movimientos se conservan', () => { a.archived = !a.archived; }); },
    color(c) { sheet.arg.color = c; pintar(); },
    // Categorías
    catBloque(b) {
      const c = cat(S[S.length - 1].arg); if (c.block === b) return; const l = st.movs.filter((m) => m.cat === c.id && m.block !== b && !(by(c.subs, m.sub) && by(c.subs, m.sub).block)), t = b === 'extra' ? 'Extra' : 'Corriente';
      const f = (todo) => () => commit('Ahora es ' + t, () => { c.block = b; if (todo) for (const m of st.movs) if (l.some((x) => x.id === m.id)) m.block = b; });
      if (!l.length) return f()(); pregunta('¿Cambio también los anteriores?', `${l.length === 1 ? 'Hay 1 movimiento' : 'Hay ' + l.length + ' movimientos'} de «${c.name}» que no ${l.length === 1 ? 'es' : 'son'} ${t}.`, [{ t: 'Solo los nuevos', f: f() }, { t: 'También los anteriores', c: 'b2', f: f(1) }]);
    },
    aspecto() { panel('aspecto'); }, catIcono(i) { cat(S[S.length - 1].arg).icon = i; persistir(); pintar(); }, catColor(c) { cat(S[S.length - 1].arg).color = c; persistir(); pintar(); },
    nuevaCat(kind) { panel('nuevaCat', { kind, name: '' }); $('#s-name').focus(); },
    nuevaCatOk() { const a = sheet.arg, n = a.name.trim(); if (!n) return err('Ponle un nombre.'); if (st.cats.some((c) => c.kind === a.kind && B.norm(c.name) === B.norm(n))) return err('Ya existe esa categoría.'); const c = { id: B.id(), kind: a.kind, name: n, block: 'extra', icon: 'estrella', color: COL[8], shift: 0, archived: false, subs: [] }; cerrar(); st.cats.push(c); persistir(); abrir('cat', c.id); },
    mueveCat(k) { const c = cat(S[S.length - 1].arg); swap(st.cats, c, +k, (x) => x.kind === c.kind); persistir(); toast('Orden cambiado'); },
    archivaCat() { const c = cat(S[S.length - 1].arg); commit(c.archived ? 'Categoría recuperada' : 'Categoría archivada', () => { c.archived = !c.archived; }); },
    borraCat() { const c = cat(S[S.length - 1].arg), n = st.movs.filter((m) => m.cat === c.id).length; if (n) return panel('mueve', { cat: c.id, sub: null, n, name: c.name, kind: c.kind }); S.pop(); commit('Categoría eliminada', () => { st.cats = st.cats.filter((x) => x !== c); if (flt.cat === c.id) flt.cat = flt.sub = null; }); },
    mueveA(v) {
      const a = sheet.arg, [c, s] = v.split(':'); cerrar(); if (!a.sub) S.pop();
      commit('Movimientos movidos', () => { for (const m of st.movs) if (m.cat === a.cat && (!a.sub || m.sub === a.sub)) { m.cat = c; m.sub = s || null; } if (a.sub) { const x = cat(a.cat); x.subs = x.subs.filter((y) => y.id !== a.sub); } else st.cats = st.cats.filter((x) => x.id !== a.cat); flt.cat = flt.sub = null; });
    },
    sub(id) { const x = id && by(cat(S[S.length - 1].arg).subs, id); panel('sub', { id, name: x ? x.name : '', block: x ? x.block : null }); if (!id) $('#s-name').focus(); },
    subBloque(b) { sheet.arg.block = b || null; pintar(); },
    subOk() {
      const a = sheet.arg, c = cat(S[S.length - 1].arg), n = a.name.trim(); if (!n) return err('Ponle un nombre.'); if (c.subs.some((s) => s.id !== a.id && B.norm(s.name) === B.norm(n))) return err('Ya existe en esta categoría.');
      const x = a.id && by(c.subs, a.id), b = a.block || c.block, l = x && (x.block || c.block) !== b ? st.movs.filter((m) => m.sub === x.id && m.block !== b).map((m) => m.id) : [];
      const f = (todo) => () => commit('Subcategoría guardada', () => { if (x) { x.name = n; x.block = a.block; } else c.subs.push({ id: B.id(), name: n, block: a.block, archived: false }); if (todo) for (const m of st.movs) if (l.includes(m.id)) m.block = b; });
      if (l.length) return pregunta('¿Cambio también los anteriores?', `Hay ${l.length} de «${n}» con el tipo de antes.`, [{ t: 'Solo los nuevos', f: f() }, { t: 'También los anteriores', c: 'b2', f: f(1) }]); cerrar(); f()();
    },
    mueveSub(k) { const c = cat(S[S.length - 1].arg); swap(c.subs, by(c.subs, sheet.arg.id), +k); persistir(); pintar(); toast('Orden cambiado'); },
    archivaSub() { const x = by(cat(S[S.length - 1].arg).subs, sheet.arg.id); cerrar(); commit(x.archived ? 'Subcategoría recuperada' : 'Subcategoría archivada', () => { x.archived = !x.archived; }); },
    borraSub() { const c = cat(S[S.length - 1].arg), x = by(c.subs, sheet.arg.id), n = st.movs.filter((m) => m.sub === x.id).length; if (n) return panel('mueve', { cat: c.id, sub: x.id, n, name: x.name, kind: c.kind }); cerrar(); commit('Subcategoría eliminada', () => { c.subs = c.subs.filter((y) => y !== x); if (flt.sub === x.id) flt.sub = null; }); },
    // Contactos
    contacto(id) { panel('contacto', { id, name: id ? con(id).name : '' }); if (!id) $('#s-name').focus(); },
    contactoOk() { const a = sheet.arg, n = a.name.trim(); if (!n) return err('Escribe un nombre.'); if (st.contacts.some((c) => c.id !== a.id && B.norm(c.name) === B.norm(n))) return err('Ya existe.'); cerrar(); commit('Guardado', () => { if (a.id) con(a.id).name = n; else st.contacts.push({ id: B.id(), name: n }); }); },
    borraCon() {
      const id = sheet.arg.id, c = con(id), d = st.movs.filter((m) => m.adv && m.adv.contact === id).length, n = st.movs.filter((m) => m.contact === id).length, f = () => commit('Eliminado', () => { st.contacts = st.contacts.filter((x) => x.id !== id); for (const m of st.movs) if (m.contact === id) m.contact = null; if (flt.contact === id) flt.contact = null; });
      if (d) return err('Tiene adelantos apuntados. Cambia antes esos movimientos.'); if (!n) { cerrar(); return f(); } pregunta(`¿Eliminar «${c.name}»?`, `${n === 1 ? 'Un movimiento se quedará' : n + ' movimientos se quedarán'} sin destinatario u origen.`, [{ t: 'Eliminar', f }, { t: 'No eliminar', c: 'b2', f() {} }]);
    },
    resp(i) { const b = sheet.arg.b[i]; cerrar(); pintar(); b.f(); },
    // Excel
    async xlsx(q) { baja(XL.exportar(st, cuales(q), q === 'todo'), nomX(q) + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); },
    async csv(q) { baja(XL.exportarCsv(st, cuales(q)), nomX(q) + '.csv', 'text/csv;charset=utf-8'); },
    modo(m) { I.modo = m; calculaR(); pintar(); }, importa() { aplica(I.r.st, `${I.r.nuevos} movimientos importados`); },
    reimporta() { const r = I.r, n = r.nuevos + (I.modo === 'añadir' ? 0 : r.cambian), f = () => aplica(r.st, 'Archivo importado'); if (I.modo === 'sustituir' && r.faltan) return pregunta('¿Sustituir todo?', `${r.faltan === 1 ? 'Un movimiento que tienes ahora no está' : r.faltan + ' movimientos que tienes ahora no están'} en el archivo y desaparecerá${r.faltan === 1 ? '' : 'n'}. Podrás volver atrás desde «Copia de seguridad».`, [{ t: 'Sustituir', f }, { t: 'No sustituir', c: 'b2', f() {} }]); if (n || I.modo === 'sustituir' || I.modo === 'actualizar') f(); },
    // Copias
    async haceCopia() {
      const nombre = 'bunkai-copia-' + B.hoy() + '.json', txt = B.copia(st);
      try {
        const cl = self.claude && self.claude.use ? await self.claude.use('downloads') : null;
        if (cl) await cl.save({ filename: nombre, data: txt });
        else { const u = URL.createObjectURL(new Blob([txt], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
        st.settings.lastBackup = new Date().toISOString(); persistir(); pintar(); toast('Copia creada: ' + nombre);
      } catch (e) { toast('No se ha guardado la copia'); }
    },
    async vuelveAntes() { const p = await Store.leer('antes'); if (!p) return; B.migrar(p); const ahora = structuredClone(st); await Store.guardar('antes', ahora); st = p; persistir(); S = [{ v: 'inicio' }]; pintar(); toast('Has vuelto a lo que había antes'); }
  };
  // ---- Importar y exportar ----
  const cuales = (q) => (q === 'todo' ? B.filtrar(st, {}) : B.filtrar(st, flt)), nomX = (q) => 'bunkai-' + (q === 'todo' ? 'movimientos' : 'filtrados') + '-' + B.hoy();
  async function baja(data, nombre, tipo) {
    try {
      const cl = self.claude && self.claude.use ? await self.claude.use('downloads') : null, bl = new Blob([data], { type: tipo });
      if (cl) await cl.save({ filename: nombre, data: bl }); else { const u = URL.createObjectURL(bl), a = document.createElement('a'); a.href = u; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
      toast('Archivo creado: ' + nombre); return true;
    } catch (e) { toast('No se ha guardado el archivo'); return false; }
  }
  async function abreExcel(file) {
    try { const a = await XL.abrir(file); if (a.tipo === 'inicial') { I = { items: a.items, ch: { pagas: true, ya: {}, fecha: {}, cero: {} } }; const p = XL.planInicial(I.items, I.ch); if (p.bono) I.ch.cero[p.bono.m.i] = 'bono'; calcula(); abrir('inicial'); } else { I = { a, modo: 'actualizar' }; calculaR(); abrir('reimp'); } }
    catch (e) { pregunta('No se puede importar', e.message, [{ t: 'Entendido', c: 'b2', f() {} }]); }
  }
  const calcula = () => { I.r = XL.aplicarInicial(st, I.items, I.ch); }, calculaR = () => { I.err = ''; try { I.r = XL.revisar(st, I.a, I.modo); } catch (e) { I.r = null; I.err = e.message; } };
  async function aplica(nuevo, msg) {
    try { if (!memoria) { await Store.guardar('antes', st); anterior = true; } st = nuevo; persistir(); I = null; flt = { month: B.hoy().slice(0, 7) }; S = [{ v: 'movs' }]; pintar(); scrollTo(0, 0); toast(msg); } catch (e) { toast('No se ha podido hacer la copia previa. No se ha cambiado nada.'); }
  }
  function pExcel() {
    const f = Object.keys(flt).some((k) => flt[k]), n = f ? B.filtrar(st, flt).length : 0;
    return cab('Importar y exportar', 1) + `<section class="card"><h2>Exportar</h2>${st.movs.length ? `<div class="mut">Los ${st.movs.length} movimientos, con todos sus datos.</div><div class="two"><button class="btn" data-a="xlsx" data-v="todo">Excel</button><button class="btn b2" data-a="csv" data-v="todo">CSV</button></div>${f && n && n < st.movs.length ? `<div class="mut">Solo los ${n} que cumplen los filtros que tienes puestos en Movimientos${flt.month ? ' (' + mes(flt.month) + ')' : ''}.</div><div class="two"><button class="btn b2" data-a="xlsx" data-v="filtro">Excel</button><button class="btn b2" data-a="csv" data-v="filtro">CSV</button></div>` : ''}` : '<div class="mut">Aún no hay movimientos que exportar.</div>'}</section>
      <section class="card"><h2>Importar</h2><div class="mut">Un Excel o CSV que salió de Bunkai, aunque lo hayas editado, o tu Excel de gastos con las hojas «Gastos» e «Ingresos». Primero verás qué va a cambiar.</div><label class="btn b2" style="position:relative;display:flex;align-items:center;justify-content:center">Elegir archivo<input type="file" class="over" accept=".xlsx,.csv" data-c="xlsx" aria-label="Elegir Excel o CSV"></label></section>`;
  }
  const linI = (m, v) => `<div class="li"><span class="t">${esc(m.desc || m.sub || m.cat)}<small>${esc(m.cat)} · ${m.op ? fecha(m.op) : mes(m.month)}</small></span><span class="v">${v}</span></div>`;
  function pInicial() {
    const p = I.r.plan, T = I.r.tot, ks = Object.keys(T).sort(), h = B.hoy().slice(0, 7), mal = (k) => T[k].eg !== T[k].g || T[k].ei !== T[k].i, sel = (m, o) => `<span class="chip"><span>${o[I.ch.cero[m.i] || '0']}</span>${ic('down', 14, 2)}<select class="over" data-c="ini.cero.${m.i}" aria-label="Qué hago con ${esc(m.desc)}">${Object.keys(o).map((k) => `<option value="${k}" ${k === (I.ch.cero[m.i] || '0') ? 'selected' : ''}>${o[k]}</option>`).join('')}</select></span>`;
    const fut = ks.filter((k) => k > h), okF = fut.filter((k) => !mal(k)).length;
    return cab('Revisa antes de importar', 1) + `<section class="card"><div><div class="big">${I.r.nuevos}</div><div class="mut">movimientos nuevos y ${p.recs.length} recurrentes</div></div>${I.r.repes ? `<div class="sav sm">${I.r.repes} ya estaban importados y no se repiten.</div>` : ''}<div class="mut sm">Todavía no se ha guardado nada.</div></section>
      ${p.malas.length ? `<section class="card"><h2>Pagas: fecha un mes antes</h2><label class="field"><span class="grow">Adelantar la fecha de ${p.malas.length} pagas. El mes en que cuentan no cambia.</span><input type="checkbox" id="i-pagas" data-c="ini.pagas" ${I.ch.pagas ? 'checked' : ''}></label><div class="sm">${p.malas.slice(0, 4).map((m) => kv(esc(m.desc) + ' de ' + mes(m.month).toLowerCase(), fecha(m.antes) + ' → ' + fecha(m.despues))).join('')}${p.malas.length > 4 ? '<div class="mut">Y así con las demás.</div>' : ''}</div></section>` : ''}
      ${p.dudas.length ? `<section class="card"><h2>¿Ya se han hecho?</h2><div class="mut sm">En el Excel están como previstos, pero su fecha ya ha pasado.</div>${p.dudas.map((m) => `<label class="field"><span class="grow">${esc(m.desc)} de ${mes(m.month).toLowerCase()}<br><span class="mut sm">${fecha(m.op)} · ${E(m.amount)}</span></span><input type="checkbox" data-c="ini.ya.${m.i}" ${I.ch.ya[m.i] === false ? '' : 'checked'}></label>`).join('')}</section>` : ''}
      ${p.bono ? `<section class="card"><h2>Bono de ${p.bono.n} viajes</h2><div>${esc(p.bono.m.desc)}. Llevas ${p.bono.usados} viajes apuntados.</div>${kv('Sale del banco el ' + fecha(p.bono.m.op), E(p.bono.total))}${kv('Viajes ya repartidos', E(p.bono.total - p.bono.resto))}${kv('Los ' + (p.bono.n - p.bono.usados) + ' que quedan, sin mes', E(p.bono.resto))}<label class="field"><span class="grow">Repartirlo por viajes</span><input type="checkbox" id="i-bono" data-c="ini.bono" ${I.ch.cero[p.bono.m.i] === 'bono' ? 'checked' : ''}></label><div class="mut sm">Cuando uses un viaje, edítalo y ponle su mes.</div></section>` : ''}
      ${p.ceros.filter((m) => !(p.bono && m.i === p.bono.m.i)).length || p.cerosPrev.length ? `<section class="card"><h2>Importes de 0 €</h2>${p.ceros.filter((m) => !(p.bono && m.i === p.bono.m.i)).map((m) => linI(m, sel(m, Object.assign({ 0: 'Dejar en 0 €' }, m.enTexto ? { desc: 'Poner ' + E(m.enTexto) } : {}, { no: 'No importar' })))).join('')}${p.cerosPrev.length ? `<div class="mut sm">Además, ${p.cerosPrev.length} previstos a 0 € se guardan como meses en los que no toca pagar.</div>` : ''}</section>` : ''}
      ${p.sin.length ? `<section class="card"><h2>Gastos sin fecha</h2><div class="mut sm">Si no pones fecha, quedan como previstos en su mes hasta que los confirmes.</div>${p.sin.map((m) => `<div class="field"><span class="grow">${esc(m.desc)}<br><span class="mut sm">${esc(m.cat)} · ${E(m.amount)}</span></span><span class="${I.ch.fecha[m.i] ? '' : 'sav'}">${fecha(I.ch.fecha[m.i])}</span><input class="over" type="date" data-c="ini.fecha.${m.i}" value="${I.ch.fecha[m.i] || ''}" aria-label="Fecha de ${esc(m.desc)}"></div>`).join('')}</section>` : ''}
      ${p.dec.length ? `<section class="card"><h2>Más de dos decimales</h2><div class="sm">${p.dec.map((m) => kv(esc(m.desc) + ' · ' + mes(m.month).toLowerCase(), String(Math.round(m.raw * 1e4) / 1e4).replace('.', ',') + ' → ' + E(m.amount))).join('')}</div></section>` : ''}
      ${p.recs.length ? `<section class="card"><h2>Recurrentes</h2><div>${p.recs.map((r) => recFila(r, r.contact)).join('')}</div></section>` : ''}
      <section class="card"><h2>¿Cuadra con el Excel?</h2>${ks.filter((k) => k <= h || mal(k)).map((k) => `<div>${mes(k)}<div class="sm">${kv('Ingresos', (T[k].ei === T[k].i ? '' : 'Excel ' + E(T[k].ei) + ' · ') + E(T[k].i), T[k].ei === T[k].i ? 'inc' : 'sav')}${kv('Gastos', (T[k].eg === T[k].g ? '' : 'Excel ' + E(T[k].eg) + ' · ') + E(T[k].g), T[k].eg === T[k].g ? 'gas' : 'sav')}</div></div>`).join('')}<div class="${ks.some(mal) ? 'sav' : 'mut'} sm">${ks.some(mal) ? 'En amarillo, los meses que no coinciden por lo que has elegido arriba.' : 'Todo coincide' + (fut.length ? ', también los ' + okF + ' meses siguientes.' : '.')}</div></section>
      <button class="btn" data-a="importa">Importar</button><button class="btn b2" data-a="atras">No importar</button>`;
  }
  const recFila = (r, c) => `<div class="li"><span class="${r.type === 'gasto' ? 'gas' : 'inc'}">${ic(r.type === 'gasto' ? 'out' : 'into', 20, 2)}</span><span class="t">${esc(r.desc || c || '')}<small>Día ${r.day}${r.mode === 'dias' ? ' · según los días del mes' : ''}${r.shift ? ' · cuenta el mes siguiente' : ''}${r.skip.length ? ' · no en ' + r.skip.map((k) => mes(k).toLowerCase()).join(' ni ') : ''}</small></span><span class="v ${r.type === 'gasto' ? 'gas' : 'inc'}">${E(r.type === 'gasto' ? -r.amount : r.amount, true)}</span></div>`;
  function recs() { return ['ingreso', 'gasto'].map((t) => { const l = st.recs.filter((r) => r.type === t).sort((a, b) => a.day - b.day); return l.length ? `<section class="card"><div class="row"><h2>${t === 'gasto' ? 'Gastos' : 'Ingresos'}</h2><span class="mut sm">${E(B.suma(l, (r) => r.amount))} al mes</span></div><div>${l.map((r) => recFila(r, con(r.contact) && con(r.contact).name)).join('')}</div></section>` : ''; }).join('') + '<div class="mut sm" style="text-align:center">Sus próximos meses ya están apuntados como previstos. Crearlos y editarlos llega en la fase 6.</div>'; }
  function pReimp() {
    const M = { 'añadir': ['Añadir', 'Solo entran los movimientos nuevos. Lo que ya tienes no cambia.'], actualizar: ['Actualizar', 'Entran los nuevos y se corrigen los que has cambiado en el archivo.'], sustituir: ['Sustituir', 'Bunkai se queda solo con lo que hay en el archivo.'] }, r = I.r, no = I.modo !== 'sustituir' ? '' : !I.a.todo ? 'Este archivo no contiene todos los movimientos, así que no sirve para sustituir.' : I.r && I.r.err.length ? 'Para sustituir, el archivo no puede tener errores: esas filas se perderían.' : '';
    return cab('Revisa antes de importar', 1) + `<div class="seg">${Object.keys(M).map((k) => `<button class="${k === I.modo ? 'on' : ''}" aria-pressed="${k === I.modo}" data-a="modo" data-v="${k}">${M[k][0]}</button>`).join('')}</div><div class="mut" style="padding:0 4px">${M[I.modo][1]}</div>
      ${!r ? `<section class="card"><h2>No se puede importar</h2>${esc(I.err)}</section>` : `<section class="card">${kv('Nuevos', r.nuevos)}${I.modo === 'añadir' ? kv('Ya los tienes', r.cambian + r.iguales) : kv('Con cambios', r.cambian) + kv('Iguales', r.iguales)}${r.faltan ? kv(I.modo === 'sustituir' ? 'Desaparecerán' : 'No están en el archivo y se quedan', r.faltan, I.modo === 'sustituir' ? 'gas' : '') : ''}</section>
      ${r.err.length ? `<section class="card"><h2>${r.err.length === 1 ? 'Una fila con error' : r.err.length + ' filas con errores'}</h2><div class="mut sm">No se importarán. Corrígelas en el archivo y vuelve a elegirlo, o sigue sin ellas.</div><div class="sm">${r.err.slice(0, 30).map((e) => `<div style="padding:4px 0"><b>${esc(e.hoja)}, fila ${e.fila}:</b> ${esc(e.t)}</div>`).join('')}${r.err.length > 30 ? 'Y ' + (r.err.length - 30) + ' más.' : ''}</div></section>` : ''}
      ${r.av.length ? `<section class="card"><h2>Avisos</h2><div class="sm">${r.av.slice(0, 20).map((e) => `<div style="padding:4px 0">Fila ${e.fila}: ${esc(e.t)}</div>`).join('')}</div></section>` : ''}
      ${no ? `<div class="err">${no}</div>` : '<button class="btn" data-a="reimporta">Importar</button>'}`}<button class="btn b2" data-a="atras">No importar</button>`;
  }
  async function restaura(file) {
    try {
      const c = B.leerCopia(await file.text()), d = c.datos, f = c.fecha ? new Date(c.fecha) : null;
      pregunta('¿Restaurar esta copia?', `${f && !isNaN(f) ? 'Es del ' + fecha(B.iso(f)) + '. ' : ''}Contiene ${d.movs.length} movimientos y ${d.accounts.length} cuentas. Sustituirá los ${st.movs.length} movimientos que tienes ahora; podrás volver atrás desde esta pantalla.`, [{ t: 'Restaurar', async f() {
        try { if (!memoria) { await Store.guardar('antes', st); anterior = true; } st = d; persistir(); F = null; flt = {}; S = [{ v: 'inicio' }]; pintar(); toast('Copia restaurada'); } catch (e) { toast('No se ha podido restaurar. No se ha cambiado nada.'); } } }, { t: 'No restaurar', c: 'b2', f() {} }]);
    } catch (e) { pregunta('No se puede restaurar', e.message, [{ t: 'Entendido', c: 'b2', f() {} }]); }
  }

  // ---- Eventos ----
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || !st) return; e.preventDefault(); A[b.dataset.a](b.dataset.v); });
  document.addEventListener('keydown', (e) => {
    if (!st) return; if (e.key === 'Escape' && hondo()) return atras();
    if (F && !F.more && !sheet && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT/.test(e.target.tagName)) { if (/^\d$/.test(e.key)) A.tecla(e.key); else if (e.key === ',' || e.key === '.') A.tecla(','); else if (e.key === 'Backspace') A.tecla('b'); }
  });
  document.addEventListener('input', (e) => {
    const k = e.target.dataset.i, v = e.target.value; if (!k || !st) return;
    if (k === 'q') { flt.q = v; limite = 100; $('#lista').innerHTML = lista(); }
    else if (k === 'fmes') { flt.month = v; pintar(); } else if (k === 'ftipo') { flt.type = v; pintar(); }
    else if (k === 'cq') { sheet.q = v; $('#cl').innerHTML = contactosLista(sheet.arg); }
    else if (k.startsWith('s.')) sheet.arg[k.slice(2)] = v;
    else { F[k] = v; if (k === 'advAmt') $('#miparte').textContent = miParte(); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target, k = t.dataset.c; if (!k || !st) return; const v = t.type === 'checkbox' ? t.checked : t.value;
    if (k === 'op') { if (!v) return pintar(); F.op = v; if (!F.efT && F.status !== 'retenido') F.ef = v; mesF(); if (!F.efT && v > B.hoy() && F.status === 'realizado') F.status = 'previsto'; }
    else if (k === 'ef') { F.ef = v || null; F.efT = true; }
    else if (k === 'month') { F.month = v || null; F.monthT = true; }
    else if (k === 'status') { F.status = v; if (v === 'retenido' && !F.efT) F.ef = null; if (v === 'realizado' && !F.ef) F.ef = B.hoy(); if (v !== 'retenido' && !F.efT && !F.ef) F.ef = F.op; }
    else if (k === 'adv') { F.adv = v; if (v && !F.advAmt) F.advAmt = ''; }
    else if (k.startsWith('s.')) { if (k === 's.ef' && !v) return pintar(); sheet.arg[k.slice(2)] = v; }
    else if (k.startsWith('flt.')) { flt[k.slice(4)] = v || null; if (k === 'flt.cat') flt.sub = null; }
    else if (k === 'defecto') { st.settings.defaultAccount = sheet.arg.id; persistir(); }
    else if (k === 'catNombre') { const c = cat(S[S.length - 1].arg), n = v.trim(); if (!n) { toast('El nombre no puede quedar vacío'); return pintar(); } if (st.cats.some((x) => x !== c && x.kind === c.kind && B.norm(x.name) === B.norm(n))) { toast('Ya existe esa categoría'); return pintar(); } return commit('Nombre cambiado', () => { c.name = n; }); }
    else if (k === 'xlsx') { if (t.files[0]) abreExcel(t.files[0]); t.value = ''; return; }
    else if (k.startsWith('ini.')) { const [, a, i] = k.split('.'); if (a === 'pagas') I.ch.pagas = v; else if (a === 'bono') I.ch.cero[I.r.plan.bono.m.i] = v ? 'bono' : '0'; else if (a === 'ya') I.ch.ya[i] = v; else I.ch[a][i] = v || null; calcula(); }
    else if (k === 'restaura') { if (t.files[0]) restaura(t.files[0]); t.value = ''; return; }
    pintar();
  });
  // Si pasa la medianoche con la app abierta, se actualiza al volver a ella
  let dia = B.hoy(); document.addEventListener('visibilitychange', () => { if (!document.hidden && st && dia !== B.hoy()) { dia = B.hoy(); if (!F && !sheet) pintar(); } });

  // ---- Arranque ----
  async function arranca(hot) {
    try { await Store.abrir(); const d = await Store.leer('datos'); anterior = !!(await Store.leer('antes'));
      if (d && d.v > B.VERSION) { aviso('Tus datos son de una versión más nueva de Bunkai. Cierra la app y vuelve a abrirla para actualizarla. No se ha cambiado nada.'); return; }
      st = d ? B.migrar(d) : B.inicial(); if (!d) persistir();
    } catch (e) {
      // Nunca se enseña una app vacía sin avisar de que no se está guardando
      memoria = true; st = B.inicial(); aviso('No puedo usar el almacenamiento del móvil: lo que apuntes ahora se perderá al cerrar.');
    }
    Store.otros(async () => { const d = await Store.leer('datos'); if (d) { st = B.migrar(d); if (!F && !sheet) pintar(); } });
    if (hot && hot.F) { F = hot.F; S.push({ v: 'form' }); }
    pintar();
  }
  const h = self.claude && self.claude.hot; if (h && h.snapshot) h.snapshot(() => ({ F }));
  if (h && h.ready) h.ready(arranca); else arranca(h && h.data);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
