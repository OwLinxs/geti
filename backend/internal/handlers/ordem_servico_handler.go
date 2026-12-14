package handlers

import (
	"encoding/csv"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/pmfb/sige-ti/internal/middlewares"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/repositories"
	"github.com/pmfb/sige-ti/internal/services"
)

type OrdemServicoHandler struct {
	svc *services.OrdemServicoService
}

func NewOrdemServicoHandler(svc *services.OrdemServicoService) *OrdemServicoHandler {
	return &OrdemServicoHandler{svc: svc}
}

type ordemServicoRequest struct {
	ItemID                   uint   `json:"item_id"`
	EquipamentoDescricao     string `json:"equipamento_descricao"`
	EquipamentoIdentificacao string `json:"equipamento_identificacao"`
	SetorID                  *uint  `json:"setor_id"`
	CategoriaChamadoID       *uint  `json:"categoria_chamado_id"`
	SolicitanteID            *uint  `json:"solicitante_id"`
	UnidadeID                *uint  `json:"unidade_id"`
	SolicitanteNome          string `json:"solicitante_nome"`
	SolicitanteContato       string `json:"solicitante_contato"`
	DefeitoRelatado          string `json:"defeito_relatado"`
	Diagnostico              string `json:"diagnostico"`
	SolucaoAplicada          string `json:"solucao_aplicada"`
	Prioridade               string          `json:"prioridade"`
	TecnicoID                *uint           `json:"tecnico_id"`
	Atributos                []atributoReq   `json:"atributos"`
}

// atributoReq é o valor de um campo customizado enviado na abertura da OS.
type atributoReq struct {
	CampoID uint   `json:"campo_id"`
	Valor   string `json:"valor"`
}

func mapAtributos(in []atributoReq) []services.AtributoChamado {
	if len(in) == 0 {
		return nil
	}
	out := make([]services.AtributoChamado, 0, len(in))
	for _, a := range in {
		out = append(out, services.AtributoChamado{CampoID: a.CampoID, Valor: a.Valor})
	}
	return out
}

func (r ordemServicoRequest) toEntrada() services.EntradaOS {
	return services.EntradaOS{
		ItemID:                   r.ItemID,
		EquipamentoDescricao:     r.EquipamentoDescricao,
		EquipamentoIdentificacao: r.EquipamentoIdentificacao,
		SetorID:                  r.SetorID,
		CategoriaChamadoID:       r.CategoriaChamadoID,
		SolicitanteID:            r.SolicitanteID,
		UnidadeID:                r.UnidadeID,
		SolicitanteNome:          r.SolicitanteNome,
		SolicitanteContato:       r.SolicitanteContato,
		DefeitoRelatado:          r.DefeitoRelatado,
		Diagnostico:              r.Diagnostico,
		SolucaoAplicada:          r.SolucaoAplicada,
		Prioridade:               r.Prioridade,
		TecnicoID:                r.TecnicoID,
		Atributos:                mapAtributos(r.Atributos),
	}
}

func (h *OrdemServicoHandler) Criar(c *gin.Context) {
	var req ordemServicoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	entrada := req.toEntrada()
	entrada.AbertoPorID, _ = middlewares.UsuarioIDDoContexto(c)
	// Abertura manual pela equipe exige os campos completos.
	entrada.ExigirCompletos = true

	os, err := h.svc.Criar(entrada)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusCreated, os)
}

type desdobrarRequest struct {
	ItemID                   uint   `json:"item_id"`
	EquipamentoDescricao     string `json:"equipamento_descricao"`
	EquipamentoIdentificacao string `json:"equipamento_identificacao"`
	DefeitoRelatado          string `json:"defeito_relatado"`
}

// Desdobrar abre uma OS irmã para um segundo equipamento do mesmo chamado.
func (h *OrdemServicoHandler) Desdobrar(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req desdobrarRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	entrada := services.EntradaOS{
		ItemID:                   req.ItemID,
		EquipamentoDescricao:     req.EquipamentoDescricao,
		EquipamentoIdentificacao: req.EquipamentoIdentificacao,
		DefeitoRelatado:          req.DefeitoRelatado,
	}
	abertoPorID, _ := middlewares.UsuarioIDDoContexto(c)
	os, err := h.svc.Desdobrar(id, entrada, abertoPorID)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusCreated, os)
}

// Relacionadas lista as outras OS do mesmo atendimento (grupo).
func (h *OrdemServicoHandler) Relacionadas(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	lista, err := h.svc.ListarDoGrupo(id)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, lista)
}

type definirContatoRequest struct {
	Contato string `json:"contato"`
	Nome    string `json:"nome"`
}

// DefinirContato grava o contato de WhatsApp do solicitante (chamar o contato).
func (h *OrdemServicoHandler) DefinirContato(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req definirContatoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	os, err := h.svc.DefinirContato(id, req.Contato, req.Nome)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, os)
}

func (h *OrdemServicoHandler) Atualizar(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req ordemServicoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	os, err := h.svc.Atualizar(id, req.toEntrada())
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, os)
}

type atribuirRequest struct {
	TecnicoID *uint `json:"tecnico_id"`
}

// AtribuirTecnico define o técnico do chamado. Sem tecnico_id no corpo, atribui
// ao próprio usuário logado ("atribuir a mim").
func (h *OrdemServicoHandler) AtribuirTecnico(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req atribuirRequest
	_ = c.ShouldBindJSON(&req)
	var tecnicoID uint
	if req.TecnicoID != nil {
		tecnicoID = *req.TecnicoID
	} else {
		tecnicoID, _ = middlewares.UsuarioIDDoContexto(c)
	}
	os, err := h.svc.AtribuirTecnico(id, tecnicoID)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, os)
}

