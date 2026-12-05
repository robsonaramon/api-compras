// Monta os cenários de carga: um cenário por operação, executados em sequência
// para que o p95 de cada operação seja medido isoladamente (sem uma operação
// pesada contaminar a latência das demais).
import { sleep } from 'k6';
import { VUS, RAMP_UP, HOLD, THINK_TIME, P95_MS } from './config.js';

const GRACEFUL_STOP_S = 10;
const segundos = (d) => Number(String(d).replace(/s$/, ''));

/**
 * @param {Array<{exec: string, operacao: string, hold?: string}>} operacoes
 * @returns opções do k6 com scenarios e thresholds por operação
 */
export function montarOpcoes(operacoes) {
  const scenarios = {};
  const thresholds = { checks: ['rate==1'] };
  let inicio = 0;

  operacoes.forEach(({ exec, operacao, hold = HOLD }) => {
    scenarios[exec] = {
      executor: 'ramping-vus',
      exec,
      startTime: `${inicio}s`,
      startVUs: 0,
      stages: [
        { duration: RAMP_UP, target: VUS }, // ramp up: 0 → 50 usuários em 5s
        { duration: hold, target: VUS }, // carga sustentada com 50 usuários
      ],
      gracefulStop: `${GRACEFUL_STOP_S}s`,
    };
    // Threshold do cliente: p95 < 200ms, avaliado para cada operação (${operacao})
    thresholds[`http_req_duration{scenario:${exec}}`] = [`p(95)<${P95_MS}`];
    inicio += segundos(RAMP_UP) + segundos(hold) + GRACEFUL_STOP_S;
  });

  return {
    scenarios,
    thresholds,
    summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  };
}

/** Tempo de pensamento do usuário virtual entre iterações. */
export const pausa = () => sleep(THINK_TIME);
