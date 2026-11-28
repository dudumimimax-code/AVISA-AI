/**
 * AVISA.AÍ · Planilha de relatos (Google Apps Script)
 *
 * A API da IA grava cada relato analisado aqui (doPost, com CHAVE_GRAVACAO).
 * O dashboard da secretaria lê os relatos daqui (doGet, com CHAVE_LEITURA).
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
