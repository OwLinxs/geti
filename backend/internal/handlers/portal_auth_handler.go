package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/pmfb/sige-ti/internal/middlewares"
	"github.com/pmfb/sige-ti/internal/services"
)

// PortalAuthHandler expõe o login e o primeiro acesso do portal do solicitante
// (servidor). Realm separado do login da equipe.
type PortalAuthHandler struct {
	auth *services.ServidorAuthService
}

func NewPortalAuthHandler(auth *services.ServidorAuthService) *PortalAuthHandler {
	return &PortalAuthHandler{auth: auth}
}

type portalPrimeiroAcessoRequest struct {
	Matricula string `json:"matricula"`
	Email     string `json:"email"`
	Senha     string `json:"senha"`
}

// PrimeiroAcesso define a senha do servidor (admin já liberou e cadastrou o
// e-mail).
func (h *PortalAuthHandler) PrimeiroAcesso(c *gin.Context) {
	var req portalPrimeiroAcessoRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	c.Set(middlewares.CtxAuditEmail, req.Email)
	res, err := h.auth.PrimeiroAcesso(req.Matricula, req.Email, req.Senha)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, res)
}

type portalLoginRequest struct {
	Email string `json:"email"`
	Senha string `json:"senha"`
}

// Login autentica o servidor por e-mail + senha.
func (h *PortalAuthHandler) Login(c *gin.Context) {
	var req portalLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		erroBind(c, err)
		return
	}
	c.Set(middlewares.CtxAuditEmail, req.Email)
	res, err := h.auth.LoginServidor(req.Email, req.Senha)
	if err != nil {
		responderErro(c, err)
		return
	}
	c.JSON(http.StatusOK, res)
}
