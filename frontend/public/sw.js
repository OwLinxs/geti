/* Service worker do SIGE-TI: habilita instalação (PWA) e Web Push.
   Mantido simples e sem cache offline por ora (foco em push). */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Recebe o push e mostra a notificação. A carga JSON vem do backend
// (CargaPush): { titulo, mensagem, recurso_id, tipo }.
self.addEventListener("push", (event) => {
  let dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch {
    dados = { titulo: "SIGE-TI", mensagem: event.data ? event.data.text() : "" };
  }
  const titulo = dados.titulo || "SIGE-TI";
  const opcoes = {
    body: dados.mensagem || "",
    icon: "/favicon.svg",
    badge: "/favicon.svg",
    data: { recurso_id: dados.recurso_id, tipo: dados.tipo },
    tag: dados.recurso_id ? "os-" + dados.recurso_id : undefined,
    renotify: !!dados.recurso_id,
  };
  event.waitUntil(self.registration.showNotification(titulo, opcoes));
});

// Clique na notificação: abre/foca o chamado correspondente.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rid = event.notification.data && event.notification.data.recurso_id;
  const url = rid ? "/manutencao/" + rid : "/manutencao";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((janelas) => {
        for (const janela of janelas) {
          if ("focus" in janela) {
            if ("navigate" in janela) janela.navigate(url);
            return janela.focus();
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(url);
      })
  );
});
