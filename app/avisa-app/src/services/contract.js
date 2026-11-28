/**
 * CONTRATO DO FRONT
 * Estes são os formatos que as TELAS esperam. O backend pode devolver nomes
 * diferentes: o arquivo mappers.js traduz tudo para cá. Telas nunca leem
 * a resposta crua da API.
 *
 * @typedef {Object} Localizacao
 * @property {number|null} lat
 * @property {number|null} lng
 * @property {string} [cep]
 * @property {string} [endereco]
 * @property {'cep'|'gps'|'aproximada'} origem
 *
 * @typedef {Object} Usuario
 * @property {string} id
 * @property {string} nome
 * @property {string|null} foto
 * @property {string|null} email
 * @property {boolean} cpfCadastrado  (false em contas Google novas: o app pede o CPF)
 * @property {Localizacao|null} localizacao  (preenchida na tela /localizacao)
 *
 * @typedef {Object} Relato
 * @property {string} id
 * @property {'buraco'|'descarte'|'esgoto'|'desmatamento'} categoria
 * @property {1|2|3|null} nivel
 * @property {number|null} veracidade  0 a 1
 * @property {'analisando'|'aguardando_confirmacao'|'confirmado'|'rejeitado'|'em_atendimento'|'resolvido'} status
 * @property {string|null} resolvidoEm    (data ISO, só em resolvidos)
 * @property {string|null} fotoDepoisUrl  (foto do local consertado, opcional)
 * @property {string|null} protocolo
 * @property {number} confirmacoes
 * @property {number} confirmacoesNecessarias
 * @property {string|null} fotoUrl
 * @property {string|null} endereco
 * @property {number|null} distanciaM   (so em tasks)
 * @property {string|null} motivo       (por que a IA rejeitou, se rejeitou)
 *
 * @typedef {Object} Pontos
 * @property {number} total
 * @property {number} meta
 * @property {boolean} cestaLiberada
 *
 * @typedef {Object} Noticia   (aba Blog)
 * @property {string} id
 * @property {'noticia'|'patrocinador'|'avisa'} tipo   noticia = terceiros (Prefeitura, Defesa Civil, jornais)
 * @property {string} titulo
 * @property {string} fonte
 * @property {string|null} data      (ISO, ex.: 2026-11-27)
 * @property {string|null} url       (só http/https; sem url o card não é link)
 * @property {boolean} destaque      (true = entra no carrossel; false = lista "Mais notícias")
 * @property {string|null} selo      (só para tipo 'avisa', ex.: "Resolvido"; os outros têm selo fixo)
 *
 * FUNÇÕES QUE TODO ADAPTER (mock e http) IMPLEMENTA:
 *   registrar({ nome, email, cpf, senha })                   -> Usuario + token
 *   entrar({ email, senha })                                 -> Usuario + token
 *   loginGoogle({ credencial })                              -> Usuario + token
 *   definirCpf({ cpf })                                      -> { cpfCadastrado: true }
 *   criarRelato({ fotos: File[], categoria, localizacao })   -> Relato   (o app envia de 3 a 5 fotos)
 *   listarTasks({ lat, lng })                                -> Relato[]
 *   listarResolvidos({ lat, lng })                           -> Relato[] (status 'resolvido')
 *   confirmarRelato({ relatoId, foto: File })                -> { relato: Relato, pontos: Pontos|null }
 *   obterPontos()                                            -> Pontos
 *   listarBlog()                                             -> Noticia[]
 *   obterRelatorioIA()                                       -> relatório de IA (ver docs/CONTRATO_API.md)
 *
 * Quem é o usuário vem sempre do token (Authorization: Bearer), nunca de um id enviado pelo app.
 */
export {};
