package handlers

import (
	"crypto/subtle"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/pmfb/sige-ti/internal/middlewares"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/services"
)

// ItemFotoHandler expõe as fotos de um item: upload/listagem/exclusão (com
// login) e a entrega do arquivo por link assinado (público, sem login).
type ItemFotoHandler struct {
	svc    *services.ItemFotoService
	secret string
}

func NewItemFotoHandler(svc *services.ItemFotoService, secret string) *ItemFotoHandler {
	return &ItemFotoHandler{svc: svc, secret: secret}
}

// fotoResposta é a foto serializada com a URL assinada para exibição.
type fotoResposta struct {
	models.ItemFoto
	URL string `json:"url"`
}

func (h *ItemFotoHandler) comURL(f models.ItemFoto) fotoResposta {
	sig := services.AssinaturaFotoItem(h.secret, f.ItemID, f.ID)
	url := fmt.Sprintf("/midia-item/%d/%d?sig=%s", f.ItemID, f.ID, sig)
	return fotoResposta{ItemFoto: f, URL: url}
}

// Listar devolve as fotos do item com suas URLs assinadas.
func (h *ItemFotoHandler) Listar(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	fotos, err := h.svc.Listar(id)
	if err != nil {
		responderErro(c, err)
		return
	}
	resp := make([]fotoResposta, 0, len(fotos))
	for _, f := range fotos {
		resp = append(resp, h.comURL(f))
	}
	c.JSON(http.StatusOK, resp)
}

// Upload recebe o arquivo (campo "arquivo") e grava a foto do item.
func (h *ItemFotoHandler) Upload(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	fh, err := c.FormFile("arquivo")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"erro": "Envie um arquivo no campo 'arquivo'."})
		return
	}
	var usuarioID *uint
	if uid, ok := middlewares.UsuarioIDDoContexto(c); ok {
		usuarioID = &uid
	}
	foto, err := h.svc.Adicionar(id, fh, c.PostForm("legenda"), usuarioID)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusCreated, h.comURL(*foto))
}

// Excluir remove uma foto do item.
func (h *ItemFotoHandler) Excluir(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	fotoID, ok := parseID(c, "fotoId")
	if !ok {
		return
	}
	if err := h.svc.Excluir(id, fotoID); err != nil {
		responderErro(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// Servir entrega o arquivo da foto validando a assinatura (link público).
func (h *ItemFotoHandler) Servir(c *gin.Context) {
	id, ok := parseID(c, "id")
	if !ok {
		return
	}
	fotoID, ok := parseID(c, "fotoId")
	if !ok {
		return
	}
	esperado := services.AssinaturaFotoItem(h.secret, id, fotoID)
	if subtle.ConstantTimeCompare([]byte(c.Query("sig")), []byte(esperado)) != 1 {
		c.JSON(http.StatusForbidden, gin.H{"erro": "assinatura inválida"})
		return
	}
	foto, err := h.svc.Buscar(id, fotoID)
	if err != nil {
		responderErro(c, err)
		return
	}
	servirAnexo(c, foto.Tipo, foto.Nome, foto.Caminho)
}
