const addContext = require('mochawesome/addContext');

/** Anexa requisição e resposta ao relatório Mochawesome (use dentro de function(), não arrow). */
function attach(ctx, req, res) {
  addContext(ctx, { title: 'Requisição enviada', value: req });
  addContext(ctx, { title: `Resposta recebida (HTTP ${res.status})`, value: res.body });
}

module.exports = { attach };
