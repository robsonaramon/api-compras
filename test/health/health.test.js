const api = require('../helpers/api');
const { expectResponseMatchesSchema } = require('../helpers/schema');
const { attach } = require('../helpers/report');
const dados = require('./data/health.json');

describe('Health — GET /health', () => {
  it('200 — resposta em conformidade com o schema Health', async function () {
    const res = await api().get(dados.path);
    attach(this, { method: 'GET', path: dados.path }, res);
    expectResponseMatchesSchema(res, 'get', '/health', 200);
  });

  // 503 só ocorre com a API/banco indisponível; não pode ser provocado por requisição.
  it.skip('503 — resposta em conformidade com o schema Health (requer API indisponível)');
});
