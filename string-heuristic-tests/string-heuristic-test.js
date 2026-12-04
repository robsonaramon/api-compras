/**
 * Testes NEGATIVOS da API de Compras usando a heurística de strings de Elisabeth Hendrickson
 * (Test Heuristics Cheat Sheet). Cada entrada do tipo string de cada operação (verbo + endpoint)
 * recebe os valores da heurística. Requisições enviadas em HTTP "cru" (socket TCP) para que
 * bytes UTF-8, Tab e ^M (CR) cheguem ao servidor exatamente como foram montados.
 *
 * Uso: node string-heuristic-tests/string-heuristic-test.js
 * Saída: resultados.json, relatorio.md e relatorio.html nesta pasta.
 */
const net = require('net');
const fs = require('fs');
const path = require('path');

const HOST = 'localhost';
const PORT = 3000;
const OUT = __dirname;
const SEED_USER = { email: 'maria@compras.com', password: 'senha123' };

// ---------------------------------------------------------------- Heurística
const HEURISTICS = {
  H01: 'Long (255, 256, 257, 1000, 1024, 2000, 2048+)',
  H02: 'Accented Chars',
  H03: 'Asian Chars',
  H04: 'Common Delimiters and Special Characters',
  H05: 'Leave Blank',
  H06: 'Single Space',
  H07: 'Multiple Spaces',
  H08: 'Leading Spaces',
  H09: 'End-of-Line Characters (^M)',
  H10: 'SQL Injection',
  H11: 'With All Actions',
};
const LENGTHS = [255, 256, 257, 1000, 1024, 2000, 2048];
const ACCENTED = 'àáâãäåçèéêëìíîðñòôõö';
const ASIAN = '漢字';
const SPECIALS = [
  ['"', 'aspas duplas'], ["'", 'aspas simples'], ['`', 'crase'], ['|', 'pipe'], ['/', 'barra'],
  ['\\', 'barra invertida'], [',', 'vírgula'], [';', 'ponto e vírgula'], [':', 'dois-pontos'],
  ['&', 'e comercial'], ['<', 'menor que'], ['>', 'maior que'], ['^', 'circunflexo'],
  ['*', 'asterisco'], ['?', 'interrogação'], ['\t', 'Tab'],
];
const SQLS = ["'select * from customer", "' OR '1'='1' --"];

/**
 * Gera as variações da heurística para um tipo de campo.
 * f = { long(n), accent, asian, special(c), blank, space, multi, leading, eol(eolChars), sql(s) }
 * Cada função devolve o valor ou null (= não aplicável como cenário negativo).
 */
function variants(f) {
  const out = [];
  const push = (h, label, value, extra = {}) => out.push({ h, label, value, ...extra });
  LENGTHS.forEach((n) => push('H01', `${n} caracteres`, f.long(n), { len: n }));
  push('H02', 'caracteres acentuados', f.accent);
  push('H03', 'caracteres asiáticos (漢字)', f.asian);
  SPECIALS.forEach(([c, name]) => push('H04', `caractere especial: ${name} ( ${c === '\t' ? '\\t' : c} )`, f.special(c), { ch: c }));
  push('H05', 'vazio ("")', f.blank);
  push('H06', 'um espaço (" ")', f.space);
  push('H07', 'vários espaços', f.multi);
  push('H08', 'espaços à esquerda', f.leading);
  push('H09', 'termina com ^M (\\r)', f.eol('\r'));
  push('H09', 'termina com CRLF (\\r\\n)', f.eol('\r\n'));
  SQLS.forEach((s) => push('H10', `SQL injection: ${s}`, f.sql(s)));
  return out;
}

// ---------------------------------------------------------------- HTTP cru
function rawRequest({ method, urlPath, headers = {}, body }) {
  return new Promise((resolve) => {
    const bodyBuf = body === undefined ? null : Buffer.from(body, 'utf8');
    let head = `${method} ${urlPath} HTTP/1.1\r\nHost: ${HOST}:${PORT}\r\nConnection: close\r\n`;
    for (const [k, v] of Object.entries(headers)) head += `${k}: ${v}\r\n`;
    if (bodyBuf) head += `Content-Type: application/json\r\nContent-Length: ${bodyBuf.length}\r\n`;
    head += '\r\n';
    const started = Date.now();
    const chunks = [];
    const sock = net.connect(PORT, HOST, () => {
      sock.write(Buffer.from(head, 'utf8'));
      if (bodyBuf) sock.write(bodyBuf);
    });
    sock.setTimeout(10000, () => sock.destroy(new Error('timeout')));
    sock.on('data', (d) => chunks.push(d));
    const finish = (err) => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const ms = Date.now() - started;
      if (!raw) return resolve({ status: null, body: '', json: null, ms, error: err ? err.message : 'sem resposta' });
      const sep = raw.indexOf('\r\n\r\n');
      const statusLine = raw.slice(0, raw.indexOf('\r\n'));
      const status = Number(statusLine.split(' ')[1]) || null;
      const resBody = sep >= 0 ? raw.slice(sep + 4) : '';
      let json = null;
      try { json = JSON.parse(resBody); } catch { /* corpo não JSON */ }
      resolve({ status, body: resBody, json, ms, error: null });
    };
    sock.on('end', () => finish());
    sock.on('error', (e) => finish(e));
  });
}

