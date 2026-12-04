const { Router } = require('express');
const authService = require('../services/authService');
const asyncHandler = require('../utils/asyncHandler');
const { getLogger } = require('../utils/logger');

const logger = getLogger('controller');
const router = Router();

/** POST /users — cadastro de usuário */
router.post('/users', asyncHandler(async (req, res) => {
  logger.info('POST /users', { requestId: req.requestId, email: req.body?.email });
  const user = await authService.register(req.body);
  res.status(201).location(`/users/${user.id}`).json(user);
}));

/** POST /login — autenticação, retorna token JWT */
router.post('/login', asyncHandler(async (req, res) => {
  logger.info('POST /login', { requestId: req.requestId, email: req.body?.email });
  const session = await authService.login(req.body);
  res.status(200).json(session);
}));

module.exports = router;
