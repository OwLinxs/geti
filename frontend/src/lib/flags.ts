// Feature flags do frontend. Ajustáveis por variável de ambiente (Vite).

// WhatsApp (integração ZapGov) temporariamente desligado na UI. O backend e a
// integração continuam intactos; para reativar, defina VITE_WHATSAPP_ATIVO=true
// no build do frontend.
export const WHATSAPP_ATIVO = import.meta.env.VITE_WHATSAPP_ATIVO === "true";