// ---------------------------------------------------------------- Casos
let uidSeq = 0;
const uid = () => `${Date.now().toString(36)}${(uidSeq++).toString(36)}`;
const J = (o) => JSON.stringify(o);
const enc = (s) => encodeURIComponent(s);

// Caracteres especiais válidos na parte local de um e-mail (atext da RFC 5322): e-mail com eles é válido.
const EMAIL_ATEXT_OK = new Set(["'", '`', '|', '/', '&', '^', '*', '?']);
// Caracteres que podem fazer parte de um nome legítimo (O'Brien, "Silva, Maria", "A/B", "Ana & Bia", "Sr: X")
const NAME_LEGIT = new Set(["'", ',', '/', '&', ':']);

function buildCases(token) {
  const cases = [];
  const auth = { Authorization: `Bearer ${token}` };
  const add = (c) => cases.push({ id: `CT${String(cases.length + 1).padStart(3, '0')}`, ...c });

  const NA = (why) => ({ na: why });

  // ---------- POST /users : name
  variants({
    long: (n) => 'A'.repeat(n), accent: NA('Nome acentuado é válido (cenário positivo)'),
    asian: NA('Nome em caracteres asiáticos é válido (cenário positivo)'),
    special: (c) => (NAME_LEGIT.has(c) ? NA(`"${c}" pode fazer parte de um nome legítimo (cenário positivo)`) : `Maria${c}Silva`),
    blank: '', space: ' ', multi: '     ', leading: '   Maria Silva', eol: (e) => `Maria Silva${e}`, sql: (s) => s,
  }).forEach((v) => add({
    op: 'POST /users', field: 'name', ...v,
    req: v.value && v.value.na ? null : () => ({ method: 'POST', urlPath: '/users', body: J({ name: v.value, email: `ht${uid()}@teste.com`, password: 'senha123' }) }),
    expected: [400],
    onMismatch: ['H05', 'H06', 'H07'].includes(v.h) ? 'FALHOU' : 'ATENÇÃO',
    trimCheck: ['H08', 'H09'].includes(v.h) ? 'name' : null,
  }));

  // ---------- POST /users : email
  variants({
    long: (n) => { const u = `r${uid()}`; return `${u}${'a'.repeat(n - 10 - u.length)}@teste.com`; },
    accent: `${ACCENTED}@teste.com`, asian: `${ASIAN}@teste.com`,
    special: (c) => (EMAIL_ATEXT_OK.has(c) ? NA(`"${c}" é permitido na parte local do e-mail pela RFC 5322 (cenário positivo)`) : `us${c}er@teste.com`),
    blank: '', space: ' ', multi: '     ', leading: '   usuario@teste.com', eol: (e) => `usuario@teste.com${e}`, sql: (s) => s,
  }).forEach((v) => add({
    op: 'POST /users', field: 'email', ...v,
    req: v.value && v.value.na ? null : () => {
      // e-mail único para não cair no 409 por duplicidade
      const val = typeof v.value === 'string' && v.value.includes('@teste.com') && v.h !== 'H01'
        ? v.value.replace('@teste.com', `${uid()}@teste.com`) : v.value;
      return { method: 'POST', urlPath: '/users', body: J({ name: 'Teste Heurística', email: val, password: 'senha123' }) };
    },
    expected: [400], onMismatch: 'FALHOU',
  }));

  // ---------- POST /users : password
  variants({
    long: (n) => 'S'.repeat(n), accent: NA('Senha acentuada é válida (cenário positivo)'),
    asian: NA('Senha com caracteres asiáticos é válida (cenário positivo)'),
    special: () => NA('Caracteres especiais em senha são válidos (cenário positivo)'),
    blank: '', space: ' ', multi: '      ', leading: '   senha123', eol: (e) => `senha123${e}`,
    sql: () => NA('Senha é armazenada como hash; texto SQL em senha é uma senha válida (cenário positivo)'),
  }).forEach((v) => add({
    op: 'POST /users', field: 'password', ...v,
    req: v.value && v.value.na ? null : () => ({ method: 'POST', urlPath: '/users', body: J({ name: 'Teste Heurística', email: `ht${uid()}@teste.com`, password: v.value }) }),
    expected: [400],
    onMismatch: ['H05', 'H06'].includes(v.h) ? 'FALHOU' : 'ATENÇÃO',
  }));

  // ---------- POST /login : email
  variants({
    long: (n) => `${'z'.repeat(n - 14)}@naoexiste.com`, accent: `${ACCENTED}@compras.com`, asian: `${ASIAN}@compras.com`,
    special: (c) => `maria${c}@compras.com`, blank: '', space: ' ', multi: '     ',
    leading: `   ${SEED_USER.email}`, eol: (e) => `${SEED_USER.email}${e}`, sql: (s) => s,
  }).forEach((v) => add({
    op: 'POST /login', field: 'email', ...v,
    req: () => ({ method: 'POST', urlPath: '/login', body: J({ email: v.value, password: SEED_USER.password }) }),
    expected: [400, 401],
    // e-mail do usuário de seed com espaços/^M: aceitar indica normalização (trim), não proibida pelo Swagger
    onMismatch: ['H08', 'H09'].includes(v.h) ? 'ATENÇÃO' : 'FALHOU',
    acceptedReason: ['H08', 'H09'].includes(v.h) ? 'e-mail normalizado (trim) antes da busca; o cadastro rejeita o mesmo valor' : 'login realizado com credencial diferente da cadastrada',
  }));

  // ---------- POST /login : password
  variants({
    long: (n) => 'S'.repeat(n), accent: ACCENTED, asian: ASIAN, special: (c) => `senha${c}123`,
    blank: '', space: ' ', multi: '      ', leading: `   ${SEED_USER.password}`,
    eol: (e) => `${SEED_USER.password}${e}`, sql: (s) => s,
  }).forEach((v) => add({
    op: 'POST /login', field: 'password', ...v,
    req: () => ({ method: 'POST', urlPath: '/login', body: J({ email: SEED_USER.email, password: v.value }) }),
    expected: [400, 401], onMismatch: 'FALHOU',
  }));

  // ---------- Parâmetro de rota {id}
  const idField = {
    long: (n) => '1'.repeat(n), accent: ACCENTED, asian: ASIAN, special: (c) => `1${c}`,
    blank: '', space: ' ', multi: '     ', leading: '   1', eol: (e) => `1${e}`, sql: (s) => s,
  };
  for (const base of ['/products', '/purchases']) {
    variants(idField).forEach((v) => add({
      op: `GET ${base}/{id}`, field: 'id (path)', ...v,
      req: () => ({ method: 'GET', urlPath: `${base}/${enc(v.value)}`, headers: auth }),
      expected: [400],
      soft: v.h === 'H05' ? [200, 404] : [404],
      onMismatch: 'FALHOU',
    }));
  }

  // ---------- POST /purchases : paymentMethod, productId, quantity
  variants({
    long: (n) => `PIX${'X'.repeat(n - 3)}`, accent: ACCENTED, asian: ASIAN, special: (c) => `PIX${c}`,
    blank: '', space: ' ', multi: '     ', leading: '   PIX', eol: (e) => `PIX${e}`, sql: (s) => s,
  }).forEach((v) => add({
    op: 'POST /purchases', field: 'paymentMethod', ...v,
    req: () => ({ method: 'POST', urlPath: '/purchases', headers: auth, body: J({ items: [{ productId: 1, quantity: 1 }], paymentMethod: v.value }) }),
    expected: [400], onMismatch: 'FALHOU',
  }));
  const intAsString = {
    long: (n) => '1'.repeat(n), accent: ACCENTED, asian: ASIAN, special: (c) => `1${c}`,
    blank: '', space: ' ', multi: '     ', leading: '   1', eol: (e) => `1${e}`, sql: (s) => s,
  };
  for (const field of ['productId', 'quantity']) {
    variants(intAsString).forEach((v) => add({
      op: 'POST /purchases', field: `items[0].${field}`, ...v,
      req: () => {
        const item = { productId: 1, quantity: 1, [field]: v.value };
        return { method: 'POST', urlPath: '/purchases', headers: auth, body: J({ items: [item], paymentMethod: 'PIX' }) };
      },
      expected: [400], onMismatch: 'FALHOU',
    }));
  }

  // ---------- Header Authorization em todas as operações autenticadas (H11)
  const authOps = [
    ['GET /products', 'GET', '/products', undefined],
    ['GET /products/{id}', 'GET', '/products/1', undefined],
    ['POST /purchases', 'POST', '/purchases', J({ items: [{ productId: 1, quantity: 1 }], paymentMethod: 'PIX' })],
    ['GET /purchases', 'GET', '/purchases', undefined],
    ['GET /purchases/{id}', 'GET', '/purchases/1', undefined],
  ];
  for (const [op, method, urlPath, body] of authOps) {
    variants({
      long: (n) => 'a'.repeat(n), accent: ACCENTED, asian: ASIAN, special: (c) => `abc${c}def`,
      blank: '', space: ' ', multi: '     ', leading: `   ${token}`,
      eol: (e) => (e === '\r\n' ? NA('CRLF dentro de um header não é representável em HTTP/1.1: o CRLF encerra a linha do header e o servidor recebe apenas o token') : `${token}${e}`),
      sql: (s) => s,
    }).forEach((v) => add({
      op, field: 'Authorization (header)', ...v,
      req: v.value && v.value.na ? null : () => ({ method, urlPath, headers: { Authorization: `Bearer ${v.value}` }, body }),
      expected: v.h === 'H09' ? [400, 401] : [401], onMismatch: 'FALHOU',
    }));
  }

  // ---------- Consequência do Long no login: senha longa que difere só após o 72º caractere
  add({
    op: 'POST /login', field: 'password', h: 'H01', label: '1000 caracteres, diferente da cadastrada só após o 72º caractere', len: 1000,
    value: `${'L'.repeat(72)}${'X'.repeat(928)}`,
    setup: async (ctx) => {
      ctx.email = `long${uid()}@teste.com`;
      await rawRequest({ method: 'POST', urlPath: '/users', body: J({ name: 'Senha Longa', email: ctx.email, password: `${'L'.repeat(72)}${'Y'.repeat(928)}` }) });
    },
    reqCtx: (ctx) => ({ method: 'POST', urlPath: '/login', body: J({ email: ctx.email, password: `${'L'.repeat(72)}${'X'.repeat(928)}` }) }),
    expected: [401], onMismatch: 'FALHOU',
    note: 'Pré-condição: usuário cadastrado com senha de 1000 caracteres (72 × "L" + 928 × "Y").',
  });

  return cases;
}

