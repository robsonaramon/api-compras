const express = require('express');
const requestLogger = require('./middlewares/requestLogger');
const { notFoundHandler, errorHandler } = require('./middlewares/errorMiddleware');

// Cada controller declara suas próprias rotas e verbos HTTP
const controllers = [
  require('./controllers/healthController'),
  require('./controllers/docsController'),
  require('./controllers/authController'),
  require('./controllers/productController'),
  require('./controllers/purchaseController'),
];

const app = express();

app.disable('x-powered-by');
app.use(requestLogger); // antes do parser, para que até erros de JSON tenham requestId
app.use(express.json({ limit: '100kb' }));

controllers.forEach((controller) => app.use(controller));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
