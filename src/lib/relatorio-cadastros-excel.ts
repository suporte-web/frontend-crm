import { Workbook, type CellValue } from "exceljs";
import type { Cadastro } from "@/stores/cadastros/service";
import { getLeadFunnelStageLabel } from "@/constants/lead-funnel";

type Coluna = [titulo: string, chave: string, largura: number];
type Linha = Record<string, CellValue>;
type Opcoes = { geradoEm?: Date; filtros?: string };

const texto = (valor?: string | null) => valor || "";
const empresa = (cadastro: Cadastro) =>
  cadastro.companyName || cadastro.tradeName || cadastro.legalName || "";

function dataExcel(valor?: string | null, apenasData = false): Date | null {
  if (!valor) return null;
  const data = new Date(valor);
  if (!Number.isFinite(data.getTime())) return null;
  // O Excel não armazena fuso: escreve os componentes do horário de Brasília.
  if (apenasData) return new Date(`${valor.slice(0, 10)}T00:00:00Z`);
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const numero = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value);
  return new Date(
    Date.UTC(
      numero("year"),
      numero("month") - 1,
      numero("day"),
      numero("hour"),
      numero("minute"),
      numero("second"),
    ),
  );
}

function valorMensal(valor?: string | null): number | null {
  if (!valor?.trim()) return null;
  const entrada = valor.trim();
  if (
    !/^(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[,.]\d{1,2})?)$/.test(entrada)
  )
    return null;
  const normalizado =
    entrada.includes(",") || /^\d{1,3}(?:\.\d{3})+$/.test(entrada)
      ? entrada.replace(/\./g, "").replace(",", ".")
      : entrada;
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}

