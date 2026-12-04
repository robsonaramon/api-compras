const { Router } = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('../docs/swagger.json');

const router = Router();

/** GET /docs.json — especificação OpenAPI */
router.get('/docs.json', (req, res) => res.json(swaggerDocument));

/** GET /docs — Swagger UI */
router.use('/docs', swaggerUi.serve);
router.get('/docs', swaggerUi.setup(swaggerDocument, { customSiteTitle: 'API de Compras — Swagger' }));

module.exports = router;
