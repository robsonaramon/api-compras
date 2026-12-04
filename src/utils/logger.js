const fs = require('fs');
const path = require('path');
const { logLevel, logToFile } = require('../config/env');

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const MIN_LEVEL = LEVELS[logLevel] ?? LEVELS.info;
const LOG_DIR = path.resolve(__dirname, '..', '..', 'logs');

if (logToFile) fs.mkdirSync(LOG_DIR, { recursive: true });

// Erros não serializam bem em JSON; convertemos para objeto simples.
function normalize(value) {
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalize(v)]));
  }
  return value;
}

function appendLine(file, line) {
  fs.appendFile(path.join(LOG_DIR, file), `${line}\n`, (err) => {
    if (err) process.stderr.write(`[logger] falha ao gravar ${file}: ${err.message}\n`);
  });
}

function emit(layer, level, message, context) {
  if (LEVELS[level] < MIN_LEVEL) return;

  const entry = { timestamp: new Date().toISOString(), level: level.toUpperCase(), layer, message };
  if (context !== undefined) entry.context = normalize(context);
  const line = JSON.stringify(entry);

  (level === 'error' ? process.stderr : process.stdout).write(`${line}\n`);

  if (logToFile) {
    appendLine(`${layer}.log`, line); // um arquivo por camada
    appendLine('app.log', line); // visão consolidada
    if (level === 'error') appendLine('error.log', line); // só erros
  }
}

/**
 * Retorna um logger amarrado a uma camada da aplicação.
 * Camadas usadas: server, controller, middleware, service, model, repository, database.
 */
function getLogger(layer) {
  return {
    debug: (message, context) => emit(layer, 'debug', message, context),
    info: (message, context) => emit(layer, 'info', message, context),
    warn: (message, context) => emit(layer, 'warn', message, context),
    error: (message, context) => emit(layer, 'error', message, context),
  };
}

module.exports = { getLogger };
