const { Router } = require('express');
const purchaseService = require('../services/purchaseService');
const authMiddleware = require('../middlewares/authMiddleware');
const parseId = require('../utils/parseId');
const { getLogger } = require('../utils/logger');

const logger = getLogger('controller');
const router = Router();

/** POST /purchases — realiza uma compra para o usuário autenticado */
router.post('/purchases', authMiddleware, (req, res) => {
  logger.info('POST /purchases', { requestId: req.requestId, userId: req.user.id });
  const purchase = purchaseService.createPurchase(req.user.id, req.body);
  res.status(201).location(`/purchases/${purchase.id}`).json(purchase);
});

/** GET /purchases — histórico de compras do usuário autenticado */
router.get('/purchases', authMiddleware, (req, res) => {
  logger.info('GET /purchases', { requestId: req.requestId, userId: req.user.id });
  res.json(purchaseService.listUserPurchases(req.user.id));
});

/** GET /purchases/:id — detalhe de uma compra do usuário autenticado */
router.get('/purchases/:id', authMiddleware, (req, res) => {
  const id = parseId(req.params.id);
  logger.info('GET /purchases/:id', { requestId: req.requestId, userId: req.user.id, purchaseId: id });
  res.json(purchaseService.getUserPurchase(req.user.id, id));
});

module.exports = router;
