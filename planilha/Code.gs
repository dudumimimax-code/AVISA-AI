/**
 * AVISA.AÍ · Planilha de relatos (Google Apps Script)
 *
 * A API da IA grava cada relato analisado aqui (doPost, com CHAVE_GRAVACAO),
 * e também as confirmações dos vizinhos (doPost com acao: 'confirmar').
 * O dashboard e a API leem os relatos daqui (doGet, com CHAVE_LEITURA); doGet com ?foto=ID devolve a foto.
 * O celular nunca fala direto com a planilha.
 *
 * Instalação: veja planilha/README.md.
 */

var ABA = 'Relatos';
var COLUNAS = [
  'id', 'protocolo', 'criado_em', 'data', 'categoria', 'categoria_escolhida', 'nivel',
  'lat', 'lon', 'cep', 'status', 'validado_por', 'decisao', 'confianca', 'veracidade',
  'justificativa', 'alertas', 'num_fotos', 'erro_ia', 'confirmacoes', 'resolvido_em', 'foto',
];
var PASTA = 'AVISA.AÍ - Fotos dos relatos';

/** Rode uma vez pelo editor: cria a aba e as chaves. */
function setup() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var aba = planilha.getSheetByName(ABA) || planilha.insertSheet(ABA);
  if (aba.getLastRow() === 0) {
    aba.appendRow(COLUNAS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, COLUNAS.length).setFontWeight('bold');
  }
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CHAVE_GRAVACAO')) props.setProperty('CHAVE_GRAVACAO', novaChave_());
  if (!props.getProperty('CHAVE_LEITURA')) props.setProperty('CHAVE_LEITURA', novaChave_());
  garantirCabecalho_(aba);
  pastaFotos_();
  mostrarChaves();
}

function mostrarChaves() {
  var props = PropertiesService.getScriptProperties();
  Logger.log('CHAVE_GRAVACAO (vai só no Render, AVISA_PLANILHA_CHAVE): ' + props.getProperty('CHAVE_GRAVACAO'));
  Logger.log('CHAVE_LEITURA (vai no dashboard, VITE_PLANILHA_CHAVE): ' + props.getProperty('CHAVE_LEITURA'));
}

/** Gravação: chamada pela API da IA. Corpo JSON: { chave, relato: {...} } */
function doPost(e) {
  var corpo;
  try {
    corpo = JSON.parse(e.postData.contents);
  } catch (erro) {
    return json_({ ok: false, erro: 'JSON inválido' });
  }
  if (!chaveConfere_(corpo.chave, 'CHAVE_GRAVACAO')) return json_({ ok: false, erro: 'chave inválida' });
  if (corpo.acao === 'confirmar') return confirmar_(String(corpo.id || ''), Number(corpo.necessarias) || 10);
  var r = corpo.relato || {};
  if (!r.id) return json_({ ok: false, erro: 'relato sem id' });

  if (corpo.foto && corpo.foto.base64) {
    try {
      r.foto = salvarFoto_(corpo.foto.base64, (r.protocolo || r.id) + '.jpg');
    } catch (erro) {
      r.foto = 'erro ao salvar: ' + erro;
    }
  }
  if (r.cep) r.cep = "'" + String(r.cep); // texto, para não perder o zero do começo

  var trava = LockService.getScriptLock();
  trava.waitLock(10000);
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
    garantirCabecalho_(aba);
    var linha = COLUNAS.map(function (c) {
      var v = r[c];
      if (v === null || v === undefined) return '';
      if (Array.isArray(v)) return v.join(' | ');
      // texto que começa com = + - @ viraria fórmula
      if (typeof v === 'string' && /^[=+\-@]/.test(v) && c !== 'cep') return "'" + v;
      return v;
    });
    aba.appendRow(linha);
  } finally {
    trava.releaseLock();
  }
  return json_({ ok: true });
}

