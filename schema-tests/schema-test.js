/**
 * Verificação de conformidade das respostas da API de Compras com os JSON Schemas do Swagger.
 * Uso: node schema-tests/schema-test.js   (API em http://localhost:3000)
 * Saída: schema-tests/relatorio.md e schema-tests/resultados.json
 */
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:3000';
const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'docs', 'swagger.json'), 'utf8'));

// ---------- Resolução de $ref ----------
function resolveRef(ref) {
  return ref.replace(/^#\//, '').split('/').reduce((o, k) => o[k], spec);
}
function deref(node) {
  if (Array.isArray(node)) return node.map(deref);
  if (node && typeof node === 'object') {
    if (node.$ref) return deref(resolveRef(node.$ref));
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = deref(v);
    return out;
  }
  return node;
}
function expectedSchema(p, method, status) {
  const op = spec.paths[p][method];
  let resp = op.responses[String(status)];
  if (!resp) return null;
  resp = deref(resp);
  return resp.content['application/json'].schema;
}

// ---------- Validador (subconjunto OpenAPI 3.0 usado no swagger) ----------
const FORMATS = {
  'date-time': (v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(v) && !isNaN(Date.parse(v)),
  uuid: (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v),
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
};
function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}
/** Retorna { errors, warnings }. errors = violações do schema; warnings = divergências de contrato (campos não documentados / documentados ausentes). */
function validate(schema, data, at = '$', res = { errors: [], warnings: [], infos: [] }) {
  if (!schema) return res;
  if (schema.type) {
    const t = typeOf(data);
    const ok = schema.type === t || (schema.type === 'number' && t === 'integer');
    if (!ok) {
      if (!(data === null && schema.nullable)) res.errors.push(`${at}: tipo esperado "${schema.type}", recebido "${t}" (${JSON.stringify(data)})`);
      return res;
    }
  }
  if (schema.enum && !schema.enum.includes(data)) res.errors.push(`${at}: valor ${JSON.stringify(data)} fora do enum [${schema.enum.join(', ')}]`);
  if (schema.format && typeof data === 'string' && FORMATS[schema.format] && !FORMATS[schema.format](data)) {
    res.errors.push(`${at}: valor ${JSON.stringify(data)} não atende ao format "${schema.format}"`);
  }
  if (schema.type === 'object' || schema.properties) {
    if (typeOf(data) !== 'object') return res;
    for (const r of schema.required || []) if (!(r in data)) res.errors.push(`${at}: propriedade obrigatória "${r}" ausente`);
    const props = schema.properties || {};
    for (const [k, sub] of Object.entries(props)) {
      if (k in data) validate(sub, data[k], `${at}.${k}`, res);
      else if (!(schema.required || []).includes(k)) res.infos.push(`${at}.${k}: propriedade documentada (opcional, sem \`required\`) não veio na resposta`);
    }
    for (const k of Object.keys(data)) {
      if (!(k in props)) {
        if (schema.additionalProperties === false) res.errors.push(`${at}.${k}: propriedade não permitida`);
        else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') validate(schema.additionalProperties, data[k], `${at}.${k}`, res);
        else res.warnings.push(`${at}.${k}: propriedade não documentada no schema (valor: ${JSON.stringify(data[k])})`);
      }
    }
  }
  if (schema.type === 'array' && Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) res.errors.push(`${at}: mínimo de ${schema.minItems} itens`);
    data.forEach((item, i) => validate(schema.items, item, `${at}[${i}]`, res));
  }
  return res;
}

