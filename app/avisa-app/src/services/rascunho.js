// Rascunho do relato no aparelho (IndexedDB, que guarda as fotos como arquivo).
// Se o celular recarregar a página ao abrir a câmera, a pessoa volta para onde estava.
const BANCO = 'avisa-rascunho';
const LOJA = 'relato';

function abrir() {
  return new Promise((ok, falha) => {
    if (!globalThis.indexedDB) return falha(new Error('sem IndexedDB'));
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => falha(pedido.error);
  });
}

async function usar(modo, fazer) {
  const db = await abrir();
  return new Promise((ok, falha) => {
    const tx = db.transaction(LOJA, modo);
    const pedido = fazer(tx.objectStore(LOJA));
    tx.oncomplete = () => ok(pedido?.result);
    tx.onerror = () => falha(tx.error);
  }).finally(() => db.close());
}

// Falhas aqui nunca atrapalham o relato: o rascunho é só uma rede de segurança.
export const lerRascunho = (usuarioId) => usar('readonly', (s) => s.get(usuarioId)).catch(() => null);
export const salvarRascunho = (usuarioId, dados) => usar('readwrite', (s) => s.put(dados, usuarioId)).catch(() => {});
export const apagarRascunho = (usuarioId) => usar('readwrite', (s) => s.delete(usuarioId)).catch(() => {});
