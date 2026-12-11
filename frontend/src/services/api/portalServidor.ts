import { apiPortal } from "./portalClient";
import { limpar, type AbrirChamadoPayload, type ChamadoMensagens } from "./index";
import type {
  CampoCategoriaChamado,
  CategoriaChamado,
  MensagemChamado,
  OrdemServico,
  RespostaPaginada,
  ResultadoLoginServidor,
  Servidor,
} from "@/types";

// Autenticação do portal do solicitante (servidor). Realm separado da equipe.
export const portalAuthApi = {
  login: (email: string, senha: string) =>
    apiPortal
      .post<ResultadoLoginServidor>("/portal/auth/login", { email, senha })
      .then((r) => r.data),
  primeiroAcesso: (matricula: string, email: string, senha: string) =>
    apiPortal
      .post<ResultadoLoginServidor>("/portal/auth/primeiro-acesso", {
        matricula,
        email,
        senha,
      })
      .then((r) => r.data),
  eu: () => apiPortal.get<Servidor>("/portal/servidor/eu").then((r) => r.data),
};

const BASE = "/portal/servidor/chamados";

// Chamados do próprio servidor (escopo garantido no backend por SolicitanteID).
export const portalServidorApi = {
  categorias: () =>
    apiPortal
      .get<CategoriaChamado[]>("/portal/servidor/categorias")
      .then((r) => r.data),
  camposCategoria: (categoriaId: number) =>
    apiPortal
      .get<CampoCategoriaChamado[]>(
        `/portal/servidor/categorias/${categoriaId}/campos`
      )
      .then((r) => r.data),
  listar: (f: { status?: string; pagina?: number; tamanho?: number } = {}) =>
    apiPortal
      .get<RespostaPaginada<OrdemServico>>(BASE, { params: limpar(f) })
      .then((r) => r.data),
  abrir: (p: AbrirChamadoPayload) =>
    apiPortal.post<OrdemServico>(BASE, p).then((r) => r.data),
  buscarPorId: (id: number) =>
    apiPortal.get<OrdemServico>(`${BASE}/${id}`).then((r) => r.data),
  avaliar: (id: number, nota: number, comentario: string) =>
    apiPortal
      .post<OrdemServico>(`${BASE}/${id}/avaliacao`, { nota, comentario })
      .then((r) => r.data),
  reabrir: (id: number, motivo: string) =>
    apiPortal
      .post<OrdemServico>(`${BASE}/${id}/reabrir`, { motivo })
      .then((r) => r.data),
};

// Mensagens do chamado no realm do servidor (usa o client do portal).
export const portalServidorMensagens: ChamadoMensagens = {
  listar: (osId) =>
    apiPortal
      .get<MensagemChamado[]>(`${BASE}/${osId}/mensagens`)
      .then((r) => r.data),
  enviar: (osId, dados) => {
    const form = new FormData();
    form.append("texto", dados.texto);
    if (dados.arquivo) form.append("arquivo", dados.arquivo);
    return apiPortal
      .post<MensagemChamado>(`${BASE}/${osId}/mensagens`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  baixarAnexo: (osId, msgId) =>
    apiPortal
      .get(`${BASE}/${osId}/mensagens/${msgId}/anexo`, { responseType: "blob" })
      .then((r) => r.data as Blob),
};
