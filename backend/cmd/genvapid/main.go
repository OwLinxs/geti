// Comando utilitário: gera um par de chaves VAPID para o Web Push.
// Uso: go run ./cmd/genvapid  → imprime as variáveis para o .env.
package main

import (
	"fmt"

	webpush "github.com/SherClockHolmes/webpush-go"
)

func main() {
	priv, pub, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		panic(err)
	}
	fmt.Println("# Cole no .env do backend (mantenha a privada em segredo):")
	fmt.Printf("VAPID_PUBLIC_KEY=%s\n", pub)
	fmt.Printf("VAPID_PRIVATE_KEY=%s\n", priv)
	fmt.Println("VAPID_SUBJECT=mailto:ti@prefeitura.gov.br")
}
