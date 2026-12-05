// Teste de performance do fluxo principal (respostas 2XX) de cada operação da API.
//
// Carga (pedido do cliente): 50 usuários virtuais simultâneos, ramp up de 5s.
// Threshold: p95 < 200ms para cada operação.
//
// Cada operação roda em um cenário próprio, um após o outro, para medir o p95 isolado.
//   k6 run k6/fluxo-principal.js
import exec from 'k6/execution';
import { Counter } from 'k6/metrics';
import * as api from './helpers/api.js';
import { montarOpcoes, pausa } from './helpers/carga.js';

// Massa de dados reaproveitada dos testes funcionais (Mocha)
const produtos = JSON.parse(open('../test/produtos/data/produtos.json'));
const compras = JSON.parse(open('../test/compras/data/compras.json'));
const usuarios = JSON.parse(open('../test/usuarios/data/usuarios.json'));

const comprasNaoRealizadas = new Counter('compras_nao_realizadas_sem_estoque');

export const options = montarOpcoes([
  { exec: 'get_health', operacao: 'GET /health' },
  { exec: 'post_users', operacao: 'POST /users' },
  { exec: 'post_login', operacao: 'POST /login' },
  { exec: 'get_products', operacao: 'GET /products' },
  { exec: 'get_products_id', operacao: 'GET /products/{id}' },
  { exec: 'get_purchases', operacao: 'GET /purchases' },
  { exec: 'get_purchases_id', operacao: 'GET /purchases/{id}' },
  // A API não tem reposição de estoque: cada compra consome 1 unidade definitivamente.
  // Sustentação menor (5s) para que ramp up + carga caibam no estoque do seed (~500 unidades).
  { exec: 'post_purchases', operacao: 'POST /purchases', hold: '5s' },
]);

export function setup() {
  const token = api.obterToken();
  // Estoque disponível vira uma lista de unidades (1 por compra), para que nenhuma
  // compra do teste esbarre em 422 por falta de estoque.
  const unidades = [];
  api.listarProdutos(token).json().forEach((p) => {
    for (let i = 0; i < p.stock; i++) unidades.push(p.id);
  });
  return { token, unidades };
}

export function get_health() {
  api.health();
  pausa();
}

export function post_users() {
  const { name, emailPrefix, emailDomain, password } = usuarios.cadastroValido;
  api.cadastrarUsuario({ name, email: `${emailPrefix}.perf.${__VU}.${__ITER}.${Date.now()}@${emailDomain}`, password });
  pausa();
}

export function post_login() {
  api.login();
  pausa();
}

export function get_products({ token }) {
  api.listarProdutos(token);
  pausa();
}

export function get_products_id({ token }) {
  api.buscarProduto(token, produtos.idExistente);
  pausa();
}

export function get_purchases({ token }) {
  api.listarCompras(token);
  pausa();
}

export function get_purchases_id({ token }) {
  api.buscarCompra(token, compras.idCompraExistente);
  pausa();
}

export function post_purchases({ token, unidades }) {
  const n = exec.scenario.iterationInTest;
  if (n < unidades.length) {
    api.comprar(token, { items: [{ productId: unidades[n], quantity: 1 }], paymentMethod: compras.compraValida.paymentMethod });
  } else {
    comprasNaoRealizadas.add(1); // estoque da API acabou durante o teste
  }
  pausa();
}
