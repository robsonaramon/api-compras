const productRepository = require('../repositories/productRepository');
const { NotFoundError } = require('../utils/httpErrors');
const { getLogger } = require('../utils/logger');

const logger = getLogger('service');

function listProducts() {
  const products = productRepository.findAll();
  logger.info('Produtos listados', { count: products.length });
  return products;
}

function getProduct(id) {
  const product = productRepository.findById(id);
  if (!product) {
    logger.warn('Produto não encontrado', { productId: id });
    throw new NotFoundError(`Produto ${id} não encontrado`);
  }
  return product;
}

module.exports = { listProducts, getProduct };
