const database = require('../database/inMemoryDatabase');
const Purchase = require('../models/purchaseModel');
const { getLogger } = require('../utils/logger');

const logger = getLogger('repository');
const TABLE = 'purchases';

module.exports = {
  findByUserId(userId) {
    const purchases = database.table(TABLE).filter((p) => p.userId === userId);
    logger.debug('purchases.findByUserId', { userId, count: purchases.length });
    return purchases;
  },

  findById(id) {
    const purchase = database.table(TABLE).find((p) => p.id === id) || null;
    logger.debug('purchases.findById', { id, found: Boolean(purchase) });
    return purchase;
  },

  create(data) {
    const purchase = new Purchase({ id: database.nextId(TABLE), ...data });
    database.table(TABLE).push(purchase);
    logger.info('purchases.create', { id: purchase.id, userId: purchase.userId, total: purchase.total });
    return purchase;
  },
};
