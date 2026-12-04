const { Router } = require('express');
const database = require('../database/inMemoryDatabase');
const { getLogger } = require('../utils/logger');

const logger = getLogger('controller');
const router = Router();

/** GET /health — indica se a API está de pé e se o banco em memória responde. */
router.get('/health', (req, res) => {
  const memory = process.memoryUsage();
  let databaseStatus;
  try {
    databaseStatus = { status: 'UP', tables: database.stats() };
  } catch (err) {
    logger.error('Health: banco em memória indisponível', { requestId: req.requestId, error: err });
    databaseStatus = { status: 'DOWN' };
  }

  const healthy = databaseStatus.status === 'UP';
  logger.debug('Health check', { requestId: req.requestId, healthy });

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'UP' : 'DOWN',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    memoryMB: Math.round(memory.rss / 1024 / 1024),
    database: databaseStatus,
  });
});

module.exports = router;
