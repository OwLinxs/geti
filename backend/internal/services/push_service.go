package services

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"

	webpush "github.com/SherClockHolmes/webpush-go"
	"github.com/pmfb/sige-ti/internal/config"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/repositories"
)

// PushService gerencia as inscrições Web Push e o envio de notificações push
// aos técnicos. Push é best-effort: falhas nunca quebram a operação principal.
type PushService struct {
	repo repositories.PushInscricaoRepository
	cfg  *config.Config
}

func NewPushService(repo repositories.PushInscricaoRepository, cfg *config.Config) *PushService {
	return &PushService{repo: repo, cfg: cfg}
}

// Habilitado indica se o Web Push está configurado (par de chaves VAPID).
func (s *PushService) Habilitado() bool {
	return s.cfg.VAPIDPublicKey != "" && s.cfg.VAPIDPrivateKey != ""
}

// ChavePublica devolve a chave pública VAPID (usada pelo frontend ao inscrever).
func (s *PushService) ChavePublica() string {
	return s.cfg.VAPIDPublicKey
}

// Inscrever grava/atualiza a inscrição de um usuário (idempotente por endpoint).
func (s *PushService) Inscrever(usuarioID uint, endpoint, p256dh, auth, userAgent string) error {
	ev := NovoErroValidacao()
	if strings.TrimSpace(endpoint) == "" {
		ev.Add("endpoint", "Inscrição inválida.")
	}
	if strings.TrimSpace(p256dh) == "" || strings.TrimSpace(auth) == "" {
		ev.Add("keys", "Chaves da inscrição ausentes.")
	}
	if ev.TemErros() {
		return ev
	}
	if len(userAgent) > 255 {
		userAgent = userAgent[:255]
	}
	return s.repo.Upsert(&models.PushInscricao{
		UsuarioID: usuarioID,
		Endpoint:  endpoint,
		P256dh:    p256dh,
		Auth:      auth,
		UserAgent: userAgent,
	})
}

// Desinscrever remove a inscrição pelo endpoint (logout/revogação no navegador).
func (s *PushService) Desinscrever(endpoint string) error {
	return s.repo.RemoverPorEndpoint(endpoint)
}

// CargaPush é o corpo JSON entregue ao service worker do navegador.
type CargaPush struct {
	Titulo    string `json:"titulo"`
	Mensagem  string `json:"mensagem"`
	RecursoID uint   `json:"recurso_id,omitempty"`
	Tipo      string `json:"tipo,omitempty"`
}

// Enviar dispara uma notificação push a todos os dispositivos dos usuários
// informados. Assíncrono e tolerante a falhas; remove inscrições expiradas.
func (s *PushService) Enviar(usuarioIDs []uint, carga CargaPush) {
	if !s.Habilitado() || len(usuarioIDs) == 0 {
		return
	}
	inscricoes, err := s.repo.ListarPorUsuarios(usuarioIDs)
	if err != nil {
		log.Printf("[push] falha ao listar inscrições: %v", err)
		return
	}
	if len(inscricoes) == 0 {
		return
	}
	corpo, err := json.Marshal(carga)
	if err != nil {
		return
	}
	go func(inscricoes []models.PushInscricao, corpo []byte) {
		for _, ins := range inscricoes {
			resp, err := webpush.SendNotification(corpo, &webpush.Subscription{
				Endpoint: ins.Endpoint,
				Keys: webpush.Keys{
					P256dh: ins.P256dh,
					Auth:   ins.Auth,
				},
			}, &webpush.Options{
				Subscriber:      s.cfg.VAPIDSubject,
				VAPIDPublicKey:  s.cfg.VAPIDPublicKey,
				VAPIDPrivateKey: s.cfg.VAPIDPrivateKey,
				TTL:             60,
			})
			if err != nil {
				log.Printf("[push] erro ao enviar: %v", err)
				continue
			}
			// 404/410 = inscrição expirada/cancelada → remove.
			if resp.StatusCode == http.StatusNotFound ||
				resp.StatusCode == http.StatusGone {
				if err := s.repo.RemoverPorEndpoint(ins.Endpoint); err != nil {
					log.Printf("[push] falha ao remover inscrição expirada: %v", err)
				}
			}
			resp.Body.Close()
		}
	}(inscricoes, corpo)
}
