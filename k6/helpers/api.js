// Chamadas reutilizáveis às operações da API (fluxo principal = respostas 2XX).
// Cada função faz a requisição, nomeia a operação (tag `name`, exibida no dashboard)
// e verifica o status code de sucesso.
import http from 'k6/http';
import { check, fail } from 'k6';
import { BASE_URL, USER_EMAIL, USER_PASSWORD } from './config.js';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** Header Authorization no formato Bearer. */
export const auth = (token) => ({ ...JSON_HEADERS, Authorization: `Bearer ${token}` });

function requisitar(method, path, { body, token, operacao, statusEsperado }) {
  const res = http.request(method, `${BASE_URL}${path}`, body === undefined ? null : JSON.stringify(body), {
    headers: token ? auth(token) : JSON_HEADERS,
    tags: { name: operacao },
  });
  check(res, { [`${operacao} → ${statusEsperado}`]: (r) => r.status === statusEsperado });
  return res;
}

/** POST /login com as credenciais do .env; devolve o token (usado no setup). */
export function obterToken(email = USER_EMAIL, password = USER_PASSWORD) {
  const res = http.post(`${BASE_URL}/login`, JSON.stringify({ email, password }), {
    headers: JSON_HEADERS,
    tags: { name: 'setup: POST /login' },
  });
  if (res.status !== 200) fail(`Login do setup falhou (${res.status}): ${res.body}`);
  return res.json('token');
}

export const health = () =>
  requisitar('GET', '/health', { operacao: 'GET /health', statusEsperado: 200 });

export const cadastrarUsuario = (usuario) =>
  requisitar('POST', '/users', { body: usuario, operacao: 'POST /users', statusEsperado: 201 });

export const login = (email = USER_EMAIL, password = USER_PASSWORD) =>
  requisitar('POST', '/login', { body: { email, password }, operacao: 'POST /login', statusEsperado: 200 });

export const listarProdutos = (token) =>
  requisitar('GET', '/products', { token, operacao: 'GET /products', statusEsperado: 200 });

export const buscarProduto = (token, id) =>
  requisitar('GET', `/products/${id}`, { token, operacao: 'GET /products/{id}', statusEsperado: 200 });

export const comprar = (token, compra) =>
  requisitar('POST', '/purchases', { body: compra, token, operacao: 'POST /purchases', statusEsperado: 201 });

export const listarCompras = (token) =>
  requisitar('GET', '/purchases', { token, operacao: 'GET /purchases', statusEsperado: 200 });

export const buscarCompra = (token, id) =>
  requisitar('GET', `/purchases/${id}`, { token, operacao: 'GET /purchases/{id}', statusEsperado: 200 });
