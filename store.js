// Bunkai · guardado en el propio móvil (IndexedDB). Nada sale del dispositivo.
(function () {
  'use strict';
  let db = null, cola = Promise.resolve();
  const abrir = () => new Promise((ok, no) => {
    const r = indexedDB.open('bunkai', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('bloqueado'));
  });
  const tx = (modo, fn) => new Promise((ok, no) => {
    const t = db.transaction('kv', modo, modo === 'readwrite' ? { durability: 'strict' } : undefined), r = fn(t.objectStore('kv'));
    t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error);
  });
  let canal = null; try { canal = new BroadcastChannel('bunkai'); } catch (e) { /* sin canal */ }
  self.Store = {
    async abrir() { db = await abrir(); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* opcional */ } },
    leer: (k) => tx('readonly', (s) => s.get(k)),
    // Una escritura detrás de otra: la última siempre gana
    guardar(k, v) { const c = structuredClone(v); cola = cola.catch(() => {}).then(() => tx('readwrite', (s) => s.put(c, k))).then(() => { if (canal && k === 'datos') canal.postMessage(1); }); return cola; },
    otros(fn) { if (canal) canal.onmessage = fn; }
  };
})();
