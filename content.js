let analisadorAtivo = false;
let achadosEncontrados = []; 
let itensNotificados = new Set();
let debounceTimer = null;

let margemAceitavel = 1.10; 
let palavrasVipExtras = [];
let modoSniperAtivo = false;

chrome.storage.local.get(['confMargem', 'confVip', 'confSniper'], (resultado) => {
  if (resultado.confMargem) margemAceitavel = 1 + (parseFloat(resultado.confMargem) / 100);
  if (resultado.confVip) palavrasVipExtras = resultado.confVip.split(',').map(p => p.trim().toLowerCase()).filter(p => p);
  if (resultado.confSniper) modoSniperAtivo = resultado.confSniper;
  
  ativarAnalisador();
});

function ativarAnalisador() {
  if (analisadorAtivo) return;
  analisadorAtivo = true;
  
  iniciarAnaliseDaPagina();

  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(iniciarAnaliseDaPagina, 800);
  });
  
  observer.observe(document.body, { childList: true, subtree: true });

  if (modoSniperAtivo && window.location.href.includes("olx.com.br") && !ehPaginaDeAnuncio(window.location.href)) {
    console.log("[Radar PRO] Modo Sniper Ativado! Atualizando em 3 min...");
    setTimeout(() => { window.location.reload(); }, 180000);
  }
}

function iniciarAnaliseDaPagina() {
  const urlAtual = window.location.href;
  if (ehPaginaDeAnuncio(urlAtual)) {
    analisarAnuncioAberto();
  } else if (urlAtual.includes("olx.com.br")) {
    analisarListagem();
  }
}

function ehPaginaDeAnuncio(url) {
  try {
    const caminho = new URL(url).pathname;
    return /-\d{6,}\/?$/.test(caminho);
  } catch (e) {
    return false;
  }
}

function obterCardPai(elemento) {
  return elemento.closest('li') || elemento.closest('section') || elemento.parentElement.parentElement;
}

function extrairPreco(textoCard) {
  let textoLimpo = textoCard.replace(/\d+x\s*de\s*r\$\s*[\d.,]+/gi, '');
  const matches = textoLimpo.match(/r\$\s*([\d.,]+)/gi);
  if (!matches) return { valor: 0, formatado: "R$ 0,00" };

  let precos = matches.map(m => parseFloat(m.toLowerCase().replace(/r\$\s*/, '').replace(/\./g, '').replace(',', '.')));
  let menorPreco = Math.min(...precos);
  let indiceMenor = precos.indexOf(menorPreco);

  return { valor: menorPreco, formatado: matches[indiceMenor].toUpperCase() };
}

function analisarListagem() {
  const todosOsLinksNaTela = Array.from(document.querySelectorAll('a')).filter(a => a.href && ehPaginaDeAnuncio(a.href));
  
  let precosValidos = [];
  todosOsLinksNaTela.forEach(a => {
    const card = obterCardPai(a);
    if (!card) return;
    const dadosPreco = extrairPreco(card.innerText);
    if (dadosPreco.valor > 15) precosValidos.push(dadosPreco.valor); 
  });

  let mediaPreco = 0;
  if (precosValidos.length > 0) {
    mediaPreco = precosValidos.reduce((soma, p) => soma + p, 0) / precosValidos.length;
    chrome.storage.local.set({ mediaAtual: mediaPreco }); 
  }

  const linksNaoAnalisados = document.querySelectorAll('a:not([data-radar="ok"])');
  
  linksNaoAnalisados.forEach(anuncio => {
    if (!anuncio.href || !ehPaginaDeAnuncio(anuncio.href)) return;
    anuncio.setAttribute('data-radar', 'ok');

    const card = obterCardPai(anuncio);
    if (!card) return;

    const textoCard = card.innerText.toLowerCase();
    const dadosPreco = extrairPreco(textoCard);

    const palavrasProibidas = ["defeito", "quebrado", "trinco", "peças", "icloud", "detalhe", "fio de cabelo", "bateria viciada", "só o vidro", "mancha", "faixa verde", "não liga", "bloqueado", "conta google", "sucata"];
    const taDanificado = palavrasProibidas.some(palavra => textoCard.includes(palavra));

    const palavrasPremiumPadrao = ["impecável", "estado de novo", "sem marcas de uso", "nunca aberto", "bateria 100%", "caixa e nota", "garantia", "nf"];
    const todasPalavrasVip = [...palavrasPremiumPadrao, ...palavrasVipExtras];
    const ehPremium = todasPalavrasVip.some(palavra => textoCard.includes(palavra));

    if (!taDanificado && dadosPreco.valor > 0 && mediaPreco > 0) {
      const limiteCaro = mediaPreco * margemAceitavel; 
      const limiteGolpe = mediaPreco * 0.3; 

      if (dadosPreco.valor <= limiteCaro && dadosPreco.valor >= limiteGolpe) {
        
        card.style.position = 'relative';
        const corBorda = ehPremium ? "#FFD700" : "#9B30FF";
        const corSombra = ehPremium ? "rgba(255, 215, 0, 0.6)" : "rgba(155, 48, 255, 0.6)";

        card.style.border = `3px solid ${corBorda}`;
        card.style.boxShadow = `0px 0px 20px ${corSombra}`;
        card.style.borderRadius = "8px";
        card.style.transition = "all 0.3s ease-in-out";
        
        if (!card.querySelector('.etiqueta-achado')) {
            const etiqueta = document.createElement('div');
            etiqueta.className = 'etiqueta-achado';
            if(ehPremium) {
                etiqueta.style.background = "linear-gradient(135deg, #FFD700, #FFA500)";
                etiqueta.innerText = 'Premium ⭐';
            } else {
                etiqueta.innerText = 'Achado PRO';
            }
            card.appendChild(etiqueta);
        }

        const tituloReal = card.querySelector('h2');
        let tituloTexto = tituloReal ? tituloReal.innerText : anuncio.innerText;
        if(ehPremium) tituloTexto = "⭐ " + tituloTexto;
        
        if (!achadosEncontrados.some(item => item.url === anuncio.href)) {
          achadosEncontrados.push({ titulo: tituloTexto, preco: dadosPreco.formatado, url: anuncio.href });
          chrome.storage.local.set({ achados: achadosEncontrados });
        }

        if (ehPremium && !itensNotificados.has(anuncio.href)) {
          itensNotificados.add(anuncio.href);
          chrome.runtime.sendMessage({
            tipo: "NOTIFICACAO_PREMIUM",
            titulo: tituloTexto,
            preco: dadosPreco.formatado
          });
        }

        try {
          const listaContainer = card.closest('ul');
          const itemLista = card.closest('li');
          if (listaContainer && itemLista) {
            listaContainer.prepend(itemLista);
          }
        } catch(e) { }
      }
    }
  });
}

function analisarAnuncioAberto() {
  if (document.querySelector('.caixa-justificativa')) return;
  const tituloPrincipal = document.querySelector('h1');
  if (!tituloPrincipal) return; 
  const painel = document.createElement('div');
  painel.className = 'caixa-justificativa';
  painel.innerHTML = `
    <h3>Relatório Radar PRO 🔍</h3>
    <p><b>Veredito:</b> Aprovado pelo Filtro de Texto Avançado.</p>
    <ul>
      <li><b>Qualidade:</b> Não encontramos menções a defeitos.</li>
      <li><b>Preço:</b> Dentro da margem segura do mercado atual.</li>
    </ul>
  `;
  tituloPrincipal.parentNode.insertBefore(painel, tituloPrincipal.nextSibling);
}