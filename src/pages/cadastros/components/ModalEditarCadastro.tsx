import { FeedbackToast } from "@/components/ui/feedback-toast";
import {
  useEffect,
  useId,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  Building2,
  FileText,
  MapPin,
  PlusCircle,
  Search,
  Trash2,
  UploadCloud,
  UsersRound,
  X,
} from "lucide-react";
import {
  ClientForm,
  type ClientFormData,
  type ClientContactForm,
} from "@/components/clientes/client-form";
import {
  CamposComplementaresCadastro,
  type CamposComerciaisCadastro,
} from "@/components/cadastros/campos-complementares-cadastro";
import {
  CadastrosService,
  type ModalidadeCadastro,
} from "@/stores/cadastros/service";
import { CrmService } from "@/stores/crm/service";
import {
  normalizeLeadFunnelStage,
  type LeadFunnelStage,
} from "@/constants/lead-funnel";
import { useCnpjLookup } from "@/hooks/use-cnpj-lookup";
import type { LeadDetail, LeadStatus } from "@/types/crm";
import {
  clienteParaFormularioCliente,
  montarEnderecoCliente,
} from "@/pages/cadastros/detalhes/components/detalhes-cliente/detalhes-cliente-compartilhado";
import { crmPalette } from "@/components/mui/crm-primitives";
import { CampoSegmento } from "@/components/cadastros/campo-segmento";
import { formatarNomeCadastro } from "@/lib/nome-cadastro";

const brazilianStates = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];

export const campoCadastroSx = {
  minWidth: 0,
  "& .MuiOutlinedInput-root": {
    borderRadius: "8px",
    bgcolor: "#fff",
    fontWeight: 400,
    "& fieldset": { borderColor: "#cbd5e1" },
    "&:hover fieldset": { borderColor: "#94a3b8" },
    "&.Mui-focused fieldset": { borderColor: "#ff5805" },
  },
  "& .MuiOutlinedInput-root:not(.MuiInputBase-multiline)": { height: 44 },
  "& .MuiInputBase-input, & .MuiSelect-select": {
    fontSize: 14,
    fontWeight: 400,
  },
  "& .MuiInputLabel-root": { fontSize: 14, fontWeight: 400 },
  "& .MuiInputLabel-root.Mui-focused": { color: "#ea580c" },
};

export const emptyClientContact = (): ClientContactForm => ({
  name: "",
  role: "",
  email: "",
  phone: "",
  notes: "",
});

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

function formatCnpj(value: string) {
  const digits = onlyDigits(value).slice(0, 14);

  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

function ClientFormSection({
  isMobile = false,
  title,
  description,
  icon,
  children,
}: {
  isMobile?: boolean;
  title: string;
  description?: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2, md: 2.5 },
        border: "1px solid",
        borderColor: "#e2e8f0",
        borderRadius: "12px",
        bgcolor: "#ffffff",
        ...(isMobile
          ? {
              p: 0,
              pt: 2,
              border: 0,
              borderTop: "1px solid #f1f5f9",
              borderRadius: 0,
            }
          : {}),
      }}
    >
      <Stack
        direction="row"
        spacing={1.5}
        sx={{
          mb: 2,
          alignItems: "flex-start",
        }}
      >
        {!isMobile && (
          <Box
            sx={{
              width: 36,
              height: 36,
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
              borderRadius: "12px",
              bgcolor: "#f8fafc",
              color: "#64748b",
            }}
          >
            {icon}
          </Box>
        )}

        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              color: "#1f2937",
              fontSize: isMobile ? 14 : 15,
              fontWeight: isMobile ? 600 : 700,
            }}
          >
            {title}
          </Typography>
          {description && !isMobile ? (
            <Typography
              sx={{ mt: 0.35, color: "#64748b", fontSize: isMobile ? 12 : 13 }}
            >
              {description}
            </Typography>
          ) : null}
        </Box>
      </Stack>

      {children}
    </Paper>
  );
}

function FieldGrid({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "grid",
        gap: 2,
        gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
      }}
    >
      {children}
    </Box>
  );
}

