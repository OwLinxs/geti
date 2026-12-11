package services

import (
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/repositories"
	"golang.org/x/crypto/bcrypt"
)

// ServidorAuthService autentica o servidor no portal do solicitante. É um realm
// separado do login da equipe: emite tokens com Tipo="servidor" (nunca com
// perfil de equipe), de modo que o middleware da equipe os rejeite.
//
// Segurança: as mensagens de erro são genéricas — nunca revelam se a matrícula
// existe, se o e-mail confere ou se o acesso está liberado (evita enumeração).
type ServidorAuthService struct {
	repo     repositories.ServidorRepository
	segredo  []byte
	expiraEm time.Duration
}

func NewServidorAuthService(repo repositories.ServidorRepository, segredo string, expiraEm time.Duration) *ServidorAuthService {
	return &ServidorAuthService{repo: repo, segredo: []byte(segredo), expiraEm: expiraEm}
}

// ResultadoLoginServidor é devolvido após autenticação bem-sucedida no portal.
type ResultadoLoginServidor struct {
	Token    string           `json:"token"`
	ExpiraEm time.Time        `json:"expira_em"`
	Servidor *models.Servidor `json:"servidor"`
}

const senhaMinima = 8

// erroAcesso devolve um erro de validação genérico (não vaza qual verificação
// falhou).
func erroAcesso(msg string) *ErroValidacao {
	ev := NovoErroValidacao()
	ev.Add("acesso", msg)
	return ev
}

// PrimeiroAcesso define a senha do servidor no primeiro acesso. Exige que o
// admin já tenha liberado o portal (AcessoPortal) e cadastrado o e-mail; o
// servidor prova a identidade informando matrícula + e-mail e escolhe a senha.
// Só funciona enquanto a senha ainda não foi definida.
func (s *ServidorAuthService) PrimeiroAcesso(matricula, email, senha string) (*ResultadoLoginServidor, error) {
	matricula = strings.TrimSpace(matricula)
	email = strings.ToLower(strings.TrimSpace(email))
	if len(senha) < senhaMinima {
		return nil, erroAcesso("A senha deve ter ao menos 8 caracteres.")
	}

	const generico = "Não foi possível liberar o acesso. Confira a matrícula e o e-mail, ou procure o setor de T.I."

	srv, err := s.repo.BuscarPorMatricula(matricula)
	if err != nil {
		return nil, erroAcesso(generico)
	}
	// Todas as condições caem na mesma mensagem genérica.
	if !srv.Ativo || !srv.AcessoPortal ||
		srv.Email == nil || !strings.EqualFold(strings.TrimSpace(*srv.Email), email) {
		return nil, erroAcesso(generico)
	}
	if srv.SenhaHash != "" {
		return nil, erroAcesso("O acesso já foi configurado. Use 'Entrar' ou peça ao T.I. para redefinir a senha.")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(senha), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}
	agora := time.Now().UTC()
	srv.SenhaHash = string(hash)
	srv.SenhaDefinidaEm = &agora
	if err := s.repo.Atualizar(srv); err != nil {
		return nil, err
	}
	return s.emitir(srv)
}

// LoginServidor autentica por e-mail + senha.
func (s *ServidorAuthService) LoginServidor(email, senha string) (*ResultadoLoginServidor, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	srv, err := s.repo.BuscarPorEmail(email)
	if err != nil {
		return nil, ErrNaoAutorizado
	}
	if !srv.Ativo || !srv.AcessoPortal || srv.SenhaHash == "" {
		return nil, ErrNaoAutorizado
	}
	if bcrypt.CompareHashAndPassword([]byte(srv.SenhaHash), []byte(senha)) != nil {
		return nil, ErrNaoAutorizado
	}
	return s.emitir(srv)
}

func (s *ServidorAuthService) emitir(srv *models.Servidor) (*ResultadoLoginServidor, error) {
	exp := time.Now().UTC().Add(s.expiraEm)
	email := ""
	if srv.Email != nil {
		email = *srv.Email
	}
	claims := Claims{
		Nome:       srv.Nome,
		Tipo:       TokenServidor,
		ServidorID: srv.ID,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   email,
			IssuedAt:  jwt.NewNumericDate(time.Now().UTC()),
			ExpiresAt: jwt.NewNumericDate(exp),
			Issuer:    "sige-ti",
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	assinado, err := token.SignedString(s.segredo)
	if err != nil {
		return nil, err
	}
	// Não devolve o hash (json:"-"), mas zera por segurança defensiva.
	srv.SenhaHash = ""
	return &ResultadoLoginServidor{Token: assinado, ExpiraEm: exp, Servidor: srv}, nil
}
