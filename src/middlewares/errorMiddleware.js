const { HttpError, NotFoundError } = require('../utils/httpErrors');
const { getLogger } = require('../utils/logger');

const logger = getLogger('middleware');

/** Rota inexistente. */
function notFoundHandler(req, res, next) {
  next(new NotFoundError(`Rota ${req.method} ${req.originalUrl} não existe`));
}

/** Converte qualquer erro em resposta JSON padronizada: { error, details?, requestId }. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const { requestId } = req;

  if (err.type === 'entity.parse.failed') {
    logger.warn('Corpo JSON malformado', { requestId });
    return res.status(400).json({ error: 'Corpo da requisição não é um JSON válido', requestId });
  }

  if (err instanceof HttpError) {
    logger.warn('Erro tratado', { requestId, status: err.status, message: err.message, details: err.details });
    return res.status(err.status).json({ error: err.message, details: err.details, requestId });
  }

  logger.error('Erro inesperado', { requestId, path: req.originalUrl, error: err });
  return res.status(500).json({ error: 'Erro interno do servidor', requestId });
}

module.exports = { notFoundHandler, errorHandler };
