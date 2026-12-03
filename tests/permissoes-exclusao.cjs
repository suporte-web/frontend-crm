const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createSourceLoader } = require('./helpers/source-loader.cjs');
const { podeDecidirSolicitacaoExclusao } = createSourceLoader()('src/lib/user-roles.ts');

test('Comercial decide somente solicitações de Consultora, negando solicitante desconhecido', () => {
  const comercial = { role: 'COMERCIAL' };
  assert.equal(podeDecidirSolicitacaoExclusao(comercial, { role: 'CONSULTORA' }), true);
  for (const role of ['ADMIN', 'GESTAO', 'COMERCIAL', 'MARKETING', 'OPERACAO']) {
    assert.equal(podeDecidirSolicitacaoExclusao(comercial, { role }), false);
  }
  assert.equal(podeDecidirSolicitacaoExclusao(comercial, undefined), false);
});

test('Admin e Gestão decidem solicitações internas; outros perfis não decidem', () => {
  for (const role of ['ADMIN', 'GESTAO']) assert.equal(podeDecidirSolicitacaoExclusao({ role }, { role: 'COMERCIAL' }), true);
  for (const role of ['CONSULTORA', 'MARKETING', 'OPERACAO']) assert.equal(podeDecidirSolicitacaoExclusao({ role }, { role: 'CONSULTORA' }), false);
  assert.equal(podeDecidirSolicitacaoExclusao({ role: 'MARKETING', roles: ['MARKETING', 'GESTAO'] }, { role: 'COMERCIAL' }), true);
});
