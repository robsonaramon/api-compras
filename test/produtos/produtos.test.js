const api = require('../helpers/api');
const { login, bearer } = require('../helpers/auth');
const { invalidToken } = require('../helpers/env');
const { expectResponseMatchesSchema } = require('../helpers/schema');
const { attach } = require('../helpers/report');
const dados = require('./data/produtos.json');

describe('Produtos', () => {
  let token;
  before(async () => { token = await login(); });

  describe('GET /products', () => {
    it('200 — lista em conformidade com o schema Product[]', async function () {
      const res = await api().get('/products').set(bearer(token));
      attach(this, { method: 'GET', path: '/products', auth: 'Bearer <token>' }, res);
      expectResponseMatchesSchema(res, 'get', '/products', 200);
    });

    it('401 — token inválido em conformidade com o schema Error', async function () {
      const res = await api().get('/products').set(bearer(invalidToken));
      attach(this, { method: 'GET', path: '/products', auth: 'Bearer <token inválido>' }, res);
      expectResponseMatchesSchema(res, 'get', '/products', 401);
    });
  });

  describe('GET /products/{id}', () => {
    const cenarios = [
      { status: 200, id: dados.idExistente, desc: 'produto existente — schema Product', valido: true },
      { status: 400, id: dados.idInvalido, desc: 'id não numérico — schema Error', valido: true },
      { status: 401, id: dados.idExistente, desc: 'token inválido — schema Error', valido: false },
      { status: 404, id: dados.idInexistente, desc: 'produto inexistente — schema Error', valido: true },
    ];
    cenarios.forEach(({ status, id, desc, valido }) => {
      it(`${status} — ${desc}`, async function () {
        const res = await api().get(`/products/${id}`).set(bearer(valido ? token : invalidToken));
        attach(this, { method: 'GET', path: `/products/${id}`, auth: valido ? 'Bearer <token>' : 'Bearer <token inválido>' }, res);
        expectResponseMatchesSchema(res, 'get', '/products/{id}', status);
      });
    });
  });
});
