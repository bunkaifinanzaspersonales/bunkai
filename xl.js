// Bunkai · leer y escribir Excel y CSV. Todo ocurre en el móvil: el archivo no se envía a ningún sitio.
(function () {
  'use strict';
  const B = self.BK, td = new TextDecoder(), te = new TextEncoder();
  const col = (n) => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const colN = (r) => { let n = 0; for (const c of r) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) break; n = n * 26 + k; } return n - 1; };
  const x = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '');
  // Excel cuenta los días desde el 30/12/1899
  const serie = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5) + 25569; };
  const deSerie = (n) => { const d = new Date((Math.floor(n) - 25569) * 864e5); return isNaN(d) ? null : d.toISOString().slice(0, 10); };

  // ---- Escribir ----
  // Una celda: null, texto, número, {d: fecha}, {m: mes} o {c: céntimos}
  function hoja(cab, filas, anchos) {
    const celda = (v, r, c) => {
      const ref = col(c) + (r + 1); if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'number') return `<c r="${ref}"><v>${v}</v></c>`;
      if (v.d) return `<c r="${ref}" s="2"><v>${serie(v.d)}</v></c>`;
      if (v.m) return `<c r="${ref}" s="3"><v>${serie(v.m + '-01')}</v></c>`;
      if (v.c !== undefined) return `<c r="${ref}" s="4"><v>${v.c < 0 ? '-' : ''}${Math.floor(Math.abs(v.c) / 100)}.${String(Math.abs(v.c) % 100).padStart(2, '0')}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${r === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    };
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cab.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${(anchos && anchos[i]) || 16}" customWidth="1"/>`).join('')}</cols><sheetData>${[cab, ...filas].map((f, r) => `<row r="${r + 1}">${f.map((v, c) => celda(v, r, c)).join('')}</row>`).join('')}</sheetData>${filas.length ? `<autoFilter ref="A1:${col(cab.length - 1)}${filas.length + 1}"/>` : ''}</worksheet>`;
  }
  function libro(hojas) {
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', f = {};
    f['[Content_Types].xml'] = H + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
    f['_rels/.rels'] = H + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    f['xl/workbook.xml'] = H + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${hojas.map((h, i) => `<sheet name="${x(h.n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
    f['xl/_rels/workbook.xml.rels'] = H + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`;
    f['xl/styles.xml'] = H + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="mm/yyyy"/><numFmt numFmtId="166" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE8F5"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>';
    hojas.forEach((h, i) => { f[`xl/worksheets/sheet${i + 1}.xml`] = hoja(h.cab, h.filas, h.w); });
    const z = {}; for (const k in f) z[k] = te.encode(f[k]); return fflate.zipSync(z);
  }

  // ---- Leer ----
  const tags = (n, t) => n.getElementsByTagNameNS('*', t);
  function leerLibro(buf) {
    let z; try { z = fflate.unzipSync(new Uint8Array(buf), { filter: (f) => /workbook\.xml|sharedStrings|worksheets\//i.test(f.name) && f.originalSize < 8e7 }); } catch (e) { throw new Error('No puedo abrir este archivo. Tiene que ser un Excel .xlsx sin contraseña o un .csv.'); }
    const xml = (p) => { if (!z[p]) return null; const d = new DOMParser().parseFromString(td.decode(z[p]), 'application/xml'); if (tags(d, 'parsererror').length) throw new Error('El Excel está dañado.'); return d; };
    const wb = xml('xl/workbook.xml'), rel = xml('xl/_rels/workbook.xml.rels'); if (!wb || !rel) throw new Error('No puedo abrir este archivo. Tiene que ser un Excel .xlsx.');
    const pr = tags(wb, 'workbookPr')[0]; if (pr && /^(1|true)$/.test(pr.getAttribute('date1904') || '')) throw new Error('Este Excel usa el calendario antiguo de Mac (1904) y las fechas saldrían mal. Guárdalo con el calendario normal.');
    const to = {}; for (const r of tags(rel, 'Relationship')) to[r.getAttribute('Id')] = r.getAttribute('Target');
    const txt = (n) => { let s = ''; for (const t of tags(n, 't')) if (!t.parentNode || t.parentNode.localName !== 'rPh') s += t.textContent; return s; };
    let ss = null; const comp = () => { if (!ss) { const d = xml(Object.keys(z).find((k) => /sharedStrings\.xml$/i.test(k))); ss = d ? [...tags(d, 'si')].map(txt) : []; } return ss; };
    const hojas = {};
    for (const s of tags(wb, 'sheet')) { let t = to[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id')] || ''; t = t[0] === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); hojas[s.getAttribute('name')] = t; }
    return { nombres: Object.keys(hojas), leer(n) {
      const d = xml(hojas[n]); if (!d) return []; const out = [];
      let fila = 0;
      for (const r of tags(d, 'row')) {
        fila = Number(r.getAttribute('r')) || fila + 1; const f = []; let k = -1;
        for (const c of tags(r, 'c')) {
          k = c.getAttribute('r') ? colN(c.getAttribute('r')) : k + 1; const t = c.getAttribute('t'), v = tags(c, 'v')[0]; let q = null;
          if (t === 'inlineStr') q = txt(c); else if (v) q = t === 's' ? comp()[Number(v.textContent)] : t === 'str' ? v.textContent : t === 'e' ? { error: v.textContent } : t === 'b' ? (v.textContent === '1' ? 'Sí' : 'No') : Number(v.textContent);
          f[k] = q === '' ? null : q;
        }
        out[fila - 1] = f;
      }
      return Array.from(out, (f) => f || []);
    } };
  }
  function leerCsv(t) {
    t = t.replace(/^\ufeff/, ''); const p = t.split('\n')[0], sep = (p.match(/;/g) || []).length >= (p.match(/,/g) || []).length ? ';' : ',', out = []; let f = [], c = '', q = false;
    for (let i = 0; i < t.length; i++) { const k = t[i]; if (q) { if (k === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += k; } else if (k === '"') q = true; else if (k === sep) { f.push(c || null); c = ''; } else if (k === '\n') { f.push(c.replace(/\r$/, '') || null); out.push(f); f = []; c = ''; } else c += k; }
    if (c || f.length) { f.push(c || null); out.push(f); } return out;
  }
  // Lo que haya en una celda, convertido con cuidado. undefined = no se entiende
  function aFecha(v) {
    if (v === null || v === undefined || v === '') return null; if (typeof v === 'number') return v > 20000 && v < 80000 ? deSerie(v) : undefined; if (typeof v !== 'string') return undefined;
    let m = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\s*$/.exec(v), y, mo, d; if (m) [, d, mo, y] = m; else { m = /^\s*(\d{4})-(\d{2})-(\d{2})/.exec(v); if (!m) return undefined; [, y, mo, d] = m; }
    const z = new Date(+y, mo - 1, +d); return z.getMonth() === mo - 1 && z.getDate() === +d ? B.iso(z) : undefined;
  }
  const aMes = (v) => { if (typeof v === 'string') { const m = /^\s*(\d{1,2})\/(\d{4})\s*$/.exec(v); if (m && +m[1] >= 1 && +m[1] <= 12) return m[2] + '-' + m[1].padStart(2, '0'); if (/^\d{4}-(0[1-9]|1[0-2])$/.test(v.trim())) return v.trim(); } const f = aFecha(v); return f ? f.slice(0, 7) : f; };
  const aCent = (v) => { if (typeof v === 'number') return isFinite(v) && Math.abs(v) < 1e9 ? Math.sign(v) * Math.round(Math.abs(v) * 100 + 1e-7) : undefined; if (typeof v === 'string') { const c = B.centimos(v); return c === null ? undefined : c; } return v ? undefined : null; };
  const decimales = (v) => typeof v === 'number' && Math.abs(v * 100 - Math.round(v * 100)) > 1e-6;
  const tx = (v) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim());

  // ---- Exportar Bunkai ----
  const TIPO = { gasto: 'Gasto', ingreso: 'Ingreso', transferencia: 'Transferencia' }, EST = { previsto: 'Previsto', retenido: 'Retenido', realizado: 'Realizado', cancelado: 'Cancelado' }, BL = { corriente: 'Corriente', extra: 'Extra' };
  const CAB = ['ID', 'Tipo', 'Estado', 'Fecha de operación', 'Fecha efectiva', 'Mes de presupuesto', 'Importe', 'Categoría', 'Subcategoría', 'Destinatario u origen', 'Corriente o extra', 'Cuenta', 'Cuenta de entrada', 'Asignado a', 'Adelanto', 'Me lo debe', 'Parte que me debe', 'Devolución de (ID)', 'Descripción', 'Recurrente (ID)', 'Creado', 'Confirmado', 'Clave de importación', 'Retirada de ahorro', 'Mes del recurrente', 'Cambiado aparte'];
  const W = [18, 14, 12, 18, 15, 20, 13, 17, 25, 24, 17, 14, 18, 14, 10, 14, 18, 18, 38, 16, 24, 24, 20, 18, 18, 16];
  const nom = (l, id) => { const y = l.find((k) => k.id === id); return y ? y.name : null; }, sello = (n) => (n ? new Date(n).toISOString() : null);
  const nomB = (st, k) => { if (/^a:/.test(k || '')) { const s = st.savings.find((y) => 'a:' + y.id === k); return s ? 'Ahorro: ' + s.name : null; } const b = k && st.budgets.find((y) => 'b:' + y.id === k); return b ? b.name : null; };
  function filaMov(st, m) {
    const c = st.cats.find((k) => k.id === m.cat);
    return [m.id, TIPO[m.type], EST[m.status], { d: m.op }, m.ef ? { d: m.ef } : null, m.month ? { m: m.month } : null, { c: m.amount }, c ? c.name : null, c ? nom(c.subs, m.sub) : null, nom(st.contacts, m.contact), BL[m.block] || null, nom(st.accounts, m.acc), nom(st.accounts, m.accTo), nomB(st, m.alloc), m.adv ? 'Sí' : 'No', m.adv ? nom(st.contacts, m.adv.contact) : null, m.adv ? { c: m.adv.amount } : null, m.refundOf || null, m.desc || null, m.rec || null, sello(m.created), sello(m.realizedAt), m.src || null, m.ret ? 'Sí' : null, m.recK ? { m: m.recK } : null, m.recEd ? 'Sí' : null];
  }
  const tramos = (b) => (b.tipo === 'puntual' ? [{ q: 'Entre dos fechas', ym: null, p: b }] : [...b.desde.map((p) => ({ q: 'Desde este mes', ym: p.from, p })), ...Object.keys(b.solo).sort().map((k) => ({ q: 'Solo este mes', ym: k, p: b.solo[k] }))]);
  function exportar(st, movs, todo) {
    const si = (b) => (b ? 'Sí' : 'No');
    return libro([
      { n: 'Movimientos', cab: CAB, w: W, filas: movs.map((m) => filaMov(st, m)) },
      { n: 'Cuentas', cab: ['ID', 'Nombre', 'Tipo', 'Saldo indicado', 'Fecha del saldo', 'Color', 'Descripción', 'Archivada', 'Indicado el'], w: [18, 18, 14, 16, 16, 11, 28, 11, 26], filas: st.accounts.map((a) => [a.id, a.name, a.type, a.balance === null ? null : { c: a.balance }, a.balanceDate ? { d: a.balanceDate } : null, a.color, a.desc || null, si(a.archived), sello(a.setAt)]) },
      { n: 'Categorías', cab: ['ID', 'De (ID)', 'Para', 'Categoría', 'Subcategoría', 'Corriente o extra', 'Mes de presupuesto', 'Color', 'Icono', 'Archivada', 'Se asigna a'], w: [18, 18, 12, 18, 28, 18, 20, 11, 13, 11, 18], filas: st.cats.flatMap((c) => [[c.id, null, TIPO[c.kind], c.name, null, BL[c.block], c.shift ? 'Siguiente' : 'El mismo', c.color, c.icon, si(c.archived), nomB(st, c.alloc)], ...c.subs.map((s) => [s.id, c.id, TIPO[c.kind], c.name, s.name, s.block ? BL[s.block] : null, null, null, null, si(s.archived), nomB(st, s.alloc)])]) },
      { n: 'Destinatarios', cab: ['ID', 'Nombre'], w: [18, 30], filas: st.contacts.map((c) => [c.id, c.name]) },
      { n: 'Ahorros', cab: ['ID', 'Nombre', 'Tipo', 'Meta', 'Fecha límite', 'Cuenta', 'Ahorrado', 'Dispuesto', 'Disponible', 'Color', 'Icono', 'Descripción', 'Archivado', 'Empezado el', 'Ahorrado al empezar'], w: [18, 20, 12, 13, 14, 14, 13, 13, 13, 11, 12, 28, 11, 14, 20], filas: st.savings.map((s) => { const a = B.ahorro(st, s); return [s.id, s.name, s.tipo === 'hucha' ? 'Hucha' : 'Objetivo', s.meta ? { c: s.meta } : null, s.fin ? { d: s.fin } : null, nom(st.accounts, s.acc), { c: a.ahorrado }, { c: a.dispuesto }, { c: a.disponible }, s.color, s.icon, s.desc || null, si(s.archived), { d: s.ini }, { c: s.base || 0 }]; }) },
      { n: 'Presupuestos', cab: ['ID', 'Nombre', 'Tipo', 'Se aplica', 'Mes', 'Importe', 'Desde', 'Hasta', 'Se propone para', 'Color', 'Descripción', 'Archivado'], w: [18, 20, 12, 16, 12, 14, 14, 14, 18, 11, 28, 11], filas: st.budgets.flatMap((b) => tramos(b).map((t) => [b.id, b.name, b.tipo === 'puntual' ? 'Puntual' : 'Mensual', t.q, t.ym ? { m: t.ym } : null, { c: t.p.amount }, b.ini ? { d: b.ini } : null, b.fin ? { d: b.fin } : null, BL[b.auto] || null, b.color, b.desc || null, si(b.archived)])) },
      { n: 'Límites', cab: ['Presupuesto (ID)', 'Presupuesto', 'Se aplica', 'Mes', 'Categoría', 'Subcategoría', 'Importe'], w: [18, 20, 16, 12, 18, 26, 14], filas: st.budgets.flatMap((b) => tramos(b).flatMap((t) => t.p.limits.map((l) => { const c = st.cats.find((k) => k.id === l.cat); return c ? [b.id, b.name, t.q, t.ym ? { m: t.ym } : null, c.name, l.sub ? nom(c.subs, l.sub) : null, { c: l.amount }] : null; }).filter(Boolean))) },
      { n: 'Recurrentes', cab: ['ID', 'Tipo', 'Descripción', 'Categoría', 'Subcategoría', 'Destinatario u origen', 'Corriente o extra', 'Cuenta', 'Importe', 'Se calcula', 'Día', 'Mes de presupuesto', 'Desde', 'Hasta', 'Meses omitidos', 'Cada (meses)', 'Cuenta de entrada', 'Se asigna a', 'Retirada', 'En pausa'], w: [18, 12, 28, 17, 22, 24, 17, 14, 13, 16, 8, 20, 12, 12, 24], filas: st.recs.map((r) => { const c = st.cats.find((k) => k.id === r.cat); return [r.id, TIPO[r.type], r.desc, c ? c.name : null, c ? nom(c.subs, r.sub) : null, nom(st.contacts, r.contact), BL[r.block], nom(st.accounts, r.acc), { c: r.amount }, r.mode === 'dias' ? 'Por días' : 'Fijo', r.day, r.shift > 0 ? 'Siguiente' : r.shift < 0 ? 'Anterior' : 'El mismo', { m: r.start }, r.end ? { m: r.end } : null, r.skip.join(', ') || null, r.every || 1, nom(st.accounts, r.accTo), nomB(st, r.alloc), r.ret ? 'Sí' : null, si(r.paused)]; }) },
      { n: 'Información', cab: ['Dato', 'Valor'], w: [26, 60], filas: [['Archivo de', 'Bunkai'], ['Formato', String(B.VERSION)], ['Contenido', todo ? 'Todos los movimientos' : 'Solo los filtrados'], ['Movimientos', movs.length], ['Exportado', new Date().toISOString()], ['Cómo editarlo', 'Cambia lo que quieras en «Movimientos» sin tocar la columna ID. En las filas nuevas, deja el ID vacío.']] }]);
  }
  function exportarCsv(st, movs) {
    const v = (c) => { let s = c === null || c === undefined ? '' : c.d ? c.d.split('-').reverse().join('/') : c.m ? c.m.split('-').reverse().join('/') : c.c !== undefined ? (c.c < 0 ? '-' : '') + Math.floor(Math.abs(c.c) / 100) + ',' + String(Math.abs(c.c) % 100).padStart(2, '0') : String(c); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return '\ufeff' + [CAB, ...movs.map((m) => filaMov(st, m))].map((f) => f.map(v).join(';')).join('\r\n') + '\r\n';
  }

  // ---- Abrir un archivo y saber qué es ----
  async function abrir(file) {
    if (file.size > 3e7) throw new Error('El archivo es demasiado grande.');
    if (/\.csv$/i.test(file.name)) { const r = leerCsv(await file.text()); if (!r[0] || r[0][0] !== 'ID') throw new Error('Este CSV no salió de Bunkai: no encuentro la columna ID.'); return { tipo: 'bunkai', filas: r, hojas: {}, todo: false, csv: true }; }
    const l = leerLibro(await file.arrayBuffer());
    if (l.nombres.includes('Movimientos')) { const f = l.leer('Movimientos'); if (f[0] && f[0].includes('ID') && f[0].includes('Importe')) { const hojas = {}; for (const n of ['Cuentas', 'Categorías', 'Destinatarios', 'Recurrentes', 'Presupuestos', 'Límites', 'Ahorros', 'Información']) if (l.nombres.includes(n)) hojas[n] = l.leer(n); const i = (hojas['Información'] || []).find((k) => k[0] === 'Contenido'); const fo = (hojas['Información'] || []).find((k) => k[0] === 'Formato'); return { tipo: 'bunkai', filas: f, hojas, viejo: !!fo && Number(fo[1]) < 3, v3: !!fo && Number(fo[1]) < 4, todo: !!i && /^Todos/.test(i[1]) }; } }
    if (l.nombres.includes('Gastos') && l.nombres.includes('Ingresos')) return { tipo: 'inicial', items: leerInicial(l.leer('Gastos'), 'gasto').concat(leerInicial(l.leer('Ingresos'), 'ingreso')).map((m, i) => Object.assign(m, { i })) };
    throw new Error('No reconozco este Excel. Vale uno exportado por Bunkai o tu Excel de gastos con las hojas «Gastos» e «Ingresos».');
  }
  function tabla(filas, h) { const cab = filas[h] || [], ix = {}; cab.forEach((c, i) => { if (typeof c === 'string') ix[c.trim()] = i; }); return (f, n) => (ix[n] === undefined ? null : f[ix[n]] === undefined ? null : f[ix[n]]); }

  // ---- Volver a importar lo exportado ----
  function hojasApoyo(st, a, modo) {
    const actualR = st.recs;
    // Cuentas, categorías, destinatarios y recurrentes del archivo, sobre una copia de los datos
    const err = [], H = a.hojas, usar = (n, k) => { if (!H[n] || !H[n].length) return null; const g = tabla(H[n], 0); return H[n].slice(1).map((f, i) => [f, i + 2]).filter(([f]) => f.some((v) => v !== null && v !== undefined)).map(([f, r]) => k((c) => g(f, c), r)).filter(Boolean); };
    const mal = (n, r, t) => { err.push({ hoja: n, fila: r, t }); return null; }, okId = (s) => /^[a-z0-9]+$/.test(s), hex = (s, d) => (/^#[0-9a-f]{6}$/i.test(s) ? s : d), si = (v) => /^s[ií]$/i.test(tx(v)), bl = (v, d) => (/^extra$/i.test(tx(v)) ? 'extra' : /^corriente$/i.test(tx(v)) ? 'corriente' : d), ms = (v) => { const t = Date.parse(tx(v)); return isNaN(t) ? 0 : t; };
    const mezcla = (l, nuevas) => { if (!nuevas) return l; if (modo === 'sustituir') return nuevas.length ? nuevas : l; const out = l.slice(); for (const n of nuevas) { const i = out.findIndex((y) => y.id === n.id); if (i >= 0) { if (modo === 'actualizar') out[i] = n; } else if (!out.some((y) => B.norm(y.name || y.id) === B.norm(n.name || n.id) && (y.kind || '') === (n.kind || ''))) out.push(n); } return out; };
    const rep = (l) => { const s = new Set(); return l && l.filter((y) => (s.has(y.id) ? false : s.add(y.id))); };
    st.accounts = mezcla(st.accounts, rep(usar('Cuentas', (g, r) => { const n = tx(g('Nombre')), i = tx(g('ID')), s = aCent(g('Saldo indicado')), d = aFecha(g('Fecha del saldo')); if (!n) return mal('Cuentas', r, 'falta el nombre'); if (i && !okId(i)) return mal('Cuentas', r, 'el ID no es válido'); if (s === undefined || d === undefined || (s !== null && !d)) return mal('Cuentas', r, 'el saldo o su fecha no se entienden'); return { id: i || B.id(), name: n, type: tx(g('Tipo')) || 'Día a día', desc: tx(g('Descripción')), color: hex(tx(g('Color')), '#A9B4C4'), balance: s, balanceDate: s === null ? null : d, setAt: ms(g('Indicado el')), archived: si(g('Archivada')) }; })));
    if (H['Categorías']) {
      const cs = [], subs = []; usar('Categorías', (g, r) => { const i = tx(g('ID')), de = tx(g('De (ID)')), n = tx(g('Categoría')), sn = tx(g('Subcategoría')), kind = /^ingreso$/i.test(tx(g('Para'))) ? 'ingreso' : 'gasto'; if (i && !okId(i)) return mal('Categorías', r, 'el ID no es válido'); if (!n) return mal('Categorías', r, 'falta el nombre');
        if (sn) subs.push({ de, n, kind, r, s: { id: i || B.id(), name: sn, block: bl(g('Corriente o extra'), null), archived: si(g('Archivada')) } }); else cs.push({ id: i || B.id(), kind, name: n, block: bl(g('Corriente o extra'), 'extra'), shift: /^siguiente$/i.test(tx(g('Mes de presupuesto'))) ? 1 : 0, icon: tx(g('Icono')) || 'papel', color: hex(tx(g('Color')), '#A9B4C4'), archived: si(g('Archivada')), subs: [] }); return null; });
      for (const y of subs) { const c = cs.find((k) => k.id === y.de) || cs.find((k) => k.kind === y.kind && B.norm(k.name) === B.norm(y.n)); if (c) { if (!c.subs.some((k) => k.id === y.s.id)) c.subs.push(y.s); } else mal('Categorías', y.r, 'no encuentro su categoría «' + y.n + '»'); }
      st.cats = mezcla(st.cats, rep(cs));
    }
    const co = rep(usar('Destinatarios', (g) => { const i = tx(g('ID')), n = tx(g('Nombre')); return n && (!i || okId(i)) ? { id: i || B.id(), name: n } : null; })); st.contacts = mezcla(st.contacts, co);
    if (H['Presupuestos'] && H['Presupuestos'][0] && H['Presupuestos'][0].includes('Se aplica')) {
      const bs = new Map(); usar('Presupuestos', (g, r) => {
        const i = tx(g('ID')), n = tx(g('Nombre')), am = aCent(g('Importe')), pu = /^puntual$/i.test(tx(g('Tipo'))), ym = aMes(g('Mes')), a1 = aFecha(g('Desde')), a2 = aFecha(g('Hasta')); if (!n) return mal('Presupuestos', r, 'falta el nombre'); if (i && !okId(i)) return mal('Presupuestos', r, 'el ID no es válido'); if (am === null || am === undefined || am < 0) return mal('Presupuestos', r, 'el importe no se entiende'); if (pu ? !a1 || !a2 : !ym) return mal('Presupuestos', r, pu ? 'faltan las fechas' : 'falta el mes');
        const k = i || 'n:' + B.norm(n); let b = bs.get(k); if (!b) { b = { id: i || B.id(), name: n, tipo: pu ? 'puntual' : 'mensual', archived: si(g('Archivado')), color: hex(tx(g('Color')), '#7FA7D9'), desc: tx(g('Descripción')), auto: bl(g('Se propone para'), null), desde: [], solo: {}, amount: 0, limits: [], ini: null, fin: null }; bs.set(k, b); }
        if (pu) Object.assign(b, { amount: am, ini: a1, fin: a2 }); else if (/^solo/i.test(tx(g('Se aplica')))) b.solo[ym] = { amount: am, limits: [] }; else b.desde.push({ from: ym, amount: am, limits: [] }); return null; });
      const nb = [...bs.values()]; usar('Límites', (g, r) => {
        const i = tx(g('Presupuesto (ID)')), b = nb.find((y) => y.id === i) || nb.find((y) => B.norm(y.name) === B.norm(tx(g('Presupuesto')))), c = busca(st, 'cat', tx(g('Categoría')), 'gasto'), sn = tx(g('Subcategoría')), s = c && sn ? c.subs.find((y) => B.norm(y.name) === B.norm(sn)) : null, am = aCent(g('Importe')), ym = aMes(g('Mes')); if (!b || !c || (sn && !s) || am === null || am === undefined || am < 0) return mal('Límites', r, 'falta un dato o no se entiende');
        const p = b.tipo === 'puntual' ? b : /^solo/i.test(tx(g('Se aplica'))) ? b.solo[ym] : b.desde.find((y) => y.from === ym); if (!p) return mal('Límites', r, 'no encuentro ese mes en Presupuestos'); p.limits.push({ cat: c.id, sub: s ? s.id : null, amount: am }); return null; });
      st.budgets = modo === 'sustituir' ? nb : mezcla(st.budgets, nb);
    } else if (modo === 'sustituir') st.budgets = [];
    if (H['Ahorros'] && H['Ahorros'][0] && H['Ahorros'][0].includes('Empezado el')) {
      const ns = usar('Ahorros', (g, r) => { const i = tx(g('ID')), n = tx(g('Nombre')), ac = busca(st, 'acc', tx(g('Cuenta'))), me = aCent(g('Meta')), f = aFecha(g('Fecha límite')); if (!n) return mal('Ahorros', r, 'falta el nombre'); if (i && !okId(i)) return mal('Ahorros', r, 'el ID no es válido'); if (!ac) return mal('Ahorros', r, 'no existe la cuenta «' + tx(g('Cuenta')) + '»'); if (me === undefined || (me !== null && me <= 0) || f === undefined) return mal('Ahorros', r, 'la meta o la fecha no se entienden');
        return { id: i || B.id(), name: n, tipo: /^hucha$/i.test(tx(g('Tipo'))) || !me ? 'hucha' : 'objetivo', meta: me, fin: f, acc: ac.id, color: hex(tx(g('Color')), '#D9B56C'), icon: tx(g('Icono')) || 'pig', desc: tx(g('Descripción')), archived: si(g('Archivado')), ini: aFecha(g('Empezado el')) || B.hoy(), base: aCent(g('Ahorrado al empezar')) || 0 }; });
      st.savings = modo === 'sustituir' ? ns : mezcla(st.savings, ns);
    } else if (modo === 'sustituir') st.savings = [];
    if (H['Categorías']) usar('Categorías', (g) => { const c = st.cats.find((y) => y.id === tx(g('ID'))), s = c || st.cats.flatMap((y) => y.subs).find((y) => y.id === tx(g('ID'))); if (s && modo !== 'añadir' && !a.viejo) { const b = buscaB(st, tx(g('Se asigna a'))); s.alloc = b; } return null; });
    if (H['Recurrentes']) st.recs = mezcla(st.recs, rep(usar('Recurrentes', (g, r) => {
      const type = /^ingreso$/i.test(tx(g('Tipo'))) ? 'ingreso' : /^transferencia$/i.test(tx(g('Tipo'))) ? 'transferencia' : 'gasto', c = type === 'transferencia' ? null : busca(st, 'cat', tx(g('Categoría')), type), a2 = type === 'transferencia' ? busca(st, 'acc', tx(g('Cuenta de entrada'))) : null, al = buscaB(st, tx(g('Se asigna a'))), ev = Math.round(Number(g('Cada (meses)'))) || 1, vr = tx(g('ID')) && actualR.find((y) => y.id === tx(g('ID'))), ac = busca(st, 'acc', tx(g('Cuenta'))), am = aCent(g('Importe')), d = Number(g('Día')), s = aMes(g('Desde')), e = aMes(g('Hasta')), i = tx(g('ID'));
      if (!ac || (type === 'transferencia' && (!a2 || (a2 === ac && !al))) || ev < 1 || !am || am < 0 || !(d >= 1 && d <= 31) || !s || e === undefined || (i && !okId(i))) return mal('Recurrentes', r, 'falta un dato o no se entiende'); const sn = tx(g('Subcategoría')), su = c && sn && c.subs.find((k) => B.norm(k.name) === B.norm(sn)), cn = tx(g('Destinatario u origen'));
      return { id: i || B.id(), type, desc: tx(g('Descripción')), cat: c ? c.id : null, sub: su ? su.id : null, contact: cn ? contacto(st, cn) : null, block: type === 'transferencia' ? null : bl(g('Corriente o extra'), 'corriente'), acc: ac.id, accTo: a2 ? a2.id : null, alloc: a.v3 && vr ? vr.alloc : al, ret: si(g('Retirada')), every: ev, paused: si(g('En pausa')), src: vr ? vr.src : null, amount: am, mode: /d[ií]as/i.test(tx(g('Se calcula'))) ? 'dias' : 'fijo', day: Math.round(d), shift: /^siguiente$/i.test(tx(g('Mes de presupuesto'))) ? 1 : /^anterior$/i.test(tx(g('Mes de presupuesto'))) ? -1 : 0, start: s, end: e, skip: tx(g('Meses omitidos')).split(/[,;\s]+/).filter((k) => /^\d{4}-\d{2}$/.test(k)) };
    })));
    if (!st.accounts.some((y) => y.id === st.settings.defaultAccount)) st.settings.defaultAccount = st.accounts.length ? st.accounts[0].id : null;
    return err;
  }
  function busca(st, q, n, kind) { if (!n) return null; const k = B.norm(n); return q === 'cat' ? st.cats.find((c) => c.kind === kind && B.norm(c.name) === k) : st.accounts.find((a) => B.norm(a.name) === k); }
  // «Ahorro: X» es un ahorro; cualquier otro nombre, un presupuesto
  const buscaB = (st, n) => { const a = /^ahorro:\s*(.+)$/i.exec(n || ''), s = a && st.savings.find((b) => B.norm(b.name) === B.norm(a[1])), b = n && st.budgets.find((y) => B.norm(y.name) === B.norm(n)); return s ? 'a:' + s.id : b ? 'b:' + b.id : null; };
  function contacto(st, n) { const c = st.contacts.find((k) => B.norm(k.name) === B.norm(n)); if (c) return c.id; const y = { id: B.id(), name: n }; st.contacts.push(y); return y.id; }
  const igual = (a, b) => ['type', 'status', 'op', 'ef', 'month', 'amount', 'cat', 'sub', 'contact', 'block', 'acc', 'accTo', 'refundOf', 'desc', 'rec', 'alloc', 'ret', 'recK', 'recEd'].every((k) => (a[k] || null) === (b[k] || null)) && JSON.stringify(a.adv || null) === JSON.stringify(b.adv || null);
  // Prepara el resultado sin tocar los datos actuales
  function revisar(actual, a, modo) {
    const st = structuredClone(actual), err = hojasApoyo(st, a, modo), g0 = tabla(a.filas, 0), h = B.hoy(), vistos = new Set(), buenas = [], av = [], viejos = new Map(actual.movs.map((m) => [m.id, m])), ESTR = Object.fromEntries(Object.entries(EST).map(([k, v]) => [B.norm(v), k]));
    for (const c of ['ID', 'Tipo', 'Estado', 'Fecha de operación', 'Importe', 'Cuenta']) if (!a.filas[0].includes(c)) throw new Error('Falta la columna «' + c + '» en Movimientos.');
    const nId = {}; a.filas.slice(1).forEach((f) => { const k = tx(g0(f, 'ID')); if (k) nId[k] = (nId[k] || 0) + 1; });
    a.filas.slice(1).forEach((f, i) => {
      if (!f.some((v) => v !== null && v !== undefined && v !== '')) return; const r = i + 2, g = (c) => g0(f, c), no = (t) => err.push({ hoja: 'Movimientos', fila: r, t });
      if (f.some((v) => v && v.error)) return no('una celda tiene un error de Excel');
      const id = tx(g('ID')), old = id && viejos.get(id); if (id && !/^[a-z0-9]+$/.test(id)) return no('el ID no es válido'); if (id) vistos.add(id); if (nId[id] > 1) return no('el ID está repetido en otra fila; si es un movimiento nuevo, deja el ID vacío');
      const type = B.norm(tx(g('Tipo'))); if (!TIPO[type]) return no('el tipo tiene que ser Gasto, Ingreso o Transferencia'); const status = ESTR[B.norm(tx(g('Estado')))]; if (!status) return no('el estado no es válido');
      const am = aCent(g('Importe')); if (am === undefined || am === null) return no('el importe no se entiende'); if (am < 0) return no('el importe tiene que ir en positivo'); if (decimales(g('Importe'))) av.push({ fila: r, t: 'importe redondeado a ' + B.euros(am) });
      const op = aFecha(g('Fecha de operación')), ef = aFecha(g('Fecha efectiva')); if (!op) return no('la fecha de operación falta o no se entiende'); if (ef === undefined) return no('la fecha efectiva no se entiende'); if (status === 'realizado' && !ef) return no('está realizado, pero no tiene fecha efectiva'); if (status === 'realizado' && ef > h) return no('está realizado, pero su fecha efectiva aún no ha llegado');
      let mes = aMes(g('Mes de presupuesto')); if (mes === undefined) return no('el mes de presupuesto no se entiende');
      const ac = busca(st, 'acc', tx(g('Cuenta'))); if (!ac) return no('no existe la cuenta «' + tx(g('Cuenta')) + '»'); let a2 = null; if (type === 'transferencia') { a2 = busca(st, 'acc', tx(g('Cuenta de entrada'))); if (!a2) return no('no existe la cuenta de entrada'); if (a2 === ac && !/^ahorro:/i.test(tx(g('Asignado a')))) return no('las dos cuentas son la misma'); }
      let c = null, s = null; const cn = tx(g('Categoría')), sn = tx(g('Subcategoría')), ref = tx(g('Devolución de (ID)')) || null;
      if (type !== 'transferencia' && cn) { c = busca(st, 'cat', cn, type); if (!c) return no('no existe la categoría «' + cn + '»'); if (sn) { s = c.subs.find((k) => B.norm(k.name) === B.norm(sn)); if (!s) return no('no existe la subcategoría «' + sn + '» en ' + c.name); } }
      let adv = null; if (/^s[ií]$/i.test(tx(g('Adelanto')))) { const q = tx(g('Me lo debe')), p = aCent(g('Parte que me debe')); if (type !== 'gasto') return no('solo un gasto puede ser un adelanto'); if (!q || !p || p < 0) return no('falta quién debe el adelanto o cuánto'); if (p > am) return no('la parte que te deben es mayor que el gasto'); adv = { contact: contacto(st, q), amount: p }; }
      if (mes === null && !id) mes = B.addMonths(op.slice(0, 7), c && c.shift ? 1 : 0);
      const an = tx(g('Asignado a')), ab = buscaB(st, an); if (an && !ab) return no('no existe «' + an + '» en Presupuestos ni en Ahorros'); if (ab && ab[0] === 'b' && type === 'transferencia') return no('una transferencia no puede ir a un presupuesto'); if (ab && type === 'ingreso') return no('un ingreso no se asigna');
      const t = type === 'transferencia', bt = B.norm(tx(g('Corriente o extra'))), q = tx(g('Destinatario u origen')), ms = (v) => { const y = Date.parse(tx(v)); return isNaN(y) ? null : y; };
      const m = { id: id || B.id(), created: (old && old.created) || ms(g('Creado')) || Date.now(), type, amount: am, op, ef, month: mes, cat: c ? c.id : null, sub: s ? s.id : null, contact: !t && q ? contacto(st, q) : null, block: t || ref ? null : BL[bt] ? bt : c ? B.bloque(st, c.id, s && s.id) : 'corriente', acc: ac.id, accTo: a2 ? a2.id : null, adv, desc: tx(g('Descripción')), status, refundOf: ref, rec: tx(g('Recurrente (ID)')) || null, src: tx(g('Clave de importación')) || null, alloc: null };
      if (type === 'gasto') m.alloc = ab ? ab : a.viejo && old ? old.alloc : !id ? B.propuesta(st, m) : null; else if (type === 'transferencia') m.alloc = ab;
      m.ret = type === 'transferencia' && !!ab && /^s[ií]$/i.test(tx(g('Retirada de ahorro'))); m.recK = m.rec ? aMes(g('Mes del recurrente')) || (old && old.recK) || mes : null; m.recEd = /^s[ií]$/i.test(tx(g('Cambiado aparte')));
      m.realizedAt = status !== 'realizado' ? null : old && old.status === 'realizado' ? old.realizedAt : g('Confirmado') ? ms(g('Confirmado')) : id && !old ? 0 : Date.now();
      buenas.push({ m, old, fila: r });
    });
    // Las devoluciones necesitan su adelanto
    const dest = new Map((modo === 'sustituir' ? [] : actual.movs).map((m) => [m.id, m])); let nuevos = 0, cambian = 0, iguales = 0; const pon = [];
    for (const { m, old } of buenas) if (modo !== 'añadir' || !old) dest.set(m.id, m);
    const fuera = new Set(); for (const b of buenas) if (b.m.refundOf) { const p = dest.get(b.m.refundOf); if (!p || !p.adv) { err.push({ hoja: 'Movimientos', fila: b.fila, t: 'no encuentro el adelanto que devuelve' }); fuera.add(b); if (b.old && modo !== 'sustituir') dest.set(b.m.id, b.old); else dest.delete(b.m.id); } }
    for (const b of buenas) { if (fuera.has(b)) continue; if (!b.old) nuevos++; else if (igual(b.m, b.old)) iguales++; else cambian++; pon.push(b.m.id); }
    st.movs = [...dest.values()]; const faltan = actual.movs.filter((m) => !vistos.has(m.id)).length;
    // Con «actualizar» o «sustituir», ningún movimiento puede quedarse apuntando a algo que ya no existe
    const A = new Set(st.accounts.map((y) => y.id)), C = new Map(st.cats.map((y) => [y.id, y])), P = new Set(st.contacts.map((y) => y.id));
    for (const y of actual.contacts) if (!P.has(y.id) && st.movs.some((m) => m.contact === y.id || (m.adv && m.adv.contact === y.id))) st.contacts.push(y);
    for (const y of actual.accounts) if (!A.has(y.id) && st.movs.some((m) => m.acc === y.id || m.accTo === y.id)) st.accounts.push(y);
    for (const m of st.movs) if (m.cat && !C.has(m.cat)) { const y = actual.cats.find((k) => k.id === m.cat); if (y) { st.cats.push(y); C.set(y.id, y); } }
    for (const y of actual.savings) if (modo !== 'sustituir' && !st.savings.some((q) => q.id === y.id)) st.savings.push(y);
    const okA = new Set(st.budgets.map((b) => 'b:' + b.id).concat(st.savings.map((b) => 'a:' + b.id))), sinA = (y) => y.alloc && !okA.has(y.alloc); st.movs = st.movs.filter((m) => !(sinA(m) && m.type === 'transferencia' && m.acc === m.accTo)); st.recs = st.recs.filter((y) => !(sinA(y) && y.type === 'transferencia' && y.acc === y.accTo)); for (const y of st.movs.concat(st.recs)) if (sinA(y)) { y.alloc = null; y.ret = false; }
    const rk = new Set(st.recs.map((y) => y.id)); for (const m of st.movs) if (m.rec && !rk.has(m.rec)) { m.rec = null; m.recK = null; }
    B.validar(st); return { st, nuevos, cambian, iguales, faltan, err, av };
  }

  // ---- Primera importación: el Excel de gastos ----
  function leerInicial(filas, type) {
    const h = filas.findIndex((f) => f.includes('Mes') && f.includes('Fecha') && f.includes('Importe')); if (h < 0) throw new Error('No encuentro la fila de títulos en la hoja de ' + type + 's.');
    const g = tabla(filas, h), out = [];
    filas.slice(h + 1).forEach((f, k) => {
      const mes = aMes(g(f, 'Mes')); if (!mes) return; const raw = Number(g(f, 'Importe')) || 0, sub = tx(g(f, 'Subcategoría'));
      out.push({ type, fila: h + k + 2, month: mes, op: aFecha(g(f, 'Fecha')) || null, cat: tx(g(f, 'Categoría')), sub: /^\(sin/i.test(sub) ? '' : sub, desc: tx(g(f, 'Descripción')), contact: tx(g(f, type === 'gasto' ? 'Destinatario' : 'Origen')), block: B.norm(tx(g(f, type === 'gasto' ? 'Bloque' : 'Tipo'))) === 'extra' ? 'extra' : 'corriente', acc: tx(g(f, 'Cuenta')), raw, amount: aCent(raw), estado: tx(g(f, 'Estado')) });
    }); return out;
  }
  const dias = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  const enMes = (ym, d) => ym + '-' + String(Math.min(d, dias(ym))).padStart(2, '0');
  const moda = (l) => { const n = {}; let b = null; for (const v of l) { n[v] = (n[v] || 0) + 1; if (b === null || n[v] > n[b]) b = v; } return b; };
  // Qué hay que enseñar antes de importar. ch = lo que se ha elegido en pantalla
  function planInicial(items, ch, h) {
    h = h || B.hoy(); const it = items.map((m) => Object.assign({}, m)), paga = it.filter((m) => m.type === 'ingreso' && B.norm(m.cat) === 'paga' && m.op);
    const malas = paga.filter((m) => m.op.slice(0, 7) > m.month || (m.op.slice(0, 7) === m.month && m.op.slice(8) !== '01'));
    for (const m of malas) { m.antes = m.op; const d = Number(moda(malas.filter((y) => y.contact === m.contact).map((y) => Number(y.op.slice(8))))); m.despues = enMes(B.addMonths(m.month, -1), d); if (ch.pagas) m.op = m.despues; }
    const bono = it.find((m) => m.type === 'gasto' && !m.amount && /bono/i.test(m.desc) && /(\d+)\s*\(\s*([\d.,]+)\s*€/.test(m.desc)); let bonoInfo = null;
    if (bono) { const [, n, t] = /(\d+)\s*\(\s*([\d.,]+)\s*€/.exec(bono.desc), total = B.centimos(t), u = total / 100 / n, us = it.filter((m) => m !== bono && m.cat === bono.cat && m.sub === bono.sub && m.raw > 0 && Math.abs(m.raw / u - Math.round(m.raw / u)) < 1e-4), k = us.reduce((s, m) => s + Math.round(m.raw / u), 0); if (total && k <= n) bonoInfo = { m: bono, n: +n, total, usos: us, usados: k, resto: total - us.reduce((s, m) => s + m.amount, 0) }; }
    const ceros = it.filter((m) => !m.amount && !/^previsto$/i.test(m.estado)), cerosPrev = it.filter((m) => !m.amount && /^previsto$/i.test(m.estado));
    for (const m of ceros) { const t = /([\d.]+(?:,\d{1,2})?)\s*€/.exec(m.desc); m.enTexto = t ? B.centimos(t[1]) : null; }
    const sin = it.filter((m) => !m.op), dudas = it.filter((m) => m.op && m.amount && /^previsto$/i.test(m.estado) && m.op <= h);
    // Recurrentes: lo mismo previsto en tres meses o más
    const gr = {}; for (const m of it) if (/^previsto$/i.test(m.estado) && m.op) { const k = [m.type, m.cat, m.sub, m.contact].join('|'); (gr[k] = gr[k] || []).push(m); }
    const recs = Object.values(gr).filter((l) => l.filter((m) => m.amount).length >= 3).map((l) => {
      const v = l.filter((m) => m.amount).sort((a, b) => (a.month < b.month ? -1 : 1)), a = v[0], fijo = v.every((m) => m.amount === a.amount), pd = !fijo && v.every((m) => Math.abs((m.amount / dias(m.month)) * 30 - (a.amount / dias(a.month)) * 30) < 3), ms = new Set(v.map((m) => m.month)), skip = []; for (let y = a.month; y <= v[v.length - 1].month; y = B.addMonths(y, 1)) if (!ms.has(y)) skip.push(y);
      const sh = moda(v.map((m) => (m.op.slice(0, 7) < m.month ? 1 : 0))), r = { type: a.type, cat: a.cat, sub: a.sub, contact: a.contact, desc: a.desc, block: a.block, acc: a.acc, amount: pd ? Math.round(moda(v.map((m) => Math.round(m.amount / dias(m.month) * 30 / 10) * 10))) : Number(moda(v.map((m) => m.amount))), mode: pd ? 'dias' : 'fijo', day: Math.max(...v.map((m) => Number(m.op.slice(8)))), shift: Number(sh), start: a.month, end: v[v.length - 1].month, skip }; l.forEach((m) => { m.recK = r; }); return r; });
    return { items: it, malas, bono: bonoInfo, ceros, cerosPrev, sin, dudas, dec: it.filter((m) => decimales(m.raw)), recs };
  }
  function aplicarInicial(actual, items, ch) {
    const st = structuredClone(actual), h = B.hoy(), p = planInicial(items, ch, h), ya = new Set(st.movs.map((m) => m.src).filter(Boolean)), veces = {}; let nuevos = 0, repes = 0, t0 = Date.now();
    const cuenta = (n) => { let a = busca(st, 'acc', n); if (!a) { a = { id: B.id(), name: n || 'Sin nombre', type: 'Día a día', desc: '', color: B.COLC[st.accounts.length % B.COLC.length], balance: null, balanceDate: null, setAt: 0, archived: false }; st.accounts.push(a); } return a.id; };
    const categoria = (kind, n, s, block) => { if (!n) return [null, null]; let c = busca(st, 'cat', n, kind); if (!c) { c = { id: B.id(), kind, name: n, block, shift: 0, icon: 'papel', color: '#A9B4C4', archived: false, subs: [] }; st.cats.push(c); } if (!s) return [c.id, null]; let y = c.subs.find((k) => B.norm(k.name) === B.norm(s)); if (!y) { y = { id: B.id(), name: s, block: null, archived: false }; c.subs.push(y); } return [c.id, y.id]; };
    const mete = (m, o) => {
      const base = [m.type === 'gasto' ? 'g' : 'i', m.month, B.norm(m.cat), B.norm(m.sub), B.norm(m.desc), Math.round(m.raw * 1000)].join('|') + (o.k || ''), src = base + '#' + (veces[base] = (veces[base] || 0) + 1); if (ya.has(src)) { repes++; return; }
      const [c, s] = categoria(m.type, m.cat, m.sub, m.block); nuevos++;
      st.movs.push(Object.assign({ id: B.id(), created: t0++, realizedAt: null, type: m.type, amount: m.amount, op: m.op, ef: m.op, month: m.month, cat: c, sub: s, contact: m.contact ? contacto(st, m.contact) : null, block: m.block, acc: cuenta(m.acc), accTo: null, adv: null, desc: m.desc, status: 'realizado', refundOf: null, rec: null, src }, o.v));
    };
    const rid = new Map(); for (const r of p.recs) { const clave = [r.type, B.norm(r.cat), B.norm(r.sub), B.norm(r.contact)].join('|'), old = st.recs.find((y) => y.src === clave || clave === [y.type, ...((q) => [q && q.name, q && nom(q.subs, y.sub)])(st.cats.find((q) => q.id === y.cat)), nom(st.contacts, y.contact)].map((q, k) => (k ? B.norm(q) : q)).join('|')); if (old) { rid.set(r, old.id); continue; } const [c, s] = categoria(r.type, r.cat, r.sub, r.block), y = { id: B.id(), type: r.type, desc: r.desc, cat: c, sub: s, contact: r.contact ? contacto(st, r.contact) : null, block: r.block, acc: cuenta(r.acc), amount: r.amount, mode: r.mode, day: r.day, shift: r.shift, start: r.start, end: r.end, skip: r.skip, every: 1, paused: false, accTo: null, ret: false, alloc: null, src: clave }; y.alloc = B.propuesta(st, y); st.recs.push(y); rid.set(r, y.id); }
    const conBono = p.bono && ch.cero[p.bono.m.i] === 'bono';
    for (const m of p.items) {
      const v = { rec: m.recK ? rid.get(m.recK) : null, recK: m.recK ? m.month : null };
      if (!m.op) { const f = ch.fecha[m.i]; Object.assign(v, f ? { op: f, ef: f, status: f <= h ? 'realizado' : 'previsto' } : { op: enMes(m.month, 31), ef: null, status: 'previsto' }); }
      else if (conBono && p.bono.usos.includes(m)) Object.assign(v, { ef: p.bono.m.op, status: 'realizado' });
      else if (m.op > h || (p.dudas.includes(m) && ch.ya[m.i] === false)) v.status = 'previsto';
      if (!m.amount) {
        if (p.cerosPrev.includes(m)) continue; const q = ch.cero[m.i] || '0'; if (q === 'no') continue;
        if (q === 'bono' && conBono) { const n = p.bono.n - p.bono.usados, base = Math.floor(p.bono.resto / n), extra = p.bono.resto - base * n; for (let k = 0; k < n; k++) mete(m, { k: '|v' + k, v: { amount: base + (k < extra ? 1 : 0), month: null, desc: m.desc.replace(/\s*\d*\s*\(.*$/, '') + ' · viaje ' + (p.bono.usados + k + 1) + ' de ' + p.bono.n } }); continue; }
        if (q === 'desc' && m.enTexto) v.amount = m.enTexto;
      }
      mete(m, { v });
    }
    // Lo realizado ya estaba dentro del saldo que se indique ese mismo día
    for (const m of st.movs) if (m.src && m.status === 'realizado' && m.realizedAt === null) m.realizedAt = 0;
    if (!st.accounts.some((y) => y.id === st.settings.defaultAccount) && st.accounts.length) st.settings.defaultAccount = moda(st.movs.map((m) => m.acc)) || st.accounts[0].id;
    for (const m of st.movs) if (m.alloc === undefined) m.alloc = B.propuesta(st, m);
    B.validar(st); const tot = {}; for (const m of items) { const q = (tot[m.month] = tot[m.month] || { eg: 0, ei: 0, g: 0, i: 0 }); q[m.type === 'gasto' ? 'eg' : 'ei'] += m.raw; }
    for (const m of st.movs) if (m.src && m.month && tot[m.month]) { tot[m.month].g += B.gasto(m); tot[m.month].i += B.ingreso(m); }
    for (const k in tot) { tot[k].eg = aCent(tot[k].eg); tot[k].ei = aCent(tot[k].ei); }
    return { st, plan: p, nuevos, repes, tot };
  }
  self.XL = { abrir, exportar, exportarCsv, revisar, planInicial, aplicarInicial, leerLibro, leerCsv };
})();
