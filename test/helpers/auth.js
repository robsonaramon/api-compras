const api = require('./api');
const { userEmail, userPassword } = require('./env');

/** Faz login e devolve o token JWT. Usa as credenciais do .env por padrão. */
async function login(email = userEmail, password = userPassword) {
  const res = await api().post('/login').send({ email, password });
  if (res.status !== 200 || !res.body.token) {
    throw new Error(`Login falhou (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.token;
}

/** Header Authorization no formato Bearer. */
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { login, bearer };