type classificarRequest struct {
	SetorID            *uint   `json:"setor_id"`
	CategoriaChamadoID *uint   `json:"categoria_chamado_id"`
	Prioridade         *string `json:"prioridade"`
}

// Classificar define o departamento e a categoria do chamado.
func (h *OrdemServicoHandler) Classificar(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req classificarRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	os, err := h.svc.Classificar(id, req.SetorID, req.CategoriaChamadoID, req.Prioridade)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, os)
}

func (h *OrdemServicoHandler) Listar(c *gin.Context) {
	f := repositories.FiltroOrdemServico{
		Status:    c.Query("status"),
		TecnicoID: queryUint(c, "tecnico_id"),
		Busca:     c.Query("q"),
		De:        parseDataQuery(c.Query("de"), false),
		Ate:       parseDataQuery(c.Query("ate"), true),
		Pagina:    queryInt(c, "pagina", 1),
		Tamanho:   queryInt(c, "tamanho", 20),
	}
	lista, total, err := h.svc.Listar(f)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"dados":   lista,
		"total":   total,
		"pagina":  f.Pagina,
		"tamanho": f.Tamanho,
	})
}

// Exportar devolve os chamados (filtrados) em CSV.
func (h *OrdemServicoHandler) Exportar(c *gin.Context) {
	f := repositories.FiltroOrdemServico{
		Status:    c.Query("status"),
		TecnicoID: queryUint(c, "tecnico_id"),
		De:        parseDataQuery(c.Query("de"), false),
		Ate:       parseDataQuery(c.Query("ate"), true),
		Pagina:    1,
		Tamanho:   100000,
	}
	lista, _, err := h.svc.Listar(f)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.Header("Content-Disposition", "attachment; filename=\"chamados.csv\"")
	c.Header("Content-Type", "text/csv; charset=utf-8")
	c.Writer.WriteString("\xEF\xBB\xBF") // BOM para acentos no Excel
	w := csv.NewWriter(c.Writer)
	_ = w.Write([]string{
		"Numero", "Assunto/Equipamento", "Status", "Prioridade", "Categoria",
		"Solicitante", "Tecnico", "Aberto em", "Concluido em",
	})
	fmtData := func(t interface{ Format(string) string }) string {
		return t.Format("02/01/2006 15:04")
	}
	for i := range lista {
		os := &lista[i]
		categoria := ""
		if os.CategoriaChamado != nil {
			categoria = os.CategoriaChamado.Nome
		}
		solic := os.SolicitanteNomeSnapshot
		if solic == "" && os.AbertoPor != nil {
			solic = os.AbertoPor.Nome
		}
		tecnico := ""
		if os.Tecnico != nil {
			tecnico = os.Tecnico.Nome
		}
		concluido := ""
		if os.DataConclusao != nil {
			concluido = fmtData(os.DataConclusao)
		}
		_ = w.Write([]string{
			os.Numero, os.EquipamentoSnapshot, string(os.Status),
			string(os.Prioridade), categoria, solic, tecnico,
			fmtData(&os.DataAbertura), concluido,
		})
	}
	w.Flush()
}

func (h *OrdemServicoHandler) Dashboard(c *gin.Context) {
	d, err := h.svc.Dashboard()
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, d)
}

func (h *OrdemServicoHandler) ListarEventos(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	eventos, err := h.svc.ListarEventos(id)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, eventos)
}

func (h *OrdemServicoHandler) BuscarPorID(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	os, err := h.svc.BuscarPorID(id)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, os)
}

type statusRequest struct {
	Status string `json:"status"`
}

func (h *OrdemServicoHandler) DefinirStatus(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req statusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	os, err := h.svc.DefinirStatus(id, models.StatusOS(req.Status))
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, os)
}

type passoRequest struct {
	Descricao  string `json:"descricao"`
	Concluido  bool   `json:"concluido"`
	Observacao string `json:"observacao"`
}

type passosRequest struct {
	Passos []passoRequest `json:"passos"`
}

func (h *OrdemServicoHandler) SalvarPassos(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req passosRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	entradas := make([]services.PassoEntrada, 0, len(req.Passos))
	for _, p := range req.Passos {
		entradas = append(entradas, services.PassoEntrada{
			Descricao:  p.Descricao,
			Concluido:  p.Concluido,
			Observacao: p.Observacao,
		})
	}
	os, err := h.svc.SalvarPassos(id, entradas)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, os)
}

func (h *OrdemServicoHandler) Excluir(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	if err := h.svc.Excluir(id); err != nil {
		responderErro(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

type documentoRequest struct {
	PassosExtra []string `json:"passos_extra"`
}

// Documento gera o PDF da OS. Aceita passos_extra no corpo para acrescentar
// itens ao checklist apenas na impressão.
func (h *OrdemServicoHandler) Documento(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req documentoRequest
	// Corpo opcional: sem body, gera com o checklist salvo.
	_ = c.ShouldBindJSON(&req)

	pdf, os, err := h.svc.GerarPDF(id, req.PassosExtra)
	if err != nil {
		responderErro(c, err)
		return
	}
	nome := fmt.Sprintf("ordem-servico-%s.pdf", os.Numero)
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s\"", nome))
	c.Data(http.StatusOK, "application/pdf", pdf)
}
