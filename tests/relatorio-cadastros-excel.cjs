const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Workbook, ValueType } = require('exceljs');
const { createSourceLoader } = require('./helpers/source-loader.cjs');
const load = createSourceLoader({ globals: { Date } });
const { gerarRelatorioCadastrosExcel } = load('src/lib/relatorio-cadastros-excel.ts');

const cadastro = {
  id: 'cadastro-1', companyName: 'Empresa exemplo', legalName: 'Exemplo Ltda.',
  tradeName: 'Exemplo', modalidadeCadastro: 'LEAD', document: '00123456000100',
  cnae: '0111301', phone: '(41) 99999-0000', address: 'Rua Exemplo, 10 | Curitiba - PR',
  city: 'Curitiba', responsavel: 'Responsável exemplo', segmentoOrigem: 'CNAE',
  segment: 'Agricultura', proximaAcao: 'Enviar proposta', volumeMensalEstimado: '12.500,50',
  registrationDate: '2026-12-02', createdAt: '2026-12-02T01:30:00Z', updatedAt: '2026-12-02T12:00:00Z',
  leadCadastro: { status: 'cotacao', source: 'manual' }, bankDetails: 'Banco exemplo',
  invoiceContactEmail: 'faturamento@example.test', notes: '=HYPERLINK("https://example.test")',
  contacts: [
    { id: 'contato-1', name: 'Contato principal', email: 'principal@example.test', isPrimary: true },
    { id: 'contato-2', nomeContato: 'Segundo contato', cargo: 'Compras', telefone: '04199990000', isPrimary: false },
  ],
};

function celula(sheet, titulo, linha = 7) {
  let indice;
  sheet.getRow(6).eachCell((cell, coluna) => { if (cell.value === titulo) indice = coluna; });
  assert.ok(indice, `Coluna não encontrada: ${titulo}`);
  return sheet.getCell(linha, indice);
}

test('XLSX preserva campos cadastrais, financeiros e todos os contatos após salvar e reabrir', async () => {
  const arquivo = await gerarRelatorioCadastrosExcel([cadastro], { geradoEm: new Date('2026-12-02T12:00:00Z'), filtros: 'Modalidade: Lead' });
  const workbook = new Workbook();
  await workbook.xlsx.load(Buffer.from(arquivo));
  assert.deepEqual(workbook.worksheets.map(sheet => sheet.name), ['Cadastros', 'Comercial', 'Contatos']);
  const dados = workbook.getWorksheet('Cadastros');
  assert.equal(celula(dados, 'CPF / CNPJ').value, '00123456000100');
  assert.equal(celula(dados, 'CNAE').value, '0111301');
  assert.equal(celula(dados, 'Razão social').value, 'Exemplo Ltda.');
  assert.equal(celula(dados, 'Observações cadastrais').value, cadastro.notes);
  assert.equal(celula(dados, 'Observações cadastrais').type, ValueType.String);
  assert.equal(celula(dados, 'Criado em').value.toISOString(), '2026-12-01T22:30:00.000Z');
  assert.equal(celula(dados, 'Data do cadastro').value.toISOString().slice(0, 10), '2026-12-02');
  const comercial = workbook.getWorksheet('Comercial');
  assert.equal(celula(comercial, 'Etapa do funil').value, 'Cotação');
  assert.equal(celula(comercial, 'Volume mensal estimado (R$)').value, 12500.50);
  assert.equal(celula(comercial, 'Volume mensal estimado (R$)').numFmt, '"R$" #,##0.00');
  assert.equal(celula(comercial, 'Dados bancários').value, 'Banco exemplo');
  assert.equal(celula(comercial, 'E-mail de faturamento').value, cadastro.invoiceContactEmail);
  const contatos = workbook.getWorksheet('Contatos');
  assert.equal(contatos.rowCount, 8);
  assert.equal(celula(contatos, 'Nome do contato', 8).value, 'Segundo contato');
  assert.equal(celula(contatos, 'Telefone', 8).value, '04199990000');
  assert.equal(celula(contatos, 'Contato principal', 8).value, 'Não');
  for (const sheet of workbook.worksheets) {
    assert.equal(sheet.views[0].ySplit, 6);
    assert.equal(sheet.views[0].xSplit, 1);
    assert.ok(sheet.autoFilter);
    assert.equal(sheet.getCell('A6').font.bold, true);
    assert.equal(sheet.getCell('A6').fill.fgColor.argb, 'FF334155');
  }
});

test('exportação distingue volume não informado de zero e tolera base sem contatos', async () => {
  const arquivo = await gerarRelatorioCadastrosExcel(['', '0', '12500.75', '12.500', 'inválido'].map((volumeMensalEstimado, index) => ({
    ...cadastro, id: `cadastro-${index}`, volumeMensalEstimado, contacts: [],
  })));
  const workbook = new Workbook();
  await workbook.xlsx.load(Buffer.from(arquivo));
  const sheet = workbook.getWorksheet('Comercial');
  assert.deepEqual([7, 8, 9, 10, 11].map(linha => celula(sheet, 'Volume mensal estimado (R$)', linha).value), [null, 0, 12500.75, 12500, null]);
  assert.equal(workbook.getWorksheet('Contatos').rowCount, 6);
});

test('consulta de exportação respeita IDs filtrados, ordem e registros disponíveis na API', async () => {
  const loadService = createSourceLoader({ mocks: {
    '@/utils/Api': { Api: { get: async () => ({ data: [{ ...cadastro, id: 'a' }, { ...cadastro, id: 'b' }] }) } },
    '@/stores/crm/service': { CrmService: {} },
  } });
  const { CadastrosService } = loadService('src/stores/cadastros/service.ts');
  assert.deepEqual(Array.from(await CadastrosService.obterCadastrosParaExportacao(['b']), row => row.id), ['b']);
  assert.deepEqual(Array.from(await CadastrosService.obterCadastrosParaExportacao(['b', 'a']), row => row.id), ['b', 'a']);
  await assert.rejects(CadastrosService.obterCadastrosParaExportacao(['indisponivel']), /Atualize a lista/);
});
