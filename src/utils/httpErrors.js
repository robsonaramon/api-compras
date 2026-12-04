/**
 * Erros de domínio com status HTTP associado.
 * O middleware de erros converte qualquer HttpError na resposta adequada.
 */
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}

class BadRequestError extends HttpError {
  constructor(message = 'Requisição inválida', details) { super(400, message, details); }
}
class UnauthorizedError extends HttpError {
  constructor(message = 'Não autenticado') { super(401, message); }
}
class NotFoundError extends HttpError {
  constructor(message = 'Recurso não encontrado') { super(404, message); }
}
class ConflictError extends HttpError {
  constructor(message = 'Conflito', details) { super(409, message, details); }
}
class UnprocessableError extends HttpError {
  constructor(message = 'Não foi possível processar', details) { super(422, message, details); }
}

module.exports = { HttpError, BadRequestError, UnauthorizedError, NotFoundError, ConflictError, UnprocessableError };
