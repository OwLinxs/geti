package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/services"
)

type CampoCategoriaChamadoHandler struct {
	svc *services.CampoCategoriaChamadoService
}

func NewCampoCategoriaChamadoHandler(svc *services.CampoCategoriaChamadoService) *CampoCategoriaChamadoHandler {
	return &CampoCategoriaChamadoHandler{svc: svc}
}

type campoChamadoRequest struct {
	Nome        string           `json:"nome"`
	Tipo        models.TipoCampo `json:"tipo"`
	Opcoes      string           `json:"opcoes"`
	Obrigatorio bool             `json:"obrigatorio"`
	Ordem       int              `json:"ordem"`
}

// Listar devolve os campos customizados de uma categoria de chamado (rota
// aninhada em /categorias-chamado/:id/campos).
func (h *CampoCategoriaChamadoHandler) Listar(c *gin.Context) {
	categoriaID, ok := parseID(c, "id")
	if !ok {
		return
	}
	campos, err := h.svc.ListarPorCategoria(categoriaID)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, campos)
}

func (h *CampoCategoriaChamadoHandler) Criar(c *gin.Context) {
	categoriaID, ok := parseID(c, "id")
	if !ok {
		return
	}
	var req campoChamadoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	campo, err := h.svc.Criar(services.EntradaCampoChamado{
		CategoriaChamadoID: categoriaID,
		Nome:               req.Nome,
		Tipo:               req.Tipo,
		Opcoes:             req.Opcoes,
		Obrigatorio:        req.Obrigatorio,
		Ordem:              req.Ordem,
	})
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusCreated, campo)
}

func (h *CampoCategoriaChamadoHandler) Atualizar(c *gin.Context) {
	id, ok := parseID(c, "campoId")
	if !ok {
		return
	}
	var req campoChamadoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	campo, err := h.svc.Atualizar(id, services.EntradaCampoChamado{
		Nome:        req.Nome,
		Tipo:        req.Tipo,
		Opcoes:      req.Opcoes,
		Obrigatorio: req.Obrigatorio,
		Ordem:       req.Ordem,
	})
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, campo)
}

func (h *CampoCategoriaChamadoHandler) Remover(c *gin.Context) {
	id, ok := parseID(c, "campoId")
	if !ok {
		return
	}
	if err := h.svc.Remover(id); err != nil {
		responderErro(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
