/** Express 4 não captura rejeições de handlers async: encaminhamos para o errorHandler. */
module.exports = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
