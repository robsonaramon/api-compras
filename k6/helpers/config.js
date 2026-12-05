// Configuração dos testes de performance.
// Lê o .env da raiz do projeto (o mesmo usado pelos testes Mocha); variáveis passadas
// com `k6 run -e NOME=valor` têm prioridade.
function lerDotEnv() {
  try {
    return open('../../.env')
      .split(/\r?\n/)
      .filter((l) => l.trim() && !l.trim().startsWith('#') && l.includes('='))
      .reduce((env, l) => {
        const i = l.indexOf('=');
        env[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^["']|["']$/g, '');
        return env;
      }, {});
  } catch (e) {
    return {};
  }
}

const dotEnv = lerDotEnv();
const env = (nome, padrao) => __ENV[nome] || dotEnv[nome] || padrao;

export const BASE_URL = env('BASE_URL', 'http://localhost:3000').replace(/\/$/, '');
export const USER_EMAIL = env('USER_EMAIL');
export const USER_PASSWORD = env('USER_PASSWORD');

if (!USER_EMAIL || !USER_PASSWORD) {
  throw new Error('USER_EMAIL e USER_PASSWORD são obrigatórios (.env ou -e)');
}

// Parâmetros de carga pedidos pelo cliente
export const VUS = Number(env('PERF_VUS', 50));
export const RAMP_UP = env('PERF_RAMP_UP', '5s');
export const HOLD = env('PERF_HOLD', '15s');
export const THINK_TIME = Number(env('PERF_THINK_TIME', 1));
export const P95_MS = Number(env('PERF_P95_MS', 200));