/** Leitura: chamada pelo dashboard. GET ...?chave=CHAVE_LEITURA */
function doGet(e) {
  if (!chaveConfere_(e.parameter.chave, 'CHAVE_LEITURA')) return json_({ ok: false, erro: 'chave inválida' });
  if (e.parameter.foto) return foto_(String(e.parameter.foto));
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
  var valores = aba.getDataRange().getValues();
  var cabecalho = valores.shift() || [];
  var fuso = Session.getScriptTimeZone();
  var colId = cabecalho.indexOf('id');
  valores = valores.filter(function (linha) { return String(linha[colId]).trim() !== ''; }); // pula linhas vazias
  var relatos = valores.map(function (linha) {
    var r = {};
    cabecalho.forEach(function (c, i) {
      var v = linha[i];
      if (v instanceof Date) v = Utilities.formatDate(v, fuso, c === 'criado_em' ? "yyyy-MM-dd'T'HH:mm:ss" : 'yyyy-MM-dd');
      r[c] = v === '' ? null : v;
    });
    return r;
  });
  return json_({ ok: true, relatos: relatos });
}

/** Vizinho confirmou no local: soma 1. Com `necessarias`, o relato aguardando passa a confirmado. */
function confirmar_(id, necessarias) {
  if (!id) return json_({ ok: false, erro: 'relato sem id' });
  var trava = LockService.getScriptLock();
  trava.waitLock(10000);
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
    var linha = linhaDoId_(aba, id);
    if (!linha) return json_({ ok: false, erro: 'relato não encontrado' });
    var col = function (nome) { return COLUNAS.indexOf(nome) + 1; };
    var status = String(aba.getRange(linha, col('status')).getValue());
    if (status !== 'aguardando') return json_({ ok: false, erro: 'relato não está aguardando vizinhos' });
    var total = (Number(aba.getRange(linha, col('confirmacoes')).getValue()) || 0) + 1;
    aba.getRange(linha, col('confirmacoes')).setValue(total);
    if (total >= necessarias) {
      status = 'confirmado';
      aba.getRange(linha, col('status')).setValue(status);
      aba.getRange(linha, col('validado_por')).setValue('vizinhos');
    }
    return json_({ ok: true, confirmacoes: total, status: status });
  } finally {
    trava.releaseLock();
  }
}

/** Foto principal do relato, em base64, para a API da IA mostrar no app e no painel. */
function foto_(id) {
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
  var linha = linhaDoId_(aba, id);
  if (!linha) return json_({ ok: false, erro: 'relato não encontrado' });
  var link = String(aba.getRange(linha, COLUNAS.indexOf('foto') + 1).getValue());
  var achou = link.match(/\/d\/([A-Za-z0-9_-]+)/) || link.match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (!achou) return json_({ ok: false, erro: 'relato sem foto' });
  var bytes = DriveApp.getFileById(achou[1]).getBlob().getBytes();
  return json_({ ok: true, base64: Utilities.base64Encode(bytes) });
}

function linhaDoId_(aba, id) {
  var ultima = aba.getLastRow();
  if (ultima < 2) return 0;
  var ids = aba.getRange(2, COLUNAS.indexOf('id') + 1, ultima - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

/** Pasta privada no Drive: só quem tem acesso à conta/pasta vê as fotos. */
function pastaFotos_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PASTA_FOTOS');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (erro) { /* apagada: cria outra */ }
  }
  var pasta = DriveApp.createFolder(PASTA);
  props.setProperty('PASTA_FOTOS', pasta.getId());
  return pasta;
}

function salvarFoto_(base64, nome) {
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), 'image/jpeg', nome);
  return pastaFotos_().createFile(blob).getUrl();
}

/** Mantém a linha 1 igual a COLUNAS (acrescenta colunas novas, como 'foto', em planilhas antigas). */
function garantirCabecalho_(aba) {
  var atual = aba.getRange(1, 1, 1, COLUNAS.length).getValues()[0];
  if (atual.join('|') !== COLUNAS.join('|')) {
    aba.getRange(1, 1, 1, COLUNAS.length).setValues([COLUNAS]).setFontWeight('bold');
    aba.setFrozenRows(1);
  }
}

function chaveConfere_(enviada, nome) {
  var certa = PropertiesService.getScriptProperties().getProperty(nome);
  return !!certa && enviada === certa;
}

function novaChave_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
