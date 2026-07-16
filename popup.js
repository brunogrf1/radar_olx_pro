document.addEventListener('DOMContentLoaded', () => {
  mostrarPainelPrincipal();
});


document.getElementById('btn-abrir-config').addEventListener('click', () => {
  const painel = document.getElementById('area-config');
  painel.style.display = painel.style.display === 'block' ? 'none' : 'block';
});


document.getElementById('btn-salvar-config').addEventListener('click', () => {
  const margem = document.getElementById('conf-margem').value;
  const vip = document.getElementById('conf-vip').value;
  const sniper = document.getElementById('conf-sniper').checked;

  chrome.storage.local.set({ 
    confMargem: margem || "10", 
    confVip: vip || "",
    confSniper: sniper
  }, () => {
    const msg = document.getElementById('msg-salvo');
    msg.style.display = 'block';
    
    setTimeout(() => {
        msg.style.display = 'none';
        

        chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
          if(tabs[0].url.includes("olx.com.br")) {
             chrome.tabs.reload(tabs[0].id);
          }
        });
    }, 1500);
  });
});

function mostrarPainelPrincipal() {
  carregarDadosDaExtensao();
  

  chrome.storage.local.get(['confMargem', 'confVip', 'confSniper'], (dados) => {
    document.getElementById('conf-margem').value = dados.confMargem || "10";
    document.getElementById('conf-vip').value = dados.confVip || "";
    document.getElementById('conf-sniper').checked = dados.confSniper || false;
  });
}

function carregarDadosDaExtensao() {
  chrome.storage.local.get(['achados', 'mediaAtual'], function(data) {
    if (data.mediaAtual) {
      document.getElementById('valor-media').innerText = data.mediaAtual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }
    const lista = document.getElementById('lista-achados');
    if (data.achados && data.achados.length > 0) {
      lista.innerHTML = ''; 
      data.achados.forEach(item => {
        const li = document.createElement('li');
        li.className = 'item-achado';
        li.innerHTML = `<div class="titulo-achado">${item.titulo}</div><div class="preco-achado">${item.preco}</div>`;
        li.addEventListener('click', () => { chrome.tabs.create({ url: item.url }); });
        lista.appendChild(li);
      });
    }
  });
}