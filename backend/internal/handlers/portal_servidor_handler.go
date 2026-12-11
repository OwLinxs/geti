package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/pmfb/sige-ti/internal/middlewares"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/repositories"
	"github.com/pmfb/sige-ti/internal/services"
)

// PortalServidorHandler é o portal do solicitante autenticado como SERVIDOR.
// Escopo garantido pelo SolicitanteID: o servidor só enxerga os próprios
// chamados — inclusive os abertos pela equipe em nome dele.
type PortalServidorHandler struct {
	osSvc    *services.OrdemServicoService
	msgSvc   *services.MensagemService
	catSvc   *services.CategoriaChamadoService
	campoSvc *services.CampoCategoriaChamadoService
	srvSvc   *services.ServidorService
}

func NewPortalServidorHandler(
	osSvc *services.OrdemServicoService,
	msgSvc *services.MensagemService,
	catSvc *services.CategoriaChamadoService,
	campoSvc *services.CampoCategoriaChamadoService,
	srvSvc *services.ServidorService,
) *PortalServidorHandler {
	return &PortalServidorHandler{osSvc: osSvc, msgSvc: msgSvc, catSvc: catSvc, campoSvc: campoSvc, srvSvc: srvSvc}
}

// carregarProprio busca o chamado e garante que pertence ao servidor logado.
// Caso contrário responde 404 (não revela chamados de terceiros).
func (h *PortalServidorHandler) carregarProprio(c *gin.Context) (*models.OrdemServico, bool) {
	id, ok := parseID(c, "id")
	if !ok {
		return nil, false
	}
	sid, _ := middlewares.ServidorIDDoContexto(c)
	os, err := h.osSvc.BuscarPorID(id)
	if err != nil {
		responderErro(c, err)
		return nil, false
	}
	if os.SolicitanteID == nil || *os.SolicitanteID != sid {
		c.JSON(http.StatusNotFound, gin.H{"erro": "Chamado não encontrado."})
		return nil, false
	}
	return os, true
}

// Eu devolve os dados do servidor logado.
func (h *PortalServidorHandler) Eu(c *gin.Context) {
	sid, _ := middlewares.ServidorIDDoContexto(c)
	srv, err := h.srvSvc.BuscarPorID(sid)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, srv)
}

// Categorias lista as categorias de chamado ativas (para o servidor escolher ao
// abrir). Leitura liberada no portal.
func (h *PortalServidorHandler) Categorias(c *gin.Context) {
	cats, err := h.catSvc.Listar(true)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, cats)
}

// CamposCategoria lista os campos customizados de uma categoria (para o servidor
// preencher ao abrir o chamado).
func (h *PortalServidorHandler) CamposCategoria(c *gin.Context) {
	categoriaID, ok := parseID(c, "id")
	if !ok {
		return
	}
	campos, err := h.campoSvc.ListarPorCategoria(categoriaID)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, campos)
}

type portalAbrirRequest struct {
	Assunto              string        `json:"assunto"`
	DefeitoRelatado      string        `json:"defeito_relatado"`
	EquipamentoDescricao string        `json:"equipamento_descricao"`
	CategoriaChamadoID   *uint         `json:"categoria_chamado_id"`
	Atributos            []atributoReq `json:"atributos"`
}

// Abrir cria um chamado em nome do próprio servidor.
func (h *PortalServidorHandler) Abrir(c *gin.Context) {
	var req portalAbrirRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	sid, _ := middlewares.ServidorIDDoContexto(c)
	os, err := h.osSvc.AbrirViaPortalServidor(services.EntradaOS{
		Assunto:              req.Assunto,
		DefeitoRelatado:      req.DefeitoRelatado,
		EquipamentoDescricao: req.EquipamentoDescricao,
		CategoriaChamadoID:   req.CategoriaChamadoID,
		Atributos:            mapAtributos(req.Atributos),
	}, sid)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusCreated, os)
}

// Listar devolve os chamados do próprio servidor (paginado, filtro status).
func (h *PortalServidorHandler) Listar(c *gin.Context) {
	sid, _ := middlewares.ServidorIDDoContexto(c)
	f := repositories.FiltroOrdemServico{
		SolicitanteID: &sid,
		Status:        c.Query("status"),
		Pagina:        queryInt(c, "pagina", 1),
		Tamanho:       queryInt(c, "tamanho", 20),
	}
	lista, total, err := h.osSvc.Listar(f)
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

func (h *PortalServidorHandler) BuscarPorID(c *gin.Context) {
	os, ok := h.carregarProprio(c)
	if !ok {
		return
	}
	c.JSON(http.StatusOK, os)
}

func (h *PortalServidorHandler) ListarEventos(c *gin.Context) {
	os, ok := h.carregarProprio(c)
	if !ok {
		return
	}
	eventos, err := h.osSvc.ListarEventos(os.ID)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, eventos)
}

func (h *PortalServidorHandler) ListarMensagens(c *gin.Context) {
	os, ok := h.carregarProprio(c)
	if !ok {
		return
	}
	msgs, err := h.msgSvc.ListarPublicasPorOS(os.ID)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, msgs)
}

func (h *PortalServidorHandler) EnviarMensagem(c *gin.Context) {
	os, ok := h.carregarProprio(c)
	if !ok {
		return
	}
	arquivo, _ := c.FormFile("arquivo")
	// Autor é o servidor (sem AutorID de usuário — AutorID fica nulo).
	msg, err := h.msgSvc.Enviar(services.EntradaMensagem{
		OrdemServicoID: os.ID,
		AutorNome:      middlewares.NomeDoContexto(c),
		AutorTipo:      models.AutorServidor,
		Texto:          c.PostForm("texto"),
		Arquivo:        arquivo,
	})
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusCreated, msg)
}

type portalAvaliacaoRequest struct {
	Nota       int    `json:"nota"`
	Comentario string `json:"comentario"`
}

func (h *PortalServidorHandler) Avaliar(c *gin.Context) {
	os, ok := h.carregarProprio(c)
	if !ok {
		return
	}
	var req portalAvaliacaoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	r, err := h.osSvc.Avaliar(os.ID, req.Nota, req.Comentario)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, r)
}

type portalReabrirRequest struct {
	Motivo string `json:"motivo"`
}

func (h *PortalServidorHandler) Reabrir(c *gin.Context) {
	os, ok := h.carregarProprio(c)
	if !ok {
		return
	}
	var req portalReabrirRequest
	_ = c.ShouldBindJSON(&req)
	r, err := h.osSvc.Reabrir(os.ID, req.Motivo)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, r)
}

func (h *PortalServidorHandler) BaixarAnexo(c *gin.Context) {
	os, ok := h.carregarProprio(c)
	if !ok {
		return
	}
	msgID, ok := parseID(c, "msgId")
	if !ok {
		return
	}
	m, err := h.msgSvc.BuscarAnexo(os.ID, msgID)
	if err != nil {
		responderErro(c, err)
		return
	}
	servirAnexo(c, m.AnexoTipo, m.AnexoNome, m.AnexoCaminho)
}
