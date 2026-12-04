const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');
const { expect } = require('chai');
const { swaggerPath } = require('./env');

const spec = JSON.parse(fs.readFileSync(path.resolve(swaggerPath), 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

function resolveRef(ref) {
  return ref.replace(/^#\//, '').split('/').reduce((o, k) => o[k], spec);
}
function deref(node) {
  if (Array.isArray(node)) return node.map(deref);
  if (node && typeof node === 'object') {
    if (node.$ref) return deref(resolveRef(node.$ref));
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, deref(v)]));
  }
  return node;
}

/** JSON Schema documentado no Swagger para a resposta de (método, path, status). */
function getResponseSchema(method, apiPath, status) {
  const op = spec.paths[apiPath] && spec.paths[apiPath][method.toLowerCase()];
  if (!op) throw new Error(`Operação ${method.toUpperCase()} ${apiPath} não existe no Swagger`);
  const resp = op.responses[String(status)];
  if (!resp) throw new Error(`Status ${status} não documentado para ${method.toUpperCase()} ${apiPath}`);
  return deref(resp).content['application/json'].schema;
}

/**
 * Asserções Chai de conformidade da resposta com o Swagger:
 * status code, Content-Type JSON e corpo válido contra o JSON Schema.
 */
function expectResponseMatchesSchema(res, method, apiPath, status) {
  expect(res.status, `status de ${method.toUpperCase()} ${apiPath}`).to.equal(status);
  expect(res.headers['content-type']).to.match(/application\/json/);
  const schema = getResponseSchema(method, apiPath, status);
  const validate = ajv.compile(schema);
  const valid = validate(res.body);
  expect(valid, `Corpo fora do schema: ${ajv.errorsText(validate.errors)}\nCorpo: ${JSON.stringify(res.body)}`).to.be.true;
}

module.exports = { getResponseSchema, expectResponseMatchesSchema };
