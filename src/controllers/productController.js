const { Router } = require('express');
const productService = require('../services/productService');
const authMiddleware = require('../middlewares/authMiddleware');
const parseId = require('../utils/parseId');
const { getLogger } = require('../utils/logger');

const logger = getLogger('controller');
const router = Router();

/** GET /products — catálogo de produtos */
router.get('/products', authMiddleware, (req, res) => {
  logger.info('GET /products', { requestId: req.requestId, userId: req.user.id });
  res.json(productService.listProducts());
});

/** GET /products/:id — detalhe de um produto */
router.get('/products/:id', authMiddleware, (req, res) => {
  const id = parseId(req.params.id);
  logger.info('GET /products/:id', { requestId: req.requestId, userId: req.user.id, productId: id });
  res.json(productService.getProduct(id));
});

module.exports = router;