// ---------- HTTP ----------
async function call(method, url, { body, token, rawBody } = {}) {
  const headers = {};
  if (body !== undefined || rawBody !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(BASE + url, { method, headers, body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const text = await r.text();
  let json;
  try { json = JSON.parse(text); } catch { json = undefined; }
  return { status: r.status, contentType: r.headers.get('content-type'), text, json };
}

// ---------- Casos de teste ----------
const results = [];
async function run(id, specPath, method, expectedStatus, reqDesc, exec) {
  const schema = expectedSchema(specPath, method, expectedStatus);
  const req = reqDesc;
  const resp = await exec();
  const problems = [];
  let warnings = [];
  let infos = [];
  if (resp.status !== expectedStatus) problems.push(`Status recebido ${resp.status}, esperado ${expectedStatus} (schema não aplicável ao status recebido)`);
  if (!/application\/json/.test(resp.contentType || '')) problems.push(`Content-Type "${resp.contentType}" não é application/json`);
  if (resp.json === undefined) problems.push('Corpo da resposta não é um JSON válido');
  else if (resp.status === expectedStatus) {
    const v = validate(schema, resp.json);
    problems.push(...v.errors);
    warnings = v.warnings;
    infos = v.infos;
  }
  const verdict = problems.length ? 'FALHOU' : warnings.length ? 'PASSOU COM RESSALVAS' : 'PASSOU';
  results.push({ id, operation: `${method.toUpperCase()} ${specPath}`, expectedStatus, request: req, schema, response: { status: resp.status, body: resp.json ?? resp.text }, errors: problems, warnings, infos, verdict });
  console.log(`${id.padEnd(6)} ${method.toUpperCase().padEnd(5)} ${specPath.padEnd(16)} ${expectedStatus}  -> ${resp.status}  ${verdict}`);
  return resp;
}
const R = (method, url, opts = {}) => ({
  method: method.toUpperCase(),
  url: BASE + url,
  headers: {
    ...(opts.body !== undefined || opts.rawBody !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(opts.token ? { Authorization: `Bearer ${opts.tokenLabel || '<token válido>'}` } : {}),
  },
  ...(opts.rawBody !== undefined ? { body: opts.rawBody } : opts.body !== undefined ? { body: opts.body } : {}),
});
const T = (method, url, opts = {}) => [R(method, url, opts), () => call(method.toUpperCase(), url, opts)];

(async () => {
  // Token para rotas autenticadas (usuário Maria, do seed)
  const login = await call('POST', '/login', { body: { email: 'maria@compras.com', password: 'senha123' } });
  const token = login.json && login.json.token;
  if (!token) throw new Error('Não foi possível obter token: ' + login.text);
  const bad = 'token-invalido';
  const A = { token };
  const X = { token: bad, tokenLabel: bad };
  const uniqueEmail = `schema.${Date.now()}@compras.com`;

  // /health
  await run('CT01', '/health', 'get', 200, ...T('get', '/health'));
  results.push({ id: 'CT02', operation: 'GET /health', expectedStatus: 503, request: null, schema: expectedSchema('/health', 'get', 503), response: null,
    errors: [], warnings: [], infos: ['Não executado: o status 503 só ocorre com a API/banco indisponível, condição que não pode ser provocada via requisição sem derrubar o ambiente.'], verdict: 'NÃO EXECUTADO' });
  console.log('CT02   GET   /health          503  -> não executado');

  // POST /users
  await run('CT03', '/users', 'post', 201, ...T('post', '/users', { body: { name: 'Usuário Schema', email: uniqueEmail, password: 'senha123' } }));
  await run('CT04', '/users', 'post', 400, ...T('post', '/users', { body: { name: 'U', email: 'email-invalido', password: '123' } }));
  await run('CT05', '/users', 'post', 409, ...T('post', '/users', { body: { name: 'Maria Silva', email: 'maria@compras.com', password: 'senha123' } }));

  // POST /login
  await run('CT06', '/login', 'post', 200, ...T('post', '/login', { body: { email: 'maria@compras.com', password: 'senha123' } }));
  await run('CT07', '/login', 'post', 400, ...T('post', '/login', { body: {} }));
  await run('CT08', '/login', 'post', 401, ...T('post', '/login', { body: { email: 'maria@compras.com', password: 'senhaErrada' } }));

  // GET /products
  await run('CT09', '/products', 'get', 200, ...T('get', '/products', A));
  await run('CT10', '/products', 'get', 401, ...T('get', '/products', X));

  // GET /products/{id}
  await run('CT11', '/products/{id}', 'get', 200, ...T('get', '/products/1', A));
  await run('CT12', '/products/{id}', 'get', 400, ...T('get', '/products/abc', A));
  await run('CT13', '/products/{id}', 'get', 401, ...T('get', '/products/1', X));
  await run('CT14', '/products/{id}', 'get', 404, ...T('get', '/products/9999', A));

  // POST /purchases
  await run('CT15', '/purchases', 'post', 201, ...T('post', '/purchases', { ...A, body: { items: [{ productId: 2, quantity: 1 }], paymentMethod: 'PIX' } }));
  await run('CT16', '/purchases', 'post', 400, ...T('post', '/purchases', { ...A, body: { items: [], paymentMethod: 'DINHEIRO' } }));
  await run('CT17', '/purchases', 'post', 401, ...T('post', '/purchases', { ...X, body: { items: [{ productId: 2, quantity: 1 }], paymentMethod: 'PIX' } }));
  await run('CT18', '/purchases', 'post', 404, ...T('post', '/purchases', { ...A, body: { items: [{ productId: 9999, quantity: 1 }], paymentMethod: 'PIX' } }));
  await run('CT19', '/purchases', 'post', 422, ...T('post', '/purchases', { ...A, body: { items: [{ productId: 8, quantity: 50 }], paymentMethod: 'PIX' } }));

  // GET /purchases
  await run('CT20', '/purchases', 'get', 200, ...T('get', '/purchases', A));
  await run('CT21', '/purchases', 'get', 401, ...T('get', '/purchases', X));

  // GET /purchases/{id}
  await run('CT22', '/purchases/{id}', 'get', 200, ...T('get', '/purchases/1', A));
  await run('CT23', '/purchases/{id}', 'get', 400, ...T('get', '/purchases/abc', A));
  await run('CT24', '/purchases/{id}', 'get', 401, ...T('get', '/purchases/1', X));
  await run('CT25', '/purchases/{id}', 'get', 404, ...T('get', '/purchases/9999', A));

  fs.writeFileSync(path.join(__dirname, 'resultados.json'), JSON.stringify(results, null, 2));
  fs.writeFileSync(path.join(__dirname, 'relatorio.md'), report(results));
  console.log('\nRelatório: schema-tests/relatorio.md');
})().catch((e) => { console.error(e); process.exit(1); });

// ---------- Relatório ----------
function report(rs) {
  const j = (o) => '```json\n' + JSON.stringify(o, null, 2) + '\n```';
  const count = (v) => rs.filter((r) => r.verdict === v).length;
  let md = `# Relatório — Conformidade das respostas com o JSON Schema (Swagger)\n\n`;
  md += `- **API:** ${BASE}\n- **Especificação:** src/docs/swagger.json (OpenAPI ${spec.openapi})\n- **Executado em:** ${new Date().toISOString()}\n`;
  md += `- **Escopo:** uma verificação por par operação (verbo + endpoint) × status code documentado.\n\n`;
  md += `## Resumo\n\n| Resultado | Qtde |\n|---|---|\n`;
  for (const v of ['PASSOU', 'PASSOU COM RESSALVAS', 'FALHOU', 'NÃO EXECUTADO']) md += `| ${v} | ${count(v)} |\n`;
  md += `| **Total** | **${rs.length}** |\n\n`;
  md += `| ID | Operação | Status esperado | Status recebido | Resultado |\n|---|---|---|---|---|\n`;
  for (const r of rs) md += `| ${r.id} | \`${r.operation}\` | ${r.expectedStatus} | ${r.response ? r.response.status : '—'} | ${r.verdict} |\n`;
  md += `\n### Observações sobre os próprios schemas do Swagger (limitam a verificação)\n\n` +
    `- ⚠️ Nenhum schema de **resposta** declara \`required\`: um corpo vazio \`{}\` também seria considerado válido. Ex.: \`LoginResponse\` não exige \`token\`; \`Error\` não exige \`error\`.\n` +
    `- ⚠️ Nenhum schema declara \`additionalProperties: false\`: campos extras não seriam detectados como violação (foram apenas sinalizados como ressalva, e nenhum apareceu).\n` +
    `- ⚠️ \`Error.details\` não tem \`type\`: a API devolve **array** nos 400 (CT04, CT16) e **objeto** no 422 (CT19). Ambos aceitos pelo schema; a descrição admite os dois formatos, mas um \`oneOf\` tornaria o contrato verificável.\n` +
    `- ⚠️ \`Purchase.paymentMethod\` e \`Purchase.status\` não têm \`enum\` na resposta (o \`PurchaseInput\` tem), então valores fora do domínio não seriam detectados.\n` +
    `- ℹ️ \`Error.details\` é opcional e não vem nos erros 401/404/409 e em parte dos 400 — comportamento compatível com o schema.\n`;
  md += `\n> **Critério:** _FALHOU_ = violação do schema (tipo, enum, format, required) ou status/corpo diferente do documentado. ` +
    `_PASSOU COM RESSALVAS_ = o corpo é válido pelo schema (que não usa \`required\` nem \`additionalProperties: false\`), ` +
    `mas veio algum campo não documentado. Campos opcionais ausentes aparecem só como ℹ️ informativo.\n\n---\n\n`;
  for (const r of rs) {
    md += `## ${r.id} — \`${r.operation}\` → ${r.expectedStatus}  (${r.verdict})\n\n`;
    md += `### 1) Requisição enviada\n\n${r.request ? j(r.request) : '_Não executada._'}\n\n`;
    md += `### 2) JSON Schema esperado (status ${r.expectedStatus})\n\n${j(r.schema)}\n\n`;
    md += `### 3) JSON recebido no corpo da resposta\n\n${r.response ? `Status HTTP: **${r.response.status}**\n\n` + j(r.response.body) : '_Não há._'}\n\n`;
    md += `### 4) Possíveis erros identificados\n\n`;
    if (r.response && !r.errors.length && !r.warnings.length) md += `Nenhum. A resposta está em conformidade com o schema.\n\n`;
    for (const e of r.errors) md += `- ❌ ${e}\n`;
    for (const w of r.warnings) md += `- ⚠️ ${w}\n`;
    for (const i of r.infos || []) md += `- ℹ️ ${i}\n`;
    md += `\n---\n\n`;
  }
  return md;
}
