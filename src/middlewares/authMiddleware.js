const authService = require('../services/authService');
const { UnauthorizedError } = require('../utils/httpErrors');
const { getLogger } = require('../utils/logger');

const logger = getLogger('middleware');

/** Exige "Authorization: Bearer <token>" e disponibiliza o usuário em req.user. */
function authMiddleware(req, res, next) {
  const [scheme, token] = (req.get('Authorization') || '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    logger.warn('Acesso sem token Bearer', { requestId: req.requestId, path: req.originalUrl });
    return next(new UnauthorizedError('Envie o header Authorization: Bearer <token>'));
  }

  try {
    req.user = authService.authenticate(token);
    logger.debug('Usuário autenticado', { requestId: req.requestId, userId: req.user.id });
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = authMiddleware;
