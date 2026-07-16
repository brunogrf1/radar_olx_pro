// background.js - O Trabalhador Invisível (Modo Sniper)

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.tipo === "NOTIFICACAO_PREMIUM") {
    chrome.notifications.create({
      type: "basic",
      // Um pixel transparente em base64 apenas para o Chrome não dar erro de ícone ausente
      iconUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
      title: "🌟 ACHADO PREMIUM NA OLX!",
      message: `${request.titulo}\nPor apenas: ${request.preco}`,
      priority: 2
    });
  }
});