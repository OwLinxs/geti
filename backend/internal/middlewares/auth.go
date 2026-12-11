package middlewares

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/services"
)

const (
	ctxUsuarioID  = "usuario_id"
	ctxPerfil     = "perfil"
	ctxNome       = "usuario_nome"
	ctxServidorID = "servidor_id"
)

// tokenDoHeader extrai o token "Bearer" do header Authorization.
func tokenDoHeader(c *gin.Context) (string, bool) {
	header := c.GetHeader("Authorization")
	if header == "" {
		abortar(c, http.StatusUnauthorized, "Autenticação necessária.")
		return "", false
	}
	partes := strings.SplitN(header, " ", 2)
	if len(partes) != 2 || !strings.EqualFold(partes[0], "Bearer") {
		abortar(c, http.StatusUnauthorized, "Formato de token inválido. Use 'Bearer <token>'.")
		return "", false
	}
	return strings.TrimSpace(partes[1]), true
}

// Autenticacao valida o token JWT da EQUIPE/usuário e injeta as claims no
// contexto. Rejeita tokens do portal do servidor (Tipo="servidor") — um token
// de solicitante nunca acessa rotas de usuário/equipe.
func Autenticacao(auth *services.AuthService) gin.HandlerFunc {
	return func(c *gin.Context) {
		tok, ok := tokenDoHeader(c)
		if !ok {
			return
		}
		claims, err := auth.ValidarToken(tok)
		if err != nil {
			abortar(c, http.StatusUnauthorized, "Token inválido ou expirado.")
			return
		}
		// Isolamento de realm: token de servidor não vale aqui.
		if claims.Tipo != "" || claims.UsuarioID == 0 {
			abortar(c, http.StatusUnauthorized, "Token inválido para esta área.")
			return
		}

		c.Set(ctxUsuarioID, claims.UsuarioID)
		c.Set(ctxPerfil, claims.Perfil)
		c.Set(ctxNome, claims.Nome)
		c.Next()
	}
}

// AutenticacaoServidor valida o token JWT do PORTAL DO SOLICITANTE
// (Tipo="servidor") e injeta o id/nome do servidor no contexto. Rejeita tokens
// de equipe/usuário.
func AutenticacaoServidor(auth *services.AuthService) gin.HandlerFunc {
	return func(c *gin.Context) {
		tok, ok := tokenDoHeader(c)
		if !ok {
			return
		}
		claims, err := auth.ValidarToken(tok)
		if err != nil {
			abortar(c, http.StatusUnauthorized, "Token inválido ou expirado.")
			return
		}
		if claims.Tipo != services.TokenServidor || claims.ServidorID == 0 {
			abortar(c, http.StatusUnauthorized, "Token inválido para o portal.")
			return
		}
		c.Set(ctxServidorID, claims.ServidorID)
		c.Set(ctxNome, claims.Nome)
		c.Next()
	}
}

// ExigirPerfil garante que o usuário tenha um dos perfis permitidos.
func ExigirPerfil(perfis ...models.Perfil) gin.HandlerFunc {
	permitidos := make(map[models.Perfil]bool, len(perfis))
	for _, p := range perfis {
		permitidos[p] = true
	}
	return func(c *gin.Context) {
		perfil, ok := PerfilDoContexto(c)
		if !ok || !permitidos[perfil] {
			abortar(c, http.StatusForbidden, "Você não tem permissão para esta operação.")
			return
		}
		c.Next()
	}
}

// SomenteAdministrador é um atalho para ExigirPerfil(administrador).
func SomenteAdministrador() gin.HandlerFunc {
	return ExigirPerfil(models.PerfilAdministrador)
}

// SomenteEquipe restringe o acesso à equipe de T.I. (administrador ou
// operador), barrando solicitantes (usuários finais).
func SomenteEquipe() gin.HandlerFunc {
	return ExigirPerfil(models.PerfilAdministrador, models.PerfilOperador)
}

// UsuarioIDDoContexto recupera o ID do usuário autenticado.
func UsuarioIDDoContexto(c *gin.Context) (uint, bool) {
	v, ok := c.Get(ctxUsuarioID)
	if !ok {
		return 0, false
	}
	id, ok := v.(uint)
	return id, ok
}

// ServidorIDDoContexto recupera o ID do servidor autenticado no portal.
func ServidorIDDoContexto(c *gin.Context) (uint, bool) {
	v, ok := c.Get(ctxServidorID)
	if !ok {
		return 0, false
	}
	id, ok := v.(uint)
	return id, ok
}

// PerfilDoContexto recupera o perfil do usuário autenticado.
func PerfilDoContexto(c *gin.Context) (models.Perfil, bool) {
	v, ok := c.Get(ctxPerfil)
	if !ok {
		return "", false
	}
	p, ok := v.(models.Perfil)
	return p, ok
}

// NomeDoContexto recupera o nome do usuário autenticado (para auditoria).
func NomeDoContexto(c *gin.Context) string {
	v, ok := c.Get(ctxNome)
	if !ok {
		return ""
	}
	nome, _ := v.(string)
	return nome
}

func abortar(c *gin.Context, status int, msg string) {
	c.AbortWithStatusJSON(status, gin.H{"erro": msg})
}
