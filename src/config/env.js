/**
 * Configurações centralizadas da aplicação.
 * Todos os valores podem ser sobrescritos por variáveis de ambiente.
 */
module.exports = Object.freeze({
  port: Number(process.env.PORT) || 3000,
  jwtSecret: process.env.JWT_SECRET || 'api-compras-segredo-dev',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  logLevel: (process.env.LOG_LEVEL || 'info').toLowerCase(),
  logToFile: process.env.LOG_TO_FILE !== 'false',
});
