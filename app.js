// Bunkai · pantallas
(function () {
  'use strict';
  const B = self.BK, $ = (s) => document.querySelector(s);
  let st = null;                       // todos los datos
  let S = [{ v: 'inicio' }];           // pantallas abiertas; la última es la visible
  let sheet = null;                    // panel inferior abierto
  let F = null;                        // formulario de movimiento
  let flt = { month: B.hoy().slice(0, 7) }, limite = 100;
  let R = null;                        // recurrente que se está editando
  let I = null;                        // importación en marcha
  let guardaAtras = false, toastT = 0, memoria = false, anterior = false;

  // ---- Utilidades de dibujo ----
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n, s = 22, w = 1.8) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ICONS.papel}</svg>`;
  const E = B.euros;
  const fecha = (s) => (s ? s.split('-').reverse().join('/') : 'Pendiente');
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const mes = (ym) => { if (!ym) return 'Sin mes todavía'; if (ym === 'sin') return 'Sin mes'; if (ym.length === 4) return 'Año ' + ym; const [y, m] = ym.split('-'); const t = MES[m - 1]; return t[0].toUpperCase() + t.slice(1) + ' ' + y; };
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
    const sv = m.type === 'transferencia' && aho(m.alloc); if (sv) return m.desc || (m.acc === m.accTo ? (m.ret ? 'Liberado de ' : 'Apartado para ') : m.ret ? 'Retirada de ' : 'Aportación a ') + sv.name;
    if (m.type === 'transferencia') return m.desc || acc(m.acc).name + ' a ' + acc(m.accTo).name;
    const c = con(m.contact), x = cat(m.cat), s = x && by(x.subs, m.sub);
    return m.desc || (c && c.name) || (s && s.name) || (x && x.name) || TIPO[m.type][0];
  }
  const aho = (k) => (k ? st.savings.find((x) => 'a:' + x.id === k || x.id === k) : null);
  function movFila(m, desde, enAho) {
    const [, i, k] = TIPO[m.type], x = cat(m.cat), pend = m.status === 'previsto' || m.status === 'retenido';
    const tr = m.type === 'transferencia', sv = aho(m.alloc), e = desde ? B.efecto(m, desde) : m.type === 'gasto' || (enAho && m.ret) ? -m.amount : m.amount, fijo = tr && !enAho && (!desde || m.acc === m.accTo);
    const sub = m.refundOf ? 'Adelanto devuelto' : tr ? (m.acc === m.accTo ? 'Reserva en ' + acc(m.acc).name : m.desc || sv ? acc(m.acc).name + ' a ' + acc(m.accTo).name : 'Transferencia') : (x ? x.name : 'Sin categoría') + ' · ' + (m.block === 'extra' ? 'Extra' : 'Corriente') + (sv && !enAho ? ' · pagado con ahorro' : '');
    return `<div class="li ${m.status === 'cancelado' ? 'off' : ''}">
      <button class="li" data-a="ver" data-v="${m.id}"><span class="ci" style="color:${sv && tr ? 'var(--sav)' : x ? x.color : 'var(--tra)'}">${ic(tr ? (sv ? 'pig' : 'trans') : m.refundOf ? 'vuelta' : x ? x.icon : 'papel', 19)}${m.type === 'transferencia' ? '' : `<i class="${k}">${ic(i, 12, 2.6)}</i>`}</span>
      <span class="t"><span class="n">${esc(titulo(m))}</span><small>${esc(sub)}${m.status !== 'realizado' ? ` · <b>${estado(m).toLowerCase()}</b>` : ''}</small></span>
      <span class="v ${tr && sv ? 'sav' : k}">${fijo ? E(m.amount) : E(e, true)}${m.adv ? `<small>mío ${E(B.mio(m))}</small>` : ''}</span></button>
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
  function atras() { if (sheet) sheet = sheet.prev || null; else if (S.length > 1) { if (S[S.length - 1].v === 'form') F = null; if (/^(inicial|reimp)$/.test(S[S.length - 1].v)) I = null; if (S[S.length - 1].v === 'bed') D = null; if (S[S.length - 1].v === 'red') R = null; if (S[S.length - 1].v === 'sed') G = null; S.pop(); } pintar(); }
  addEventListener('popstate', () => { guardaAtras = false; if (hondo()) atras(); });
  const abrir = (v, arg) => { sheet = null; S.push({ v, arg, y: 0 }); if (S.length > 1) S[S.length - 2].y = scrollY; pintar(); scrollTo(0, 0); };
  const panel = (k, arg, apila) => { sheet = { k, arg, prev: apila ? sheet : null }; pintar(); };
  const cerrar = () => { sheet = null; };

  // ---- Pantallas ----
  const P = {
    inicio() {
      const h = B.hoy(), ym = h.slice(0, 7), ven = st.movs.filter((m) => B.vencido(m));
      return cab(mes(ym)) + (ven.length ? `<section class="card"><div class="row"><h2>Por confirmar</h2><span class="sav sm">${ven.length === 1 ? 'Ya le tocaba' : 'Ya les tocaba'}</span></div>${ven.slice(0, 5).map((m) => movFila(m)).join('')}${ven.length > 5 ? `<button class="link" data-a="verPend">Ver los ${ven.length}</button>` : ''}</section>` : '') + tarjetas().filter((c) => c.on).map((c) => TAR[c.k][1](ym, h)).join('');
    },
    movs(s) {
      const p = s.p || 'lista';
      const top = cab('Movimientos') + `<div class="seg">${[['lista', 'Lista'], ['rec', 'Recurrentes'], ['cal', 'Calendario']].map(([k, t]) => `<button class="${k === p ? 'on' : ''}" aria-pressed="${k === p}" data-a="subtab" data-v="${k}">${t}</button>`).join('')}</div>`;
      if (p === 'rec') return top + recs();
      if (p === 'cal') return top + pCal();
      const nf = ['from', 'to', 'cat', 'contact', 'acc', 'block', 'adv', 'status', 'ven', 'alloc'].filter((k) => flt[k]).length;
      return top + `<label class="srch"><span class="mut">${ic('search', 20)}</span><input id="q" type="search" placeholder="Buscar" aria-label="Buscar movimientos" value="${esc(flt.q || '')}" data-i="q"></label>
        <div class="chips"><span class="chip ${flt.month ? 'on' : ''}">${flt.month ? mes(flt.month) : 'Todos los meses'}${ic('down', 14, 2)}<select class="over" data-i="fmes" aria-label="Mes de presupuesto"><option value="">Todos los meses</option><option value="sin" ${flt.month === 'sin' ? 'selected' : ''}>Sin mes</option>${mesesOpt(flt.month)}</select></span>
        <span class="chip ${flt.type ? 'on' : ''}">${flt.type ? TIPO[flt.type][0] : 'Tipo'}${ic('down', 14, 2)}<select class="over" data-i="ftipo" aria-label="Tipo"><option value="">Todos los tipos</option>${Object.keys(TIPO).map((k) => `<option value="${k}" ${k === flt.type ? 'selected' : ''}>${TIPO[k][0]}</option>`).join('')}</select></span>
        ${chip(ic('filter', 16) + (nf ? `Filtros (${nf})` : 'Filtros'), 'filtros', '', !!nf)}</div><div id="lista">${lista()}</div>`;
    },
    pres: (s) => pPres(s), bud: (s) => pBud(s), bed: () => pBed(), resumen: () => pResumen(), tarjetas: () => pTarjetas(),
    aho: () => pAho(), sav: (s) => pSav(s), sed: () => pSed(), red: () => pRed(),
    mas() {
      const d = st.movs.reduce((s, m) => s + B.debe(st, m), 0), lb = st.settings.lastBackup;
      const dias = lb ? Math.floor((Date.now() - Date.parse(lb)) / 864e5) : null, viejo = st.movs.length && (dias === null || dias >= 7);
      return cab('Más') + `<section class="card stack">${fila('user', 'Me deben', E(d), 'ir', 'deben')}</section><div class="mut sm" style="padding:8px 4px 0">Configuración</div><section class="card stack">
        ${fila('card', 'Cuentas', st.accounts.length, 'ir', 'cuentas')}${fila('tag', 'Categorías', st.cats.length, 'ir', 'cats')}${fila('user', 'Destinatarios y orígenes', st.contacts.length, 'ir', 'contactos')}${fila('pie', 'Presupuestos', st.budgets.length, 'tabMes', 'pres')}${fila('pig', 'Ahorros', st.savings.length, 'tab', 'aho')}${fila('vuelta', 'Recurrentes', st.recs.length, 'verRecs')}${fila('casa', 'Tarjetas de Inicio', '', 'ir', 'tarjetas')}${fila('sun', 'Apariencia', st.settings.theme === 'claro' ? 'Claro' : 'Oscuro', 'tema')}</section>
        <section class="card stack">${fila('papel', 'Importar y exportar Excel', '', 'ir', 'excel')}${fila('save', 'Copia de seguridad', '', 'ir', 'copia')}<div class="sm ${viejo ? 'sav' : 'mut'}">${dias === null ? 'Todavía no has hecho ninguna copia' : 'Última copia: ' + (dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : 'hace ' + dias + ' días')}</div></section>`;
    },
    cuentas() {
      const t = B.totales(st), f = (a) => { const s = B.saldos(st, a); return `<button class="li" data-a="ir" data-v="cuenta:${a.id}"><span class="dot" style="background:${a.color}"></span><span class="t">${esc(a.name)}<small>${esc(a.desc || a.type)}</small></span><span class="v">${s.real === null ? '<small>Sin saldo</small>' : E(s.disponible) + `<small>real ${E(s.real)}</small>`}</span></button>`; };
      const ar = st.accounts.filter((a) => a.archived);
      return cab('Cuentas', 1) + `<section class="card" ${st.accounts.length ? '' : 'hidden'}><div><div class="mut sm">Disponible</div><div class="big">${E(t.disponible)}</div></div>${kv('Saldo real', E(t.real))}${kv('Retenido', E(-t.retenido), t.retenido ? 'sav' : '')}${t.reservado ? kv('Reservado para ahorros', E(-t.reservado), 'sav') : ''}${kv('Previsto a ' + fecha(B.finMes(B.hoy())), E(t.previsto))}${t.faltan ? `<div class="sm sav">${t.faltan === 1 ? 'Una cuenta no tiene' : t.faltan + ' cuentas no tienen'} saldo y no se incluye${t.faltan === 1 ? '' : 'n'}.</div>` : ''}</section>
        <section class="card stack" ${st.accounts.length ? '' : 'hidden'}>${st.accounts.filter((a) => !a.archived).map(f).join('')}</section><button class="btn b2" data-a="editCuenta" data-v="">Nueva cuenta</button>${ar.length ? `<div class="mut sm" style="padding:8px 4px 0">Archivadas</div><section class="card stack">${ar.map(f).join('')}</section>` : ''}`;
    },
    cuenta(s) {
      if (!by(st.accounts, s.arg)) return P.cuentas();
      const a = acc(s.arg), x = B.saldos(st, a), todos = B.filtrar(st, { acc: a.id }), ret = todos.filter((m) => m.status === 'retenido'), h = B.hoy(), fut = todos.filter((m) => m.status === 'previsto' && m.op > h).reverse(), ms = todos.filter((m) => m.status !== 'retenido' && !fut.includes(m));
      return cab(esc(a.name), 1, `<button class="ic" data-a="editCuenta" data-v="${a.id}" aria-label="Editar cuenta">${ic('lapiz', 20)}</button>`)
      + (x.real === null ? `<section class="card"><h2>¿Cuánto hay ahora?</h2><div class="mut">Mira el saldo en la app del banco y escríbelo aquí. Los movimientos anteriores quedan en el histórico sin cambiarlo.</div><button class="btn" data-a="saldo" data-v="${a.id}">Poner saldo</button></section>`
        : `<section class="card"><div><div class="mut sm">Disponible</div><div class="big">${E(x.disponible)}</div></div>${kv('Saldo real', E(x.real))}${kv('Retenido', E(-x.retenido), x.retenido ? 'sav' : '')}${x.reservado ? kv('Reservado para ahorros', E(-x.reservado), 'sav') : ''}${kv('Previsto a ' + fecha(B.finMes(B.hoy())), E(x.previsto))}<div class="row"><span class="mut sm">Partiendo de ${E(a.balance)} el ${fecha(a.balanceDate)}</span><button class="link nw" data-a="saldo" data-v="${a.id}">Actualizar</button></div></section>` + linea(a))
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
        <div class="seg">${['corriente', 'extra'].map((b) => `<button class="${c.block === b ? 'on' : ''}" aria-pressed="${c.block === b}" data-a="catBloque" data-v="${b}">${b === 'extra' ? 'Extra' : 'Corriente'}</button>`).join('')}</div>${fila(c.icon, 'Icono y color', '<span class="dot" style="display:inline-block;background:' + c.color + '"></span>', 'aspecto')}${c.kind === 'gasto' && (st.budgets.length || st.savings.length) ? selAl(c.alloc, 'catAl', 'Según sea corriente o extra') : ''}</section>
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
  const selAl = (v, k, def) => `<div class="field"><span class="k">Se asigna a</span><span class="val">${des(v) ? esc(des(v).name) : def}</span><select class="over" data-c="${k}" aria-label="Se asigna a"><option value="">${def}</option>${st.budgets.filter((b) => !b.archived || 'b:' + b.id === v).map((b) => `<option value="b:${b.id}" ${v === 'b:' + b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}${st.savings.filter((b) => !b.archived || 'a:' + b.id === v).map((b) => `<option value="a:${b.id}" ${v === 'a:' + b.id ? 'selected' : ''}>Ahorro: ${esc(b.name)}</option>`).join('')}</select></div>`;
  const pronto = (i, t, d) => `<div class="empty"><span class="mut">${ic(i === 'rec' ? 'vuelta' : i === 'cal' ? 'entrada' : i, 36, 1.5)}</span><b>${t}</b>${d}</div>`;
  const mas = (n) => (n > limite ? '<button class="btn b2" data-a="mas">Ver más</button>' : '');
  function mesesOpt(sel, mas) {
    const h = B.hoy().slice(0, 7); if (sel && sel.length < 7) sel = null; let a = B.addMonths(h, -3), b = B.addMonths(h, mas || 13);
    if (sel && sel.length < 7) sel = null; for (const m of st.movs) { if (!m.month) continue; if (m.month < a) a = m.month; if (m.month > b) b = m.month; } if (sel && sel < a) a = sel; if (sel && sel > b) b = sel;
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
    return `<section class="card"><div class="row"><h2>Evolución del saldo real</h2></div><svg data-linea="${a.id}" style="touch-action:pan-y" role="img" aria-label="Saldo real entre ${E(lo)} y ${E(hi)}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" width="100%" height="90" fill="none"><path d="${d}" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="row mut sm"><span>${fecha(p[0][0])}</span><span id="lv" style="color:var(--ink)">${E(lo)} a ${E(hi)}</span><span>${fecha(p[p.length - 1][0])}</span></div></section>`;
  }

  // ---- Tarjetas de Inicio ----
  const TAR = {
    mes: ['Balance del mes', (ym) => { const t = B.agrega(st)[ym] || B.VACIO(); return `<section class="card"><div class="row"><div><div class="mut sm">Balance del mes</div><div class="big">${E(t.i - t.g)}</div></div><button class="link" style="align-self:flex-start" data-a="verResumen">Ver resumen</button></div><div class="two">
        <div class="row" style="justify-content:flex-start"><span class="inc">${ic('into', 22, 2)}</span><div><div class="mut sm">Ingresos</div><div class="inc nw">${E(t.i, true)}</div></div></div>
        <div class="row" style="justify-content:flex-start"><span class="gas">${ic('out', 22, 2)}</span><div><div class="mut sm">Gastos</div><div class="gas nw">${E(-t.g)}</div></div></div></div></section>`; }],
    cuentas: ['Cuentas y dinero retenido', () => { const t = B.totales(st), act = st.accounts.filter((a) => !a.archived); return `<section class="card"><div class="row"><h2>Cuentas</h2>${act.length ? '<button class="link" data-a="ir" data-v="cuentas">Ver cuentas</button>' : ''}</div>
        ${act.length ? '' : '<div class="mut">Añade los bancos y el efectivo que uses. Si vas a importar tu Excel, se crean solas las que aparezcan en él.</div><button class="btn" data-a="editCuenta" data-v="">Añadir cuenta</button>'}${t.faltan < act.length ? `<div class="row" style="align-items:baseline"><div><div class="mid">${E(t.disponible)}</div><div class="mut sm">Disponible</div></div><div class="mut sm r">Real ${E(t.real)}<br>Retenido ${E(t.retenido)}${t.reservado ? '<br>Reservado ' + E(t.reservado) : ''}</div></div>` : ''}
        <div>${act.map((a) => { const s = B.saldos(st, a); return `<button class="li" data-a="ir" data-v="cuenta:${a.id}"><span class="dot" style="background:${a.color}"></span><span class="t">${esc(a.name)}</span><span class="v">${s.real === null ? '<span class="link">Poner saldo</span>' : E(s.disponible) + (s.real !== s.disponible ? `<small>real ${E(s.real)}</small>` : '')}</span></button>`; }).join('')}</div></section>`; }],
    presupuestos: ['Presupuestos', (ym) => { const l = visibles(ym); return `<section class="card"><div class="row"><h2>Presupuestos</h2>${l.length ? '<button class="link" data-a="tabMes" data-v="pres">Ver todos</button>' : ''}</div>${l.length ? l.map((b) => `<button data-a="ir" data-v="bud:${b.id}" style="width:100%">${barraPres(b, ym)}</button>`).join('') : '<div class="mut">Pon cuánto quieres gastar y verás lo que te queda.</div><button class="btn b2" data-a="tabMes" data-v="pres">Crear presupuestos</button>'}</section>`; }],
    ahorros: ['Ahorros', () => { const l = st.savings.filter((x) => !x.archived); return l.length ? `<section class="card"><div class="row"><h2>Ahorros</h2><button class="link" data-a="tab" data-v="aho">Ver todos</button></div>${l.map((x) => { const a = B.ahorro(st, x); return `<button class="bp" data-a="ir" data-v="sav:${x.id}"><div class="row">${cabA(x)}<span>${E(a.disponible)}</span></div>${x.meta ? barraA(x, a) + `<div class="mut sm">${E(a.ahorrado)} de ${E(x.meta)}</div>` : ''}</button>`; }).join('')}</section>` : ''; }],
    proximos: ['Próximos pagos y cobros', (ym, h) => { const l = st.movs.filter((m) => m.status === 'previsto' && m.op > h).sort((a, b) => (a.op < b.op ? -1 : a.op > b.op ? 1 : 0)).slice(0, 4); return l.length ? `<section class="card"><div class="row"><h2>Próximos</h2><button class="link" data-a="verCal">Calendario</button></div><div>${l.map((m) => movFila(m).replace(/<small>.*?<\/small>/, '<small>' + (m.ef ? fecha(m.op) : 'Sin fecha') + '</small>')).join('')}</div></section>` : ''; }],
    ultimos: ['Últimos movimientos', (ym, h) => { const l = B.filtrar(st, {}).filter((m) => m.op <= h).slice(0, 5); return `<section class="card"><div class="row"><h2>Últimos movimientos</h2>${l.length ? '<button class="link" data-a="tab" data-v="movs">Ver todos</button>' : ''}</div>${l.length ? '<div>' + l.map((m) => movFila(m)).join('') + '</div>' : '<div class="mut">Aquí verás lo que vayas apuntando. Pulsa + para añadir el primero.</div>'}</section>`; }],
    bloques: ['Corriente frente a extra', (ym) => { const t = B.agrega(st)[ym] || B.VACIO(); return `<section class="card"><h2>Corriente y extra</h2>${bloques(t)}</section>`; }],
    categorias: ['Gasto por categoría', (ym) => { const t = B.agrega(st)[ym] || B.VACIO(); return t.g ? `<section class="card"><h2>Gasto por categoría</h2>${circular(t, ym)}</section>` : ''; }],
    evolucion: ['Evolución mensual', (ym) => `<section class="card"><h2>Evolución</h2>${barras(ultimosMeses(ym, 6), ym)}</section>`]
  };
  const DEF = ['mes', 'cuentas', 'presupuestos', 'ahorros', 'proximos', 'ultimos'];
  // Las guardadas mandan; si una versión nueva trae otras, se añaden al final sin activar
  function tarjetas() { const g = (st.settings.cards || []).filter((c) => TAR[c.k]); if (!g.length) return DEF.map((k) => ({ k, on: true })).concat(Object.keys(TAR).filter((k) => !DEF.includes(k)).map((k) => ({ k, on: false }))); return g.concat(Object.keys(TAR).filter((k) => !g.some((c) => c.k === k)).map((k) => ({ k, on: false }))); }
  const pTarjetas = () => cab('Tarjetas de Inicio', 1) + `<div class="mut" style="padding:0 4px">Elige qué ves en Inicio y en qué orden.</div><section class="card stack">${tarjetas().map((c, i, l) => `<div class="li"><label class="li"><input type="checkbox" data-c="tar.${c.k}" ${c.on ? 'checked' : ''}><span class="t">${TAR[c.k][0]}</span></label><button class="ic" data-a="mueveTar" data-v="${c.k}:-1" aria-label="Subir ${TAR[c.k][0]}" ${i ? '' : 'style="visibility:hidden"'}>${ic('up', 20)}</button><button class="ic" data-a="mueveTar" data-v="${c.k}:1" aria-label="Bajar ${TAR[c.k][0]}" ${i < l.length - 1 ? '' : 'style="visibility:hidden"'}>${ic('dn', 20)}</button></div>`).join('')}</section><div class="mut sm" style="padding:0 4px">«Por confirmar» aparece siempre que haya algo pendiente.</div>`;

  // ---- Gráficas ----
  const PAL = ['#7FA7D9', '#D9B56C', '#5FA88C', '#E39A86', '#B49CDA', '#66758A'];
  const mesC = (ym) => { const t = MES[ym.slice(5) - 1].slice(0, 3); return t[0].toUpperCase() + t.slice(1); };
  function ultimosMeses(ym, n) { const a = B.agrega(st), o = []; for (let k = n - 1; k >= 0; k--) { const m = B.addMonths(ym, -k); o.push([m, a[m] || B.VACIO()]); } return o; }
  function barras(l, sel) {
    const mx = Math.max(1, ...l.map(([, t]) => Math.max(t.g, t.i))), h = (v) => (v ? Math.max(2, Math.round((v / mx) * 110)) : 0), hay = l.some(([, t]) => t.g || t.i); if (!hay) return '<div class="mut">Todavía no hay datos.</div>';
    return `<div class="bars">${l.map(([m, t]) => `<button class="${m === sel ? 'on' : ''}" data-a="verMes" data-v="${m}" aria-label="${mes(m)}: ingresos ${E(t.i)}, gastos ${E(t.g)}"><span class="b"><i style="height:${h(t.i)}px;background:var(--inc)"></i><i style="height:${h(t.g)}px;background:var(--gas)"></i></span><span>${mesC(m)}</span></button>`).join('')}</div><div class="row sm mut" style="justify-content:flex-start;gap:18px"><span class="row" style="gap:6px"><span class="inc">${ic('into', 15, 2.2)}</span>Ingresos</span><span class="row" style="gap:6px"><span class="gas">${ic('out', 15, 2.2)}</span>Gastos</span></div>`;
  }
  function circular(t, per) {
    const l = Object.entries(t.cats).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), p = l.slice(0, l.length > 6 ? 5 : 6), r = l.slice(p.length), R = 52, C = 2 * Math.PI * R; let o = 0;
    const x = p.map(([k, v], i) => ({ k, v, c: PAL[i], n: cat(k) ? cat(k).name : 'Sin categoría' })); if (r.length) x.push({ k: null, v: r.reduce((s, y) => s + y[1], 0), c: PAL[5], n: `Otras ${r.length} categorías` });
    const arcos = x.map((y) => { const n = (y.v / t.g) * C, s = `<circle cx="70" cy="70" r="${R}" stroke="${y.c}" stroke-width="20" stroke-dasharray="${Math.max(n - 2, 0.5).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-o).toFixed(1)}" transform="rotate(-90 70 70)"${y.k !== null ? ` data-a="verCat" data-v="${per}|${esc(y.k)}"` : ''}/>`; o += n; return s; }).join('');
    const f = (y) => `<span class="dot" style="border-radius:3px;background:${y.c}"></span><span class="t">${esc(y.n)}</span><span class="v">${E(y.v)}</span><span class="mut sm r" style="width:42px">${Math.round((y.v / t.g) * 100)} %</span>`;
    return `<div style="display:flex;justify-content:center"><svg role="img" aria-label="Reparto del gasto por categorías" width="150" height="150" viewBox="0 0 140 140" fill="none">${arcos}</svg></div><div>${x.map((y) => (y.k ? `<button class="li" data-a="verCat" data-v="${per}|${esc(y.k)}">${f(y)}</button>` : `<div class="li">${f(y)}</div>`)).join('')}${r.length ? `<details><summary class="link">Ver las otras ${r.length}</summary>${r.map(([k, v]) => `<button class="li" data-a="verCat" data-v="${per}|${esc(k)}">${f({ c: PAL[5], n: cat(k) ? cat(k).name : 'Sin categoría', v })}</button>`).join('')}</details>` : ''}</div>`;
  }
  const bloques = (t) => (t.g ? `<div class="par"><i style="flex:${t.corriente};background:var(--acc)"></i><i style="flex:${t.extra};background:var(--sav)"></i></div>` : '') + [['Corriente', t.corriente, 'acc'], ['Extra', t.extra, 'sav']].map(([n, v, c]) => `<div class="row"><span class="row" style="gap:8px"><span class="dot" style="border-radius:3px;background:var(--${c})"></span>${n}</span><span>${E(v)}${t.g ? ` <span class="mut sm">${Math.round((v / t.g) * 100)} %</span>` : ''}</span></div>`).join('');

  // ---- Calendario ----
  let cm = B.hoy().slice(0, 7), cd = B.hoy(), ca = '';
  const cuando = (m) => m.ef || m.op, pendi = (m) => m.status === 'previsto' || m.status === 'retenido';
  function pCal() {
    const h = B.hoy(), ac = st.accounts.filter((a) => !a.archived && (!ca || a.id === ca)), con0 = ac.filter((a) => a.balance !== null), [y, mm] = cm.split('-').map(Number), n = new Date(y, mm, 0).getDate(), hueco = (new Date(y, mm - 1, 1).getDay() + 6) % 7;
    const mia = (m) => !ca || m.acc === ca || m.accTo === ca, l = st.movs.filter((m) => B.vivo(m) && mia(m) && cuando(m).slice(0, 7) === cm), dia = {}; for (const m of l) (dia[cuando(m)] = dia[cuando(m)] || []).push(m);
    const ord = (a, b) => (cuando(a) < cuando(b) ? -1 : cuando(a) > cuando(b) ? 1 : 0), pe = l.filter(pendi).sort(ord), saldo = (d) => (con0.length ? B.suma(con0, (a) => B.prevision(st, a, d)) : null), dinero = (v) => `<span class="${v < 0 ? 'gas' : ''}">${E(v)}</span>`;
    const marca = (d) => { const p = (dia[d] || []).filter(pendi), t = (k) => p.some((m) => m.type === k); return (t('gasto') ? '<i class="g"></i>' : '') + (t('ingreso') ? '<i class="i"></i>' : '') + (t('transferencia') ? '<i class="t"></i>' : ''); };
    const celdas = 'LMXJVSD'.split('').map((d) => `<span class="mut sm">${d}</span>`).join('') + '<span></span>'.repeat(hueco) + Array.from({ length: n }, (_, i) => { const d = cm + '-' + String(i + 1).padStart(2, '0'), q = (dia[d] || []).filter(pendi).length; return `<button class="${d === cd ? 'on' : ''} ${d === h ? 'hoy' : ''} ${d < h ? 'pas' : ''}" aria-pressed="${d === cd}" aria-label="${fecha(d)}${q ? ', ' + q + (q === 1 ? ' pendiente' : ' pendientes') : ''}" data-a="calDia" data-v="${d}"><span>${i + 1}</span><span class="m">${marca(d)}</span></button>`; }).join('');
    const sel = cd.slice(0, 7) === cm ? cd : null, ms = sel ? (dia[sel] || []).slice() : [], fin = B.finMes(cm + '-01'), sg = B.suma(pe, B.gasto), si = B.suma(pe, B.ingreso);
    const fl = (m) => movFila(m, ca || null).replace('<small>', '<small>' + (m.ef || m.status !== 'previsto' ? fecha(cuando(m)).slice(0, 5) : 'Sin fecha') + ' · ');
    return nav2(mes(cm), 'calMueve') + (st.accounts.length > 1 ? `<div class="chips">${chip('Todas', 'calCta', '', !ca)}${st.accounts.filter((a) => !a.archived).map((a) => chip(`<span class="dot" style="background:${a.color}"></span>${esc(a.name)}`, 'calCta', a.id, ca === a.id)).join('')}</div>` : '')
      + `<section class="card"><div class="cal">${celdas}</div><div class="row mut sm" style="justify-content:flex-start;gap:16px"><span class="ley"><i class="g"></i>Pago</span><span class="ley"><i class="i"></i>Cobro</span><span class="ley"><i class="t"></i>Transferencia</span></div></section>`
      + (sel ? `<section class="card"><div class="row"><h2>${diaSem(sel)} ${fecha(sel)}</h2></div>${ms.length ? `<div>${ms.map((m) => movFila(m, ca || null)).join('')}</div>` : '<div class="mut">Nada este día.</div>'}${sel >= h && saldo(sel) !== null ? kv('Saldo previsto ese día', dinero(saldo(sel))) : ''}</section>` : '')
      + `<section class="card"><h2>${mes(cm)}</h2>${kv('Pagos pendientes', E(-sg), 'gas')}${kv('Cobros pendientes', E(si, true), 'inc')}${fin >= h ? (saldo(fin) !== null ? kv('Saldo previsto a ' + fecha(fin), dinero(saldo(fin))) : '<div class="mut sm">Pon el saldo de tus cuentas para ver el previsto.</div>') : ''}${con0.length && con0.length < ac.length ? '<div class="sav sm">Falta el saldo de alguna cuenta, que no está incluida.</div>' : ''}</section>`
      + (pe.length ? `<section class="card"><h2>Pendientes del mes</h2><div>${pe.map(fl).join('')}</div></section>` : '');
  }

  // ---- Resumen ----
  let rs = { modo: 'mes', ym: B.hoy().slice(0, 7) };
  const nav2 = (t, a) => `<div class="navm"><button class="ic" data-a="${a}" data-v="-1" aria-label="Anterior">${ic('left', 24, 2)}</button><b aria-live="polite">${t}</b><button class="ic" data-a="${a}" data-v="1" aria-label="Siguiente">${ic('right', 24, 2)}</button></div>`;
  function pResumen() {
    const ag = B.agrega(st), y = rs.ym.slice(0, 4), an = rs.modo === 'ano', t = an ? B.anual(ag, y) : ag[rs.ym] || B.VACIO(), ant = an ? String(y - 1) : B.addMonths(rs.ym, -1), p = an ? B.anual(ag, ant) : ag[ant], hayP = p && (p.g || p.i), nAnt = an ? ant : MES[ant.slice(5) - 1];
    const dif = (a, b) => (!hayP ? '' : a === b ? `<small>Igual que en ${nAnt}</small>` : `<small>${E(Math.abs(a - b))} ${a > b ? 'más' : 'menos'} que en ${nAnt}</small>`), n = an ? Object.keys(ag).filter((k) => k.startsWith(y) && (ag[k].g || ag[k].i)).length : 0;
    const lin = (tx, v, d, c) => `<div class="li"><span class="t">${tx}</span><span class="v ${c}">${v}${d}</span></div>`, bs = an ? [] : visibles(rs.ym);
    return cab('Resumen', 1) + `<div class="seg">${[['mes', 'Mes'], ['ano', 'Año']].map(([k, q]) => `<button class="${rs.modo === k ? 'on' : ''}" aria-pressed="${rs.modo === k}" data-a="rsModo" data-v="${k}">${q}</button>`).join('')}</div>${nav2(an ? y : mes(rs.ym), 'rsMueve')}
      <section class="card"><div><div class="mut sm">Balance</div><div class="big">${E(t.i - t.g)}</div></div><div>${lin('Ingresos', E(t.i, true), dif(t.i, p && p.i), 'inc')}${lin('Gastos', E(-t.g), dif(t.g, p && p.g), 'gas')}</div>${t.gp || t.ip ? `<div class="mut sm">Aún previstos: ${[t.ip ? E(t.ip) + ' de ingresos' : '', t.gp ? E(t.gp) + ' de gastos' : ''].filter(Boolean).join(' y ')}. No están sumados.</div>` : ''}${(() => { const z = st.movs.filter((m) => m.status !== 'previsto' && B.vivo(m) && /^a:/.test(m.alloc || '') && (m.month || '').startsWith(an ? y : rs.ym)), ap = B.suma(z.filter((m) => m.type === 'transferencia'), (m) => (m.ret ? -m.amount : m.amount)), pg = B.suma(z, B.gasto); return (ap ? kv('Aportado a ahorros', E(ap), 'sav') : '') + (pg ? kv('Pagado con ahorro', E(pg), 'sav') : ''); })()}${n > 1 ? kv('Gasto medio al mes', E(Math.round(t.g / n))) : ''}</section>
      <section class="card"><h2>${an ? 'Mes a mes' : 'Evolución'}</h2>${barras(an ? Array.from({ length: 12 }, (_, i) => { const m = y + '-' + String(i + 1).padStart(2, '0'); return [m, ag[m] || B.VACIO()]; }) : ultimosMeses(rs.ym, 6), an ? '' : rs.ym)}</section>
      ${t.g ? `<section class="card"><h2>Corriente y extra</h2>${bloques(t)}</section><section class="card"><h2>Gasto por categoría</h2>${circular(t, an ? y : rs.ym)}</section>` : ''}
      ${bs.length ? `<section class="card"><h2>Presupuestos</h2>${bs.map((b) => barraPres(b, rs.ym)).join('')}</section>` : ''}`;
  }

  // ---- Presupuestos ----
  let pm = B.hoy().slice(0, 7), D = null;
  const bud = (k) => st.budgets.find((b) => 'b:' + b.id === k || b.id === k);
  const des = (k) => bud(k) || aho(k);
  const nomAl = (k) => (des(k) ? `<span class="dot" style="display:inline-block;background:${des(k).color}"></span> ${esc(des(k).name)}` : 'Sin asignar');
  // Los que tocan en un mes: mensuales y puntuales cuyas fechas lo incluyen
  const visibles = (ym) => st.budgets.filter((b) => !b.archived && (b.tipo === 'mensual' || (b.ini.slice(0, 7) <= ym && b.fin.slice(0, 7) >= ym)));
  const barraP = (g, a) => { const p = a ? (g / a) * 100 : g ? 100 : 0; return `<div class="prog"><i style="width:${Math.min(100, p)}%;background:var(--${g > a ? 'gas' : p >= 80 ? 'sav' : 'acc'})"></i></div>`; };
  const pct = (g, a) => (a ? Math.round((g / a) * 100) + ' %' : '—');
  function barraPres(b, ym) {
    const u = B.usoPres(st, b, ym); if (u.amount === null) return `<div class="bp"><div class="row"><span>${esc(b.name)}</span><span class="mut sm">Sin importe este mes</span></div><div class="mut sm">${E(u.gastado)} gastados</div></div>`;
    const av = u.resta < 0 ? `<span class="gas">Te pasas ${E(-u.resta)}</span>` : u.amount && u.gastado / u.amount >= 0.8 ? `<span class="sav">Cerca del límite: quedan ${E(u.resta)}</span>` : `Quedan ${E(u.resta)}`;
    return `<div class="bp"><div class="row"><span class="row" style="gap:8px"><span class="dot" style="background:${b.color}"></span>${esc(b.name)}</span><span class="r">${av}</span></div>${barraP(u.gastado, u.amount)}<div class="mut sm">${E(u.gastado)} de ${E(u.amount)} · ${pct(u.gastado, u.amount)}${u.previsto ? ` · ${E(u.previsto)} más previstos` : ''}</div></div>`;
  }
  function pPres(s) {
    const p = s.p || 'pres', l = visibles(pm), me = l.filter((b) => b.tipo === 'mensual'), pu = l.filter((b) => b.tipo === 'puntual'), us = me.map((b) => B.usoPres(st, b, pm)), t = B.agrega(st)[pm] || B.VACIO(), sin = B.filtrar(st, { month: pm, alloc: 'sin' }), pre = B.suma(us, (u) => u.amount || 0), gas = B.suma(us, (u) => u.gastado), ar = st.budgets.filter((b) => b.archived);
    const falta = [['corriente', 'Corriente'], ['extra', 'Extra']].filter(([k]) => !st.budgets.some((b) => b.auto === k)), crear = falta.map(([k, n]) => `<button class="btn b2" data-a="nuevoBud" data-v="${k}">Crear «${n}»</button>`).join('');
    if (!st.budgets.length) return cab('Presupuestos') + `<div class="empty"><span class="mut">${ic('pie', 36, 1.5)}</span><b>¿Cuánto quieres gastar?</b>Empieza con uno para los gastos corrientes y otro para los extra. Tú pones el importe, y cada gasto irá al que le toca.</div>${crear}<button class="btn b2" data-a="nuevoBud" data-v="">Crear otro</button>`;
    const pu2 = pu.map((b) => B.usoPres(st, b, pm)), top = cab('Presupuestos') + nav2(mes(pm), 'pmMueve') + `<section class="card">${me.length ? `<div><div class="mut sm">${gas > pre ? 'Te pasas' : 'Te quedan'}</div><div class="big ${gas > pre ? 'gas' : ''}">${E(Math.abs(pre - gas))}</div></div>${barraP(gas, pre)}${kv('Presupuestado', E(pre))}${kv('Gastado', E(gas) + ' · ' + pct(gas, pre))}` : ''}${pu.length ? kv('Con los puntuales', E(gas + B.suma(pu2, (u) => u.gastado)) + ' de ' + E(pre + B.suma(pu2, (u) => u.amount))) : ''}${kv('Ingresos de ' + MES[pm.slice(5) - 1], E(t.i + t.ip), 'inc')}${t.ip ? `<div class="mut sm">${t.i ? E(t.ip) + ' todavía están previstos.' : 'Todavía están previstos.'}</div>` : ''}</section>
      <div class="seg">${[['pres', 'Presupuesto'], ['cat', 'Categoría'], ['tipo', 'Tipo']].map(([k, n]) => `<button class="${k === p ? 'on' : ''}" aria-pressed="${k === p}" data-a="subtab" data-v="${k}">${n}</button>`).join('')}</div>`;
    let c = '';
    if (p === 'pres') { c = l.map((b) => `<button class="card" data-a="ir" data-v="bud:${b.id}">${barraPres(b, pm)}${b.tipo === 'puntual' ? `<div class="mut sm">Del ${fecha(b.ini)} al ${fecha(b.fin)}</div>` : ''}</button>`).join(''); }
    else if (p === 'cat') {
      const lm = {}; for (const u of us.concat(pu2)) for (const x of u.limits) if (!x.sub) lm[x.cat] = (lm[x.cat] || 0) + x.amount; const ks = [...new Set([...Object.keys(t.cats), ...Object.keys(lm)])].sort((a, b) => (t.cats[b] || 0) - (t.cats[a] || 0));
      c = ks.length ? `<section class="card">${ks.map((k) => { const x = cat(k), g = t.cats[k] || 0; return `<button class="bp" data-a="verCat" data-v="${pm}|${esc(k)}"><div class="row"><span class="row" style="gap:8px"><span style="color:${x ? x.color : 'inherit'}">${ic(x ? x.icon : 'papel', 18)}</span>${esc(x ? x.name : 'Sin categoría')}</span><span>${E(g)}</span></div>${lm[k] !== undefined ? barraP(g, lm[k]) + `<div class="sm ${g > lm[k] ? 'gas' : 'mut'}">${g > lm[k] ? 'Te pasas ' + E(g - lm[k]) : 'Quedan ' + E(lm[k] - g)} de ${E(lm[k])}</div>` : ''}</button>`; }).join('')}</section>` : '<div class="empty"><b>Sin gastos este mes</b></div>';
    } else c = `<section class="card">${bloques(t)}</section>`;
    const ma = B.addMonths(pm, -1), dis = me.some((b) => { const a = B.plan(b, ma), z = B.plan(b, pm); return a && JSON.stringify([a.amount, a.limits]) !== JSON.stringify(z && [z.amount, z.limits]); });
    return top + c + (sin.length ? `<button class="card" data-a="verSin"><div class="row"><span>Sin asignar</span><span class="sav">${E(B.suma(sin, B.gasto))}</span></div><div class="mut sm">${sin.length === 1 ? 'Un gasto no cuenta' : sin.length + ' gastos no cuentan'} en ningún presupuesto</div></button>` : '') + (dis ? `<button class="btn b2" data-a="copiaMes">Copiar los importes de ${MES[ma.slice(5) - 1]}</button>` : '') + crear + `<button class="btn b2" data-a="nuevoBud" data-v="">Nuevo presupuesto</button>` + (ar.length ? `<div class="mut sm" style="padding:8px 4px 0">Archivados</div><section class="card stack">${ar.map((b) => `<button class="li" data-a="ir" data-v="bud:${b.id}"><span class="dot" style="background:${b.color}"></span><span class="t">${esc(b.name)}</span></button>`).join('')}</section>` : '');
  }
  function pBud(s) {
    const b = bud(s.arg); if (!b) return pPres(s); const u = B.usoPres(st, b, pm), l = B.filtrar(st, { alloc: 'b:' + b.id }).filter((m) => b.tipo === 'puntual' || m.month === pm), g = {}; for (const m of u.lista) if (m.status !== 'previsto') g[m.cat || ''] = (g[m.cat || ''] || 0) + B.mio(m);
    const con1 = new Set(u.limits.filter((x) => !x.sub).map((x) => x.cat)), otras = Object.keys(g).filter((k) => !con1.has(k)).sort((a, z) => g[z] - g[a]);
    return cab(esc(b.name), 1, `<button class="ic" data-a="editBud" data-v="${b.id}" aria-label="Editar presupuesto">${ic('lapiz', 20)}</button>`) + (b.tipo === 'mensual' ? nav2(mes(pm), 'pmMueve') : `<div class="mut" style="padding:0 4px">Del ${fecha(b.ini)} al ${fecha(b.fin)}</div>`)
      + `<section class="card">${b.desc ? `<div class="mut">${esc(b.desc)}</div>` : ''}${barraPres(b, pm)}${u.amount === null ? `<button class="btn" data-a="editBud" data-v="${b.id}">Poner importe</button>` : kv('Presupuestado', E(u.amount)) + kv('Gastado', E(u.gastado)) + kv(u.resta < 0 ? 'Te pasas' : 'Restante', E(Math.abs(u.resta)), u.resta < 0 ? 'gas' : '')}</section>`
      + (u.limits.length ? `<section class="card"><h2>Límites</h2>${u.limits.filter((x) => cat(x.cat)).map((x) => `<div class="bp"><div class="row"><span>${esc(x.sub ? catTxt(x.cat, x.sub) : cat(x.cat).name)}</span><span class="${x.gastado > x.amount ? 'gas' : ''}">${x.gastado > x.amount ? 'Te pasas ' + E(x.gastado - x.amount) : 'Quedan ' + E(x.amount - x.gastado)}</span></div>${barraP(x.gastado, x.amount)}<div class="mut sm">${E(x.gastado)} de ${E(x.amount)}</div></div>`).join('')}</section>` : '')
      + (otras.length ? `<section class="card"><h2>${u.limits.length ? 'Resto de categorías' : 'Por categoría'}</h2><div>${otras.map((k) => `<div class="li"><span style="color:${cat(k) ? cat(k).color : 'inherit'}">${ic(cat(k) ? cat(k).icon : 'papel', 19)}</span><span class="t">${esc(cat(k) ? cat(k).name : 'Sin categoría')}</span><span class="v">${E(g[k])}</span></div>`).join('')}</div></section>` : '')
      + (l.length ? porDias(l.slice(0, limite)) + mas(l.length) : '<div class="empty"><b>Sin gastos</b>Los que asignes a este presupuesto aparecerán aquí.</div>');
  }
  const totLim = () => D.limits.filter((x) => !x.sub).reduce((s, x) => s + (B.centimos(x.amt || '0') || 0), 0);
  const avisoLim = () => { const a = B.centimos(D.amt || '0') || 0, t = totLim(); return t > a ? `Los límites suman ${E(t)}, más que el presupuesto.` : ''; };
  function pBed() {
    const men = D.tipo === 'mensual', nue = !D.id;
    return `<header><h1>${nue ? 'Nuevo presupuesto' : 'Editar presupuesto'}</h1><button class="ic" data-a="atras" aria-label="Cerrar">${ic('x', 24)}</button></header>${nue ? `<div class="seg">${[['mensual', 'Cada mes'], ['puntual', 'Entre dos fechas']].map(([k, t]) => `<button class="${D.tipo === k ? 'on' : ''}" aria-pressed="${D.tipo === k}" data-a="dTipo" data-v="${k}">${t}</button>`).join('')}</div>` : ''}
      <section class="card stack"><label class="field"><span class="k">Nombre</span><input type="text" id="d-name" maxlength="40" value="${esc(D.name)}" data-i="d.name"></label><label class="field"><span class="k">${men ? 'Importe al mes' : 'Importe total'}</span><input type="text" id="d-amt" inputmode="decimal" placeholder="0,00" value="${esc(D.amt)}" data-i="d.amt"></label>
      ${men ? (nue ? `<div class="field"><span class="k">Empieza en</span><span class="val">${mes(D.from)}</span><select class="over" data-c="d.from" aria-label="Empieza en">${mesesOpt(D.from)}</select></div>` : `<div class="mut sm" style="padding:6px 0">Importe de ${mes(D.from).toLowerCase()}</div>`) : campoF('Desde', D.ini, 'd.ini').replace('Pendiente', 'Elegir') + campoF('Hasta', D.fin, 'd.fin').replace('Pendiente', 'Elegir')}
      <div class="field"><span class="k">Se propone para</span><span class="val">${{ '': 'Nada, lo elijo yo', corriente: 'Gastos corrientes', extra: 'Gastos extra' }[D.auto || '']}</span><select class="over" data-c="d.auto" aria-label="Se propone para">${[['', 'Nada, lo elijo yo'], ['corriente', 'Gastos corrientes'], ['extra', 'Gastos extra']].map(([k, t]) => `<option value="${k}" ${(D.auto || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <label class="field"><span class="k">Descripción</span><input type="text" id="d-desc" maxlength="80" placeholder="Opcional" value="${esc(D.desc)}" data-i="d.desc"></label></section><section class="card">${colores(D.color, 'dColor')}</section>
      <section class="card"><h2>Límites por categoría</h2>${D.limits.length ? `<div>${D.limits.map((x, i) => `<div class="field"><span class="grow">${esc(catTxt(x.cat, x.sub))}</span><input type="text" style="flex:none;width:92px" inputmode="decimal" placeholder="0,00" aria-label="Límite de ${esc(catTxt(x.cat, x.sub))}" value="${esc(x.amt)}" data-i="dl.${i}"><button class="ic" data-a="dQuita" data-v="${i}" aria-label="Quitar límite">${ic('x', 18)}</button></div>`).join('')}</div>` : '<div class="mut">Opcionales. Sirven para saber en qué se va el presupuesto.</div>'}<div class="sav sm" id="avlim">${avisoLim()}</div><button class="btn b2" data-a="dLimite">Añadir límite</button></section>
      <div class="err" role="alert">${esc(D.err || '')}</div><button class="btn" data-a="dGuarda">${nue ? 'Crear presupuesto' : 'Guardar cambios'}</button>${nue ? '' : `<button class="btn b2" data-a="dArchiva">${bud(D.id).archived ? 'Recuperar' : 'Archivar'}</button><button class="btn del" data-a="dBorra">Eliminar presupuesto</button>`}`;
  }

  // ---- Formulario de movimiento ----
  function nuevoForm(base) {
    const h = B.hoy(), y = S[S.length - 1], a0 = y.v === 'cuenta' ? y.arg : st.settings.defaultAccount;
    const ac = st.accounts.filter((a) => !a.archived), ok = ac.some((a) => a.id === a0) ? a0 : ac[0] && ac[0].id;
    return Object.assign({ id: null, type: 'gasto', amt: '', op: h, ef: h, efT: false, month: h.slice(0, 7), monthT: false, cat: null, sub: null, contact: null, block: 'corriente', blockT: false, acc: ok, accTo: null, alloc: null, allocT: false, adv: false, advC: null, advAmt: '', desc: '', status: 'realizado', more: false, err: '' }, base);
  }
  const txtImporte = (c) => (c % 100 ? Math.floor(c / 100) + ',' + String(c % 100).padStart(2, '0') : String(c / 100));
  function formDe(m, dup) {
    const f = nuevoForm({ id: dup ? null : m.id, type: m.type, amt: txtImporte(m.amount), cat: m.cat, sub: m.sub, contact: m.contact, block: m.block, blockT: true, alloc: m.alloc, allocT: true, acc: m.acc, accTo: m.accTo, adv: !!m.adv, advC: m.adv ? m.adv.contact : null, advAmt: m.adv ? txtImporte(m.adv.amount) : '', desc: m.desc, more: !dup });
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
      ${t ? `<section class="card stack">${campo('Sale de', nomAcc(F.acc), 'elige', 'acc')}${campo('Entra en', nomAcc(F.accTo), 'elige', 'accTo', F.accTo ? '' : 'sav')}${st.savings.length ? campo('Para el ahorro', aho(F.alloc) ? nomAl(F.alloc) : 'Ninguno', 'elige', 'alloc', F.alloc ? '' : 'mut') : ''}</section>`
        : `<div class="chips">${frecuentes().map((k) => { const [x, s] = k.split(':'), y = cat(x), z = by(y.subs, s); return chip(`<span style="color:${y.color}">${ic(y.icon, 16)}</span>` + esc(z ? z.name : y.name), 'cat', k, F.cat === x && (F.sub || '') === s); }).join('')}${chip('Todas…', 'elige', 'cat')}</div>
        <section class="card stack">${campo(F.type === 'gasto' ? 'Destinatario' : 'Origen', c ? esc(c.name) : 'Elegir', 'elige', 'contact', c ? '' : 'mut')}${campo('Cuenta', nomAcc(F.acc), 'elige', 'acc')}${F.type === 'gasto' && (st.budgets.length || st.savings.length) ? campo('Se asigna a', nomAl(F.alloc), 'elige', 'alloc', F.alloc ? '' : 'mut') : ''}</section>`}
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
  const nomDe = (d) => { const c = con(d.contact), x = cat(d.cat); return (c && c.name) || (x && x.name) || 'gasto'; };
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
    const t = F.type === 'transferencia', f = F, sv = aho(F.alloc); let ret = false;
    if (t && sv) { if (F.accTo === sv.acc) ret = false; else if (F.acc === sv.acc) ret = true; else return no(`«${sv.name}» está en ${acc(sv.acc).name}: una de las dos cuentas tiene que ser esa.`); }
    const vuelve = () => { F = f; guarda(); }, sigue = { t: 'Volver', c: 'b2', f() {} }, mia = a - (adv ? adv.amount : 0), sale = !!sv && (F.type === 'gasto' || ret) && F.status !== 'cancelado' && F.status !== 'previsto';
    if (sale && !F.okS) { const z = old && old.alloc === F.alloc && B.vivo(old) && old.status !== 'previsto' && (old.type === 'gasto' || old.ret) ? B.mio(old) : 0, disp = B.ahorro(st, sv).disponible + z; if (mia > disp) return pregunta('No hay tanto ahorrado', `En «${sv.name}» quedan ${E(disp)} y este movimiento es de ${E(mia)}.`, [{ t: 'Guardar igualmente', f() { f.okS = true; vuelve(); } }, sigue]); }
    let mueve = null; const nuevoAho = !old || old.alloc !== F.alloc || old.acc !== F.acc;
    if (sale && F.type === 'gasto' && F.acc !== sv.acc && nuevoAho && !F.okC) return pregunta('El ahorro está en otra cuenta', `Pagas con ${acc(F.acc).name}, pero «${sv.name}» está en ${acc(sv.acc).name}. ¿Apunto también la transferencia de ${E(a)} para reponerlo?`, [{ t: 'Sí, apuntar la transferencia', f() { f.okC = 'si'; vuelve(); } }, { t: 'No, solo el gasto', c: 'b2', f() { f.okC = 'no'; vuelve(); } }, sigue]);
    if (F.okC === 'si') mueve = { acc: sv.acc, accTo: F.acc, op: F.op > h ? h : F.op };
    const d = { type: F.type, amount: a, op: F.op, ef, month: F.month, cat: t ? null : F.cat, sub: t ? null : F.sub, contact: t ? null : F.contact, block: t ? null : F.block, acc: F.acc, accTo: t ? F.accTo : null, alloc: F.type === 'gasto' || (t && sv) ? F.alloc : null, ret, adv, desc: F.desc.trim(), status: F.status };
    // Si es de un recurrente, hay que saber hasta dónde llega el cambio
    const rr = old && rec(old.rec), CAMP = ['amount', 'cat', 'sub', 'contact', 'block', 'acc', 'accTo', 'alloc', 'desc'], cambia = rr && old.type === d.type && (CAMP.some((k) => (old[k] || null) !== (d[k] || null)) || old.op !== d.op);
    if (cambia && !F.okR) {
      const hechos = st.movs.filter((m) => m.rec === rr.id && m.id !== old.id && m.status !== 'previsto' && B.vivo(m)).length, pon = (q) => () => { f.okR = q; vuelve(); };
      return pregunta('Este movimiento se repite', `¿Qué cambio de «${nomRec(rr)}»?`, [{ t: 'Solo este', f: pon('uno') }, { t: 'Este y los siguientes', c: 'b2', f: pon('sig') }, { t: 'Todos', c: 'b2', f: hechos ? () => pregunta('Hay movimientos ya hechos', `${hechos === 1 ? 'Uno ya está hecho' : hechos + ' ya están hechos'}. Si también ${hechos === 1 ? 'lo cambias, cambiará' : 'los cambias, cambiarán'} los totales de esos meses y puede cambiar el saldo.`, [{ t: 'Todos menos los hechos', f: pon('prev') }, { t: 'Cambiar también los hechos', c: 'b2', f: pon('todo') }, sigue]) : pon('prev') }, sigue]);
    }
    F = null; S.pop();
    commit(old ? 'Cambios guardados' : TIPO[f.type][0] + (t ? ' guardada' : ' guardado'), () => {
      if (old) { if (d.status === 'realizado' && old.status !== 'realizado') d.realizedAt = Date.now(); const era = old.amount, opA = old.op; Object.assign(old, d);
        if (cambia && f.okR === 'uno') old.recEd = true;
        else if (cambia) { const q = rec(old.rec); Object.assign(q, { cat: d.cat, sub: d.sub, contact: d.contact, block: d.block, acc: d.acc, accTo: d.accTo, alloc: d.alloc, desc: d.desc }); if (d.amount !== era) { q.amount = d.amount; q.mode = 'fijo'; } if (d.op !== opA) q.day = Number(d.op.slice(8)); B.aplicaRec(st, q, { desde: f.okR === 'sig' ? old.recK : null, hechos: f.okR === 'todo' }); } }
      else st.movs.push(Object.assign({ id: B.id(), created: Date.now(), realizedAt: d.status === 'realizado' ? Date.now() : null, refundOf: null, rec: null }, d));
      if (mueve) st.movs.push({ id: B.id(), created: Date.now() + 1, realizedAt: Date.now(), type: 'transferencia', amount: a, op: mueve.op, ef: mueve.op, month: mueve.op.slice(0, 7), cat: null, sub: null, contact: null, block: null, acc: mueve.acc, accTo: mueve.accTo, alloc: null, ret: false, adv: null, desc: 'Reponer ' + (d.desc || nomDe(d)), status: 'realizado', refundOf: null, rec: null });
    });
  }

  // ---- Paneles inferiores ----
  const top = (t) => `<div class="top"><h2 id="sht">${t}</h2><button class="ic" data-a="cierra" aria-label="Cerrar">${ic('x')}</button></div>`;
  const H = {
    ver(id) {
      const m = by(st.movs, id); if (!m) return '';
      const [n, , k] = TIPO[m.type], d = B.debe(st, m), dv = st.movs.filter((r) => r.refundOf === m.id), pend = m.status === 'previsto' || m.status === 'retenido';
      return top(esc(titulo(m))) + `<div class="mid ${k}">${m.type === 'gasto' ? '−' : m.type === 'ingreso' ? '+' : ''}${E(m.amount)}</div><div class="card" style="padding:0;gap:9px">${kv('Tipo', m.refundOf ? 'Devolución de un adelanto' : n)}${kv('Estado', estado(m), m.status === 'realizado' ? '' : 'sav')}${kv('Fecha de operación', fecha(m.op))}${kv('Fecha efectiva', fecha(m.ef))}${m.refundOf ? '' : kv('Mes de presupuesto', mes(m.month))}
        ${m.type === 'transferencia' ? kv('Sale de', esc(acc(m.acc).name)) + kv('Entra en', esc(acc(m.accTo).name)) + (aho(m.alloc) ? kv('Ahorro', nomAl(m.alloc)) : '') : (m.refundOf ? '' : kv('Categoría', esc(catTxt(m.cat, m.sub))) + kv('Corriente o extra', m.block === 'extra' ? 'Extra' : 'Corriente') + (m.type === 'gasto' && (st.budgets.length || st.savings.length) ? kv(aho(m.alloc) ? 'Pagado con ahorro' : 'Presupuesto', nomAl(m.alloc)) : '')) + (con(m.contact) ? kv(m.type === 'gasto' ? 'Destinatario' : 'Origen', esc(con(m.contact).name)) : '') + kv('Cuenta', esc(acc(m.acc).name))}
        ${m.desc ? kv('Descripción', esc(m.desc)) : ''}${m.rec && rec(m.rec) ? kv('Se repite', cada(rec(m.rec))) : ''}${m.adv ? kv('Me lo debe', esc((con(m.adv.contact) || { name: '—' }).name) + ' · ' + E(m.adv.amount)) + kv('Gasto mío', E(B.mio(m))) + dv.map((r) => kv('Devuelto el ' + fecha(r.op), E(r.amount), 'inc')).join('') + kv('Queda por devolver', E(d), d > 0 ? 'sav' : '') : ''}</div>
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
      if (k === 'acc' || k === 'accTo') return top(k === 'accTo' ? 'Entra en' : X().type === 'transferencia' ? 'Sale de' : 'Cuenta') + `<div>${st.accounts.filter((a) => !a.archived || a.id === X()[k]).map((a) => `<button class="li" data-a="pon" data-v="${k}:${a.id}"><span class="dot" style="background:${a.color}"></span><span class="t">${esc(a.name)}</span>${X()[k] === a.id ? `<span class="link">${ic('check', 20, 2.4)}</span>` : ''}</button>`).join('')}</div>`;
      if (k === 'alloc') { const f = X(), on = (v) => (f.alloc === v ? `<span class="link">${ic('check', 20, 2.4)}</span>` : ''), li = (v, c, n, d) => `<button class="li" data-a="ponAl" data-v="${v}"><span class="dot" style="background:${c}"></span><span class="t">${esc(n)}<small>${d}</small></span>${on(v)}</button>`, q = f.type === 'gasto' ? st.budgets.filter((b) => !b.archived || 'b:' + b.id === f.alloc) : [], w = st.savings.filter((b) => !b.archived || 'a:' + b.id === f.alloc);
        return top(f.type === 'gasto' ? 'Se asigna a' : 'Para el ahorro') + (q.length ? `<div>${f.type === 'gasto' && w.length ? '<div class="mut sm">Presupuestos</div>' : ''}${q.map((b) => li('b:' + b.id, b.color, b.name, b.tipo === 'puntual' ? 'Del ' + fecha(b.ini) + ' al ' + fecha(b.fin) : 'Cada mes')).join('')}</div>` : '') + (w.length ? `<div>${f.type === 'gasto' ? '<div class="mut sm">Pagar con un ahorro</div>' : ''}${w.map((b) => li('a:' + b.id, b.color, b.name, 'Disponible ' + E(B.ahorro(st, b).disponible) + ' · ' + esc(acc(b.acc).name))).join('')}</div>` : '') + `<button class="li" data-a="ponAl" data-v=""><span class="t mut">Sin asignar</span>${f.alloc ? '' : on(f.alloc)}</button>`; }
      if (k === 'cat') return top('Categoría') + st.cats.filter((c) => c.kind === X().type && !c.archived).map((c) => `<div><button class="li" data-a="cat" data-v="${c.id}:"><span class="ci" style="color:${c.color}">${ic(c.icon, 19)}</span><span class="t">${esc(c.name)}</span></button><div class="chips">${c.subs.filter((s) => !s.archived).map((s) => chip(esc(s.name), 'cat', c.id + ':' + s.id, X().cat === c.id && X().sub === s.id)).join('')}</div></div>`).join('');
      return top(k === 'advC' ? '¿Quién te lo debe?' : X().type === 'gasto' ? 'Destinatario' : 'Origen') + `<input class="inp" id="s-q" type="text" autocomplete="off" maxlength="60" placeholder="Busca o escribe uno nuevo" aria-label="Nombre" value="${esc(sheet.q || '')}" data-i="cq"><div id="cl">${contactosLista(k)}</div>`;
    },
    aporta(a) {
      const s = by(st.savings, a.id), re = a.dir === 're', d = a.acc && B.saldos(st, acc(a.acc)).disponible;
      return top((a.edit ? 'Editar: ' : '') + (re ? 'Retirar de ' : 'Aportar a ') + esc(s.name)) + `<label class="field"><span class="k">Importe</span><input type="text" id="s-amt" inputmode="decimal" placeholder="0,00" value="${esc(a.amt)}" data-i="s.amt"></label>${campoF('Fecha', a.ef, 's.ef')}<div class="field"><span class="k">${re ? 'Pasa a' : 'Sale de'}</span><span class="val">${nomAcc(a.acc)}</span><select class="over" data-c="s.acc" aria-label="Cuenta">${optAcc(a.acc)}</select></div>
        <div class="mut sm">${a.acc === s.acc ? (re ? 'El dinero se queda en la misma cuenta y deja de estar reservado.' : 'El dinero no se mueve de cuenta: queda reservado y baja tu disponible.') : `Se apunta como transferencia ${re ? 'desde' : 'a'} ${esc(acc(s.acc).name)}.`} ${re ? 'Baja lo ahorrado. Si es para pagar algo, apunta mejor el gasto y asígnalo a este ahorro.' : ''}</div>${!re && d !== null ? `<div class="mut sm">Disponible en ${esc(acc(a.acc).name)}: ${E(d)}</div>` : ''}<div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="aportaOk">Guardar</button>`;
    },
    limite() { return top('Añadir límite') + st.cats.filter((c) => c.kind === 'gasto' && !c.archived).map((c) => `<div><button class="li" data-a="dPon" data-v="${c.id}:"><span class="ci" style="color:${c.color}">${ic(c.icon, 19)}</span><span class="t">${esc(c.name)}</span></button><div class="chips">${c.subs.filter((s) => !s.archived).map((s) => chip(esc(s.name), 'dPon', c.id + ':' + s.id)).join('')}</div></div>`).join(''); },
    filtros() {
      const c = cat(flt.cat), sel = (k, t, v, o) => `<div class="field"><span class="k">${t}</span><span class="val ${flt[k] ? '' : 'mut'}">${v}</span><select class="over" data-c="flt.${k}" aria-label="${t}"><option value="">Todos</option>${o}</select></div>`, op = (l, k) => l.map((x) => `<option value="${x.id}" ${x.id === flt[k] ? 'selected' : ''}>${esc(x.name)}</option>`).join(''), en = (o, k) => Object.keys(o).map((x) => `<option value="${x}" ${x === flt[k] ? 'selected' : ''}>${o[x]}</option>`).join('');
      const BL = { corriente: 'Corriente', extra: 'Extra' };
      return top('Filtros') + `<div>${campoF('Desde', flt.from, 'flt.from').replace('Pendiente', 'Sin límite').replace('val sav', 'val mut')}${campoF('Hasta', flt.to, 'flt.to').replace('Pendiente', 'Sin límite').replace('val sav', 'val mut')}
        ${sel('cat', 'Categoría', c ? esc(c.name) : 'Todas', op(st.cats.map((x) => ({ id: x.id, name: x.name + (x.kind === 'ingreso' ? ' (ingreso)' : '') })), 'cat'))}${c && c.subs.length ? sel('sub', 'Subcategoría', by(c.subs, flt.sub) ? esc(by(c.subs, flt.sub).name) : 'Todas', op(c.subs, 'sub')) : ''}
        ${sel('contact', 'Destinatario u origen', con(flt.contact) ? esc(con(flt.contact).name) : 'Todos', op([...st.contacts].sort((a, b) => a.name.localeCompare(b.name, 'es')), 'contact'))}${sel('acc', 'Cuenta', flt.acc ? esc(acc(flt.acc).name) : 'Todas', op(st.accounts, 'acc'))}${sel('block', 'Corriente o extra', BL[flt.block] || 'Todos', en(BL, 'block'))}${st.budgets.length || st.savings.length ? sel('alloc', 'Presupuesto o ahorro', flt.alloc === 'sin' ? 'Sin asignar' : flt.alloc && des(flt.alloc) ? esc(des(flt.alloc).name) : 'Todos', `<option value="sin" ${flt.alloc === 'sin' ? 'selected' : ''}>Sin asignar</option>` + st.budgets.map((b) => `<option value="b:${b.id}" ${flt.alloc === 'b:' + b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('') + st.savings.map((b) => `<option value="a:${b.id}" ${flt.alloc === 'a:' + b.id ? 'selected' : ''}>Ahorro: ${esc(b.name)}</option>`).join('')) : ''}${sel('status', 'Estado', ESTADO[flt.status] || 'Todos', en(ESTADO, 'status'))}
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
      return top(a.id ? 'Editar subcategoría' : 'Nueva subcategoría') + `<input class="inp" id="s-name" type="text" maxlength="40" placeholder="Nombre" aria-label="Nombre" value="${esc(a.name)}" data-i="s.name"><div class="seg">${[['', 'Como la categoría'], ['corriente', 'Corriente'], ['extra', 'Extra']].map(([k, t]) => `<button class="${(a.block || '') === k ? 'on' : ''}" aria-pressed="${(a.block || '') === k}" data-a="subBloque" data-v="${k}">${t}</button>`).join('')}</div>${c.kind === 'gasto' && (st.budgets.length || st.savings.length) ? selAl(a.alloc, 's.alloc', 'Como la categoría') : ''}<div class="err" role="alert">${esc(a.err || '')}</div><button class="btn" data-a="subOk">Guardar</button>${a.id ? `<div class="two"><button class="btn b2" data-a="mueveSub" data-v="-1">Subir</button><button class="btn b2" data-a="mueveSub" data-v="1">Bajar</button></div><button class="btn b2" data-a="archivaSub">${by(c.subs, a.id).archived ? 'Recuperar' : 'Archivar'}</button><button class="btn del" data-a="borraSub">Eliminar subcategoría</button>` : ''}`;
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
    return (q && !igual ? `<button class="li" data-a="creaCon" data-v="${k}"><span class="link">${ic('plus', 20, 2)}</span><span class="t">Crear «${esc(sheet.q.trim())}»</span></button>` : '') + l.map((c) => `<button class="li" data-a="pon" data-v="${k}:${c.id}"><span class="t">${esc(c.name)}</span>${X()[k] === c.id ? `<span class="link">${ic('check', 20, 2.4)}</span>` : ''}</button>`).join('') + (X()[k] ? `<button class="li mut" data-a="pon" data-v="${k}:"><span class="t">Dejar vacío</span></button>` : '') + (!q && !l.length ? '<div class="mut" style="padding:8px 0">Escribe un nombre para crear el primero.</div>' : '');
  }
  const pregunta = (t, d, b) => { sheet = { k: 'pregunta', arg: { t, d, b } }; pintar(); };

  // ---- Dibujar ----
  let ultimo = '';
  function pintar() {
    const s = S[S.length - 1], solo = /^(form|inicial|reimp|bed|red|sed)$/.test(s.v), app = $('#app'), nueva = S.length + s.v + (s.arg || '') + (s.p || '');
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
  const movAho = (id, c, f, de, a, ret, desc) => ({ id: B.id(), created: Date.now(), realizedAt: f <= B.hoy() ? Date.now() : null, type: 'transferencia', amount: c, op: f, ef: f, month: f.slice(0, 7), cat: null, sub: null, contact: null, block: null, acc: de, accTo: a, alloc: 'a:' + id, ret, adv: null, desc, status: f <= B.hoy() ? 'realizado' : 'previsto', refundOf: null, rec: null });
  const err = (t) => { sheet.arg.err = t; pintar(); };
  const swap = (l, x, k, ok = () => true) => { let i = l.indexOf(x), j = i + k; while (l[j] && !ok(l[j])) j += k; if (l[j]) { l.splice(i, 1); l.splice(j, 0, x); } };
  const X = () => R || F;
  const ponCat = (k) => { const f = X(), [c, s] = k.split(':'); f.cat = c; f.sub = s || null; if (!f.blockT) f.block = B.bloque(st, c, f.sub); if (R) { const z = cat(c); if (!R.id && z.shift) R.shift = z.shift; } else mesF(); alF(); };
  const alF = () => { const f = X(); if (!f.allocT) f.alloc = f.type === 'transferencia' ? null : B.propuesta(st, f); };
  const mesF = () => { if (F.monthT) return; const c = cat(F.cat); F.month = B.addMonths(F.op.slice(0, 7), c && c.shift ? c.shift : 0); };
  const A = {
    tab(v) { sheet = null; F = I = D = R = G = null; if (S.length === 1 && S[0].v === v) scrollTo(0, 0); limite = 100; S = [{ v }]; pintar(); scrollTo(0, 0); },
    ir(v) { const [a, b] = v.split(':'); limite = 100; abrir(a, b); }, atras, cierra() { cerrar(); pintar(); },
    subtab(v) { S[S.length - 1].p = v; pintar(); }, mas() { limite += 200; pintar(); },
    verPend() { flt = { ven: true }; A.tab('movs'); },
    deshacer() { const u = toast.undo; $('#toast').innerHTML = ''; toast.undo = null; if (u) { cerrar(); if (/^(form|bed|red|sed|inicial|reimp)$/.test(S[S.length - 1].v)) { F = R = D = G = I = null; S.pop(); } u(); } },
    tema() { st.settings.theme = st.settings.theme === 'claro' ? 'oscuro' : 'claro'; persistir(); pintar(); },
    // Formulario
    nuevo() { if (!st.accounts.some((a) => !a.archived)) return pregunta('Primero, una cuenta', 'Crea la cuenta desde la que pagas. Puede ser un banco o el dinero en efectivo.', [{ t: 'Crear cuenta', f() { A.editCuenta(''); } }]); F = nuevoForm(); alF(); abrir('form'); },
    ftype(v) { if (F.id && by(st.movs, F.id).type !== v && st.movs.some((m) => m.refundOf === F.id)) { F.err = 'Este adelanto ya tiene devoluciones: no puede cambiar de tipo.'; return pintar(); } if (v !== F.type) { F.type = v; F.cat = F.sub = null; F.blockT = false; F.block = v === 'ingreso' ? 'extra' : 'corriente'; mesF(); if (v === 'transferencia' && !F.accTo) { const o = st.accounts.filter((a) => !a.archived && a.id !== F.acc); if (o.length === 1) F.accTo = o[0].id; } } alF(); F.err = ''; pintar(); },
    tecla(k) {
      let t = F.amt; F.err = '';
      if (k === 'b') t = t.slice(0, -1); else if (k === ',') { if (!t.includes(',')) t = (t || '0') + ','; }
      else { const [e, d] = t.split(','); if (d !== undefined ? d.length < 2 : e.length < 7) t = (t === '0' ? '' : t) + k; }
      F.amt = t; const a = $('.amt'); a.textContent = verImporte(t) + ' €'; a.classList.toggle('z', !t); a.setAttribute('aria-label', 'Importe: ' + (t || '0') + ' euros'); const er = $('.err'); if (er) er.textContent = '';
    },
    importe() { F.more = false; pintar(); }, masOp() { F.more = true; pintar(); },
    cat(k) { ponCat(k); if (sheet) cerrar(); pintar(); }, elige(k) { panel('elige', k); const q = $('#s-q'); if (q) q.focus(); },
    pon(v) { const [k, i] = v.split(':'); X()[k] = i || null; cerrar(); pintar(); },
    creaCon(k) { const c = { id: B.id(), name: sheet.q.trim() }; st.contacts.push(c); persistir(); X()[k] = c.id; cerrar(); pintar(); },
    fblock() { F.block = F.block === 'extra' ? 'corriente' : 'extra'; F.blockT = true; alF(); pintar(); },
    efPend() { F.ef = null; F.efT = true; pintar(); }, guarda,
    // Movimiento
    ver(id) { panel('ver', id); },
    edita(id) { const m = by(st.movs, id); if (m.refundOf) { sheet = { k: 'devol', arg: { edit: id, id: m.refundOf, amt: txtImporte(m.amount), ef: m.op, acc: m.acc } }; return pintar(); } if (m.type === 'transferencia' && aho(m.alloc)) return A.aporta(aho(m.alloc).id + ':' + (m.ret ? 're' : 'ap') + ':' + id); F = formDe(m); abrir('form'); },
    duplica(id) { const m = by(st.movs, id); if (m.type === 'transferencia' && aho(m.alloc)) { A.aporta(aho(m.alloc).id + ':' + (m.ret ? 're' : 'ap')); sheet.arg.amt = txtImporte(m.amount); sheet.arg.acc = m.ret ? m.accTo : m.acc; return pintar(); } F = formDe(m, true); abrir('form'); },
    confirmar(id) { const m = by(st.movs, id), h = B.hoy(); panel('confirma', { id, amt: txtImporte(m.amount), ef: m.ef && m.ef < h ? m.ef : h }); },
    confirmaOk() {
      const a = sheet.arg, c = B.centimos(a.amt), m = by(st.movs, a.id); if (!c || c < 0) return err('Escribe el importe, por ejemplo 36,50.'); if (a.ef > B.hoy()) return err('Esa fecha todavía no ha llegado.');
      if (m.adv && c < m.adv.amount) return err('No puede ser menos de lo que te deben: ' + E(m.adv.amount) + '.');
      cerrar(); commit('Confirmado', () => B.realizar(m, a.ef, c));
    },
    cancela(id) { const m = by(st.movs, id); if (st.movs.some((r) => r.refundOf === id && B.vivo(r))) return pregunta('Ya te han devuelto dinero', 'Elimina antes las devoluciones de este adelanto.', [{ t: 'Entendido', c: 'b2', f() {} }]); cerrar(); commit('Cancelado: ya no cuenta', () => { m.status = 'cancelado'; }); },
    borra(id) {
      const n = st.movs.filter((m) => m.refundOf === id).length, f = () => commit('Movimiento eliminado', () => { const q = by(st.movs, id), z = q && rec(q.rec); if (z && q.recK && !z.skip.includes(q.recK)) z.skip.push(q.recK); st.movs = st.movs.filter((m) => m.id !== id && m.refundOf !== id); });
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
    sub(id) { const x = id && by(cat(S[S.length - 1].arg).subs, id); panel('sub', { id, name: x ? x.name : '', block: x ? x.block : null, alloc: x ? x.alloc || null : null }); if (!id) $('#s-name').focus(); },
    subBloque(b) { sheet.arg.block = b || null; pintar(); },
    subOk() {
      const a = sheet.arg, c = cat(S[S.length - 1].arg), n = a.name.trim(); if (!n) return err('Ponle un nombre.'); if (c.subs.some((s) => s.id !== a.id && B.norm(s.name) === B.norm(n))) return err('Ya existe en esta categoría.');
      const x = a.id && by(c.subs, a.id), b = a.block || c.block, l = x && (x.block || c.block) !== b ? st.movs.filter((m) => m.sub === x.id && m.block !== b).map((m) => m.id) : [];
      const f = (todo) => () => commit('Subcategoría guardada', () => { if (x) { x.name = n; x.block = a.block; x.alloc = a.alloc || null; } else c.subs.push({ id: B.id(), name: n, block: a.block, alloc: a.alloc || null, archived: false }); if (todo) for (const m of st.movs) if (l.includes(m.id)) m.block = b; });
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
    // Calendario
    calMueve(k) { cm = B.addMonths(cm, +k); pintar(); }, calDia(d) { cd = d; pintar(); }, calCta(i) { ca = i; pintar(); },
    // Recurrentes
    verCal() { cm = B.hoy().slice(0, 7); cd = B.hoy(); A.tab('movs'); S[0].p = 'cal'; pintar(); },
    verRecs() { A.tab('movs'); S[0].p = 'rec'; pintar(); },
    editRec(v) {
      if (!st.accounts.some((a) => !a.archived)) return A.nuevo(); const h = B.hoy(); F = null;
      if (!v || v[0] === ':') { const sv = v ? by(st.savings, v.slice(1)) : null, ac = (by(st.accounts, st.settings.defaultAccount) || st.accounts[0]).id; R = { id: null, type: sv ? 'transferencia' : 'gasto', desc: '', amt: '', mode: 'fijo', day: Number(h.slice(8)), every: 1, shift: 0, start: h.slice(0, 7), end: null, skip: [], acc: sv ? sv.acc : ac, accTo: sv ? sv.acc : null, cat: null, sub: null, contact: null, block: 'corriente', blockT: false, alloc: sv ? 'a:' + sv.id : null, allocT: !!sv }; if (!sv) alF(); }
      else { const r = rec(v); R = Object.assign({}, r, { amt: txtImporte(r.amount), skip: r.skip.slice(), every: r.every || 1, blockT: true, allocT: true }); }
      abrir('red');
    },
    rTipo(t) { if (t !== R.type) { R.type = t; R.cat = R.sub = null; R.block = t === 'ingreso' ? 'extra' : 'corriente'; R.blockT = R.allocT = false; R.shift = 0; R.mode = 'fijo'; alF(); } pintar(); }, rBlock() { R.block = R.block === 'extra' ? 'corriente' : 'extra'; R.blockT = true; alF(); pintar(); },
    rSalta(k) { R.skip = R.skip.includes(k) ? R.skip.filter((x) => x !== k) : R.skip.concat(k); pintar(); },
    rGuarda() {
      const no = (t) => { R.err = t; pintar(); $('.err').scrollIntoView({ block: 'center' }); }, d = defRec(), h = B.hoy(), t = R.type === 'transferencia', sv = aho(R.alloc); if (!d) return no('Escribe el importe.'); if (!d.desc && !d.cat && !sv) return no('Ponle un nombre o una categoría.'); if (d.end && d.end < d.start) return no('El último mes es anterior al primero.');
      if (t) { if (!d.accTo) return no('Elige en qué cuenta entra el dinero.'); if (d.acc === d.accTo && !sv) return no('Las dos cuentas tienen que ser distintas.'); if (sv && d.acc !== sv.acc && d.accTo !== sv.acc) return no(`«${sv.name}» está en ${acc(sv.acc).name}: una de las dos cuentas tiene que ser esa.`); }
      const id = R.id, cierra = () => { R = null; S.pop(); };
      if (!id) { const n = B.periodos(d, h.slice(0, 7)).filter((p) => p.op < h && !d.skip.includes(p.k)), pon = (sal) => () => { cierra(); commit('Recurrente creado', () => { if (sal) d.skip = d.skip.concat(n.map((p) => p.k)); st.recs.push(Object.assign({ id: B.id(), paused: false, src: null }, d)); B.generar(st); }); }; if (n.length) return pregunta('Hay fechas que ya han pasado', `${n.length === 1 ? 'Una' : n.length} desde ${mes(d.start).toLowerCase()}. ¿Las apunto como pendientes de confirmar?`, [{ t: 'No, solo desde ahora', f: pon(1) }, { t: 'Sí, apuntarlas', c: 'b2', f: pon(0) }]); return pon(0)(); }
      const l = st.movs.filter((m) => m.rec === id), he = l.filter((m) => m.status !== 'previsto' && B.vivo(m)).length, ma = l.filter((m) => m.recEd && m.status === 'previsto').length, o = rec(id), K = ['type', 'desc', 'amount', 'mode', 'acc', 'accTo', 'cat', 'sub', 'contact', 'block', 'alloc'], cam = K.some((k) => (o[k] || null) !== (d[k] || null)), pon = (q) => () => { cierra(); commit('Recurrente guardado', () => { const x = rec(id); Object.assign(x, d); B.aplicaRec(st, x, { hechos: q }); }); };
      if (he && cam) return pregunta('¿Qué movimientos cambio?', `${he === 1 ? 'Uno ya está hecho' : he + ' ya están hechos'}: si también ${he === 1 ? 'lo cambias, cambiarán' : 'los cambias, cambiarán'} los totales de esos meses y puede cambiar el saldo.${ma ? ` ${ma === 1 ? 'El previsto que cambiaste' : 'Los ' + ma + ' previstos que cambiaste'} a mano se queda${ma === 1 ? '' : 'n'} como está${ma === 1 ? '' : 'n'}.` : ''}`, [{ t: 'Solo los próximos', f: pon(false) }, { t: 'También los ya hechos', c: 'b2', f: pon(true) }, { t: 'Volver', c: 'b2', f() {} }]);
      pon(false)();
    },
    rPausa() { const id = R.id, p = rec(id).paused; R = null; S.pop(); commit(p ? 'Recurrente en marcha' : 'En pausa: no se apuntará hasta que lo reanudes', () => { const x = rec(id), h = B.hoy(); x.paused = !p; if (p) { const ya = new Set(st.movs.filter((m) => m.rec === id).map((m) => m.recK)); for (const q of B.periodos(x, h.slice(0, 7))) if (q.op < h && !ya.has(q.k) && !x.skip.includes(q.k)) x.skip.push(q.k); } B.aplicaRec(st, x, {}); }); },
    rBorra() { const id = R.id, n = st.movs.filter((m) => m.rec === id && m.status === 'previsto').length; pregunta(`¿Eliminar «${nomRec(rec(id))}»?`, `${n ? (n === 1 ? 'Se quitará el previsto que queda' : 'Se quitarán los ' + n + ' previstos que quedan') + '. ' : ''}Lo que ya está hecho se conserva.`, [{ t: 'Eliminar', f() { R = null; S.pop(); commit('Recurrente eliminado', () => { st.recs = st.recs.filter((x) => x.id !== id); st.movs = st.movs.filter((m) => m.rec !== id || m.status !== 'previsto'); for (const m of st.movs) if (m.rec === id) { m.rec = null; m.recK = null; } }); } }, { t: 'No eliminar', c: 'b2', f() {} }]); },
    // Ahorros
    editSav(v) {
      if (!st.accounts.some((a) => !a.archived)) return A.nuevo();
      if (v[0] === ':') { const ac = st.accounts.filter((a) => !a.archived); G = { id: null, tipo: v.slice(1), name: '', meta: '', fin: null, acc: (ac.find((a) => a.type === 'Ahorro') || ac[0]).id, ya: '', color: COL[(st.savings.length * 5 + 3) % COL.length], icon: v === ':hucha' ? 'pig' : 'estrella', desc: '' }; }
      else { const s = by(st.savings, v); G = Object.assign({}, s, { meta: s.meta ? txtImporte(s.meta) : '' }); } abrir('sed');
    },
    gTipo(t) { G.tipo = t; pintar(); }, gColor(c) { G.color = c; pintar(); }, gIcono(i) { G.icon = i; pintar(); }, gSinFecha() { G.fin = null; pintar(); },
    gGuarda() {
      const no = (t) => { G.err = t; pintar(); $('.err').scrollIntoView({ block: 'center' }); }, n = G.name.trim(), me = String(G.meta || '').trim() ? B.centimos(G.meta) : null, h = B.hoy(); if (!n) return no('Ponle un nombre.'); if (st.savings.some((s) => s.id !== G.id && B.norm(s.name) === B.norm(n))) return no('Ya hay un ahorro con ese nombre.');
      if (String(G.meta || '').trim() && (me === null || me <= 0)) return no('La meta no se entiende. Escríbela así: 1000,00.'); if (G.tipo === 'objetivo' && !me) return no('Un objetivo necesita una meta. Si no la tienes, elige «Hucha».'); if (G.fin && G.fin <= h && !G.id) return no('La fecha límite tiene que ser futura.');
      const d = { name: n, tipo: G.tipo, meta: me, fin: G.fin || null, acc: G.acc, color: G.color, icon: G.icon, desc: (G.desc || '').trim() }, id = G.id; let ya = 0; if (!id && String(G.ya).trim()) { ya = B.centimos(G.ya); if (ya === null || ya < 0) return no('Lo ya ahorrado no se entiende.'); } G = null; S.pop();
      if (id) return commit('Ahorro guardado', () => { Object.assign(by(st.savings, id), d); for (const m of st.movs) if (m.alloc === 'a:' + id && m.type === 'transferencia' && m.acc === m.accTo) m.acc = m.accTo = d.acc; for (const x of st.recs) if (x.alloc === 'a:' + id && x.acc === x.accTo) x.acc = x.accTo = d.acc; });
      const nid = B.id(); commit('Ahorro creado', () => { st.savings.push(Object.assign({ id: nid, ini: h, base: ya, archived: false }, d)); if (ya) st.movs.push(movAho(nid, ya, h, d.acc, d.acc, false, 'Ahorrado al empezar')); }); abrir('sav', nid);
    },
    gArchiva() { const id = G.id; G = null; S.pop(); const s = by(st.savings, id), q = B.ahorro(st, s).disponible; commit(s.archived ? 'Ahorro recuperado' : q > 0 ? 'Archivado. Su dinero sigue reservado: retíralo si ya no lo quieres' : 'Ahorro archivado', () => { by(st.savings, id).archived = !s.archived; }); },
    gBorra() {
      const id = G.id, k = 'a:' + id, s = by(st.savings, id), l = st.movs.filter((m) => m.alloc === k), g = l.filter((m) => m.type === 'gasto').length;
      pregunta(`¿Eliminar «${s.name}»?`, l.length ? `Sus reservas desaparecen y el dinero vuelve a estar disponible. Las transferencias entre bancos se conservan${g ? ` y ${g === 1 ? 'su gasto se queda' : 'sus ' + g + ' gastos se quedan'} sin asignar` : ''}.` : 'No tiene movimientos.', [{ t: 'Eliminar', f() { G = null; S.pop(); if (S[S.length - 1].v === 'sav') S.pop(); commit('Ahorro eliminado', () => { st.savings = st.savings.filter((x) => x.id !== id); st.movs = st.movs.filter((m) => m.alloc !== k || m.type === 'gasto' || m.acc !== m.accTo); const fu = st.recs.filter((x) => x.alloc === k && x.type === 'transferencia').map((x) => x.id); st.recs = st.recs.filter((x) => !fu.includes(x.id)); st.movs = st.movs.filter((m) => !fu.includes(m.rec) || m.status !== 'previsto'); for (const m of st.movs) { if (m.alloc === k) { m.alloc = null; m.ret = false; } if (fu.includes(m.rec)) { m.rec = null; m.recK = null; } } for (const x of st.recs) if (x.alloc === k) x.alloc = null; for (const c of st.cats) { if (c.alloc === k) c.alloc = null; for (const y of c.subs) if (y.alloc === k) y.alloc = null; } if (flt.alloc === k) flt.alloc = null; }); } }, { t: 'No eliminar', c: 'b2', f() {} }]);
    },
    aporta(v) { const [id, dir, e] = v.split(':'), s = by(st.savings, id), m = e && by(st.movs, e); panel('aporta', { id, dir, edit: e || null, amt: m ? txtImporte(m.amount) : '', ef: m ? m.op : B.hoy(), acc: m ? (m.ret ? m.accTo : m.acc) : s.acc }); if (!e) $('#s-amt').focus(); },
    aportaOk() {
      const a = sheet.arg, s = by(st.savings, a.id), c = B.centimos(a.amt || ''), h = B.hoy(), re = a.dir === 're', old = a.edit && by(st.movs, a.edit); if (!c || c < 0) return err('Escribe el importe, por ejemplo 50,00.');
      const era = old && old.status === 'realizado' ? old.amount : 0, disp = B.ahorro(st, s).disponible + (re ? era : 0), sal = B.saldos(st, acc(a.acc)).disponible, hecho = a.ef <= h;
      const fin = () => commit(re ? 'Retirada guardada' : hecho ? 'Aportación guardada' : 'Aportación prevista', () => { const n = movAho(s.id, c, a.ef, re ? s.acc : a.acc, re ? a.acc : s.acc, re, old ? old.desc : ''); if (old) { const o = by(st.movs, a.edit); if (hecho && o.status === 'realizado') n.realizedAt = o.realizedAt; Object.assign(o, n, { id: o.id, created: o.created, rec: o.rec || null, recK: o.recK || null, recEd: !!o.rec }); } else st.movs.push(n); });
      if (re && hecho && c > disp) return err('En «' + s.name + '» solo quedan ' + E(disp) + '.'); cerrar();
      if (!re && hecho && sal !== null && c - (old && old.acc === a.acc ? era : 0) > sal) return pregunta('No hay tanto disponible', `En ${acc(a.acc).name} tienes ${E(sal)} disponibles.`, [{ t: 'Guardar igualmente', f: fin }, { t: 'No guardar', c: 'b2', f() {} }]); fin();
    },
    // Presupuestos y resumen
    tabMes(v) { pm = B.hoy().slice(0, 7); A.tab(v); }, pmMueve(k) { pm = B.addMonths(pm, +k); pintar(); }, verSin() { flt = { month: pm, alloc: 'sin' }; A.tab('movs'); },
    verCat(v) { const [m, c] = v.split('|'); flt = { month: m, type: 'gasto', cat: c || null }; A.tab('movs'); },
    verResumen() { rs = { modo: 'mes', ym: B.hoy().slice(0, 7) }; abrir('resumen'); }, rsModo(m) { rs.modo = m; pintar(); }, rsMueve(k) { rs.ym = B.addMonths(rs.ym, rs.modo === 'ano' ? 12 * k : +k); pintar(); },
    verMes(m) { rs = { modo: 'mes', ym: m }; if (S[S.length - 1].v === 'resumen') pintar(); else abrir('resumen'); },
    mueveTar(v) { const [k, d] = v.split(':'), l = tarjetas(); swap(l, l.find((c) => c.k === k), +d); st.settings.cards = l; persistir(); pintar(); },
    ponAl(k) { X().alloc = k || null; X().allocT = true; cerrar(); pintar(); },
    nuevoBud(q) { D = { id: null, name: q ? (q === 'extra' ? 'Extra' : 'Corriente') : '', color: q === 'extra' ? '#D9B56C' : q ? '#7FA7D9' : COL[(st.budgets.length * 3 + 5) % COL.length], desc: '', tipo: 'mensual', auto: q || null, amt: '', from: pm, ini: null, fin: null, limits: [] }; abrir('bed'); },
    editBud(i) { const b = bud(i), p = B.plan(b, pm) || { amount: null, limits: [] }; D = { id: b.id, name: b.name, color: b.color, desc: b.desc, tipo: b.tipo, auto: b.auto, amt: p.amount === null ? '' : txtImporte(p.amount), from: pm, ini: b.ini, fin: b.fin, limits: p.limits.filter((x) => cat(x.cat)).map((x) => ({ cat: x.cat, sub: x.sub, amt: txtImporte(x.amount) })) }; abrir('bed'); },
    dTipo(t) { D.tipo = t; pintar(); }, dColor(c) { D.color = c; pintar(); }, dQuita(i) { D.limits.splice(+i, 1); pintar(); }, dLimite() { panel('limite'); },
    dPon(k) { const [c, s] = k.split(':'); if (!D.limits.some((x) => x.cat === c && (x.sub || '') === s)) D.limits.push({ cat: c, sub: s || null, amt: '' }); cerrar(); pintar(); const l = document.querySelectorAll('[data-i^="dl."]'); if (l.length) l[l.length - 1].focus(); },
    dGuarda() {
      const no = (t) => { D.err = t; pintar(); $('.err').scrollIntoView({ block: 'center' }); }, n = D.name.trim(), a = B.centimos(D.amt), lim = [], d = D; if (!n) return no('Ponle un nombre.'); if (st.budgets.some((b) => b.id !== D.id && B.norm(b.name) === B.norm(n))) return no('Ya hay un presupuesto con ese nombre.');
      if (a === null || a < 0) return no('Escribe el importe, por ejemplo 350,00.'); for (const x of D.limits) { const c = B.centimos(x.amt || ''); if (c === null || c < 0) return no('Falta el importe del límite de ' + catTxt(x.cat, x.sub) + '.'); lim.push({ cat: x.cat, sub: x.sub, amount: c }); }
      if (D.tipo === 'puntual') { if (!D.ini || !D.fin) return no('Elige las dos fechas.'); if (D.fin < D.ini) return no('La fecha final es anterior a la inicial.'); }
      const old = D.id && bud(D.id), otro = D.auto && st.budgets.find((b) => b.id !== D.id && b.auto === D.auto && !b.archived), base = { name: n, color: D.color, desc: (D.desc || '').trim(), auto: D.auto || null }, quita = () => { if (otro) by(st.budgets, otro.id).auto = null; }, fin = () => { D = null; S.pop(); };
      if (otro && !D.okAuto) return pregunta('¿Cambio la propuesta?', `Los gastos ${D.auto === 'extra' ? 'extra' : 'corrientes'} se proponen ahora para «${otro.name}». Solo puede ser uno.`, [{ t: `Usar «${n}»`, f() { d.okAuto = true; A.dGuarda(); } }, { t: 'Volver', c: 'b2', f() {} }]);
      if (!old) {
        const nid = B.id(), b = Object.assign({ id: nid, tipo: D.tipo, archived: false }, base, D.tipo === 'puntual' ? { amount: a, limits: lim, ini: D.ini, fin: D.fin, desde: [], solo: {} } : { desde: [{ from: D.from, amount: a, limits: lim }], solo: {}, amount: 0, limits: [], ini: null, fin: null }); fin();
        commit('Presupuesto creado', () => { quita(); st.budgets.push(b); }); const l = st.movs.filter((m) => m.type === 'gasto' && !m.alloc && B.propuesta(st, m) === 'b:' + nid), k = l.filter((m) => !m.month || m.month >= d.from);
        if (l.length) { const pon = (q) => () => { const ids = new Set(q.map((m) => m.id)); commit(q.length + ' gastos asignados', () => { for (const m of st.movs) if (ids.has(m.id)) m.alloc = 'b:' + nid; for (const x of st.recs) if (!x.alloc && B.propuesta(st, x) === 'b:' + nid) x.alloc = 'b:' + nid; }); }; pregunta(`¿Asigno los gastos que ya tienes a «${n}»?`, `Hay ${l.length} gastos ${d.auto === 'extra' ? 'extra' : 'corrientes'} sin asignar, contando los previstos. Luego puedes cambiar cualquiera en su ficha.`, [{ t: `Todos (${l.length})`, f: pon(l) }, ...(k.length && k.length < l.length ? [{ t: `Desde ${mes(d.from).toLowerCase()} (${k.length})`, c: 'b2', f: pon(k) }] : []), { t: 'Ninguno', c: 'b2', f() {} }]); }
        return;
      }
      const pon = (fn) => () => { fin(); commit('Presupuesto guardado', () => { quita(); const b = bud(d.id); Object.assign(b, base); fn(b); }); };
      if (old.tipo === 'puntual') return pon((b) => Object.assign(b, { amount: a, limits: lim, ini: d.ini, fin: d.fin }))();
      const p = B.plan(old, D.from); if (p && p.amount === a && JSON.stringify(p.limits) === JSON.stringify(lim)) return pon(() => {})();
      pregunta('¿Para qué meses?', 'Has cambiado el importe o los límites.', [{ t: `Solo ${mes(D.from).toLowerCase()}`, f: pon((b) => { b.solo[d.from] = { amount: a, limits: lim }; }) }, { t: `Desde ${mes(D.from).toLowerCase()} en adelante`, c: 'b2', f: pon((b) => { delete b.solo[d.from]; b.desde = b.desde.filter((x) => x.from < d.from).concat({ from: d.from, amount: a, limits: lim }); }) }]);
    },
    dArchiva() { const b = bud(D.id); D = null; S.pop(); commit(b.archived ? 'Presupuesto recuperado' : 'Presupuesto archivado: sus gastos se conservan', () => { b.archived = !b.archived; }); },
    dBorra() {
      const b = bud(D.id), n = st.movs.filter((m) => m.alloc === 'b:' + b.id).length, k = 'b:' + b.id, f = (a) => () => { D = null; S.pop(); if (S[S.length - 1].v === 'bud') S.pop(); commit('Presupuesto eliminado', () => { st.budgets = st.budgets.filter((x) => x.id !== b.id); for (const m of st.movs) if (m.alloc === k) m.alloc = a; for (const x of st.recs) if (x.alloc === k) x.alloc = a; for (const c of st.cats) { if (c.alloc === k) c.alloc = null; for (const s of c.subs) if (s.alloc === k) s.alloc = null; } if (flt.alloc === k) flt.alloc = null; }); };
      pregunta(`¿Eliminar «${b.name}»?`, n ? `Tiene ${n === 1 ? 'un gasto asignado' : n + ' gastos asignados'}. No se borran: elige a dónde van.` : 'No tiene gastos asignados.', [...(n ? st.budgets.filter((x) => x.id !== b.id && !x.archived).map((x) => ({ t: `Pasarlos a «${x.name}»`, c: 'b2', f: f('b:' + x.id) })) : []), { t: n ? 'Dejarlos sin asignar' : 'Eliminar', c: n ? 'b2' : '', f: f(null) }, { t: 'No eliminar', c: 'b2', f() {} }]);
    },
    copiaMes() { const ma = B.addMonths(pm, -1); commit('Importes copiados de ' + MES[ma.slice(5) - 1], () => { for (const b of st.budgets) if (b.tipo === 'mensual' && !b.archived) { const p = B.plan(b, ma); if (p) b.solo[pm] = structuredClone({ amount: p.amount, limits: p.limits }); } }); },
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
    try { if (!memoria) { await Store.guardar('antes', st); anterior = true; } st = nuevo; B.generar(st); persistir(); I = null; flt = { month: B.hoy().slice(0, 7) }; S = [{ v: 'movs' }]; pintar(); scrollTo(0, 0); toast(msg); } catch (e) { toast('No se ha podido hacer la copia previa. No se ha cambiado nada.'); }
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
      ${p.recs.length ? `<section class="card"><h2>Recurrentes</h2><div>${p.recs.map((r) => recFila(r, r.contact || '')).join('')}</div></section>` : ''}
      <section class="card"><h2>¿Cuadra con el Excel?</h2>${ks.filter((k) => k <= h || mal(k)).map((k) => `<div>${mes(k)}<div class="sm">${kv('Ingresos', (T[k].ei === T[k].i ? '' : 'Excel ' + E(T[k].ei) + ' · ') + E(T[k].i), T[k].ei === T[k].i ? 'inc' : 'sav')}${kv('Gastos', (T[k].eg === T[k].g ? '' : 'Excel ' + E(T[k].eg) + ' · ') + E(T[k].g), T[k].eg === T[k].g ? 'gas' : 'sav')}</div></div>`).join('')}<div class="${ks.some(mal) ? 'sav' : 'mut'} sm">${ks.some(mal) ? 'En amarillo, los meses que no coinciden por lo que has elegido arriba.' : 'Todo coincide' + (fut.length ? ', también los ' + okF + ' meses siguientes.' : '.')}</div></section>
      <button class="btn" data-a="importa">Importar</button><button class="btn b2" data-a="atras">No importar</button>`;
  }
  const rec = (id) => by(st.recs, id), nomRec = (r) => r.desc || (aho(r.alloc) && r.type === 'transferencia' ? 'Aportación a ' + aho(r.alloc).name : (con(r.contact) || {}).name || (cat(r.cat) || {}).name || TIPO[r.type][0]);
  const cada = (r) => ({ 1: 'Cada mes', 12: 'Cada año' }[r.every || 1] || 'Cada ' + r.every + ' meses');
  const recTxt = (r) => (r.paused ? '<b>En pausa</b> · ' : '') + ((r.every || 1) > 1 ? cada(r) + ', día ' : 'Día ') + r.day + (r.mode === 'dias' ? ' · según los días del mes' : '') + (r.shift ? ' · cuenta el mes ' + (r.shift > 0 ? 'siguiente' : 'anterior') : '');
  // En la importación los datos aún son nombres; en la app, identificadores
  const recFila = (r, c) => { const [, i, k] = TIPO[r.type], q = `<span class="${k}">${ic(i, 20, 2)}</span><span class="t">${esc(c !== undefined ? r.desc || c || '' : nomRec(r))}<small>${recTxt(r)}${c !== undefined && r.skip.length ? ' · no en ' + r.skip.map((y) => mes(y).toLowerCase()).join(' ni ') : ''}</small></span><span class="v ${k}">${r.type === 'transferencia' ? E(r.amount) : E(r.type === 'gasto' ? -r.amount : r.amount, true)}</span>`; return c !== undefined ? `<div class="li">${q}</div>` : `<button class="li" data-a="editRec" data-v="${r.id}">${q}<span class="mut">${ic('right', 16)}</span></button>`; };
  function recs() {
    const T = { ingreso: 'Ingresos', gasto: 'Gastos', transferencia: 'Transferencias y ahorro' };
    return (st.recs.length ? '' : '<div class="empty"><b>Aún no hay recurrentes</b>Apunta aquí el alquiler, las suscripciones o la paga y Bunkai los irá poniendo como previstos.</div>') + Object.keys(T).map((t) => { const l = st.recs.filter((r) => r.type === t).sort((a, b) => a.day - b.day); return l.length ? `<section class="card"><div class="row"><h2>${T[t]}</h2><span class="mut sm">${E(Math.round(B.suma(l.filter((r) => !r.paused), (r) => r.amount / (r.every || 1))))} al mes</span></div><div>${l.map((r) => recFila(r)).join('')}</div></section>` : ''; }).join('') + '<button class="btn b2" data-a="editRec" data-v="">Nuevo recurrente</button>';
  }
  function pRed() {
    const t = R.type === 'transferencia', nue = !R.id, c = con(R.contact), sv = aho(R.alloc), def = defRec(true), pr = def ? B.periodos(def, B.addMonths(B.hoy().slice(0, 7), 13)).filter((p) => p.op >= B.hoy() || p.k >= B.hoy().slice(0, 7)).slice(0, 12) : [];
    const sel = (k, l, v, o) => `<div class="field"><span class="k">${l}</span><span class="val">${v}</span><select class="over" data-c="r.${k}" aria-label="${l}">${o}</select></div>`, op = (o, v) => o.map(([k, n]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${n}</option>`).join('');
    const EV = [[1, 'Cada mes'], [2, 'Cada 2 meses'], [3, 'Cada 3 meses'], [4, 'Cada 4 meses'], [6, 'Cada 6 meses'], [12, 'Cada año']], SH = [[1, 'El mes siguiente'], [0, 'El mismo mes'], [-1, 'El mes anterior']];
    return `<header><h1>${nue ? 'Nuevo recurrente' : 'Editar recurrente'}</h1><button class="ic" data-a="atras" aria-label="Cerrar">${ic('x', 24)}</button></header>${nue ? `<div class="seg">${Object.keys(TIPO).map((k) => `<button class="${k === R.type ? 'on ' + k : ''}" aria-pressed="${k === R.type}" data-a="rTipo" data-v="${k}">${ic(TIPO[k][1], 17, 2)}${TIPO[k][0]}</button>`).join('')}</div>` : ''}
      <section class="card stack"><label class="field"><span class="k">Nombre</span><input type="text" id="r-desc" maxlength="80" placeholder="Por ejemplo, Internet" value="${esc(R.desc)}" data-i="r.desc"></label><label class="field"><span class="k">${R.mode === 'dias' ? 'Importe por 30 días' : 'Importe'}</span><input type="text" id="r-amt" inputmode="decimal" placeholder="0,00" value="${esc(R.amt)}" data-i="r.amt"></label>
      ${t ? '' : `<label class="field"><span class="grow">Calcular según los días del mes</span><input type="checkbox" data-c="r.dias" ${R.mode === 'dias' ? 'checked' : ''}></label>`}
      ${t ? campo('Sale de', nomAcc(R.acc), 'elige', 'acc') + campo('Entra en', nomAcc(R.accTo), 'elige', 'accTo', R.accTo ? '' : 'sav') + (st.savings.length ? campo('Para el ahorro', sv ? nomAl(R.alloc) : 'Ninguno', 'elige', 'alloc', sv ? '' : 'mut') : '') + (sv && R.acc === R.accTo ? '<div class="mut sm">Misma cuenta: el dinero no se mueve, solo se reserva.</div>' : '')
        : campo('Categoría', R.cat ? esc(catTxt(R.cat, R.sub)) : 'Elegir', 'elige', 'cat', R.cat ? '' : 'mut') + campo(R.type === 'gasto' ? 'Destinatario' : 'Origen', c ? esc(c.name) : 'Elegir', 'elige', 'contact', c ? '' : 'mut') + campo('Cuenta', nomAcc(R.acc), 'elige', 'acc') + (R.type === 'gasto' && (st.budgets.length || st.savings.length) ? campo('Se asigna a', nomAl(R.alloc), 'elige', 'alloc', R.alloc ? '' : 'mut') : '') + campo('Tipo', R.block === 'extra' ? 'Extra' : 'Corriente', 'rBlock')}</section>
      <section class="card stack">${sel('every', 'Se repite', EV.find((x) => x[0] === R.every) ? EV.find((x) => x[0] === R.every)[1] : cada(R), op(EV, R.every))}${sel('day', R.type === 'ingreso' ? 'Día de cobro' : 'Día', 'Día ' + R.day, op(Array.from({ length: 31 }, (_, i) => [i + 1, 'Día ' + (i + 1)]), R.day))}${t ? '' : sel('shift', 'Cuenta en', SH.find((x) => x[0] === R.shift)[1], op(SH, R.shift))}
      ${sel('start', 'Primer mes', mes(R.start), mesesOpt(R.start))}${sel('end', 'Último mes', R.end ? mes(R.end) : 'Sin final', '<option value="">Sin final</option>' + mesesOpt(R.end, 60))}${R.day > 28 ? '<div class="mut sm">Si un mes no tiene ese día, se usa el último.</div>' : ''}</section>
      ${pr.length ? `<section class="card"><h2>Próximas veces</h2><div class="mut sm">Toca un mes para saltártelo.${R.shift ? ' Es el mes en que cuenta.' : ''}</div><div class="chips">${pr.map((p) => { const n = R.skip.includes(p.k); return `<button class="chip ${n ? 'no' : 'on'}" aria-pressed="${!n}" aria-label="${mes(p.k)}${n ? ', omitido' : ''}" data-a="rSalta" data-v="${p.k}">${mesC(p.k)} ${p.k.slice(2, 4)}</button>`; }).join('')}</div></section>` : ''}
      <div class="err" role="alert">${esc(R.err || '')}</div><button class="btn" data-a="rGuarda">${nue ? 'Crear recurrente' : 'Guardar cambios'}</button>${nue ? '' : `<button class="btn b2" data-a="rPausa">${rec(R.id).paused ? 'Reanudar' : 'Poner en pausa'}</button><button class="btn del" data-a="rBorra">Eliminar recurrente</button>`}`;
  }
  // Lo escrito en el formulario, listo para guardar. Con 'suave' no exige que esté completo
  function defRec(suave) {
    const a = B.centimos(R.amt || '0'); if (!suave && (!a || a < 0)) return null; const t = R.type === 'transferencia', sv = aho(R.alloc);
    return { type: R.type, desc: R.desc.trim(), amount: a || 0, mode: t ? 'fijo' : R.mode, day: R.day, every: R.every, shift: t ? 0 : R.shift, start: R.start, end: R.end, skip: R.skip.slice().sort(), acc: R.acc, accTo: t ? R.accTo : null, cat: t ? null : R.cat, sub: t ? null : R.sub, contact: t ? null : R.contact, block: t ? null : R.block, alloc: R.alloc || null, ret: !!(t && sv && R.accTo !== sv.acc) };
  }

  // ---- Ahorros ----
  let G = null;
  const barraA = (s, a) => { const T = s.meta || Math.max(a.ahorrado, 1), w = (v) => Math.max(0, Math.min(100, (v / T) * 100)); return `<div class="prog dos"><i style="width:${w(a.disponible)}%;background:${s.color}"></i><i style="width:${Math.min(w(a.dispuesto), 100 - w(a.disponible))}%;background:${s.color};opacity:.4"></i></div>`; };
  const cabA = (s) => `<span class="row" style="gap:10px"><span style="color:${s.color}">${ic(s.icon, 22)}</span><span>${esc(s.name)}</span></span>`;
  function pAho() {
    const l = st.savings.filter((s) => !s.archived), ar = st.savings.filter((s) => s.archived), bt = '<button class="btn b2" data-a="editSav" data-v=":objetivo">Nuevo objetivo</button><button class="btn b2" data-a="editSav" data-v=":hucha">Nueva hucha</button>';
    if (!st.savings.length) return cab('Ahorros') + `<div class="empty"><span class="mut">${ic('pig', 36, 1.5)}</span><b>Aparta dinero para algo</b>Un objetivo tiene una meta, como un viaje. Una hucha es dinero que guardas sin más. Puede estar en la misma cuenta que usas a diario.</div>${bt}`;
    return cab('Ahorros') + `<section class="card"><div><div class="mut sm">Disponible en ahorros</div><div class="big">${E(B.suma(st.savings, (s) => B.ahorro(st, s).disponible))}</div></div></section>` + l.map((s) => { const a = B.ahorro(st, s); return `<button class="card" data-a="ir" data-v="sav:${s.id}"><div class="row">${cabA(s)}<b>${E(a.disponible)}</b></div>${s.meta ? barraA(s, a) : ''}<div class="mut sm">${s.meta ? `${E(a.ahorrado)} ahorrados de ${E(s.meta)} · ${Math.floor((a.ahorrado / s.meta) * 100)} %` : 'Hucha'} · ${esc(acc(s.acc).name)}</div></button>`; }).join('') + bt + (ar.length ? `<div class="mut sm" style="padding:8px 4px 0">Archivados</div><section class="card stack">${ar.map((s) => `<button class="li" data-a="ir" data-v="sav:${s.id}"><span class="t">${esc(s.name)}</span><span class="mut">${E(B.ahorro(st, s).disponible)}</span></button>`).join('')}</section>` : '');
  }
  function pSav(q) {
    const s = by(st.savings, q.arg); if (!s) return pAho(); const a = B.ahorro(st, s), r = B.ritmo(st, s), h = B.hoy(), l = B.filtrar(st, { alloc: 'a:' + s.id }), fut = l.filter((m) => m.status === 'previsto').reverse(), he = l.filter((m) => m.status !== 'previsto'), rs1 = st.recs.filter((x) => x.alloc === 'a:' + s.id);
    const fl = (m) => movFila(m, null, true).replace('<small>', '<small>' + fecha(m.op) + ' · ');
    return cab(esc(s.name), 1, `<button class="ic" data-a="editSav" data-v="${s.id}" aria-label="Editar ahorro">${ic('lapiz', 20)}</button>`) + `<section class="card">${s.desc ? `<div class="mut">${esc(s.desc)}</div>` : ''}<div><div class="mut sm">Disponible</div><div class="big ${a.disponible < 0 ? 'gas' : ''}">${E(a.disponible)}</div></div>${s.meta ? barraA(s, a) + kv('Meta', E(s.meta)) : ''}${kv('Ahorrado', E(a.ahorrado))}${kv('Dispuesto', E(a.dispuesto))}${s.meta ? (a.falta ? kv('Falta', E(a.falta)) : '<div class="inc">Has llegado a la meta</div>') : ''}${kv('Está en', esc(acc(s.acc).name))}${s.fin ? kv('Fecha límite', fecha(s.fin)) : ''}</section>
      <div class="two"><button class="btn" data-a="aporta" data-v="${s.id}:ap">Aportar</button><button class="btn b2" data-a="aporta" data-v="${s.id}:re">Retirar</button></div>`
      + (r.mensual || r.llega || (s.fin && s.fin <= h && a.falta) ? `<section class="card"><h2>¿Llegarás a tiempo?</h2>${s.fin && s.fin <= h && a.falta ? `<div class="gas">La fecha límite ya ha pasado y faltan ${E(a.falta)}.</div>` : ''}${r.mensual ? kv('Deberías ahorrar', E(r.mensual) + ' al mes') : ''}${r.dif !== null ? kv('Ahora mismo', Math.abs(r.dif) < 100 ? 'Vas al día' : r.dif > 0 ? 'Vas ' + E(r.dif) + ' por delante' : 'Vas ' + E(-r.dif) + ' por detrás', r.dif <= -100 ? 'gas' : 'inc') : ''}${r.llega ? kv(r.como === 'rec' ? 'Con lo que tienes programado' : 'A tu ritmo actual', mes(r.llega), s.fin && r.llega > s.fin.slice(0, 7) ? 'gas' : '') : '<div class="mut sm">Cuando lleves un mes aportando te diré cuándo llegarías.</div>'}</section>` : '')
      + `<section class="card"><h2>Aportaciones programadas</h2>${rs1.length ? `<div>${rs1.map((x) => recFila(x)).join('')}</div>` : '<div class="mut">Ninguna.</div>'}<button class="btn b2" data-a="editRec" data-v=":${s.id}">Programar aportación</button></section>`
      + (fut.length ? `<section class="card"><div class="row"><h2>Próximos</h2>${fut.length > 3 ? `<span class="mut sm">3 de ${fut.length}</span>` : ''}</div><div>${fut.slice(0, 3).map(fl).join('')}</div></section>` : '')
      + (he.length ? `<section class="card"><h2>Movimientos</h2><div>${he.slice(0, limite).map(fl).join('')}</div></section>` + mas(he.length) : '<div class="empty"><b>Aún está vacío</b>Pulsa «Aportar» para meter el primer dinero.</div>');
  }
  function pSed() {
    const ob = G.tipo === 'objetivo', nue = !G.id;
    return `<header><h1>${nue ? (ob ? 'Nuevo objetivo' : 'Nueva hucha') : 'Editar ahorro'}</h1><button class="ic" data-a="atras" aria-label="Cerrar">${ic('x', 24)}</button></header><div class="seg">${[['objetivo', 'Objetivo'], ['hucha', 'Hucha']].map(([k, t]) => `<button class="${G.tipo === k ? 'on' : ''}" aria-pressed="${G.tipo === k}" data-a="gTipo" data-v="${k}">${t}</button>`).join('')}</div>
      <section class="card stack"><label class="field"><span class="k">Nombre</span><input type="text" id="g-name" maxlength="40" value="${esc(G.name)}" data-i="g.name"></label><label class="field"><span class="k">${ob ? 'Meta' : 'Meta (opcional)'}</span><input type="text" id="g-meta" inputmode="decimal" placeholder="0,00" value="${esc(G.meta)}" data-i="g.meta"></label>
      <div class="field"><span class="k">Está en</span><span class="val">${nomAcc(G.acc)}</span><select class="over" data-c="g.acc" aria-label="Cuenta">${optAcc(G.acc)}</select></div>${nue ? `<label class="field"><span class="k">Ya tengo ahorrado</span><input type="text" id="g-ya" inputmode="decimal" placeholder="0,00" value="${esc(G.ya)}" data-i="g.ya"></label>` : ''}
      ${campoF('Fecha límite', G.fin, 'g.fin').replace('Pendiente', 'Sin fecha').replace('val sav', 'val mut')}${G.fin ? '<button class="link" style="align-self:flex-end" data-a="gSinFecha">Quitar fecha</button>' : ''}<label class="field"><span class="k">Descripción</span><input type="text" id="g-desc" maxlength="80" placeholder="Opcional" value="${esc(G.desc)}" data-i="g.desc"></label></section>
      ${!nue && G.acc !== by(st.savings, G.id).acc ? '<div class="mut sm" style="padding:0 4px">Cambias dónde está el ahorro. Si has movido el dinero de banco, apunta también la transferencia.</div>' : ''}
      <section class="card">${colores(G.color, 'gColor')}<div class="chips">${['pig', ...CAT_ICONS].map((i) => `<button class="ig ${i === G.icon ? 'on' : ''}" aria-label="Icono ${i}" aria-pressed="${i === G.icon}" data-a="gIcono" data-v="${i}">${ic(i)}</button>`).join('')}</div></section>
      <div class="err" role="alert">${esc(G.err || '')}</div><button class="btn" data-a="gGuarda">${nue ? 'Crear' : 'Guardar cambios'}</button>${nue ? '' : `<button class="btn b2" data-a="gArchiva">${by(st.savings, G.id).archived ? 'Recuperar' : 'Archivar'}</button><button class="btn del" data-a="gBorra">Eliminar ahorro</button>`}`;
  }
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
    else if (k.startsWith('d.')) { D[k.slice(2)] = v; if (k === 'd.amt') $('#avlim').textContent = avisoLim(); }
    else if (k.startsWith('r.')) R[k.slice(2)] = v;
    else if (k.startsWith('g.')) G[k.slice(2)] = v;
    else if (k.startsWith('dl.')) { D.limits[+k.slice(3)].amt = v; $('#avlim').textContent = avisoLim(); }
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
    else if (k.startsWith('d.')) D[k.slice(2)] = v || null;
    else if (k === 'r.dias') R.mode = v ? 'dias' : 'fijo';
    else if (k.startsWith('r.')) { const q = k.slice(2); R[q] = q === 'end' ? v || null : q === 'start' ? v : Number(v); }
    else if (k.startsWith('g.')) G[k.slice(2)] = v || null;
    else if (k.startsWith('tar.')) { const l = tarjetas(); l.find((c) => c.k === k.slice(4)).on = v; st.settings.cards = l; persistir(); }
    else if (k === 'catAl') { const c = cat(S[S.length - 1].arg), n = st.movs.filter((m) => m.cat === c.id && m.type === 'gasto' && !(by(c.subs, m.sub) && by(c.subs, m.sub).alloc)), f = (todo) => () => commit('Guardado', () => { c.alloc = v || null; if (todo) for (const m of st.movs) if (n.some((x) => x.id === m.id)) m.alloc = B.propuesta(st, m); }); if (!n.length) return f()(); return pregunta('¿Cambio también los anteriores?', `Hay ${n.length} gastos de «${c.name}».`, [{ t: 'Solo los nuevos', f: f() }, { t: 'También los anteriores', c: 'b2', f: f(1) }]); }
    else if (k.startsWith('flt.')) { flt[k.slice(4)] = v || null; if (k === 'flt.cat') flt.sub = null; }
    else if (k === 'defecto') { st.settings.defaultAccount = sheet.arg.id; persistir(); }
    else if (k === 'catNombre') { const c = cat(S[S.length - 1].arg), n = v.trim(); if (!n) { toast('El nombre no puede quedar vacío'); return pintar(); } if (st.cats.some((x) => x !== c && x.kind === c.kind && B.norm(x.name) === B.norm(n))) { toast('Ya existe esa categoría'); return pintar(); } return commit('Nombre cambiado', () => { c.name = n; }); }
    else if (k === 'xlsx') { if (t.files[0]) abreExcel(t.files[0]); t.value = ''; return; }
    else if (k.startsWith('ini.')) { const [, a, i] = k.split('.'); if (a === 'pagas') I.ch.pagas = v; else if (a === 'bono') I.ch.cero[I.r.plan.bono.m.i] = v ? 'bono' : '0'; else if (a === 'ya') I.ch.ya[i] = v; else I.ch[a][i] = v || null; calcula(); }
    else if (k === 'restaura') { if (t.files[0]) restaura(t.files[0]); t.value = ''; return; }
    pintar();
  });
  for (const t of ['pointerdown', 'pointermove']) document.addEventListener(t, (e) => { const g = e.target.closest && e.target.closest('[data-linea]'); if (!g || (t === 'pointermove' && e.pointerType === 'mouse' && !e.buttons)) return; const p = B.evolucion(st, acc(g.dataset.linea)), q = g.getBoundingClientRect(), i = Math.max(0, Math.min(p.length - 1, Math.round(((e.clientX - q.left) / q.width) * (p.length - 1)))); $('#lv').textContent = fecha(p[i][0]) + ': ' + E(p[i][1]); });
  // Si pasa la medianoche con la app abierta, se actualiza al volver a ella
  let dia = B.hoy(); document.addEventListener('visibilitychange', () => { if (!document.hidden && st && dia !== B.hoy()) { dia = B.hoy(); if (B.generar(st)) persistir(); if (!F && !R && !D && !G && !I && !sheet) pintar(); } });

  // ---- Arranque ----
  async function arranca(hot) {
    try { await Store.abrir(); const d = await Store.leer('datos'); anterior = !!(await Store.leer('antes'));
      if (d && d.v > B.VERSION) { aviso('Tus datos son de una versión más nueva de Bunkai. Cierra la app y vuelve a abrirla para actualizarla. No se ha cambiado nada.'); return; }
      const vieja = d && d.v < B.VERSION; if (vieja) await Store.guardar('previo', d); // por si una actualización saliera mal
      st = d ? B.migrar(d) : B.inicial(); if (B.generar(st) || !d || vieja) persistir();
    } catch (e) {
      // Nunca se enseña una app vacía sin avisar de que no se está guardando
      memoria = true; st = B.inicial(); aviso('No puedo usar el almacenamiento del móvil: lo que apuntes ahora se perderá al cerrar.');
    }
    Store.otros(async () => { const d = await Store.leer('datos'); if (d) { st = B.migrar(d); if (!F && !R && !D && !G && !I && !sheet) pintar(); } });
    if (hot && hot.F) { F = hot.F; S.push({ v: 'form' }); }
    pintar();
  }
  const h = self.claude && self.claude.hot; if (h && h.snapshot) h.snapshot(() => ({ F }));
  if (h && h.ready) h.ready(arranca); else arranca(h && h.data);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