/** Gera o XLSX com os dados autorizados pela API, sem executar fórmulas fornecidas pelos cadastros. */
export async function gerarRelatorioCadastrosExcel(
  cadastros: Cadastro[],
  opcoes: Opcoes = {},
) {
  const workbook = new Workbook();
  const geradoEm = opcoes.geradoEm ?? new Date();
  workbook.creator = "CRM Pizzattolog";
  workbook.created = geradoEm;
  workbook.modified = geradoEm;

  function aba(nome: string, colunas: Coluna[], linhas: Linha[]) {
    const sheet = workbook.addWorksheet(nome, {
      properties: { tabColor: { argb: "FFFF5805" }, defaultRowHeight: 15 },
      views: [
        {
          state: "frozen",
          xSplit: 1,
          ySplit: 6,
          topLeftCell: "B7",
          showGridLines: false,
        },
      ],
    });
    sheet.columns = colunas.map(([, key, width]) => ({ key, width }));
    sheet.getCell("A2").value = "Pizzattolog | Relatório de cadastros";
    sheet.getCell("A2").font = {
      name: "Helvetica Neue",
      size: 14,
      bold: true,
      color: { argb: "FF1F2937" },
    };
    sheet.getRow(2).height = 25;
    colunas.forEach((_, index) => {
      sheet.getCell(2, index + 1).border = {
        bottom: { style: "thin", color: { argb: "FFFF5805" } },
      };
    });
    sheet.getCell("A3").value = nome;
    sheet.getCell("A5").value =
      `Gerado em ${geradoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`;
    sheet.getCell("B5").value = `${linhas.length} registro(s)`;
    sheet.getCell("C5").value =
      opcoes.filtros || "Todos os cadastros disponíveis";
    colunas.forEach(([titulo], index) => {
      sheet.getCell(6, index + 1).value = titulo;
    });
    sheet.addRows(linhas);
    sheet.autoFilter = {
      from: { row: 6, column: 1 },
      to: { row: Math.max(6, sheet.rowCount), column: colunas.length },
    };
    sheet.eachRow((row, numero) => {
      row.eachCell({ includeEmpty: true }, (cell, coluna) => {
        if (numero !== 2)
          cell.font = {
            name: "Helvetica Neue",
            size: 10,
            color: { argb: "FF334155" },
          };
        cell.alignment = { vertical: "middle", wrapText: numero >= 6 };
        if (numero >= 7) {
          if (cell.value === "") cell.value = null;
          cell.numFmt =
            cell.value instanceof Date
              ? "dd/mm/yyyy hh:mm"
              : typeof cell.value === "number"
                ? "#,##0.00"
                : "@";
          if ((numero - 7) % 2 === 1)
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF8FAFC" },
            };
          const conteudo = typeof cell.value === "string" ? cell.value : "";
          const linhasTexto = conteudo
            .split("\n")
            .reduce(
              (total, parte) =>
                total +
                Math.max(
                  1,
                  Math.ceil(
                    parte.length / Math.max(12, colunas[coluna - 1][2] - 3),
                  ),
                ),
              0,
            );
          row.height = Math.max(
            row.height || 15,
            Math.min(90, linhasTexto * 15),
          );
        }
      });
    });
    const cabecalho = sheet.getRow(6);
    cabecalho.height = 30;
    cabecalho.font = {
      name: "Helvetica Neue",
      size: 10,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cabecalho.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF334155" },
    };
    cabecalho.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    sheet.pageSetup = {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: "1:6",
    };
    return sheet;
  }

  const principais = aba(
    "Cadastros",
    [
      ["Empresa / Grupo", "empresa", 42],
      ["Razão social", "razao", 42],
      ["Nome fantasia", "fantasia", 34],
      ["CPF / CNPJ", "documento", 23],
      ["Modalidade do cadastro", "modalidade", 22],
      ["Status", "status", 16],
      ["Responsável comercial", "responsavel", 30],
      ["Segmento", "segmento", 30],
      ["Origem do segmento", "origemSegmento", 22],
      ["CNAE", "cnae", 15],
      ["Atividade comercial", "atividade", 48],
      ["Inscrição estadual", "inscricao", 23],
      ["Regime tributário", "regime", 25],
      ["Telefone da empresa", "telefone", 28],
      ["E-mail principal", "email", 38],
      ["Site / link", "site", 40],
      ["Endereço completo", "endereco", 60],
      ["Cidade", "cidade", 28],
      ["Data do cadastro", "dataCadastro", 21],
      ["Criado em", "criado", 23],
      ["Atualizado em", "atualizado", 23],
      ["Prospectado por", "prospector", 28],
      ["Observações cadastrais", "observacoes", 65],
      ["ID do cadastro", "id", 38],
    ],
    cadastros.map((cadastro) => {
      const principal =
        cadastro.contacts?.find((contato) => contato.isPrimary) ||
        cadastro.contacts?.[0];
      return {
        empresa: empresa(cadastro),
        razao: texto(cadastro.legalName),
        fantasia: texto(cadastro.tradeName),
        documento: texto(cadastro.document),
        modalidade: cadastro.modalidadeCadastro === "LEAD" ? "Lead" : "Cliente",
        status: texto(cadastro.status),
        responsavel: texto(cadastro.responsavel),
        segmento: texto(cadastro.segment),
        origemSegmento: texto(cadastro.segmentoOrigem),
        cnae: texto(cadastro.cnae),
        atividade: texto(cadastro.businessActivity),
        inscricao: texto(cadastro.stateRegistration),
        regime: texto(cadastro.taxRegime),
        telefone: texto(cadastro.phone),
        email: texto(principal?.email),
        site: texto(cadastro.siteUrl),
        endereco: texto(cadastro.address),
        cidade: texto(cadastro.city),
        dataCadastro: dataExcel(cadastro.registrationDate, true),
        criado: dataExcel(cadastro.createdAt),
        atualizado: dataExcel(cadastro.updatedAt),
        prospector: texto(cadastro.prospectedByName),
        observacoes: texto(cadastro.notes),
        id: cadastro.id,
      };
    }),
  );
  principais.getColumn("dataCadastro").numFmt = "dd/mm/yyyy";

  const comercial = aba(
    "Comercial",
    [
      ["Empresa / Grupo", "empresa", 42],
      ["CPF / CNPJ", "documento", 23],
      ["Responsável comercial", "responsavel", 30],
      ["Etapa do funil", "etapa", 26],
      ["Próxima ação", "proximaAcao", 52],
      ["Volume mensal estimado (R$)", "volume", 28],
      ["Modalidade operacional", "modalidadeOperacional", 26],
      ["Forma de pagamento", "pagamento", 28],
      ["Prazo de pagamento", "prazo", 26],
      ["Vigência contratual", "vigencia", 26],
      ["Reajuste", "reajuste", 28],
      ["Contato de faturamento", "contatoFaturamento", 32],
      ["E-mail de faturamento", "emailFaturamento", 38],
      ["Telefone de faturamento", "telefoneFaturamento", 28],
      ["Dados bancários", "banco", 55],
      ["Observações comerciais", "observacoes", 65],
      ["Origem do lead", "origem", 25],
      ["ID do cadastro", "id", 38],
    ],
    cadastros.map((cadastro) => ({
      empresa: empresa(cadastro),
      documento: texto(cadastro.document),
      responsavel: texto(cadastro.responsavel),
      etapa: cadastro.leadCadastro?.status
        ? getLeadFunnelStageLabel(cadastro.leadCadastro.status)
        : "",
      proximaAcao: texto(cadastro.proximaAcao),
      volume: valorMensal(cadastro.volumeMensalEstimado),
      modalidadeOperacional: texto(cadastro.modality),
      pagamento: texto(cadastro.paymentMethod),
      prazo: texto(cadastro.paymentTerm),
      vigencia: texto(cadastro.contractValidity),
      reajuste: texto(cadastro.priceAdjustment),
      contatoFaturamento: texto(cadastro.invoiceContactName),
      emailFaturamento: texto(cadastro.invoiceContactEmail),
      telefoneFaturamento: texto(cadastro.invoiceContactPhone),
      banco: texto(cadastro.bankDetails),
      observacoes: texto(cadastro.commercialTermsNotes),
      origem: texto(cadastro.leadCadastro?.source),
      id: cadastro.id,
    })),
  );
  comercial.getColumn("volume").numFmt = '"R$" #,##0.00';

  aba(
    "Contatos",
    [
      ["Empresa / Grupo", "empresa", 42],
      ["CPF / CNPJ", "documento", 23],
      ["Contato principal", "principal", 20],
      ["Nome do contato", "nome", 34],
      ["Cargo / Função", "cargo", 28],
      ["E-mail", "email", 38],
      ["Telefone", "telefone", 30],
      ["WhatsApp", "whatsapp", 28],
      ["LinkedIn", "linkedin", 40],
      ["Observações do contato", "observacoes", 65],
      ["ID do cadastro", "cadastroId", 38],
      ["ID do contato", "id", 38],
    ],
    cadastros.flatMap((cadastro) =>
      (cadastro.contacts || []).map((contato) => ({
        empresa: empresa(cadastro),
        documento: texto(cadastro.document),
        principal: contato.isPrimary ? "Sim" : "Não",
        nome: texto(contato.name || contato.nomeContato),
        cargo: texto(contato.role || contato.cargo),
        email: texto(contato.email),
        telefone: texto(contato.phone || contato.telefone),
        whatsapp: texto(contato.whatsapp),
        linkedin: texto(contato.linkedin),
        observacoes: texto(contato.notes),
        cadastroId: cadastro.id,
        id: contato.id,
      })),
    ),
  );

  return workbook.xlsx.writeBuffer();
}
