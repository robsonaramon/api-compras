const database = require('../database/inMemoryDatabase');
const Product = require('../models/productModel');
const { getLogger } = require('../utils/logger');

const logger = getLogger('repository');
const TABLE = 'products';

module.exports = {
  findAll() {
    const products = [...database.table(TABLE)];
    logger.debug('products.findAll', { count: products.length });
    return products;
  },

  findById(id) {
    const product = database.table(TABLE).find((p) => p.id === id) || null;
    logger.debug('products.findById', { id, found: Boolean(product) });
    return product;
  },

  create(data) {
    const product = new Product({ id: database.nextId(TABLE), ...data });
    database.table(TABLE).push(product);
    logger.info('products.create', { id: product.id, name: product.name });
    return product;
  },

  updateStock(id, newStock) {
    const product = this.findById(id);
    const previous = product.stock;
    product.stock = newStock;
    logger.info('products.updateStock', { id, previous, current: newStock });
    return product;
  },
};
