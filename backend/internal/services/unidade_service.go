package services

import (
	"strings"

	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/repositories"
)

type UnidadeService struct {
	repo repositories.UnidadeRepository
}

func NewUnidadeService(repo repositories.UnidadeRepository) *UnidadeService {
	return &UnidadeService{repo: repo}
}

type EntradaUnidade struct {
	Nome       string
	Sigla      string
	Endereco   string
	Telefone   string
	Observacao string
	Ativo      bool
}

func (s *UnidadeService) Criar(in EntradaUnidade) (*models.Unidade, error) {
	if err := validarUnidade(in); err != nil {
		return nil, err
	}
	u := &models.Unidade{
		Nome:       strings.TrimSpace(in.Nome),
		Sigla:      strings.TrimSpace(in.Sigla),
		Endereco:   strings.TrimSpace(in.Endereco),
		Telefone:   strings.TrimSpace(in.Telefone),
		Observacao: strings.TrimSpace(in.Observacao),
		Ativo:      in.Ativo,
	}
	if err := s.repo.Criar(u); err != nil {
		return nil, err
	}
	return u, nil
}

// Listar retorna as unidades; apenasAtivas filtra as desativadas (usado na
// abertura de chamado).
func (s *UnidadeService) Listar(apenasAtivas bool) ([]models.Unidade, error) {
	return s.repo.Listar(apenasAtivas)
}

func (s *UnidadeService) BuscarPorID(id uint) (*models.Unidade, error) {
	u, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	return u, nil
}

func (s *UnidadeService) Atualizar(id uint, in EntradaUnidade) (*models.Unidade, error) {
	u, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if err := validarUnidade(in); err != nil {
		return nil, err
	}
	u.Nome = strings.TrimSpace(in.Nome)
	u.Sigla = strings.TrimSpace(in.Sigla)
	u.Endereco = strings.TrimSpace(in.Endereco)
	u.Telefone = strings.TrimSpace(in.Telefone)
	u.Observacao = strings.TrimSpace(in.Observacao)
	u.Ativo = in.Ativo
	if err := s.repo.Atualizar(u); err != nil {
		return nil, err
	}
	return u, nil
}

func (s *UnidadeService) Remover(id uint) error {
	if _, err := s.repo.BuscarPorID(id); err != nil {
		return traduzErroRepo(err)
	}
	n, err := s.repo.ContarChamados(id)
	if err != nil {
		return err
	}
	if n > 0 {
		ev := NovoErroValidacao()
		ev.Add("unidade", "Não é possível remover: existem chamados vinculados a esta unidade. Desative-a para ocultá-la das novas aberturas.")
		return ev
	}
	return s.repo.Remover(id)
}

func validarUnidade(in EntradaUnidade) error {
	if strings.TrimSpace(in.Nome) == "" {
		ev := NovoErroValidacao()
		ev.Add("nome", "Informe o nome da unidade.")
		return ev
	}
	return nil
}
