const { BadRequestError } = require('./httpErrors');

/** Converte um parâmetro de rota em id inteiro positivo ou lança 400. */
module.exports = function parseId(value, name = 'id') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new BadRequestError(`${name} deve ser um inteiro positivo`);
  return id;
};
