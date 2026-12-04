const api = require('../helpers/api');
const { userEmail } = require('../helpers/env');
const { expectResponseMatchesSchema } = require('../helpers/schema');
const { attach } = require('../helpers/report');
const dados = require('./data/usuarios.json');

describe('Usuários — POST /users', () => {
  it('201 — cadastro em conformidade com o schema User', async function () {
    const { name, emailPrefix, emailDomain, password } = dados.cadastroValido;
    const body = { name, email: `${emailPrefix}.${Date.now()}@${emailDomain}`, password };
    const res = await api().post('/users').send(body);
    attach(this, { method: 'POST', path: '/users', body }, res);
    expectResponseMatchesSchema(res, 'post', '/users', 201);
  });

  it('400 — dados inválidos em conformidade com o schema Error', async function () {
    const res = await api().post('/users').send(dados.cadastroInvalido);
    attach(this, { method: 'POST', path: '/users', body: dados.cadastroInvalido }, res);
    expectResponseMatchesSchema(res, 'post', '/users', 400);
  });

  it('409 — e-mail já cadastrado em conformidade com o schema Error', async function () {
    const res = await api().post('/users').send(dados.cadastroDuplicado);
    attach(this, { method: 'POST', path: '/users', body: dados.cadastroDuplicado }, res);
    expectResponseMatchesSchema(res, 'post', '/users', 409);
  });
});

describe('Usuários — POST /login', () => {
  it('200 — login em conformidade com o schema LoginResponse', async function () {
    // Credenciais vêm do .env; não são anexadas ao relatório.
    const { userPassword } = require('../helpers/env');
    const res = await api().post('/login').send({ email: userEmail, password: userPassword });
    attach(this, { method: 'POST', path: '/login', body: { email: userEmail, password: '<.env>' } }, { status: res.status, body: { ...res.body, token: '<omitido>' } });
    expectResponseMatchesSchema(res, 'post', '/login', 200);
  });

  it('400 — corpo vazio em conformidade com o schema Error', async function () {
    const res = await api().post('/login').send(dados.loginSemDados);
    attach(this, { method: 'POST', path: '/login', body: dados.loginSemDados }, res);
    expectResponseMatchesSchema(res, 'post', '/login', 400);
  });

  it('401 — senha incorreta em conformidade com o schema Error', async function () {
    const body = { email: userEmail, ...dados.loginSenhaErrada };
    const res = await api().post('/login').send(body);
    attach(this, { method: 'POST', path: '/login', body }, res);
    expectResponseMatchesSchema(res, 'post', '/login', 401);
  });
});
