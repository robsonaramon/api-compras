const api = require('../helpers/api');
const { login, bearer } = require('../helpers/auth');
const { invalidToken } = require('../helpers/env');
const { expectResponseMatchesSchema } = require('../helpers/schema');
const { attach } = require('../helpers/report');
const dados = require('./data/compras.json');

describe('Compras', () => {
  let token;
  before(async () => { token = await login(); });

  describe('POST /purchases', () => {
    const cenarios = [
      { status: 201, body: dados.compraValida, desc: 'compra realizada — schema Purchase', valido: true },
      { status: 400, body: dados.compraInvalida, desc: 'pedido inválido — schema Error', valido: true },
      { status: 401, body: dados.compraValida, desc: 'token inválido — schema Error', valido: false },
      { status: 404, body: dados.compraProdutoInexistente, desc: 'produto inexistente — schema Error', valido: true },
      { status: 422, body: dados.compraSemEstoque, desc: 'estoque insuficiente — schema Error', valido: true },
    ];
    cenarios.forEach(({ status, body, desc, valido }) => {
      it(`${status} — ${desc}`, async function () {
        const res = await api().post('/purchases').set(bearer(valido ? token : invalidToken)).send(body);
        attach(this, { method: 'POST', path: '/purchases', auth: valido ? 'Bearer <token>' : 'Bearer <token inválido>', body }, res);
        expectResponseMatchesSchema(res, 'post', '/purchases', status);
      });
    });
  });

  describe('GET /purchases', () => {
    it('200 — lista em conformidade com o schema Purchase[]', async function () {
      const res = await api().get('/purchases').set(bearer(token));
      attach(this, { method: 'GET', path: '/purchases', auth: 'Bearer <token>' }, res);
      expectResponseMatchesSchema(res, 'get', '/purchases', 200);
    });

    it('401 — token inválido em conformidade com o schema Error', async function () {
      const res = await api().get('/purchases').set(bearer(invalidToken));
      attach(this, { method: 'GET', path: '/purchases', auth: 'Bearer <token inválido>' }, res);
      expectResponseMatchesSchema(res, 'get', '/purchases', 401);
    });
  });

  describe('GET /purchases/{id}', () => {
    const cenarios = [
      { status: 200, id: dados.idCompraExistente, desc: 'compra do usuário — schema Purchase', valido: true },
      { status: 400, id: dados.idInvalido, desc: 'id não numérico — schema Error', valido: true },
      { status: 401, id: dados.idCompraExistente, desc: 'token inválido — schema Error', valido: false },
      { status: 404, id: dados.idInexistente, desc: 'compra inexistente — schema Error', valido: true },
    ];
    cenarios.forEach(({ status, id, desc, valido }) => {
      it(`${status} — ${desc}`, async function () {
        const res = await api().get(`/purchases/${id}`).set(bearer(valido ? token : invalidToken));
        attach(this, { method: 'GET', path: `/purchases/${id}`, auth: valido ? 'Bearer <token>' : 'Bearer <token inválido>' }, res);
        expectResponseMatchesSchema(res, 'get', '/purchases/{id}', status);
      });
    });
  });
});
