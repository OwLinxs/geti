package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/pmfb/sige-ti/internal/middlewares"
	"github.com/pmfb/sige-ti/internal/services"
)

type PushHandler struct {
	svc *services.PushService
}

func NewPushHandler(svc *services.PushService) *PushHandler {
	return &PushHandler{svc: svc}
}

// ChavePublica devolve a chave pública VAPID (e se o push está habilitado).
func (h *PushHandler) ChavePublica(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"habilitado":    h.svc.Habilitado(),
		"chave_publica": h.svc.ChavePublica(),
	})
}

// inscricaoRequest segue o formato de PushSubscription.toJSON() do navegador.
type inscricaoRequest struct {
	Endpoint string `json:"endpoint"`
	Keys     struct {
		P256dh string `json:"p256dh"`
		Auth   string `json:"auth"`
	} `json:"keys"`
}

func (h *PushHandler) Inscrever(c *gin.Context) {
	var req inscricaoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	usuarioID, _ := middlewares.UsuarioIDDoContexto(c)
	err := h.svc.Inscrever(
		usuarioID,
		req.Endpoint,
		req.Keys.P256dh,
		req.Keys.Auth,
		c.Request.UserAgent(),
	)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

type desinscreverRequest struct {
	Endpoint string `json:"endpoint"`
}

func (h *PushHandler) Desinscrever(c *gin.Context) {
	var req desinscreverRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	if err := h.svc.Desinscrever(req.Endpoint); err != nil {
		responderErro(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
