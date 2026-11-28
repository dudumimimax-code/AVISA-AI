// "Meus protocolos": cópia local dos relatos enviados por este usuário neste aparelho.
// Enquanto o backend não listar os relatos de cada pessoa, a situação é a do momento do envio.
import { load, save } from './storage';

const chave = (usuarioId) => 'protocolos:' + usuarioId;

export const listarProtocolos = (usuarioId) => load(chave(usuarioId), []);

export function guardarProtocolo(usuarioId, relato, endereco) {
  if (!relato.id || relato.status === 'rejeitado') return;
  // a foto não é guardada: o endereço temporário dela morre ao fechar o app
  const { fotoUrl, ...dados } = relato;
  const registro = { ...dados, endereco: dados.endereco || endereco || null, criadoEm: new Date().toISOString() };
  save(chave(usuarioId), [registro, ...listarProtocolos(usuarioId).filter((p) => p.id !== relato.id)]);
}
