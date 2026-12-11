import { pushApi } from "@/services/api";

// Suporte a Web Push depende de service worker + Push API + Notification.
export function pushSuportado(): boolean {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// Registra o service worker (idempotente). Retorna o registration pronto.
export async function registrarServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    await navigator.serviceWorker.register("/sw.js");
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

// Converte a chave pública VAPID (base64url) para o Uint8Array exigido pelo
// subscribe().
function base64ParaUint8(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export type EstadoPush = "indisponivel" | "negado" | "ativo" | "inativo";

// Estado atual: permissão do navegador + se já existe inscrição.
export async function estadoPush(): Promise<EstadoPush> {
  if (!pushSuportado()) return "indisponivel";
  if (Notification.permission === "denied") return "negado";
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return "inativo";
  const sub = await reg.pushManager.getSubscription();
  return sub ? "ativo" : "inativo";
}

// Pede permissão, inscreve no PushManager e registra no backend.
// Lança Error com mensagem amigável quando não dá para ativar.
export async function ativarPush(): Promise<void> {
  if (!pushSuportado()) {
    throw new Error("Este navegador não suporta notificações push.");
  }
  const dados = await pushApi.chavePublica();
  if (!dados.habilitado || !dados.chave_publica) {
    throw new Error("Notificações push não estão configuradas no servidor.");
  }
  const permissao = await Notification.requestPermission();
  if (permissao !== "granted") {
    throw new Error("Permissão de notificação negada.");
  }
  const reg = await registrarServiceWorker();
  if (!reg) throw new Error("Não foi possível registrar o service worker.");

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64ParaUint8(
        dados.chave_publica
      ) as BufferSource,
    });
  }
  await pushApi.inscrever(sub.toJSON());
}

// Cancela a inscrição no navegador e remove do backend.
export async function desativarPush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => undefined);
  await pushApi.desinscrever(endpoint).catch(() => undefined);
}
