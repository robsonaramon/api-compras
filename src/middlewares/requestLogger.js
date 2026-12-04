const { randomUUID } = require('crypto');
const { getLogger } = require('../utils/logger');

const logger = getLogger('middleware');

/**
 * Gera um id por requisição (header X-Request-Id) e registra início e fim,
 * com status e tempo de resposta. Use o requestId para cruzar logs entre camadas.
 */
function requestLogger(req, res, next) {
  req.requestId = req.get('X-Request-Id') || randomUUID();
  res.set('X-Request-Id', req.requestId);
  const startedAt = process.hrtime.bigint();

  logger.info('Requisição recebida', { requestId: req.requestId, method: req.method, path: req.originalUrl });

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    logger[level]('Requisição concluída', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      userId: req.user?.id,
    });
  });

  next();
}

module.exports = requestLogger;
