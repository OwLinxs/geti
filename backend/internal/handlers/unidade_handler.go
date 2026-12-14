package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/pmfb/sige-ti/internal/services"
)

type UnidadeHandler struct {
	svc *services.UnidadeService
}

func NewUnidadeHandler(svc *services.UnidadeService) *UnidadeHandler {
	return &UnidadeHandler{svc: svc}
}

type unidadeRequest struct {
	Nome       string `json:"nome"`
	Sigla      string `json:"sigla"`
	Endereco   string `json:"endereco"`
	Telefone   string `json:"telefone"`
	Observacao string `json:"observacao"`
	Ativo      *bool  `json:"ativo"`
}

func (r unidadeRequest) toEntrada() services.EntradaUnidade {
	// Ativo ausente no corpo = true (unidade nasce ativa).
	ativo := true
	if r.Ativo != nil {
		ativo = *r.Ativo
	}
	return services.EntradaUnidade{
		Nome:       r.Nome,
		Sigla:      r.Sigla,
		Endereco:   r.Endereco,
		Telefone:   r.Telefone,
		Observacao: r.Observacao,
		Ativo:      ativo,
	}
}

// Listar retorna as unidades. ?ativas=1 filtra apenas as ativas (abertura de
// chamado); sem o parâmetro retorna todas (tela de cadastro).
func (h *UnidadeHandler) Listar(c *gin.Context) {
	apenasAtivas := c.Query("ativas") == "1"
	us, err := h.svc.Listar(apenasAtivas)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, us)
}

func (h *UnidadeHandler) Criar(c *gin.Context) {
	var req unidadeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	u, err := h.svc.Criar(req.toEntrada())
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusCreated, u)
}

func (h *UnidadeHandler) BuscarPorID(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	u, err := h.svc.BuscarPorID(id)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, u)
}

func (h *UnidadeHandler) Atualizar(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req unidadeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	u, err := h.svc.Atualizar(id, req.toEntrada())
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, u)
}

func (h *UnidadeHandler) Remover(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	if err := h.svc.Remover(id); err != nil {
		responderErro(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
