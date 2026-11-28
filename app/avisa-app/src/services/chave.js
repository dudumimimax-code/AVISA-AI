// Chave de lançamento, como no QR code do Buy Off: o link traz ?chave=..., o app guarda no aparelho
// e tira da barra de endereço. A API na nuvem recusa relatos sem ela (protege os créditos do Claude).
const NOME = 'avisa_chave_lancamento';

export function guardarChaveDoLink() {
  const url = new URL(window.location.href);
  // aceita ?chave= antes ou depois do # (HashRouter)
  const [rota, busca = ''] = url.hash.split('?');
  const doHash = new URLSearchParams(busca);
  const chave = url.searchParams.get('chave') || doHash.get('chave');
  if (!chave) return;
  localStorage.setItem(NOME, chave);
  url.searchParams.delete('chave');
  doHash.delete('chave');
  url.hash = doHash.toString() ? `${rota}?${doHash}` : rota;
  window.history.replaceState(null, '', url.toString());
}

export const chaveLancamento = () => localStorage.getItem(NOME) || '';