export function EditarCadastroDialog({
  cadastro,
  token,
  aoFechar,
  aoSalvar,
}: {
  cadastro: LeadDetail;
  token: string;
  aoFechar: () => void;
  aoSalvar: () => Promise<void>;
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  const formId = useId();
  const [form, setForm] = useState<ClientFormData>(() =>
    clienteParaFormularioCliente(cadastro),
  );
  const [contatos, setContatos] = useState<ClientContactForm[]>(() =>
    cadastro.contacts.length
      ? cadastro.contacts.map((contato) => ({
          name: contato.name || contato.nomeContato || "",
          role: contato.role || contato.cargo || "",
          email: contato.email || "",
          phone: contato.phone || contato.telefone || "",
          notes: contato.notes || "",
        }))
      : [emptyClientContact()],
  );
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [modalidade, setModalidade] = useState<ModalidadeCadastro>(
    cadastro.modalidadeCadastro || "CLIENTE",
  );
  const [etapa, setEtapa] = useState<LeadFunnelStage>(
    modalidade === "CLIENTE" ? "venda_efetivada" : "entrada_leads",
  );
  const [comerciais, setComerciais] = useState<CamposComerciaisCadastro>({
    proximaAcao: cadastro.proximaAcao || "",
    responsavelId: cadastro.responsavelId || null,
    volumeMensalEstimado: cadastro.volumeMensalEstimado || "",
  });
  const [foto, setFoto] = useState(cadastro.fotoUrl || "");
  const [fotoOriginal, setFotoOriginal] = useState(cadastro.fotoUrl || "");
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const {
    searchingCnpj: buscando,
    cnpjError,
    searchCnpj: buscarCnpj,
  } = useCnpjLookup(token, form, setForm);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    CadastrosService.obterDadosLead(cadastro.id)
      .then((lead) => {
        if (!ativo) return;
        if (lead) {
          setEtapa(normalizeLeadFunnelStage(lead.status));
          setComerciais({
            proximaAcao: String(lead.metadata?.nextAction ?? ""),
            responsavelId: lead.responsavelId ?? null,
            volumeMensalEstimado: String(
              lead.metadata?.monthlyEstimatedValue ?? "",
            ),
          });
          const imagem = String(lead.metadata?.logoUrl ?? "");
          setFoto(imagem);
          setFotoOriginal(imagem);
        }
        setCarregando(false);
      })
      .catch((erro) => {
        if (ativo)
          setErro(
            erro instanceof Error
              ? erro.message
              : "Não foi possível carregar o cadastro.",
          );
      });
    return () => {
      ativo = false;
    };
  }, [cadastro.id, token]);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro("");
    const nome =
      form.companyName.trim() || form.tradeName.trim() || form.legalName.trim();
    if (!nome) {
      setErro("Informe o nome da empresa.");
      return;
    }
    if (modalidade === "CLIENTE" && !form.document.replace(/\D/g, "")) {
      setErro("Informe o documento do cliente.");
      return;
    }
    const volume = comerciais.volumeMensalEstimado.trim();
    if (
      volume &&
      !/^(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[,.]\d{1,2})?)$/.test(volume)
    ) {
      setErro("Informe um volume mensal válido, por exemplo 12.500,00.");
      return;
    }
    setSalvando(true);
    let alteracoesSalvas = false;
    try {
      if (modalidade !== (cadastro.modalidadeCadastro || "CLIENTE")) {
        await CadastrosService.alterarModalidade(
          cadastro.id,
          modalidade,
          form.document,
        );
        alteracoesSalvas = true;
      }
      await CrmService.updateClient(cadastro.id, {
        name: nome,
        companyName: nome,
        legalName: form.legalName,
        tradeName: form.tradeName,
        document: form.document,
        phone: form.phone,
        cnae: form.cnae,
        stateRegistration: form.stateRegistration,
        businessActivity: form.businessActivity,
        taxRegime: form.taxRegime,
        address: montarEnderecoCliente(form) || form.address,
        city: form.city,
        bankDetails: form.bankDetails,
        modality: form.modality,
        registrationDate: form.registrationDate || undefined,
        segment: form.segment,
        segmentoId: form.segmentoId,
        segmentoAutomatico: form.segmentoAutomatico,
        siteUrl: form.siteUrl || "",
        status: form.status,
        notes: form.notes,
        contacts: contatos
          .filter((contato) =>
            Object.values(contato).some((valor) => valor.trim()),
          )
          .map((contato, indice) => ({
            ...contato,
            email: contato.email.trim() || undefined,
            isPrimary: indice === 0,
          })),
      });
      alteracoesSalvas = true;
      await CadastrosService.atualizarEtapaCadastro(cadastro.id, etapa, {
        ...comerciais,
        ...(foto !== fotoOriginal ? { fotoUrl: foto } : {}),
      });
      if (arquivos.length)
        await CrmService.uploadClientDocuments(
          cadastro.id,
          arquivos,
          "Documento cadastral",
        );
      await aoSalvar();
      aoFechar();
    } catch (erro) {
      const mensagem =
        erro instanceof Error
          ? erro.message
          : "Não foi possível salvar o cadastro.";
      setErro(
        mensagem +
          (alteracoesSalvas
            ? " Algumas alterações já foram salvas. Revise os dados antes de tentar novamente."
            : ""),
      );
    } finally {
      setSalvando(false);
    }
  }

  const ocupado = salvando || buscando;

  function updateContact(
    index: number,
    field: keyof ClientContactForm,
    value: string,
  ) {
    setContatos((atuais) =>
      atuais.map((contato, posicao) =>
        posicao === index ? { ...contato, [field]: value } : contato,
      ),
    );
  }

  function addContact() {
    setContatos((atuais) => [...atuais, emptyClientContact()]);
  }

  function removeContact(index: number) {
    setContatos((atuais) =>
      atuais.length === 1
        ? [emptyClientContact()]
        : atuais.filter((_, posicao) => posicao !== index),
    );
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="md"
      scroll="paper"
      onClose={() => {
        if (!ocupado) aoFechar();
      }}
      slotProps={{
        paper: {
          sx: {
            borderRadius: "12px",
            boxShadow: "0 12px 48px rgba(15,23,42,.12)",
          },
        },
      }}
    >
      <DialogTitle component="div" sx={{ px: { xs: 2, md: 2.5 }, py: 1.75 }}>
        <Stack
          direction="row"
          sx={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <Stack spacing={0.5}>
            <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>
              Editar cadastro
            </Typography>
          </Stack>
          <IconButton
            aria-label="Fechar edição"
            onClick={aoFechar}
            disabled={ocupado}
          >
            <X size={20} />
          </IconButton>
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent
        sx={{
          p: { xs: 2, md: 2.5 },
          bgcolor: "#fff",
          "& .MuiOutlinedInput-root": { borderRadius: "8px" },
          "& .MuiOutlinedInput-root:not(.MuiInputBase-multiline)": {
            height: 40,
          },
          "& .MuiInputLabel-root": { fontSize: 13 },
          "& .MuiInputBase-input": { fontSize: 13.5 },
        }}
      >
        <FeedbackToast
          open={Boolean(erro)}
          title="Não foi possível salvar o cadastro"
          message={erro}
          variant="error"
          onClose={() => setErro("")}
        />
        {carregando ? (
          !erro && (
            <CircularProgress aria-label="Carregando cadastro para editar" />
          )
        ) : isMobile ? (
          <Box
            component="form"
            id={formId}
            onSubmit={salvar}
            sx={
              isMobile
                ? {
                    "& .MuiPaper-root": { boxShadow: "none", bgcolor: "#fff" },
                    "&& .MuiTextField-root .MuiOutlinedInput-root": {
                      borderRadius: "8px",
                    },
                    "&& .MuiTextField-root .MuiOutlinedInput-root:not(.MuiInputBase-multiline)":
                      { height: 40 },
                    "& .MuiButton-root": {
                      minHeight: 40,
                      borderRadius: "8px",
                      fontWeight: 600,
                    },
                    "&& .MuiInputLabel-root": { fontSize: 13, fontWeight: 400 },
                    "&& .MuiInputBase-input, && .MuiSelect-select": {
                      fontSize: 13.5,
                      fontWeight: 400,
                    },
                    "& .MuiButton-outlined": {
                      color: "#475569",
                      bgcolor: "#fff",
                      borderColor: "#cbd5e1",
                      "&:hover": { bgcolor: "#f8fafc", borderColor: "#94a3b8" },
                    },
                    "& .MuiButton-contained:not(.Mui-disabled)": {
                      bgcolor: "#ff5805",
                      boxShadow: "none",
                      "&:hover": { bgcolor: "#e94f00", boxShadow: "none" },
                    },
                  }
                : undefined
            }
          >
            <Stack spacing={2}>
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 2, md: 2.5 },
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  bgcolor: "#f8fafc",
                  ...(isMobile
                    ? { p: 0, border: 0, borderRadius: 0, bgcolor: "#fff" }
                    : {}),
                }}
              >
                <Stack spacing={2}>
                  {!isMobile && (
                    <Box>
                      <Typography
                        sx={{ color: "#1f2937", fontSize: 14, fontWeight: 700 }}
                      >
                        Preenchimento por CNPJ
                      </Typography>
                      <Typography
                        sx={{ mt: 0.5, color: "#64748b", fontSize: 12.5 }}
                      >
                        Consulte os dados da empresa ou preencha os campos
                        abaixo manualmente.
                      </Typography>
                    </Box>
                  )}
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "minmax(0, 1fr)",
                        sm: "minmax(0, 1fr) auto",
                      },
                      gap: 1.5,
                      alignItems: "start",
                    }}
                  >
                    <TextField
                      size="small"
                      label={isMobile ? "CNPJ" : "CNPJ (opcional)"}
                      value={form.document}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          document: formatCnpj(event.target.value),
                        }))
                      }
                      placeholder="00.000.000/0000-00"
                      sx={campoCadastroSx}
                    />

                    <Button
                      type="button"
                      variant={isMobile ? "outlined" : "contained"}
                      disabled={ocupado}
                      startIcon={
                        buscando ? (
                          <CircularProgress size={16} color="inherit" />
                        ) : (
                          <Search size={17} />
                        )
                      }
                      onClick={buscarCnpj}
                      sx={{
                        minHeight: 44,
                        px: 2.25,
                        borderRadius: "8px",
                        bgcolor: crmPalette.orange,
                        fontWeight: 700,
                        textTransform: "none",
                        whiteSpace: "nowrap",
                        boxShadow: "none",
                        "&:hover": {
                          bgcolor: crmPalette.orangeDark,
                          boxShadow: "none",
                        },
                      }}
                    >
                      {buscando ? "Buscando..." : "Buscar CNPJ"}
                    </Button>
                  </Box>
                </Stack>
              </Paper>

              {cnpjError && <Alert severity="warning">{cnpjError}</Alert>}
              <CamposComplementaresCadastro
                modalidade={modalidade}
                setModalidade={setModalidade}
                etapa={etapa}
                setEtapa={setEtapa}
                comerciais={comerciais}
                setComerciais={setComerciais}
                foto={foto}
                setFoto={setFoto}
                desabilitado={ocupado}
              />
              {!!cadastro.documents.length && (
                <Alert severity="info">
                  {cadastro.documents.length} documento(s) anexado(s).
                </Alert>
              )}

              <ClientFormSection
                isMobile={isMobile}
                title={
                  isMobile ? "Dados da empresa" : "Dados fiscais e cadastrais"
                }
                description="Informações principais da empresa."
                icon={<Building2 size={20} />}
              >
                <FieldGrid>
                  <TextField
                    size="small"
                    label="Razão social"
                    value={form.legalName}
                    onBlur={() =>
                      setForm((current) => ({
                        ...current,
                        legalName: formatarNomeCadastro(current.legalName),
                      }))
                    }
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        legalName: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Nome fantasia"
                    value={form.tradeName}
                    onBlur={() =>
                      setForm((current) => ({
                        ...current,
                        tradeName: formatarNomeCadastro(current.tradeName),
                      }))
                    }
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        tradeName: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Empresa / Grupo"
                    value={form.companyName}
                    onBlur={() =>
                      setForm((current) => ({
                        ...current,
                        companyName: formatarNomeCadastro(current.companyName),
                      }))
                    }
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        companyName: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="CNAE"
                    value={form.cnae}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        cnae: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Inscrição estadual"
                    value={form.stateRegistration}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        stateRegistration: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Atividade comercial"
                    value={form.businessActivity}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        businessActivity: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <CampoSegmento
                    form={form}
                    setForm={setForm}
                    desabilitado={salvando}
                  />
                  <TextField
                    size="small"
                    label="Site / link"
                    value={form.siteUrl || ""}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        siteUrl: event.target.value,
                      }))
                    }
                    helperText="URL completa, iniciando com https://"
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Regime tributário"
                    value={form.taxRegime}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        taxRegime: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    type="date"
                    label="Data de cadastro"
                    value={form.registrationDate}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        registrationDate: event.target.value,
                      }))
                    }
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    select
                    label="Status"
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        status: event.target.value as LeadStatus,
                      }))
                    }
                    sx={campoCadastroSx}
                  >
                    <MenuItem value="PENDENTE">Pendente</MenuItem>
                    <MenuItem value="ATIVO">Ativo</MenuItem>
                    <MenuItem value="INATIVO">Inativo</MenuItem>
                  </TextField>
                </FieldGrid>
              </ClientFormSection>

              <ClientFormSection
                isMobile={isMobile}
                title="Endereço"
                description="Localização fiscal ou operacional."
                icon={<MapPin size={20} />}
              >
                <FieldGrid>
                  <TextField
                    size="small"
                    label="CEP"
                    value={form.zipCode}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        zipCode: event.target.value,
                      }))
                    }
                    placeholder="00000-000"
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Rua / Logradouro"
                    value={form.street}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        street: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Número"
                    value={form.number}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        number: event.target.value,
                      }))
                    }
                    placeholder="Número ou S/N"
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Complemento"
                    value={form.complement}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        complement: event.target.value,
                      }))
                    }
                    placeholder="Sala, bloco, galpão..."
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Bairro"
                    value={form.neighborhood}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        neighborhood: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    label="Cidade"
                    value={form.city}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        city: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  />

                  <TextField
                    size="small"
                    select
                    label="Estado"
                    value={form.state}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        state: event.target.value,
                      }))
                    }
                    sx={campoCadastroSx}
                  >
                    {brazilianStates.map((state) => (
                      <MenuItem key={state} value={state}>
                        {state}
                      </MenuItem>
                    ))}
                  </TextField>
                </FieldGrid>
              </ClientFormSection>

              <ClientFormSection
                isMobile={isMobile}
                title="Contatos"
                description="O primeiro contato será tratado como principal."
                icon={<UsersRound size={20} />}
              >
                <Stack spacing={2}>
                  {contatos.map((contact, index) => (
                    <Paper
                      key={index}
                      elevation={0}
                      sx={{
                        p: 2,
                        border: "1px solid",
                        borderColor: index === 0 ? "#fed7aa" : "divider",
                        borderRadius: "14px",
                        bgcolor: index === 0 ? "#fffaf7" : "#ffffff",
                      }}
                    >
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={1.5}
                        sx={{
                          mb: 1.75,
                          alignItems: { xs: "stretch", sm: "center" },
                          justifyContent: "space-between",
                        }}
                      >
                        <Chip
                          label={
                            index === 0
                              ? "Contato principal"
                              : `Contato ${index + 1}`
                          }
                          size="small"
                          sx={{
                            width: "fit-content",
                            borderRadius: "8px",
                            bgcolor: index === 0 ? "#ffedd5" : "#f1f5f9",
                            color:
                              index === 0 ? crmPalette.orangeDark : "#475569",
                            fontWeight: 700,
                          }}
                        />

                        <Button
                          type="button"
                          variant="text"
                          color="error"
                          startIcon={<Trash2 size={16} />}
                          onClick={() => removeContact(index)}
                          disabled={
                            contatos.length === 1 &&
                            !Object.values(contact).some(Boolean)
                          }
                          sx={{
                            alignSelf: { xs: "flex-start", sm: "center" },
                            borderRadius: "10px",
                            fontWeight: 800,
                            textTransform: "none",
                          }}
                        >
                          Remover
                        </Button>
                      </Stack>

                      <FieldGrid>
                        <TextField
                          size="small"
                          label="Nome do contato"
                          value={contact.name}
                          onChange={(event) =>
                            updateContact(index, "name", event.target.value)
                          }
                          sx={campoCadastroSx}
                        />

                        <TextField
                          size="small"
                          label="Cargo / Função"
                          value={contact.role}
                          onChange={(event) =>
                            updateContact(index, "role", event.target.value)
                          }
                          sx={campoCadastroSx}
                        />

                        <TextField
                          size="small"
                          type="email"
                          label="E-mail"
                          value={contact.email}
                          onChange={(event) =>
                            updateContact(index, "email", event.target.value)
                          }
                          sx={campoCadastroSx}
                        />

                        <TextField
                          size="small"
                          label="Telefone"
                          value={contact.phone}
                          onChange={(event) =>
                            updateContact(index, "phone", event.target.value)
                          }
                          sx={campoCadastroSx}
                        />

                        <TextField
                          size="small"
                          label="Observações do contato"
                          multiline
                          minRows={2}
                          value={contact.notes}
                          onChange={(event) =>
                            updateContact(index, "notes", event.target.value)
                          }
                          sx={{
                            ...campoCadastroSx,
                            gridColumn: { xs: "auto", md: "1 / -1" },
                          }}
                        />
                      </FieldGrid>
                    </Paper>
                  ))}

                  <Button
                    type="button"
                    variant="outlined"
                    startIcon={<PlusCircle size={17} />}
                    onClick={addContact}
                    sx={{
                      minHeight: 42,
                      width: "fit-content",
                      borderRadius: "10px",
                      borderColor: "#fed7aa",
                      color: "#9a3412",
                      fontWeight: 700,
                      textTransform: "none",
                      "&:hover": { borderColor: "#f97316", bgcolor: "#ffedd5" },
                    }}
                  >
                    Adicionar contato
                  </Button>
                </Stack>
              </ClientFormSection>

              <ClientFormSection
                isMobile={isMobile}
                title="Documentos"
                description="Contratos, cartões CNPJ, comprovantes ou planilhas."
                icon={<FileText size={20} />}
              >
                <Paper
                  elevation={0}
                  sx={{
                    p: 2,
                    border: "1px dashed #cbd5e1",
                    borderRadius: "14px",
                    bgcolor: "#f8fafc",
                  }}
                >
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={2}
                    sx={{ alignItems: { xs: "stretch", sm: "center" } }}
                  >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      {!isMobile && (
                        <Typography
                          sx={{
                            color: "#334155",
                            fontSize: 14,
                            fontWeight: 700,
                          }}
                        >
                          Inserir documentos
                        </Typography>
                      )}
                      <Typography
                        sx={{ mt: 0.35, color: "#64748b", fontSize: 13 }}
                      >
                        {arquivos.length > 0
                          ? `${arquivos.length} arquivo(s) selecionado(s).`
                          : "Nenhum arquivo selecionado."}
                      </Typography>
                    </Box>

                    <Button
                      component="label"
                      variant="outlined"
                      startIcon={<UploadCloud size={17} />}
                      sx={{
                        minHeight: 42,
                        borderRadius: "10px",
                        borderColor: "#fed7aa",
                        color: "#9a3412",
                        fontWeight: 700,
                        textTransform: "none",
                        "&:hover": {
                          borderColor: "#f97316",
                          bgcolor: "#ffedd5",
                        },
                      }}
                    >
                      Selecionar arquivos
                      <Box
                        component="input"
                        type="file"
                        multiple
                        onChange={(event: ChangeEvent<HTMLInputElement>) =>
                          setArquivos(Array.from(event.target.files ?? []))
                        }
                        sx={{
                          clip: "rect(0 0 0 0)",
                          clipPath: "inset(50%)",
                          height: 1,
                          overflow: "hidden",
                          position: "absolute",
                          bottom: 0,
                          left: 0,
                          whiteSpace: "nowrap",
                          width: 1,
                        }}
                      />
                    </Button>
                  </Stack>

                  {arquivos.length > 0 ? (
                    <>
                      <Divider sx={{ my: 1.75 }} />
                      <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{ flexWrap: "wrap" }}
                      >
                        {arquivos.map((file) => (
                          <Chip
                            key={`${file.name}-${file.size}`}
                            label={file.name}
                            size="small"
                            onDelete={() =>
                              setArquivos((current) =>
                                current.filter(
                                  (currentFile) =>
                                    !(
                                      currentFile.name === file.name &&
                                      currentFile.size === file.size
                                    ),
                                ),
                              )
                            }
                            sx={{
                              maxWidth: "100%",
                              borderRadius: "8px",
                              bgcolor: "#ffffff",
                              color: "#334155",
                              fontSize: 12,
                              fontWeight: 700,
                              "& .MuiChip-label": {
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              },
                            }}
                          />
                        ))}
                      </Stack>
                    </>
                  ) : null}
                </Paper>
              </ClientFormSection>

              <TextField
                size="small"
                label="Observações"
                multiline
                minRows={4}
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Observações cadastrais, histórico ou contexto comercial."
                sx={campoCadastroSx}
              />

              {!isMobile && (
                <Alert
                  severity="info"
                  sx={{
                    borderRadius: "12px",
                    bgcolor: "#f8fafc",
                    color: "#475569",
                    "& .MuiAlert-icon": { color: crmPalette.orange },
                  }}
                >
                  Revise os dados da empresa e os contatos antes de salvar o
                  cadastro.
                </Alert>
              )}
            </Stack>
          </Box>
        ) : (
          <ClientForm
            id={formId}
            compacto={false}
            form={form}
            setForm={setForm}
            contacts={contatos}
            setContacts={setContatos}
            documentFiles={arquivos}
            setDocumentFiles={setArquivos}
            loading={salvando}
            searchingCnpj={buscando}
            cnpjError={cnpjError}
            onSearchCnpj={buscarCnpj}
            onSubmit={salvar}
            camposIniciais={
              <Stack spacing={2}>
                <CamposComplementaresCadastro
                  modalidade={modalidade}
                  setModalidade={setModalidade}
                  etapa={etapa}
                  setEtapa={setEtapa}
                  comerciais={comerciais}
                  setComerciais={setComerciais}
                  foto={foto}
                  setFoto={setFoto}
                  desabilitado={ocupado}
                />
                {!!cadastro.documents.length && (
                  <Alert severity="info">
                    {cadastro.documents.length} documento(s) anexado(s).
                  </Alert>
                )}
              </Stack>
            }
          />
        )}
      </DialogContent>
      <DialogActions
        disableSpacing
        sx={{
          px: { xs: 2, md: 2.5 },
          py: 1.75,
          gap: 1.25,
          flexShrink: 0,
          flexDirection: { xs: "column-reverse", sm: "row" },
          borderTop: "1px solid #e2e8f0",
          bgcolor: "#fff",
          "& .MuiButton-root": { width: { xs: "100%", sm: "auto" } },
        }}
      >
        <Button
          type="button"
          variant="outlined"
          disabled={ocupado}
          onClick={aoFechar}
          sx={{
            minHeight: 44,
            borderRadius: "10px",
            fontWeight: 800,
            textTransform: "none",
          }}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          form={formId}
          variant="contained"
          disabled={ocupado || carregando}
          startIcon={
            salvando ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <PlusCircle size={17} />
            )
          }
          sx={{
            minHeight: 44,
            px: 2.5,
            borderRadius: "10px",
            bgcolor: crmPalette.orange,
            fontWeight: 700,
            textTransform: "none",
            boxShadow: "none",
            "&:hover": { bgcolor: crmPalette.orangeDark, boxShadow: "none" },
          }}
        >
          {salvando ? "Salvando..." : "Salvar alterações"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