// ---------------------------------------------------------------- Execução
const LEAK = /(\bat\s+\S+\s+\(|node_modules|SyntaxError|TypeError|ReferenceError|stack|sql|SELECT)/i;

function preview(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object' && v.na) return '';
  const s = JSON.stringify(v);
  return s.length > 70 ? `${s.slice(0, 60)}…" (len ${v.length})` : s;
}

async function main() {
  const health = await rawRequest({ method: 'GET', urlPath: '/health' });
  if (health.status !== 200) throw new Error(`API indisponível (status ${health.status})`);
  const login = await rawRequest({ method: 'POST', urlPath: '/login', body: J(SEED_USER) });
  const token = login.json && login.json.token;
  if (!token) throw new Error('Não foi possível obter token do usuário de seed');

  const cases = buildCases(token);
  const results = [];
  for (const c of cases) {
    const base = {
      id: c.id, operation: c.op, field: c.field, heuristic: c.h, heuristicName: HEURISTICS[c.h],
      variation: c.label, input: preview(c.value), expected: c.expected, note: c.note || '',
    };
    const isNA = c.value && typeof c.value === 'object' && c.value.na;
    if (isNA) { results.push({ ...base, verdict: 'N/A', status: null, reason: c.value.na }); continue; }

    const ctx = {};
    if (c.setup) await c.setup(ctx);
    const res = await rawRequest(c.reqCtx ? c.reqCtx(ctx) : c.req());

    let verdict; const reasons = [];
    if (res.status === null) { verdict = 'FALHOU'; reasons.push(`Sem resposta: ${res.error}`); }
    else if (res.status >= 500) { verdict = 'FALHOU'; reasons.push(`Erro de servidor ${res.status}`); }
    else if (c.expected.includes(res.status)) { verdict = 'PASSOU'; }
    else if (c.soft && c.soft.includes(res.status)) {
      verdict = 'ATENÇÃO';
      reasons.push(c.h === 'H05' && res.status === 200 ? 'Id vazio foi roteado para a listagem (outra operação)' : `Retornou ${res.status} em vez de 400 para id não inteiro`);
    } else if (res.status >= 200 && res.status < 300 && c.trimCheck && res.json && res.json[c.trimCheck] === String(c.value).trim()) {
      verdict = 'PASSOU'; reasons.push('Aceito com valor normalizado (trim)');
    } else {
      verdict = c.onMismatch;
      if (res.status >= 200 && res.status < 300) {
        reasons.push(`Valor aceito (${res.status})`);
        if (c.trimCheck && res.json) reasons.push(`armazenado sem normalizar: ${JSON.stringify(res.json[c.trimCheck])}`);
        if (c.op === 'POST /login') reasons.push(c.acceptedReason || 'login realizado com credencial diferente da cadastrada');
      } else reasons.push(`Status inesperado ${res.status}`);
    }
    if (res.body && LEAK.test(res.body) && !(res.status >= 200 && res.status < 300)) {
      verdict = 'FALHOU'; reasons.push('Resposta de erro expõe detalhes internos');
    }
    if (res.status >= 400 && res.status < 500 && !(res.json && res.json.error)) {
      reasons.push('Resposta de erro fora do padrão JSON { error }');
      if (verdict === 'PASSOU') verdict = 'ATENÇÃO';
    }
    results.push({
      ...base, verdict, status: res.status, ms: res.ms, reason: reasons.join('; '),
      response: (res.json ? JSON.stringify(res.json) : res.body).slice(0, 300),
    });
  }

  const meta = { api: `http://${HOST}:${PORT}`, spec: 'src/docs/swagger.json', executedAt: new Date().toISOString() };
  fs.writeFileSync(path.join(OUT, 'resultados.json'), JSON.stringify({ meta, results }, null, 2));
  fs.writeFileSync(path.join(OUT, 'relatorio.md'), renderMd(meta, results));
  fs.writeFileSync(path.join(OUT, 'relatorio.html'), renderHtml(meta, results));
  const count = (v) => results.filter((r) => r.verdict === v).length;
  console.log(`Total ${results.length} | PASSOU ${count('PASSOU')} | ATENÇÃO ${count('ATENÇÃO')} | FALHOU ${count('FALHOU')} | N/A ${count('N/A')}`);
}

// ---------------------------------------------------------------- Relatórios
const VERDICTS = ['PASSOU', 'ATENÇÃO', 'FALHOU', 'N/A'];
const OPS = ['POST /users', 'POST /login', 'GET /products', 'GET /products/{id}', 'POST /purchases', 'GET /purchases', 'GET /purchases/{id}'];

function summarize(results) {
  const by = (key) => {
    const m = new Map();
    results.forEach((r) => {
      const k = r[key];
      if (!m.has(k)) m.set(k, Object.fromEntries(VERDICTS.map((v) => [v, 0])));
      m.get(k)[r.verdict] += 1;
    });
    return m;
  };
  return { byOp: by('operation'), byH: by('heuristic'), total: Object.fromEntries(VERDICTS.map((v) => [v, results.filter((r) => r.verdict === v).length])) };
}

/** Agrupa achados (ATENÇÃO/FALHOU) por operação + campo + heurística. */
function findings(results) {
  const m = new Map();
  results.filter((r) => r.verdict === 'FALHOU' || r.verdict === 'ATENÇÃO').forEach((r) => {
    const k = `${r.operation}|${r.field}|${r.heuristic}|${r.verdict}`;
    if (!m.has(k)) m.set(k, { operation: r.operation, field: r.field, heuristic: r.heuristic, verdict: r.verdict, ids: [], variations: [], statuses: new Set(), reason: r.reason });
    const f = m.get(k); f.ids.push(r.id); f.variations.push(r.variation); f.statuses.add(r.status);
  });
  return [...m.values()].sort((a, b) => (a.verdict === b.verdict ? 0 : a.verdict === 'FALHOU' ? -1 : 1));
}

const mdEsc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function renderMd(meta, results) {
  const s = summarize(results);
  const total = results.length;
  let md = `# Relatório — Testes negativos com a heurística de strings (Elisabeth Hendrickson)\n\n`;
  md += `- **API:** ${meta.api}\n- **Especificação:** ${meta.spec} (OpenAPI 3.0.3)\n- **Executado em:** ${meta.executedAt}\n`;
  md += `- **Escopo:** apenas cenários negativos; cada entrada string de cada operação (verbo + endpoint) recebeu os valores da heurística.\n`;
  md += `- **Script:** string-heuristic-tests/string-heuristic-test.js (HTTP cru via socket, para enviar UTF-8, Tab e ^M sem alteração)\n\n`;
  md += `## Critérios de resultado\n\n| Resultado | Significado |\n|---|---|\n`;
  md += `| PASSOU | A API rejeitou a entrada com o status esperado (4xx) e erro no padrão \`{ error }\` |\n`;
  md += `| FALHOU | Erro 5xx, sem resposta, vazamento de detalhes internos, ou entrada aceita quando o Swagger a proíbe (tipo, formato, enum, minLength) |\n`;
  md += `| ATENÇÃO | Entrada aceita (ou status diferente) em ponto que o Swagger não restringe, mas que a heurística aponta como risco |\n`;
  md += `| N/A | A variação seria um cenário positivo para o campo (ex.: nome acentuado) — registrada, não executada |\n\n`;
  md += `## Resumo\n\n| Resultado | Qtde |\n|---|---|\n`;
  VERDICTS.forEach((v) => { md += `| ${v} | ${s.total[v]} |\n`; });
  md += `| **Total** | **${total}** |\n\n`;
  md += `### Por operação\n\n| Operação | PASSOU | ATENÇÃO | FALHOU | N/A |\n|---|---|---|---|---|\n`;
  OPS.forEach((op) => { const r = s.byOp.get(op); if (r) md += `| \`${op}\` | ${r.PASSOU} | ${r['ATENÇÃO']} | ${r.FALHOU} | ${r['N/A']} |\n`; });
  md += `| \`GET /health\` | — | — | — | não recebe entradas string |\n\n`;
  md += `### Por item da heurística\n\n| Item | PASSOU | ATENÇÃO | FALHOU | N/A |\n|---|---|---|---|---|\n`;
  Object.keys(HEURISTICS).filter((h) => s.byH.has(h)).forEach((h) => { const r = s.byH.get(h); md += `| ${h} — ${HEURISTICS[h]} | ${r.PASSOU} | ${r['ATENÇÃO']} | ${r.FALHOU} | ${r['N/A']} |\n`; });
  md += `| H11 — ${HEURISTICS.H11} | aplicada a todas as ${OPS.length} operações com entrada string (ver tabela por operação) | | | |\n\n`;
  md += `## Achados\n\n`;
  const fs_ = findings(results);
  if (!fs_.length) md += `Nenhum achado.\n\n`;
  else {
    md += `| Resultado | Operação | Campo | Item | Casos | Status | Observação |\n|---|---|---|---|---|---|---|\n`;
    fs_.forEach((f) => { md += `| ${f.verdict} | \`${f.operation}\` | ${mdEsc(f.field)} | ${f.heuristic} | ${f.ids.length} (${f.ids[0]}${f.ids.length > 1 ? `…${f.ids[f.ids.length - 1]}` : ''}) | ${[...f.statuses].join(', ')} | ${mdEsc(f.reason)} |\n`; });
    md += `\n`;
  }
  md += `## Todos os testes\n\n| ID | Operação | Campo | Item | Variação | Entrada | Esperado | Recebido | Resultado | Observação |\n|---|---|---|---|---|---|---|---|---|---|\n`;
  results.forEach((r) => {
    md += `| ${r.id} | \`${r.operation}\` | ${mdEsc(r.field)} | ${r.heuristic} | ${mdEsc(r.variation)} | ${r.input ? `\`${mdEsc(r.input).replace(/`/g, 'ˋ')}\`` : '—'} | ${r.expected.join(' / ')} | ${r.status ?? '—'} | ${r.verdict} | ${mdEsc([r.reason, r.note].filter(Boolean).join(' — '))} |\n`;
  });
  return md;
}

const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function renderHtml(meta, results) {
  const s = summarize(results);
  const total = results.length;
  const cls = { PASSOU: 'pass', 'ATENÇÃO': 'warn', FALHOU: 'fail', 'N/A': 'na' };
  const pct = (n) => (total ? (n / total) * 100 : 0);
  const bar = VERDICTS.map((v) => `<span class="seg ${cls[v]}" style="width:${pct(s.total[v])}%" title="${v}: ${s.total[v]}"></span>`).join('');
  const miniRow = (label, r) => {
    const t = VERDICTS.reduce((a, v) => a + r[v], 0);
    return `<tr><td>${label}</td>${VERDICTS.map((v) => `<td class="num">${r[v] || '<span class="zero">0</span>'}</td>`).join('')}<td><div class="mini">${VERDICTS.map((v) => `<span class="seg ${cls[v]}" style="width:${(r[v] / t) * 100}%"></span>`).join('')}</div></td></tr>`;
  };
  const opRows = OPS.filter((op) => s.byOp.has(op)).map((op) => miniRow(`<code>${h(op)}</code>`, s.byOp.get(op))).join('');
  const hRows = Object.keys(HEURISTICS).filter((k) => s.byH.has(k)).map((k) => miniRow(`<b>${k}</b> ${h(HEURISTICS[k])}`, s.byH.get(k))).join('');
  const fnd = findings(results).map((f) => `<div class="finding ${cls[f.verdict]}">
      <div class="fhead"><span class="badge ${cls[f.verdict]}">${f.verdict}</span><code>${h(f.operation)}</code> · <b>${h(f.field)}</b> · ${f.heuristic} ${h(HEURISTICS[f.heuristic])}</div>
      <div class="fbody">${h(f.reason)} — status recebido: <b>${[...f.statuses].join(', ')}</b></div>
      <div class="fids">${f.ids.length} caso(s): ${f.ids.map((id, i) => `<a href="#${id}" title="${h(f.variations[i])}">${id}</a>`).join(' ')}</div></div>`).join('');
  const rows = results.map((r) => `<tr id="${r.id}" data-v="${r.verdict}" data-op="${h(r.operation)}" data-h="${r.heuristic}">
      <td class="mono">${r.id}</td><td><code>${h(r.operation)}</code></td><td>${h(r.field)}</td>
      <td><span class="hb" title="${h(r.heuristicName)}">${r.heuristic}</span></td><td>${h(r.variation)}</td>
      <td class="mono inp">${r.input ? h(r.input) : '—'}</td><td class="num">${r.expected.join(' / ')}</td>
      <td class="num">${r.status ?? '—'}</td><td><span class="badge ${cls[r.verdict]}">${r.verdict}</span></td>
      <td class="obs">${h([r.reason, r.note].filter(Boolean).join(' — '))}${r.response ? `<details><summary>resposta</summary><pre>${h(r.response)}</pre></details>` : ''}</td></tr>`).join('');
  const opOpts = OPS.filter((op) => s.byOp.has(op)).map((op) => `<option>${h(op)}</option>`).join('');
  const hOpts = Object.keys(HEURISTICS).filter((k) => s.byH.has(k)).map((k) => `<option value="${k}">${k} — ${h(HEURISTICS[k])}</option>`).join('');

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Heurística de Strings</title>
<style>
:root{--bg:#f6f7f9;--card:#fff;--text:#1d2330;--muted:#5d6676;--line:#e3e6eb;--pass:#1f8a4c;--pass-bg:#e5f5eb;--warn:#a86400;--warn-bg:#fff2d9;--fail:#c62828;--fail-bg:#fde7e7;--na:#6b7280;--na-bg:#eef0f3;--accent:#3355cc}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#12151b;--card:#1b1f27;--text:#e6e9ef;--muted:#9aa3b2;--line:#2c323d;--pass:#4cc27f;--pass-bg:#173324;--warn:#f0b04a;--warn-bg:#3a2c12;--fail:#ff6b6b;--fail-bg:#3d1b1b;--na:#9aa3b2;--na-bg:#252a33;--accent:#8aa2ff}}
:root[data-theme="dark"]{--bg:#12151b;--card:#1b1f27;--text:#e6e9ef;--muted:#9aa3b2;--line:#2c323d;--pass:#4cc27f;--pass-bg:#173324;--warn:#f0b04a;--warn-bg:#3a2c12;--fail:#ff6b6b;--fail-bg:#3d1b1b;--na:#9aa3b2;--na-bg:#252a33;--accent:#8aa2ff}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:1280px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:24px;margin:0 0 4px}h2{font-size:18px;margin:32px 0 12px}.sub{color:var(--muted);margin:0 0 20px}
.meta{display:flex;flex-wrap:wrap;gap:8px 20px;color:var(--muted);font-size:13px;margin-bottom:20px}.meta b{color:var(--text)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.card .n{font-size:28px;font-weight:700;font-variant-numeric:tabular-nums}.card .l{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.04em}
.card.pass .n{color:var(--pass)}.card.warn .n{color:var(--warn)}.card.fail .n{color:var(--fail)}.card.na .n{color:var(--na)}
.bar{display:flex;height:10px;border-radius:6px;overflow:hidden;margin:14px 0 4px;background:var(--line)}
.mini{display:flex;height:8px;width:140px;border-radius:4px;overflow:hidden;background:var(--line)}
.seg.pass{background:var(--pass)}.seg.warn{background:var(--warn)}.seg.fail{background:var(--fail)}.seg.na{background:var(--na)}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}.grid2>div{min-width:0}.finding code{word-break:break-all}@media(max-width:900px){.grid2{grid-template-columns:1fr}}
.tbl{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden}
.tbl th,.tbl td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
.tbl th{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.03em;background:var(--bg)}
.num{text-align:right;font-variant-numeric:tabular-nums}.zero{color:var(--muted);opacity:.5}
code,.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px}
.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:600;white-space:nowrap}
.badge.pass{background:var(--pass-bg);color:var(--pass)}.badge.warn{background:var(--warn-bg);color:var(--warn)}.badge.fail{background:var(--fail-bg);color:var(--fail)}.badge.na{background:var(--na-bg);color:var(--na)}
.hb{font-family:ui-monospace,monospace;font-size:12px;border:1px solid var(--line);border-radius:4px;padding:0 5px}
.legend{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 16px}.legend div{margin:4px 0}
.finding{background:var(--card);border:1px solid var(--line);border-left:4px solid;border-radius:8px;padding:10px 14px;margin-bottom:10px}
.finding.fail{border-left-color:var(--fail)}.finding.warn{border-left-color:var(--warn)}
.fhead{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.fbody{margin:6px 0 4px}.fids{font-size:12px;color:var(--muted)}.fids a{color:var(--accent);margin-right:4px}
.filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;position:sticky;top:0;background:var(--bg);padding:8px 0;z-index:2}
.filters select,.filters input{background:var(--card);color:var(--text);border:1px solid var(--line);border-radius:6px;padding:6px 8px;font:inherit;max-width:100%}
.filters input{flex:1;min-width:180px}.count{color:var(--muted);align-self:center;font-size:13px}
.scroll{overflow-x:auto;border-radius:10px}
#all{min-width:1100px}.inp{max-width:220px;word-break:break-all}.obs{max-width:320px;font-size:13px}
details summary{cursor:pointer;color:var(--accent);font-size:12px}pre{white-space:pre-wrap;word-break:break-all;font-size:11.5px;margin:4px 0 0;color:var(--muted)}
tr:target{outline:2px solid var(--accent)}
</style></head><body><div class="wrap">
<h1>Testes negativos — heurística de strings</h1>
<p class="sub">API de Compras · heurística de strings de Elisabeth Hendrickson aplicada a todas as entradas string de cada operação (verbo + endpoint).</p>
<div class="meta"><span>API <b>${h(meta.api)}</b></span><span>Especificação <b>${h(meta.spec)}</b></span><span>Executado em <b>${h(meta.executedAt)}</b></span></div>
<div class="cards">
<div class="card"><div class="l">Total</div><div class="n">${total}</div></div>
${VERDICTS.map((v) => `<div class="card ${cls[v]}"><div class="l">${v}</div><div class="n">${s.total[v]}</div></div>`).join('')}
</div>
<div class="bar">${bar}</div>
<h2>Critérios</h2>
<div class="legend">
<div><span class="badge pass">PASSOU</span> a API rejeitou a entrada com o status esperado (4xx) e erro no padrão <code>{ error }</code>.</div>
<div><span class="badge fail">FALHOU</span> 5xx, sem resposta, vazamento de detalhes internos, ou entrada aceita quando o Swagger a proíbe (tipo, formato, enum, minLength).</div>
<div><span class="badge warn">ATENÇÃO</span> entrada aceita (ou status diferente) onde o Swagger não restringe, mas a heurística aponta risco.</div>
<div><span class="badge na">N/A</span> a variação seria cenário positivo para o campo (ex.: nome acentuado): registrada, não executada.</div>
</div>
<h2>Achados</h2>
${fnd || '<p>Nenhum achado.</p>'}
<div class="grid2">
<div><h2>Por operação</h2><div class="scroll"><table class="tbl"><thead><tr><th>Operação</th>${VERDICTS.map((v) => `<th class="num">${v}</th>`).join('')}<th></th></tr></thead><tbody>${opRows}
<tr><td><code>GET /health</code></td><td colspan="5" style="color:var(--muted)">não recebe entradas string</td></tr></tbody></table></div></div>
<div><h2>Por item da heurística</h2><div class="scroll"><table class="tbl"><thead><tr><th>Item</th>${VERDICTS.map((v) => `<th class="num">${v}</th>`).join('')}<th></th></tr></thead><tbody>${hRows}
<tr><td><b>H11</b> ${h(HEURISTICS.H11)}</td><td colspan="5" style="color:var(--muted)">aplicado às ${s.byOp.size} operações com entrada string</td></tr></tbody></table></div></div>
</div>
<h2>Todos os testes</h2>
<div class="filters">
<select id="fv"><option value="">Todos os resultados</option>${VERDICTS.map((v) => `<option>${v}</option>`).join('')}</select>
<select id="fo"><option value="">Todas as operações</option>${opOpts}</select>
<select id="fh"><option value="">Todos os itens</option>${hOpts}</select>
<input id="fq" type="search" placeholder="Buscar campo, variação, observação…"><span class="count" id="cnt"></span>
</div>
<div class="scroll"><table class="tbl" id="all"><thead><tr><th>ID</th><th>Operação</th><th>Campo</th><th>Item</th><th>Variação</th><th>Entrada</th><th class="num">Esperado</th><th class="num">Recebido</th><th>Resultado</th><th>Observação</th></tr></thead>
<tbody>${rows}</tbody></table></div>
</div>
<script>
(function(){var fv=document.getElementById('fv'),fo=document.getElementById('fo'),fh=document.getElementById('fh'),fq=document.getElementById('fq'),cnt=document.getElementById('cnt');
var rows=[].slice.call(document.querySelectorAll('#all tbody tr'));
function run(){var v=fv.value,o=fo.value,hh=fh.value,q=fq.value.toLowerCase(),n=0;rows.forEach(function(r){var ok=(!v||r.dataset.v===v)&&(!o||r.dataset.op===o)&&(!hh||r.dataset.h===hh)&&(!q||r.textContent.toLowerCase().indexOf(q)>=0);r.style.display=ok?'':'none';if(ok)n++;});cnt.textContent=n+' de '+rows.length+' testes';}
[fv,fo,fh].forEach(function(e){e.addEventListener('change',run)});fq.addEventListener('input',run);run();})();
</script>
</body></html>`;
}

main().catch((e) => { console.error(e); process.exit(1); });
