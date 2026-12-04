const { port } = require('./config/env');
const { getLogger } = require('./utils/logger');
const { seedDatabase } = require('./database/seed');
const app = require('./app');

const logger = getLogger('server');

process.on('unhandledRejection', (reason) => {
  logger.error('Promise rejeitada sem tratamento', { error: reason });
});
process.on('uncaughtException', (error) => {
  logger.error('Exceção não capturada; encerrando', { error });
  process.exit(1);
});

seedDatabase();

const server = app.listen(port, () => {
  logger.info('Servidor iniciado', {
    url: `http://localhost:${port}`,
    swagger: `http://localhost:${port}/docs`,
    health: `http://localhost:${port}/health`,
  });
});

server.on('error', (error) => {
  logger.error('Falha ao iniciar o servidor', { port, error });
  process.exit(1);
});

['SIGINT', 'SIGTERM'].forEach((signal) =>
  process.on(signal, () => {
    logger.info('Encerrando servidor', { signal });
    server.close(() => process.exit(0));
  })
);
