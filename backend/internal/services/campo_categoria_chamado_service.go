package services

import (
	"fmt"
	"strings"

	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/repositories"
)

// CampoCategoriaChamadoService gerencia os campos customizados (preenchidos na
// abertura) de cada categoria de chamado.
type CampoCategoriaChamadoService struct {
	repo    repositories.CampoCategoriaChamadoRepository
	catRepo repositories.CategoriaChamadoRepository
}

func NewCampoCategoriaChamadoService(
	repo repositories.CampoCategoriaChamadoRepository,
	catRepo repositories.CategoriaChamadoRepository,
) *CampoCategoriaChamadoService {
	return &CampoCategoriaChamadoService{repo: repo, catRepo: catRepo}
}

// EntradaCampoChamado reúne os dados de criação/edição de um campo.
type EntradaCampoChamado struct {
	CategoriaChamadoID uint
	Nome               string
	Tipo               models.TipoCampo
	Opcoes             string
	Obrigatorio        bool
	Ordem              int
}

func (s *CampoCategoriaChamadoService) ListarPorCategoria(categoriaID uint) ([]models.CampoCategoriaChamado, error) {
	return s.repo.ListarPorCategoria(categoriaID)
}

func (s *CampoCategoriaChamadoService) validar(in EntradaCampoChamado) error {
	ev := NovoErroValidacao()
	if strings.TrimSpace(in.Nome) == "" {
		ev.Add("nome", "Informe o nome do campo.")
	}
	if !models.TipoCampoValido(in.Tipo) {
		ev.Add("tipo", "Tipo de campo inválido.")
	}
	if in.Tipo == models.CampoLista && strings.TrimSpace(in.Opcoes) == "" {
		ev.Add("opcoes", "Informe ao menos uma opção para o campo do tipo lista.")
	}
	if ev.TemErros() {
		return ev
	}
	return nil
}

func (s *CampoCategoriaChamadoService) Criar(in EntradaCampoChamado) (*models.CampoCategoriaChamado, error) {
	if _, err := s.catRepo.BuscarPorID(in.CategoriaChamadoID); err != nil {
		return nil, traduzErroRepo(err)
	}
	if in.Tipo == "" {
		in.Tipo = models.CampoTexto
	}
	if err := s.validar(in); err != nil {
		return nil, err
	}
	chave, err := s.chaveUnica(in.CategoriaChamadoID, in.Nome, 0)
	if err != nil {
		return nil, err
	}
	c := &models.CampoCategoriaChamado{
		CategoriaChamadoID: in.CategoriaChamadoID,
		Nome:               strings.TrimSpace(in.Nome),
		Chave:              chave,
		Tipo:               in.Tipo,
		Opcoes:             strings.TrimSpace(in.Opcoes),
		Obrigatorio:        in.Obrigatorio,
		Ordem:              in.Ordem,
	}
	if err := s.repo.Criar(c); err != nil {
		return nil, err
	}
	return c, nil
}

func (s *CampoCategoriaChamadoService) Atualizar(id uint, in EntradaCampoChamado) (*models.CampoCategoriaChamado, error) {
	c, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if in.Tipo == "" {
		in.Tipo = models.CampoTexto
	}
	if err := s.validar(in); err != nil {
		return nil, err
	}
	// A chave permanece estável (não quebra os atributos já gravados).
	c.Nome = strings.TrimSpace(in.Nome)
	c.Tipo = in.Tipo
	c.Opcoes = strings.TrimSpace(in.Opcoes)
	c.Obrigatorio = in.Obrigatorio
	c.Ordem = in.Ordem
	if err := s.repo.Atualizar(c); err != nil {
		return nil, err
	}
	return c, nil
}

func (s *CampoCategoriaChamadoService) Remover(id uint) error {
	if _, err := s.repo.BuscarPorID(id); err != nil {
		return traduzErroRepo(err)
	}
	return s.repo.Remover(id)
}

// chaveUnica gera uma chave slug única dentro da categoria (reusa gerarChaveCampo).
func (s *CampoCategoriaChamadoService) chaveUnica(categoriaID uint, nome string, ignorarID uint) (string, error) {
	base := gerarChaveCampo(nome)
	if base == "" {
		base = "campo"
	}
	existentes, err := s.repo.ListarPorCategoria(categoriaID)
	if err != nil {
		return "", err
	}
	usadas := map[string]bool{}
	for _, c := range existentes {
		if c.ID == ignorarID {
			continue
		}
		usadas[c.Chave] = true
	}
	chave := base
	for i := 2; usadas[chave]; i++ {
		chave = fmt.Sprintf("%s_%d", base, i)
	}
	return chave, nil
}
