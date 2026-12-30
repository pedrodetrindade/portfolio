/* ===== FASE B: TEXTO E LISTAS =====
   Roda no fim do body, depois que o HTML da página existe e depois da Fase A
   (js/content.js, que já buscou o JSON e está em window.__CMS_HOME__ /
   __CMS_PROJECT__ / __CMS_PROJECTS_INDEX__ / __CMS_GLOBAL__).
   Precisa terminar ANTES de js/main.js: main.js lê os atributos data-pt/
   data-en para decidir o idioma exibido, então esta função só precisa
   corrigir esses atributos (e reconstruir listas) — main.js cuida do resto
   exatamente como já cuidava.
   Cada bloco abaixo é independente e protegido por try/catch: se um dado
   faltar ou vier no formato errado, aquele bloco é ignorado e o HTML
   estático (o que já estava no arquivo) continua valendo. */
(function () {
  'use strict';
  /* Os dois dithers moram em arquivos próprios e só são baixados quando
     precisam: o do rodapé (js/dither-field.js) quando o rodapé se aproxima, o
     da capa (js/dither-capa.js) quando a sequência de imagens começa. O
     endereço sai do próprio src deste arquivo, porque as páginas apontam para
     js/ de jeitos diferentes (js/, ../js/, /js/), e currentScript só existe
     durante esta primeira execução: por isso fica aqui no topo, antes de
     qualquer render. Ao editar um deles, suba a constante dele aqui e o ?v=
     deste arquivo nas páginas.
     O dither-field.js também desenha a névoa do fundo do Sobre: aí ele é
     baixado depois do load da página, quando o navegador fica ocioso. */
  var BASE_JS = document.currentScript && document.currentScript.src
    ? document.currentScript.src.replace(/content-render\.js(\?.*)?$/, '') : '';
  var DITHER_V = 11;
  var DITHER_CAPA_V = 4;
  var ASSINATURA_V = 1;
  var CRACHA_V = 14;
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function setText(el, pt, en) {
    if (!el) return;
    if (pt != null) el.setAttribute('data-pt', pt);
    if (en != null) el.setAttribute('data-en', en);
  }
  /* Ausência do booleano mantém conteúdo antigo visível. O texto continua no
     dado quando o rótulo é desligado, mas o próprio elemento some do layout;
     conteúdo vazio também não deixa uma caixa ornamental sem texto. */
  function setOptionalLabel(el, pt, en, show) {
    if (!el) return;
    setText(el, pt, en);
    var hasText = String(pt || '').trim() || String(en || '').trim();
    el.hidden = show === false || !hasText;
  }
  function isWorkPath() { return location.pathname.indexOf('/work/') !== -1; }
  function isWorkIndex() {
    if (!isWorkPath()) return false;
    var workPath = location.pathname.split('/work/')[1].replace(/^\/+|\/+$/g, '');
    return !workPath || workPath === 'index.html';
  }
  function isProjectPage() { return isWorkPath() && !isWorkIndex(); }
  var base = location.protocol === 'file:' ? (isProjectPage() ? '../../' : (isWorkPath() ? '../' : '')) : '/';

  function slugValido(slug) {
    return typeof slug === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
  }
  function projectUrl(slug) {
    return slugValido(slug) ? '/work/' + encodeURIComponent(slug) + '/' : '';
  }
  function projetosPublicos(idx) {
    return ((idx && idx.projects) || []).filter(function (p) {
      return p && p.visible !== false && slugValido(p.slug);
    }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function emBreve(p) { return p && p.availability === 'coming-soon'; }
  /* "Todos os trabalhos" pode ser desligado por enquanto (home.json >
     work.showArchive:false, interruptor no painel). Desligado, o site fica só
     com os destaques da Home: o botão some, /work/ manda para a seção
     Trabalhos da Home (content.js), o breadcrumb e o rodapé dos cases apontam
     para lá, e o anterior/próximo gira só entre os destaques. Ausência do
     campo é ligado. Declaração de função de propósito: é içada, e renderHome
     roda antes de qualquer var declarada mais abaixo. */
  function arquivoLigado(H) {
    H = H || window.__CMS_HOME__ || {};
    return !(H.work && H.work.showArchive === false);
  }
  function hrefDosTrabalhos() { return arquivoLigado() ? '/work/' : '/#work'; }
  function projectMedia(p, breakpoint) {
    var cover = resolveAssetUrl(p && p.cover);
    var coverMobile = resolveAssetUrl(p && p.coverMobile);
    if (!cover) return '';
    var source = coverMobile ? '<source media="(max-width:' + breakpoint + 'px)" srcset="' + esc(coverMobile) + '">' : '';
    return '<picture>' + source + '<img src="' + esc(cover) + '" alt="" onerror="this.remove()"></picture>';
  }

  /* Caminho do repositório recebe o prefixo da página; URL HTTPS externa fica
     intacta. Qualquer outro esquema vira vazio mesmo durante a prévia, antes
     de o Worker aplicar a validação definitiva na publicação. */
  function resolveAssetUrl(valor) {
    var t = typeof valor === 'string' ? valor.trim() : '';
    if (!t || /[<>"'`\\]/.test(t)) return '';
    if (/^https:\/\//i.test(t)) {
      try {
        var u = new URL(t);
        if (u.protocol !== 'https:' || u.username || u.password) return '';
        return u.href;
      } catch (e) { return ''; }
    }
    if (/^(assets|content)\//.test(t) && t.indexOf('..') === -1) {
      try { return new URL(base + t, location.href).href; } catch (e) { return ''; }
    }
    return '';
  }

  /* ===== APARÊNCIA DE FUNDO E RUÍDO =====
     A imagem é uma camada de fundo da seção, nunca conteúdo: o CSS usa um
     pseudo-elemento e mantém texto, links e mídia no fluxo normal. O ruído é
     uma única textura fixa para a página inteira. O padrão global permanece
     contínuo no conteúdo; capa e rodapé podem desligá-lo individualmente. */
  function grainGlobalLigado() {
    var G = window.__CMS_GLOBAL__ || {};
    return !(G.effects && G.effects.grain && G.effects.grain.enabled === false);
  }

  function grainOpacityGlobal() {
    var G = window.__CMS_GLOBAL__ || {};
    var valor = G.effects && G.effects.grain ? Number(G.effects.grain.opacity) : 10;
    if (!isFinite(valor)) valor = 10;
    return Math.max(0, Math.min(12, valor)) / 100;
  }

  function aplicarGrainNaSuperficie(el, ligado) {
    if (!el) return;
    var layer = null;
    for (var i = 0; i < el.children.length; i++) {
      if (el.children[i].classList && el.children[i].classList.contains('cms-section-grain')) { layer = el.children[i]; break; }
    }
    if (ligado && !layer) {
      layer = document.createElement('span');
      layer.className = 'cms-section-grain';
      layer.setAttribute('aria-hidden', 'true');
      el.insertBefore(layer, el.firstChild);
    }
    if (layer) layer.hidden = !ligado;
    el.classList.toggle('has-section-grain', !!ligado);
    el.style.setProperty('--section-grain-opacity', String(grainOpacityGlobal()));
  }

  function aplicarFundoDaSecao(el, key, visual) {
    if (!el) return;
    visual = visual || {};
    el.classList.add('cms-section-surface');
    var imagem = resolveAssetUrl(visual.backgroundImage);
    el.classList.toggle('has-section-image', !!imagem);
    if (imagem) el.style.setProperty('--section-image', 'url("' + encodeURI(imagem) + '")');
    else el.style.removeProperty('--section-image');

    var opacidade = Number(visual.backgroundImageOpacity);
    if (!isFinite(opacidade)) opacidade = 100;
    el.style.setProperty('--section-image-opacity', String(Math.max(0, Math.min(100, opacidade)) / 100));
    var posicoes = { center: '50% 50%', top: '50% 0%', bottom: '50% 100%' };
    el.style.setProperty('--section-image-position', posicoes[visual.backgroundPosition] || posicoes.center);

    var grainLigado = grainGlobalLigado() && visual.grainEnabled !== false;
    el.setAttribute('data-grain-enabled', grainLigado ? 'true' : 'false');
    el.setAttribute('data-grain-opacity', String(grainOpacityGlobal()));
    aplicarGrainNaSuperficie(el, grainLigado);
  }

  function aplicarAparenciaHome(H) {
    var sections = (H && H.sections) || {};
    var mapa = {
      hero: document.querySelector('.hero'),
      work: document.getElementById('work'),
      about: document.querySelector('.about-break'),
      help: document.getElementById('help'),
      faq: document.getElementById('faq')
    };
    Object.keys(mapa).forEach(function (key) { aplicarFundoDaSecao(mapa[key], key, sections[key]); });
  }

  function chaveDaSecao(id) { return id === 'top' ? 'hero' : id; }
  function secaoVisivel(id, H) {
    var sections = H && H.sections;
    var key = chaveDaSecao(id);
    return !(sections && sections[key] && sections[key].visible === false);
  }
  function aplicarVisibilidadeHome(H) {
    var mapa = {
      top: document.querySelector('.hero'),
      work: document.getElementById('work'),
      about: document.getElementById('about'),
      help: document.getElementById('help'),
      faq: document.getElementById('faq'),
      contact: document.querySelector('.site-footer-contact')
    };
    Object.keys(mapa).forEach(function (id) {
      var visivel = secaoVisivel(id, H);
      var el = mapa[id];
      if (el) {
        el.hidden = !visivel;
        el.classList.toggle('cms-section-hidden', !visivel);
      }
      document.querySelectorAll('.menu-item[data-secao="' + id + '"],.site-footer-nav [data-footer-section="' + id + '"]').forEach(function (link) {
        link.hidden = !visivel;
      });
    });
    var footer = document.querySelector('.site-footer');
    if (footer) footer.classList.toggle('cms-contact-hidden', !secaoVisivel('contact', H));
  }

  function aplicarAparenciaPagina() {
    var ligado = grainGlobalLigado();
    document.documentElement.setAttribute('data-grain-page', ligado ? 'true' : 'false');
    document.documentElement.setAttribute('data-grain-page-opacity', String(grainOpacityGlobal()));
    var main = document.querySelector('main');
    if (main) {
      main.classList.add('cms-section-surface');
      main.setAttribute('data-grain-enabled', ligado ? 'true' : 'false');
      aplicarGrainNaSuperficie(main, ligado);
    }
  }

  function footerExternalUrl(value) {
    var t = typeof value === 'string' ? value.trim() : '';
    if (!/^https?:\/\//i.test(t)) return '';
    try {
      var u = new URL(t);
      return (u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password ? u.href : '';
    } catch (e) { return ''; }
  }

  function footerNavHref(section) {
    if (section === 'contact') return '#site-footer';
    if (!isWorkPath()) return section === 'top' ? '#top' : '#' + section;
    if (section === 'work') return hrefDosTrabalhos();
    return '/' + (section === 'top' ? '' : '#' + section);
  }

  function footerSection(item) {
    var allowed = ['top', 'work', 'about', 'help', 'faq', 'contact'];
    if (item && allowed.indexOf(item.section) !== -1) return item.section;
    var href = String(item && (item.hrefHome || item.href) || '');
    var hash = href.indexOf('#') !== -1 ? href.split('#').pop() : 'top';
    return allowed.indexOf(hash) !== -1 ? hash : 'top';
  }

  function footerVimeoConfig(value) {
    if (typeof value !== 'string' || /[<>"'`\\]/.test(value)) return null;
    var u;
    try { u = new URL(value.trim()); } catch (e) { return null; }
    var host = u.hostname.toLowerCase();
    if (u.protocol !== 'https:' || ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].indexOf(host) === -1 || u.username || u.password) return null;
    var parts = u.pathname.split('/').filter(Boolean), id = '', hash = null;
    if (host === 'player.vimeo.com') {
      if (parts[0] !== 'video') return null;
      id = parts[1] || '';
      hash = u.searchParams.get('h');
    } else {
      id = parts[0] || '';
      hash = parts[1] || null;
    }
    if (!/^[0-9]{6,12}$/.test(id) || (hash && !/^[a-zA-Z0-9]{6,20}$/.test(hash))) return null;
    return { videoId: id, hash: hash };
  }

  function footerMediaHtml(background) {
    background = background && typeof background === 'object' ? background : {};
    var type = ['solid', 'image', 'video', 'dither'].indexOf(background.type) !== -1 ? background.type : 'solid';
    var image = resolveAssetUrl(background.image);
    var vimeo = footerVimeoConfig(background.video);
    var video = vimeo ? '' : resolveAssetUrl(background.video);
    var poster = resolveAssetUrl(background.poster);
    var media = '';
    if (type === 'dither') {
      /* host vazio: o canvas só nasce perto do rodapé (initFooterMedia) */
      media = '<div class="site-footer-dither" data-footer-dither></div>';
    } else if (type === 'image' && image) {
      media = '<picture class="site-footer-picture"><img data-footer-lazy data-src="' + esc(image) + '" alt="" onerror="this.remove()"></picture>';
    } else if (type === 'video' && (video || vimeo)) {
      if (poster) media += '<picture class="site-footer-picture"><img src="' + esc(poster) + '" alt="" onerror="this.remove()"></picture>';
      if (vimeo) {
        media += '<iframe class="site-footer-video site-footer-vimeo" title="" aria-hidden="true" tabindex="-1" allow="autoplay; fullscreen; picture-in-picture" data-footer-vimeo data-src="' + esc(urlDoPlayerVimeo(vimeo)) + '"></iframe>';
      } else {
        media += '<video class="site-footer-video" muted loop playsinline aria-hidden="true" tabindex="-1" preload="none" data-footer-video data-src="' + esc(video) + '"></video>';
      }
    }
    return { type: type, html: media };
  }

  /* Baixa um script de efeito uma vez só, por mais que a capa ou o rodapé
     sejam remontados (a prévia do CMS remonta a cada tecla). */
  var scriptsCarregando = {};
  function carregarScript(arquivo, global, versao) {
    if (window[global]) return Promise.resolve(window[global]);
    if (!scriptsCarregando[arquivo]) {
      scriptsCarregando[arquivo] = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = BASE_JS + arquivo + '?v=' + versao;
        s.async = true;
        s.onload = function () { window[global] ? resolve(window[global]) : reject(); };
        s.onerror = function () { delete scriptsCarregando[arquivo]; reject(); };
        document.head.appendChild(s);
      });
    }
    return scriptsCarregando[arquivo];
  }

  /* Névoa de pontos no fundo do Sobre (dither-field.js, padrão 'nevoa', sem
     borracha). Baixa depois do load, quando o navegador fica ocioso: a seção
     mora bem abaixo da dobra e não precisa disputar rede nem GPU com a intro.
     O host está no HTML (data-sobre-dither) para o main.js já medi-lo e pôr
     .parado fora de alcance, que é o que pausa o laço de WebGL. A prévia do
     CMS chama renderHome a cada tecla; a marca em window impede montar de
     novo. Estado em window, e não numa var deste arquivo, de propósito: uma
     var declarada abaixo da primeira chamada seria zerada depois dela. */
  function montarDitherDoSobre() {
    var host = document.querySelector('[data-sobre-dither]');
    if (!host || window.__CMS_SOBRE_DITHER__) return;
    window.__CMS_SOBRE_DITHER__ = 'carregando';
    function iniciar() {
      carregarScript('dither-field.js', '__DITHER__', DITHER_V).then(function (D) {
        if (!host.isConnected) { window.__CMS_SOBRE_DITHER__ = null; return; }
        window.__CMS_SOBRE_DITHER__ = D.montar(host, {
          padrao: 'nevoa', borracha: false, intensidade: 0.42, velocidade: 0.4
        });
        /* Painel de ondas no vão à direita, entre as ações do Sobre e a lista
           de "O que eu faço" (pedido de Pedro: espaço desperdiçado). Mais vivo
           e mais visível que a névoa, com as mesmas cristas do rodapé. Só a
           partir de 1100px, onde a lista fica à direita e o vão existe. */
        var painel = document.querySelector('[data-sobre-painel]');
        if (painel && !window.__CMS_SOBRE_PAINEL__ && window.matchMedia('(min-width: 1100px)').matches) {
          window.__CMS_SOBRE_PAINEL__ = D.montar(painel, {
            padrao: 'ondas-livres', borracha: false, intensidade: 0.62, velocidade: 0.85
          });
        }
      }).catch(function () {
        window.__CMS_SOBRE_DITHER__ = null;
        host.classList.add('sem-webgl');
      });
    }
    function ocioso() {
      if (window.requestIdleCallback) window.requestIdleCallback(iniciar, { timeout: 2500 });
      else setTimeout(iniciar, 600);
    }
    if (document.readyState === 'complete') ocioso();
    else window.addEventListener('load', ocioso, { once: true });
  }

  function initFooterMedia(footer, mediaType) {
    if (window.__CMS_FOOTER_MEDIA_OBSERVER__) window.__CMS_FOOTER_MEDIA_OBSERVER__.disconnect();
    /* A prévia do CMS remonta o rodapé a cada tecla: o dither anterior precisa
       devolver o contexto WebGL antes, senão o navegador estoura o limite de
       contextos vivos depois de algumas dezenas de edições. */
    if (window.__CMS_FOOTER_DITHER__) { window.__CMS_FOOTER_DITHER__.destruir(); window.__CMS_FOOTER_DITHER__ = null; }
    var trigger = footer.querySelector('[data-footer-media-trigger]');
    if (!trigger || mediaType === 'solid') return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function activate() {
      /* Sob movimento reduzido o dither monta do mesmo jeito: desenha um quadro
         e para, que é uma textura parada, sem movimento nenhum. */
      if (mediaType === 'dither') {
        if (window.__CMS_FOOTER_MEDIA_OBSERVER__) window.__CMS_FOOTER_MEDIA_OBSERVER__.disconnect();
        carregarScript('dither-field.js', '__DITHER__', DITHER_V).then(function (D) {
          var host = footer.querySelector('[data-footer-dither]');
          if (!host || !host.isConnected || window.__CMS_FOOTER_DITHER__) return;
          window.__CMS_FOOTER_DITHER__ = D.montar(host);
        }).catch(function () {
          var host = footer.querySelector('[data-footer-dither]');
          if (host) host.classList.add('sem-webgl');
        });
        return;
      }
      if (mediaType === 'video' && reduce) {
        if (window.__CMS_FOOTER_MEDIA_OBSERVER__) window.__CMS_FOOTER_MEDIA_OBSERVER__.disconnect();
        return;
      }
      var image = footer.querySelector('[data-footer-lazy]');
      if (image && image.dataset.src && !image.src) image.src = image.dataset.src;
      var video = footer.querySelector('[data-footer-video]');
      if (video && video.dataset.src && !video.src) {
        video.src = video.dataset.src;
        video.preload = 'metadata';
        video.addEventListener('playing', function () { footer.classList.add('is-footer-video-playing'); }, { once: true });
        video.load();
        var play = video.play();
        if (play && play.catch) play.catch(function () { /* poster/fundo sólido permanecem */ });
      }
      var vimeo = footer.querySelector('[data-footer-vimeo]');
      if (vimeo && vimeo.dataset.src && !vimeo.src) {
        vimeo.addEventListener('load', function () { footer.classList.add('is-footer-video-playing'); }, { once: true });
        vimeo.src = vimeo.dataset.src;
      }
      if (window.__CMS_FOOTER_MEDIA_OBSERVER__) window.__CMS_FOOTER_MEDIA_OBSERVER__.disconnect();
    }
    if (trigger.classList.contains('in')) { activate(); return; }
    var observer = new MutationObserver(function () {
      if (trigger.classList.contains('in')) activate();
    });
    observer.observe(trigger, { attributes: true, attributeFilter: ['class'] });
    window.__CMS_FOOTER_MEDIA_OBSERVER__ = observer;
  }

  /* A assinatura (js/assinatura.js) só é baixada quando o gatilho do rodapé,
     a 110svh dele, entra em cena: o mesmo momento em que a mídia carrega. O
     desenho em si só começa com o .in do próprio marcador, posto pelo
     sistema de entradas do main.js; se o arquivo chegar depois disso, as
     letras começam a se escrever no instante em que entram no DOM. */
  function initFooterAssinatura(footer) {
    var host = footer.querySelector('[data-footer-assinatura]');
    var trigger = footer.querySelector('[data-footer-media-trigger]');
    if (!host || !trigger) return;
    function carregar() {
      carregarScript('assinatura.js', '__ASSINATURA__', ASSINATURA_V).then(function (A) {
        if (host.isConnected) A.montar(host);
      }).catch(function () { /* sem assinatura; o crédito continua */ });
    }
    if (trigger.classList.contains('in')) { carregar(); return; }
    var mo = new MutationObserver(function () {
      if (!trigger.classList.contains('in')) return;
      mo.disconnect();
      carregar();
    });
    mo.observe(trigger, { attributes: true, attributeFilter: ['class'] });
  }

  function initFooterCopy(footer) {
    var button = footer.querySelector('[data-footer-copy]');
    if (!button) return;
    var flash = footer.querySelector('[data-footer-copy-status]');
    var timer = null;
    button.addEventListener('click', function () {
      var text = button.getAttribute('data-copy') || '';
      var task;
      if (navigator.clipboard && window.isSecureContext) task = navigator.clipboard.writeText(text);
      else {
        task = new Promise(function (resolve, reject) {
          var area = document.createElement('textarea');
          area.value = text;
          area.setAttribute('readonly', '');
          area.style.cssText = 'position:fixed;top:-999px;opacity:0';
          document.body.appendChild(area);
          area.select();
          var ok = document.execCommand('copy');
          area.remove();
          ok ? resolve() : reject(new Error('copy_failed'));
        });
      }
      task.then(function () {
        var pt = (document.documentElement.lang || 'pt').indexOf('pt') === 0;
        button.classList.add('done');
        if (flash) flash.textContent = pt ? 'Copiado' : 'Copied';
        clearTimeout(timer);
        timer = setTimeout(function () {
          button.classList.remove('done');
          if (flash) flash.textContent = '';
        }, 2100);
      }).catch(function () {
        var pt = (document.documentElement.lang || 'pt').indexOf('pt') === 0;
        if (flash) flash.textContent = pt ? 'Selecione e copie' : 'Select and copy';
      });
    });
  }

  function renderGlobalFooter(G) {
    var footer = document.querySelector('footer');
    if (!footer) return;
    /* Se o XHR bloqueante falhar (rede, cache intermediário ou servidor local),
       não reconstrói o rodapé a partir de {}. Era isso que apagava navegação,
       redes, e-mail e crédito e ainda reativava a assinatura pelo fallback do
       nome da marca. Esta reserva completa só entra quando o global realmente
       não chegou; com JSON válido, o CMS continua sendo a única fonte. */
    if (!G || !G.footer || !G.social || !G.header) {
      G = {
        footer: {
          kickerPt: 'Contato', kickerEn: 'Contact',
          headlinePt: 'Projetos, colaborações e novas conversas.',
          headlineEn: 'Projects, collaborations and new conversations.',
          supportPt: 'Pode ser uma marca para organizar, uma rede social para planejar ou um produto para desenhar. Conte o que você precisa resolver.',
          supportEn: 'It could be a brand to organize, a social channel to plan or a product to design. Tell me what you need to solve.',
          copyrightPt: '© {year} Pedro de Trindade. Pensado, dirigido e desenvolvido por mim. Movido a playlists e só mais um ajustezinho.',
          copyrightEn: '© {year} Pedro de Trindade. Designed, directed and built by me. Powered by playlists and one last little adjustment.',
          showSignature: false
        },
        social: {
          linkedin: 'https://www.linkedin.com/in/pedrodetrindade',
          email: 'contact@pedrodetrindade.com'
        },
        header: { menu: [
          { section:'top', pt:'Início', en:'Home' },
          { section:'work', pt:'Trabalhos', en:'Work' },
          { section:'about', pt:'Sobre', en:'About' },
          { section:'help', pt:'O que eu faço', en:'What I do' },
          { section:'faq', pt:'FAQ', en:'FAQ' },
          { section:'contact', pt:'Contato', en:'Contact' }
        ] },
        brand: { name:'Pedro de Trindade' }
      };
    }
    var f = G.footer || {}, social = G.social || {}, brand = G.brand || {};
    var background = f.background && typeof f.background === 'object' ? f.background : {};
    var media = footerMediaHtml(background);
    var solid = /^#[0-9a-f]{6}$/i.test(background.color || '') ? background.color : '#151111';
    var overlay = Number(background.overlayOpacity);
    if (!isFinite(overlay)) overlay = media.type === 'solid' || media.type === 'dither' ? 0 : 62;
    overlay = Math.max(0, Math.min(100, overlay));
    var email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(social.email || '') ? social.email.trim() : '';
    var menu = G.header && Array.isArray(G.header.menu) ? G.header.menu : [];
    var nav = menu.filter(function (item) {
      return item && item.visible !== false && secaoVisivel(footerSection(item), window.__CMS_HOME__);
    }).map(function (item) {
      var section = footerSection(item);
      var current = section === 'work' && isWorkIndex() ? ' aria-current="page"' : '';
      return '<a href="' + esc(footerNavHref(section)) + '"' + current + ' data-footer-section="' + esc(section) + '" data-pt="' + esc(item.pt || '') + '" data-en="' + esc(item.en || item.pt || '') + '">' + esc(item.pt || '') + '</a>';
    }).join('');
    var socials = [];
    var linkedin = social.linkedinActive === false ? '' : footerExternalUrl(social.linkedin);
    var behance = social.behanceActive === false ? '' : footerExternalUrl(social.behance);
    if (linkedin) socials.push('<a href="' + esc(linkedin) + '" target="_blank" rel="noopener noreferrer"><span class="cta-blur-label">LinkedIn</span><span aria-hidden="true">↗</span></a>');
    if (behance) socials.push('<a href="' + esc(behance) + '" target="_blank" rel="noopener noreferrer"><span class="cta-blur-label">Behance</span><span aria-hidden="true">↗</span></a>');
    var year = new Date().getFullYear();
    function withYear(value) { return String(value || '').replace(/\{year\}/g, year); }
    var copyPt = withYear(f.copyrightPt || ('© ' + year + ' · ' + (f.disclaimerPt || '')));
    var copyEn = withYear(f.copyrightEn || ('© ' + year + ' · ' + (f.disclaimerEn || '')));
    var signature = f.marqueeText || brand.name || 'Pedro de Trindade.';
    var showEmail = f.showEmail !== false && email;
    var showCopyEmail = f.showCopyEmail !== false;
    var showNav = f.showNavigation !== false && nav;
    var showSocial = f.showSocial !== false && socials.length;
    var showSignature = f.showSignature !== false && signature;
    var footerGrainLigado = grainGlobalLigado() && f.grainEnabled !== false;
    footer.id = 'site-footer';
    footer.className = 'site-footer';
    /* o main.js usa a classe para apagar o .edge-blur na base da página */
    if (media.type === 'dither') footer.classList.add('is-dither');
    if (showNav) footer.classList.add('has-footer-nav');
    if (showSocial) footer.classList.add('has-footer-social');
    /* O CSS precisa saber que o marquee saiu: sem ele o bloco de crédito passa
       a ser o último e cairia dentro do desfoque fixo da base da janela, além
       de deixar um vão morto no meio do rodapé. Ver .has-footer-marquee. */
    if (showSignature) footer.classList.add('has-footer-marquee');
    footer.style.setProperty('--site-footer-bg', solid);
    footer.style.setProperty('--site-footer-overlay', String(overlay / 100));
    var topSpacing = Number(f.topSpacing);
    if (isFinite(topSpacing)) footer.style.setProperty('--site-footer-pad-top', Math.max(48, Math.min(120, topSpacing)) + 'px');
    else footer.style.removeProperty('--site-footer-pad-top');
    var emailOffset = Number(f.emailOffset);
    if (isFinite(emailOffset)) footer.style.setProperty('--site-footer-email-offset', Math.max(-40, Math.min(60, emailOffset)) + 'px');
    else footer.style.removeProperty('--site-footer-email-offset');
    var legalOffset = Number(f.legalOffset);
    if (isFinite(legalOffset)) footer.style.setProperty('--site-footer-legal-offset', Math.max(-60, Math.min(40, legalOffset)) + 'px');
    else footer.style.removeProperty('--site-footer-legal-offset');
    footer.innerHTML =
      '<span class="site-footer-media-trigger reveal" data-footer-media-trigger aria-hidden="true"></span>' +
      '<span class="site-footer-contact-anchor" id="contact" aria-hidden="true" data-grain-enabled="' + (footerGrainLigado ? 'true' : 'false') + '" data-grain-opacity="' + grainOpacityGlobal() + '"></span>' +
      '<div class="site-footer-media" aria-hidden="true">' + media.html + '</div>' +
      '<div class="site-footer-overlay" aria-hidden="true"></div>' +
      '<div class="site-footer-inner wrap">' +
        '<div class="site-footer-grid">' +
          '<section class="site-footer-contact" aria-labelledby="site-footer-title">' +
            /* footer.showKicker:false tira o rótulo pequeno sem apagar o texto;
               ausência do campo é ligado, como showLabel e showEyebrow */
            (f.showKicker !== false ? '<p class="site-footer-kicker" data-pt="' + esc(f.kickerPt || 'Contato') + '" data-en="' + esc(f.kickerEn || 'Contact') + '">' + esc(f.kickerPt || 'Contato') + '</p>' : '') +
            '<h2 id="site-footer-title" data-pt="' + esc(f.headlinePt || 'Projetos, colaborações e novas conversas.') + '" data-en="' + esc(f.headlineEn || 'Projects, collaborations and new conversations.') + '">' + esc(f.headlinePt || 'Projetos, colaborações e novas conversas.') + '</h2>' +
            '<p class="site-footer-support" data-pt="' + esc(f.supportPt || '') + '" data-en="' + esc(f.supportEn || '') + '">' + esc(f.supportPt || '') + '</p>' +
            (showEmail ? '<div class="site-footer-email-row"><a class="site-footer-email" href="mailto:' + esc(email) + '">' + esc(email) + ' <span aria-hidden="true">↗</span></a>' +
              (showCopyEmail ? '<button class="site-footer-copy" type="button" data-footer-copy data-copy="' + esc(email) + '" data-pt-label="Copiar endereço de e-mail" data-en-label="Copy email address" aria-label="Copiar endereço de e-mail"><svg class="ico-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.6"/><path d="M15.5 5.2A2.7 2.7 0 0 0 12.9 4H6.6A2.6 2.6 0 0 0 4 6.6v6.3c0 1.2.8 2.2 1.9 2.5"/></svg><svg class="ico-done" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.8 12.6l4.6 4.6L19.2 7.4"/></svg></button><span class="site-footer-copy-status" data-footer-copy-status role="status" aria-live="polite"></span>' : '') + '</div>' : '') +
          '</section>' +
          (showNav ? '<nav class="site-footer-nav" aria-label="Rodapé" data-pt-label="Rodapé" data-en-label="Footer"><p data-pt="Navegação" data-en="Navigation">Navegação</p>' + nav + '</nav>' : '') +
          (showSocial ? '<div class="site-footer-social"><p data-pt="Redes" data-en="Social">Redes</p>' + socials.join('') + '</div>' : '') +
        '</div>' +
        '<div class="site-footer-bottom">' +
          (f.showHandSignature !== false ? '<div class="site-footer-assinatura reveal" data-footer-assinatura aria-hidden="true"></div>' : '') +
          '<p class="foot-copy" data-pt="' + esc(copyPt) + '" data-en="' + esc(copyEn) + '">' + esc(copyPt) + '</p>' +
          '<button class="site-footer-top" type="button" data-top data-pt-label="Voltar ao topo da página" data-en-label="Back to the top of the page" aria-label="Voltar ao topo da página"><span class="cta-blur-label" data-pt="Voltar ao topo" data-en="Back to top">Voltar ao topo</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5.6"/><path d="M5.8 11.8L12 5.6l6.2 6.2"/></svg></button></div>' +
        (showSignature ? '<div class="site-footer-marquee" aria-hidden="true"><div class="site-footer-marquee-track">' +
          '<span class="site-footer-marquee-group"><b>' + esc(signature) + '</b><i>·</i><b>' + esc(signature) + '</b><i>·</i><b>' + esc(signature) + '</b><i>·</i></span>' +
          '<span class="site-footer-marquee-group"><b>' + esc(signature) + '</b><i>·</i><b>' + esc(signature) + '</b><i>·</i><b>' + esc(signature) + '</b><i>·</i></span>' +
        '</div></div>' : '') +
      '</div>';
    aplicarGrainNaSuperficie(footer, footerGrainLigado);
    initFooterMedia(footer, media.type);
    initFooterAssinatura(footer);
    initFooterCopy(footer);
  }

  /* Header/footer são compartilhados por Home e cases. Esta aplicação não
     pode morar dentro de renderHome(): aquela função sai cedo em /work/ e os
     cases ficavam presos ao disclaimer estático do HTML. */
  function renderSharedChrome() {
    var G = window.__CMS_GLOBAL__ || {};
    renderGlobalFooter(G);
    var brand = G.brand || {};
    /* resolveAssetUrl já conhece a profundidade de cada página; o '../' fixo
       de antes servia a /work/ mas mandava os cases (/work/<slug>/) para
       /work/assets/..., um 404 assim que um logo fosse enviado pelo painel */
    function brandSrc(path) { return resolveAssetUrl(path); }
    var brandLinks = document.querySelectorAll('a.brand');
    for (var bi = 0; bi < brandLinks.length; bi++) {
      if (brand.logo) {
        var logoEscuro = brand.logoDark || brand.logo;
        var logoClaro = brand.logoLight || brand.logo;
        brandLinks[bi].innerHTML = '<img class="brand-logo brand-logo--dark" src="' + esc(brandSrc(logoEscuro)) + '" alt="' + esc(brand.alt || brand.name || '') + '">' +
          '<img class="brand-logo brand-logo--light" src="' + esc(brandSrc(logoClaro)) + '" alt="">';
      } else if (brand.name) {
        brandLinks[bi].textContent = brand.name;
      }
    }
    if (G.social && G.social.email) {
      var mailLink = document.querySelector('.mail-link');
      if (mailLink) { mailLink.setAttribute('href', 'mailto:' + G.social.email); mailLink.textContent = G.social.email; }
      var copyBtn = document.querySelector('.copy-btn');
      if (copyBtn) copyBtn.setAttribute('data-copy', G.social.email);
    }
    if (G.social) {
      var linkedinLinks = document.querySelectorAll('a[href*="linkedin.com"]');
      var behanceLinks = document.querySelectorAll('a[href*="behance.net"]');
      if (G.social.linkedin) for (var i = 0; i < linkedinLinks.length; i++) linkedinLinks[i].setAttribute('href', G.social.linkedin);
      if (G.social.behance) for (var j = 0; j < behanceLinks.length; j++) behanceLinks[j].setAttribute('href', G.social.behance);
      if (G.social.linkedinActive === false) for (var li = 0; li < linkedinLinks.length; li++) linkedinLinks[li].hidden = true;
      if (G.social.behanceActive === false) for (var be = 0; be < behanceLinks.length; be++) behanceLinks[be].hidden = true;
    }
  }

  /* Declarada AQUI, acima das duas chamadas abaixo, e não junto do resto do
     código de blocos. `var` é hasteada como undefined, não como o valor: lá
     embaixo, esta lista ainda não existiria quando renderProject() rodasse, e
     o .indexOf estouraria dentro do try, que engole o erro em silêncio — a
     página cairia para o HTML estático sem nada indicar por quê. É a mesma
     armadilha que já custou caro com measureCta em js/main.js. */
  var TIPOS_DE_BLOCO = ['text', 'gallery', 'image', 'quote', 'video', 'split', 'compare', 'annotated'];
  /* Mesma armadilha, com as capas no fundo da capa: declaradas lá embaixo,
     SLIDE_MS ainda seria undefined quando renderHome() rodasse, e
     setInterval(fn, undefined) dispara a cada poucos milissegundos. Pior, o
     `var slidesTimer = null` executado depois apagaria a referência ao relógio
     já criado, e nenhuma nova renderização conseguiria pará-lo. */
  var SLIDE_MS = 1500;
  var slidesTimer = null;

  /* A ponte precisa existir mesmo quando um renderer de conteúdo cai no
     fallback estático. As funções abaixo são declarações hasteadas, então a
     exposição pode acontecer antes das primeiras renderizações sem duplicar
     lógica nem depender do restante da inicialização. */
  window.__CMS_RENDER__ = { home: renderHome, work: renderWorkIndex, project: renderProject, shared: renderSharedChrome };

  try { renderHome(); } catch (e) { /* mantém o HTML estático */ }
  try { renderWorkIndex(); } catch (e) { /* mantém a introdução estática */ }
  try { renderProject(); } catch (e) { /* mantém o HTML estático */ }

  /* ===== FUNDO DA CAPA =====
     Quatro modos: liquid (o fundo animado em CSS que sempre existiu), file
     (mp4/webm do repositório), vimeo e none.

     Compatibilidade: hero sem videoMode é lido pelo que já existe —
     backgroundVideo preenchido significa 'file', vazio significa 'liquid'.
     Nenhum conteúdo antigo precisa ser migrado.

     O iframe é construído com createElement e setAttribute, nunca por
     innerHTML, e a URL é REMONTADA a partir de id e hash. Nada do endereço que
     a pessoa colou é reaproveitado, então parâmetro arbitrário, marcação ou
     esquema perigoso não têm por onde chegar aqui.
     player.js (o SDK do Vimeo) não é carregado: background=1 já entrega
     autoplay sem controles, e o SDK só serviria para uma API que não usamos. */
  function modoDoVideo(hero) {
    if (hero.videoMode && ['liquid', 'file', 'vimeo', 'none'].indexOf(hero.videoMode) !== -1) return hero.videoMode;
    return hero.backgroundVideo ? 'file' : 'liquid';
  }

  function urlDoPlayerVimeo(cfg) {
    var u = 'https://player.vimeo.com/video/' + encodeURIComponent(cfg.videoId) +
      '?background=1&autopause=0&muted=1&loop=1&autoplay=1';
    if (cfg.hash) u += '&h=' + encodeURIComponent(cfg.hash);
    return u;
  }

  /* ===== CAPAS DOS PROJETOS NO FUNDO DA CAPA =====
     hero.projectSlideshow:true troca o vídeo por uma sequência de imagens: a
     lista hero.slides, quando preenchida, ou a capa de cada projeto visível,
     na ordem do índice. É uma chave própria, e não um
     quinto valor de videoMode, porque o Worker só aceita os quatro modos de
     vídeo: um valor novo ali faria toda publicação da home voltar com 422. A
     configuração do vídeo continua gravada e volta a valer ao desligar.

     Cada capa fica SLIDE_MS na tela. A nova entra por cima da anterior, que
     só some depois de coberta, então a troca nunca escurece no meio. O zoom
     alterna a cada passo (aproxima, afasta), contado por passo e não pela
     posição da imagem: com número ímpar de capas, a volta ao início repetiria
     o mesmo sentido. Fora da tela ou com a aba oculta o relógio não avança.
     SLIDE_MS e slidesTimer moram lá em cima, junto de TIPOS_DE_BLOCO. */
  function indiceDaCapa(overrideIndex) {
    if (overrideIndex) return overrideIndex;
    var cache = window.__CMS_PROJECTS_INDEX__;
    if (cache && Array.isArray(cache.projects)) return cache;
    try {
      var xf = new XMLHttpRequest();
      xf.open('GET', 'content/projects/index.json?v=1', false);
      xf.setRequestHeader('Cache-Control', 'no-cache');
      xf.send(null);
      if (xf.status === 200 || xf.status === 0) return (window.__CMS_PROJECTS_INDEX__ = JSON.parse(xf.responseText));
    } catch (e) { /* sem índice, a capa fica com o fundo de sempre */ }
    return null;
  }
  function pararSlides(liquidBg) {
    if (slidesTimer) { clearInterval(slidesTimer); slidesTimer = null; }
    if (window.__CMS_HERO_DITHER__) { window.__CMS_HERO_DITHER__.destruir(); window.__CMS_HERO_DITHER__ = null; }
    var antigo = liquidBg.querySelector('.hero-slides');
    if (antigo) antigo.remove();
    liquidBg.classList.remove('has-slides');
  }
  function montarSlides(liquidBg, idx, reduced, hero) {
    /* coverLight, o mesmo dado que troca o tema do header sobre os cards,
       marca as capas claras: elas ganham um véu a mais para não clarear a
       capa inteira e disputar com o nome. */
    var publicos = projetosPublicos(idx || {});
    var claras = {};
    publicos.forEach(function (p) {
      if (p.coverLight === true && typeof p.cover === 'string') claras[p.cover.trim()] = true;
    });
    /* hero.slides é a lista escolhida no painel, na ordem dela, e pode trazer
       imagens que não são capa de projeto nenhum. Vazia ou ausente, valem as
       capas de todos os projetos visíveis, como sempre foi. Uma imagem da lista
       que também é capa clara de projeto herda o véu a mais. */
    var lista = hero && Array.isArray(hero.slides) ? hero.slides.filter(function (s) {
      return typeof s === 'string' && s.trim();
    }) : [];
    var capas = lista.length ? lista.map(function (s) {
      return { src: s.trim(), clara: claras[s.trim()] === true };
    }) : publicos.map(function (p) {
      return { src: typeof p.cover === 'string' ? p.cover.trim() : '', clara: p.coverLight === true };
    }).filter(function (c) { return c.src; });
    if (!capas.length) return false;
    /* sob movimento reduzido só a primeira capa aparece, parada: as outras
       não precisam ser baixadas */
    if (reduced) capas = capas.slice(0, 1);
    var caixa = document.createElement('div');
    caixa.className = 'hero-slides';
    var slides = capas.map(function (c) {
      var s = document.createElement('div');
      s.className = 'hero-slide' + (c.clara ? ' is-clara' : '');
      var img = document.createElement('img');
      img.setAttribute('src', resolveAssetUrl(c.src));
      img.setAttribute('alt', '');
      img.setAttribute('decoding', 'async');
      s.appendChild(img);
      caixa.appendChild(s);
      return s;
    });
    /* antes da vinheta no DOM; a ordem de pintura vem do z-index de cada um */
    var veu = liquidBg.querySelector('.lq-veil');
    liquidBg.insertBefore(caixa, veu || null);
    /* sem has-video: as massas marrons não saem, ficam por cima das capas */
    liquidBg.classList.add('has-slides');

    /* Estado da sequência para o dither da capa (js/dither-capa.js), que
       desenha as mesmas imagens em WebGL por cima destas <img>. Quem decide a
       troca continua sendo este relógio; lá só se lê o que está aqui. */
    var estado = caixa.__estado = {
      slides: slides.map(function (s, i) {
        return { img: s.querySelector('img'), clara: capas[i].clara, inicio: 0, sentido: 1 };
      }),
      atual: 0,
      anterior: null
    };
    var atual = 0, passo = 0;
    function mostrar(s) {
      s.classList.remove('zoom-in', 'zoom-out');
      void s.offsetWidth; /* reinicia a animação do zoom */
      s.classList.add(passo % 2 ? 'zoom-out' : 'zoom-in', 'is-ativo');
      var i = slides.indexOf(s);
      estado.anterior = estado.atual === i ? null : estado.atual;
      estado.atual = i;
      estado.slides[i].inicio = performance.now();
      estado.slides[i].sentido = passo % 2 ? -1 : 1;
      if (caixa.__aoTrocar) caixa.__aoTrocar();
      passo++;
    }
    function comecar() {
      if (!caixa.isConnected) return;
      liquidBg.classList.add('video-pronto');
      mostrar(slides[0]);
      /* Dither por cima da sequência: chega depois, quando o arquivo carrega,
         e entra por fundido; até lá (ou se o WebGL2 faltar) ficam as <img>
         lisas. Sob movimento reduzido ele desenha um quadro só. */
      carregarScript('dither-capa.js', '__DITHER_CAPA__', DITHER_CAPA_V).then(function (D) {
        if (!caixa.isConnected || window.__CMS_HERO_DITHER__) return;
        window.__CMS_HERO_DITHER__ = D.montar(caixa, liquidBg);
      }).catch(function () { /* a sequência segue lisa */ });
      if (reduced || slides.length < 2) return;
      slidesTimer = setInterval(function () {
        if (document.hidden || liquidBg.classList.contains('parado')) return;
        var anterior = slides[atual];
        atual = (atual + 1) % slides.length;
        anterior.classList.add('is-saindo');
        anterior.classList.remove('is-ativo');
        mostrar(slides[atual]);
        setTimeout(function () { anterior.classList.remove('is-saindo'); }, 700);
      }, SLIDE_MS);
    }
    var primeira = slides[0].querySelector('img');
    if (primeira.complete && primeira.naturalWidth) comecar();
    else {
      primeira.addEventListener('load', comecar, { once: true });
      primeira.addEventListener('error', comecar, { once: true });
    }
    return true;
  }

  function aplicarVideoDaCapa(hero, overrideIndex) {
    var liquidBg = document.querySelector('.hero .liquid-bg');
    if (!liquidBg) return;
    var video = liquidBg.querySelector('.hero-video');
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var modo = modoDoVideo(hero);
    var poster = typeof hero.backgroundVideoPoster === 'string' ? hero.backgroundVideoPoster.trim() : '';

    /* Limpa o estado anterior SEMPRE, antes de decidir o novo. É o que impede
       iframe duplicado quando a prévia do CMS reenvia dados a cada tecla. */
    pararSlides(liquidBg);
    var iframeAntigo = liquidBg.querySelector('.hero-vimeo');
    if (iframeAntigo) iframeAntigo.remove();
    if (video) { video.hidden = true; video.removeAttribute('src'); }
    liquidBg.classList.remove('has-video', 'video-pronto');
    liquidBg.style.removeProperty('--hero-poster');

    /* Poster primeiro, sempre que existir: ele aparece antes do iframe, se o
       Vimeo estiver bloqueado, e é o que fica sob movimento reduzido. */
    if (poster && !/vimeo\.com/i.test(poster)) {
      liquidBg.style.setProperty('--hero-poster', 'url("' + encodeURI(resolveAssetUrl(poster)) + '")');
      liquidBg.classList.add('has-poster');
    } else {
      liquidBg.classList.remove('has-poster');
    }

    /* Capas dos projetos têm prioridade sobre o vídeo. Sob movimento reduzido
       a primeira capa fica parada, sem troca nem zoom. */
    if (hero.projectSlideshow === true && montarSlides(liquidBg, indiceDaCapa(overrideIndex), reduced, hero)) return;

    /* Movimento reduzido: nada de autoplay. Fica o poster, ou o fundo animado
       em CSS, que nesse modo já está parado (ver main.js/pintarFundos). */
    if (reduced || modo === 'none' || modo === 'liquid') return;

    if (modo === 'file' && hero.backgroundVideo) {
      if (!video) return;
      video.setAttribute('src', resolveAssetUrl(hero.backgroundVideo));
      if (poster) video.setAttribute('poster', resolveAssetUrl(poster));
      video.hidden = false;
      liquidBg.classList.add('has-video');
      /* Mesmo fundido cruzado do Vimeo. loadeddata e não o src: com as massas
         agora saindo por opacidade em vez de display:none, elas continuariam
         cobrindo um vídeo que ainda não tem quadro para mostrar. */
      if (video.readyState >= 2) liquidBg.classList.add('video-pronto');
      else video.addEventListener('loadeddata', function () {
        liquidBg.classList.add('video-pronto');
      }, { once: true });
      var p = video.play();
      if (p && p.catch) p.catch(function () { /* autoplay recusado: fica o poster */ });
      return;
    }

    if (modo === 'vimeo' && hero.vimeo && hero.vimeo.videoId) {
      var frame = document.createElement('iframe');
      frame.className = 'hero-vimeo';
      frame.setAttribute('src', urlDoPlayerVimeo(hero.vimeo));
      frame.setAttribute('title', '');
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('tabindex', '-1');
      frame.setAttribute('frameborder', '0');
      frame.setAttribute('allow', 'autoplay');
      frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      /* decorativo: não recebe clique nem foco, e o conteúdo por cima continua
         inteiramente utilizável */
      /* Só fica visível depois de carregar, para não piscar o quadro preto do
         player antes do vídeo começar. O evento load NÃO distingue sucesso de
         erro (o Vimeo responde 200 com a própria tela de "vídeo não existe"),
         então quem impede um vídeo quebrado de ir ao ar é a validação na
         publicação — ver validarVideoDaCapa no Worker. */
      /* video-pronto vai no .liquid-bg, e não só no iframe, porque quem some
         é irmão do iframe: são as massas de gradiente que precisam saber que
         chegou a hora de sair. As duas classes entram no mesmo quadro, então o
         fundido é cruzado de verdade — uma camada entra enquanto a outra sai,
         sem intervalo em que a capa fique sem fundo. */
      frame.addEventListener('load', function () {
        frame.classList.add('is-pronto');
        liquidBg.classList.add('video-pronto');
      });
      liquidBg.appendChild(frame);
      liquidBg.classList.add('has-video');
    }
  }

  function renderHome(overrideHome, overrideIndex) {
    renderSharedChrome();
    if (isWorkPath()) return;
    var H = overrideHome || window.__CMS_HOME__;
    if (!H || !H.hero) return;
    aplicarVisibilidadeHome(H);
    aplicarAparenciaHome(H);

    var hero = H.hero;
    setText(document.querySelector('.hero-tag'), hero.tagPt, hero.tagEn);
    var when = document.querySelector('.hero-when b');
    setText(when, hero.locationPt, hero.locationEn);
    var heroClaim = document.querySelector('.hero-claim');
    setText(heroClaim, hero.claimPt, hero.claimEn);
    if (heroClaim) {
      var claimOffset = Number(hero.claimOffset);
      if (hero.claimOffset === null || hero.claimOffset === undefined || !isFinite(claimOffset)) heroClaim.style.removeProperty('--hero-claim-offset');
      else heroClaim.style.setProperty('--hero-claim-offset', Math.max(0, Math.min(120, claimOffset)) + 'px');
    }
    var availSpan = document.querySelector('.avail span:not(.avail-dot)');
    if (availSpan) {
      setText(availSpan, hero.availabilityPt, hero.availabilityEn);
      if (hero.availabilityShortPt) availSpan.setAttribute('data-pt-short', hero.availabilityShortPt);
      if (hero.availabilityShortEn) availSpan.setAttribute('data-en-short', hero.availabilityShortEn);
    }
    /* O elemento é criado por main.js, que roda depois deste arquivo: na carga
       inicial estes seletores são null e é o próprio main.js quem aplica o
       dado. Aqui o caminho que importa é o da prévia ao vivo, quando o painel
       reenvia o conteúdo e o indicador já existe no DOM.
       setOptionalLabel e não setText: texto vazio precisa esconder a linha, em
       vez de deixar um span sem conteúdo ocupando o gap da coluna. */
    var nextHint = document.querySelector('.hero .next-hint');
    if (nextHint) {
      setOptionalLabel(nextHint.querySelector('.nh-label'), hero.nextHintLabelPt, hero.nextHintLabelEn);
      setOptionalLabel(nextHint.querySelector('.nh-name'), hero.nextHintNamePt, hero.nextHintNameEn);
      nextHint.hidden = hero.showNextHint === false;
    }

    aplicarVideoDaCapa(hero, overrideIndex);

    if (H.work) {
      setText(document.querySelector('.wi-title'), H.work.titlePt, H.work.titleEn);
      setText(document.querySelector('.wi-context'), H.work.contextPt, H.work.contextEn);
      var verTodos = document.querySelector('.wi-all');
      if (verTodos) verTodos.hidden = !arquivoLigado(H);
    }

    if (H.about) {
      var A = H.about;
      setOptionalLabel(document.querySelector('.about-k'), A.kickerPt, A.kickerEn, A.showKicker);
      setText(document.querySelector('.about-title'), A.titlePt, A.titleEn);
      setText(document.querySelector('.about-lead'), A.leadPt, A.leadEn);
      setText(document.querySelector('.about-sub'), A.subPt, A.subEn);
      var talkBtn = document.querySelector('.about-actions .ghost-cta[data-contact] .cta-blur-label');
      setText(talkBtn, A.ctaTalkPt, A.ctaTalkEn);
      /* Currículo: só aparece quando existe arquivo enviado pelo painel E o
         botão está ligado. Os dois são condição, não um ou outro — desligar
         mantém o PDF no repositório sem expor o link, e apagar o caminho
         esconde o botão mesmo com ele ligado, em vez de publicar um link
         quebrado. */
      /* Dois idiomas: resumeFile é o PDF em português e resumeFileEn o em
         inglês. O grupo aparece quando existe ao menos um arquivo; a opção
         sem arquivo fica visível como "em breve", sem href, em vez de levar a
         um 404. Enviar o PDF que falta pelo painel acende a opção sozinho. */
      var resumeGroup = document.querySelector('.about-actions [data-resume-group]');
      if (resumeGroup) {
        var arquivos = {
          pt: typeof A.resumeFile === 'string' ? A.resumeFile.trim() : '',
          en: typeof A.resumeFileEn === 'string' ? A.resumeFileEn.trim() : ''
        };
        var mostrar = A.showResume !== false && !!(arquivos.pt || arquivos.en);
        resumeGroup.hidden = !mostrar;
        if (mostrar) {
          setText(resumeGroup.querySelector('.cta-resume-label'), A.resumeLabelPt, A.resumeLabelEn);
          resumeGroup.setAttribute('data-pt-label', A.resumeLabelPt || 'Baixar currículo');
          resumeGroup.setAttribute('data-en-label', A.resumeLabelEn || 'Download CV');
          var rotulos = {
            pt: ['Abrir currículo em português em nova aba', 'Open CV in Portuguese in a new tab', 'Currículo em português, em breve', 'CV in Portuguese, coming soon'],
            en: ['Abrir currículo em inglês em nova aba', 'Open CV in English in a new tab', 'Currículo em inglês, em breve', 'CV in English, coming soon']
          };
          /* O PDF abre em outra aba: o portfólio continua aberto atrás dele,
             em vez de ser substituído pelo arquivo. */
          ['pt', 'en'].forEach(function (lang) {
            var opt = resumeGroup.querySelector('[data-resume="' + lang + '"]');
            if (!opt) return;
            var r = rotulos[lang], tem = !!arquivos[lang];
            opt.removeAttribute('download');
            if (tem) {
              opt.setAttribute('href', resolveAssetUrl(arquivos[lang]));
              opt.setAttribute('target', '_blank');
              opt.setAttribute('rel', 'noopener');
              opt.removeAttribute('aria-disabled');
            } else {
              opt.removeAttribute('href');
              opt.removeAttribute('target');
              opt.removeAttribute('rel');
              opt.setAttribute('aria-disabled', 'true');
            }
            opt.classList.toggle('is-soon', !tem);
            opt.setAttribute('data-pt-label', tem ? r[0] : r[2]);
            opt.setAttribute('data-en-label', tem ? r[1] : r[3]);
            opt.setAttribute('aria-label', (document.documentElement.lang || 'pt').indexOf('pt') === 0 ? (tem ? r[0] : r[2]) : (tem ? r[1] : r[3]));
          });
        }
      }
      var photo = document.querySelector('.portrait-img');
      if (photo && A.photo) photo.setAttribute('src', resolveAssetUrl(A.photo));
      /* Crachá (lanyard): a foto pendurada num cordão, respirando de leve, sem
         interação. Sem movimento reduzido e a partir do tablet: no celular a
         foto fica no meio do texto, e o cordão cruzaria os parágrafos. Já
         exigiu mouse, quando dava para arrastar (no toque, arrastar brigaria
         com a rolagem); sem arraste, tablet de toque também recebe. */
      var figuraCracha = document.querySelector('.about-photo');
      if (figuraCracha && !figuraCracha.classList.contains('cracha-ativo') &&
          window.matchMedia('(min-width: 640px)').matches &&
          !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        carregarScript('cracha.js', '__CRACHA__', CRACHA_V).then(function (C) {
          if (figuraCracha.isConnected) C.montar(figuraCracha);
        }).catch(function () { /* a foto continua parada, como sempre foi */ });
      }
      montarDitherDoSobre();
      /* As Capacidades saíram do Sobre: viraram as tags de "O que eu faço",
         cada uma uma vez só (about.capabilities não existe mais). */
    }

    if (H.help && Array.isArray(H.help.items)) {
      setOptionalLabel(document.querySelector('.help-k'), H.help.kickerPt, H.help.kickerEn, H.help.showKicker);
      setText(document.querySelector('.help-title'), H.help.titlePt, H.help.titleEn);
      setText(document.querySelector('.help-lead'), H.help.leadPt, H.help.leadEn);
      var helpList = document.querySelector('.help-list');
      if (helpList) {
        helpList.innerHTML = H.help.items.map(function (item, i) {
          var n = i + 1, num = String(n).padStart(2, '0');
          var tags = (item.tags || []).map(function (t) {
            return '<li data-pt="' + esc(t.pt) + '" data-en="' + esc(t.en) + '">' + esc(t.pt) + '</li>';
          }).join('');
          return '' +
            '<div class="help-item reveal">' +
            '  <span class="hi-line" aria-hidden="true"></span>' +
            '  <h3><button class="hi-q" aria-expanded="false" aria-controls="hi-r' + n + '" id="hi-b' + n + '">' +
            '    <span class="hi-num">' + num + '</span>' +
            '    <span class="hi-title" data-pt="' + esc(item.titlePt) + '" data-en="' + esc(item.titleEn) + '">' + esc(item.titlePt) + '</span>' +
            '    <i class="hi-ico" aria-hidden="true"></i>' +
            '  </button></h3>' +
            '  <div class="hi-a" id="hi-r' + n + '" role="region" aria-labelledby="hi-b' + n + '" hidden>' +
            '    <p data-pt="' + esc(item.textPt) + '" data-en="' + esc(item.textEn) + '">' + esc(item.textPt) + '</p>' +
            '    <ul class="hi-tags">' + tags + '</ul>' +
            '  </div>' +
            '</div>';
        }).join('');
      }
    }

    if (H.faq && Array.isArray(H.faq.items)) {
      setText(document.querySelector('.faq-title'), H.faq.titlePt, H.faq.titleEn);
      var faqList = document.querySelector('.faq-list');
      if (faqList) {
        faqList.innerHTML = H.faq.items.map(function (item, i) {
          var n = i + 1;
          return '' +
            '<div class="faq-item reveal">' +
            '  <h3><button class="faq-q" aria-expanded="false" aria-controls="faq-r' + n + '" id="faq-b' + n + '">' +
            '    <span data-pt="' + esc(item.qPt) + '" data-en="' + esc(item.qEn) + '">' + esc(item.qPt) + '</span>' +
            '    <i class="faq-ico" aria-hidden="true"></i>' +
            '  </button></h3>' +
            '  <div class="faq-a" id="faq-r' + n + '" role="region" aria-labelledby="faq-b' + n + '" hidden>' +
            '    <p data-pt="' + esc(item.aPt) + '" data-en="' + esc(item.aEn) + '">' + esc(item.aPt) + '</p>' +
            '  </div>' +
            '</div>';
        }).join('');
      }
    }

    if (H.contact) {
      var lines = document.querySelectorAll('.contact-big .hn-line');
      if (lines[0]) setText(lines[0], H.contact.titleLine1Pt, H.contact.titleLine1En);
      if (lines[1]) setText(lines[1], H.contact.titleLine2Pt, H.contact.titleLine2En);
      setOptionalLabel(document.querySelector('.mail-k'), H.contact.mailLabelPt, H.contact.mailLabelEn, H.contact.showMailLabel);
    }

    /* grade de projetos: reconstruída inteira a partir de projects/index.json,
       porque ordem, visibilidade e contagem podem mudar — um "substituir no
       lugar" não cobre adicionar, remover ou reordenar cards. */
    try {
      /* overrideIndex chega da prévia do painel, com a lista ainda não
         publicada. Sem ele, o índice vem do repositório como sempre. */
      /* Mesmo pedido da capa (indiceDaCapa guarda o índice em
         window.__CMS_PROJECTS_INDEX__): eram dois XHR síncronos do mesmo
         arquivo a cada abertura da Home, um deles bloqueando à toa. */
      var idx = indiceDaCapa(overrideIndex);
      if (idx) {
        var list = projetosPublicos(idx).filter(function (p) {
          return p.featured === true;
        /* até seis destaques: Pedro pediu três linhas de dois na Home */
        }).slice(0, 6);
        var cardsEl = document.querySelector('.cards');
        if (cardsEl) {
          cardsEl.innerHTML = list.map(function (p, cardIndex) {
            var tagsPt = p.tagsPt || [], tagsEn = p.tagsEn || [];
            var tagsHtml = tagsPt.map(function (t, i) {
              return '<span data-pt="' + esc(t) + '" data-en="' + esc(tagsEn[i] || t) + '">' + esc(t) + '</span>';
            }).join('');
            var sizes = ['normal', 'largo', 'alto', 'grande', 'largura-completa'];
            var size = sizes.indexOf(p.cardSize) !== -1 ? p.cardSize : 'normal';
            var media = projectMedia(p, 639);
            var coming = emBreve(p);
            var tag = coming ? 'article' : 'a';
            var href = coming ? '' : ' href="' + esc(projectUrl(p.slug)) + '"';
            return '' +
              '<' + tag + ' class="' + (coming ? 'home-teaser' : 'card') + ' reveal card--' + esc(size) + (coming ? ' home-teaser--coming' : '') + (p.coverLight ? ' card--light' : '') + '"' + href + '>' +
              '  <div class="scene p' + ((cardIndex % 4) + 1) + '">' + media + '</div>' +
              '  <div class="card-tags">' + tagsHtml + '</div>' +
              '  <div class="card-foot">' +
              '    <div>' +
              '      <h3 data-pt="' + esc(p.titlePt) + '" data-en="' + esc(p.titleEn) + '">' + esc(p.titlePt) + '</h3>' +
              (String(p.subtitlePt || '').trim() || String(p.subtitleEn || '').trim()
                ? '      <div class="sub" data-pt="' + esc(p.subtitlePt) + '" data-en="' + esc(p.subtitleEn) + '">' + esc(p.subtitlePt) + '</div>'
                : '') +
              '    </div>' +
              '    <div class="yr">' + (coming ? '<span class="coming-label" data-pt="Em breve" data-en="Coming soon">Em breve</span> · ' : '') + esc(p.year) + '</div>' +
              '  </div>' +
              '</' + tag + '>';
          }).join('');
        }
      }
    } catch (e) { /* grade estática do HTML continua valendo */ }
  }

  /* ===== BLOCOS DA PÁGINA DE PROJETO =====
     Antes existiam dois destinos fixos: todo bloco de texto caía em
     .case-body e o primeiro (e único) de galeria caía em .case-gallery. A
     ordem gravada no JSON não era lida, então intercalar uma imagem entre
     dois textos era impossível — e um segundo bloco de galeria sumia sem
     aviso. Agora os blocos são desenhados na ordem em que estão, dentro de
     .case-blocks.

     Blocos de TEXTO consecutivos são agrupados numa <section> só, e cada
     bloco de outro tipo ganha a sua. O wrapper é semântico e tem padding
     neutralizado no CSS; toda distância editável vem do próprio bloco. Textos
     consecutivos usam o mesmo default compacto de 18px dos demais blocos.

     Tipo desconhecido é ignorado no site (a página continua legível) e
     recusado na publicação pelo Worker, que é quem decide.
     TIPOS_DE_BLOCO fica lá em cima, junto das chamadas, pelo motivo explicado
     ali. */
  /* ===== BREADCRUMB (BoardUI, navegação estrutural) =====
     A trilha de onde a página está: Início › Trabalhos › projeto. Os níveis de
     cima são links com pílula de fundo suave no hover; o último é a página
     atual, sem link (aria-current). Montado aqui, e não escrito nas páginas,
     para valer também nas páginas de case que o painel gera do zero; o nome do
     projeto sai do mesmo título do hero, então acompanha o CMS e a prévia.
     Textos com data-pt/data-en, que o main.js troca com o idioma. */
  function aplicarBreadcrumb(alvo, itens) {
    if (!alvo) return;
    var nav = null;
    for (var k = 0; k < alvo.children.length; k++) {
      if (alvo.children[k].classList.contains('breadcrumb')) { nav = alvo.children[k]; break; }
    }
    if (!nav) {
      nav = document.createElement('nav');
      nav.className = 'breadcrumb reveal';
      alvo.insertBefore(nav, alvo.firstChild);
    }
    nav.setAttribute('data-pt-label', 'Você está em');
    nav.setAttribute('data-en-label', 'You are here');
    nav.setAttribute('aria-label', 'Você está em');
    var casa = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.6 12 4l8 6.6V19a1 1 0 0 1-1 1h-4.6v-5.6H9.6V20H5a1 1 0 0 1-1-1z"/></svg>';
    nav.innerHTML = '<ol>' + itens.map(function (it) {
      var rotulo = '<span data-pt="' + esc(it.pt) + '" data-en="' + esc(it.en) + '">' + esc(it.pt) + '</span>';
      var icone = it.inicio ? casa : '';
      return '<li>' + (it.href
        ? '<a href="' + esc(it.href) + '">' + icone + rotulo + '</a>'
        : '<span class="bc-atual" aria-current="page">' + icone + rotulo + '</span>') + '</li>';
    }).join('') + '</ol>';
  }

  function renderWorkIndex(overrideIndex) {
    if (!isWorkIndex()) return;
    aplicarAparenciaPagina();
    renderSharedChrome();
    aplicarBreadcrumb(document.querySelector('.work-archive-intro'), [
      { pt: 'Início', en: 'Home', href: '/', inicio: true },
      { pt: 'Trabalhos', en: 'Work' }
    ]);
    var idx = overrideIndex || window.__CMS_PROJECTS_INDEX__;
    if (!idx) return;
    var list = projetosPublicos(idx);
    var count = document.querySelector('[data-work-count]');
    if (count) {
      var pt = list.length === 1 ? '1 PROJETO' : list.length + ' PROJETOS';
      var en = list.length === 1 ? '1 PROJECT' : list.length + ' PROJECTS';
      setText(count, pt, en);
      count.textContent = pt;
    }
    var grid = document.querySelector('.work-archive-grid');
    if (!grid) return;
    grid.innerHTML = list.map(function (p, i) {
      var number = String(i + 1).padStart(2, '0');
      var coming = emBreve(p);
      var tag = coming ? 'article' : 'a';
      var href = coming ? '' : ' href="' + esc(projectUrl(p.slug)) + '"';
      var titleId = 'work-title-' + number;
      var tagsPt = Array.isArray(p.tagsPt) ? p.tagsPt : [];
      var tagsEn = Array.isArray(p.tagsEn) ? p.tagsEn : [];
      var tags = tagsPt.map(function (item, tagIndex) {
        return '<span data-pt="' + esc(item) + '" data-en="' + esc(tagsEn[tagIndex] || item) + '">' + esc(item) + '</span>';
      }).join('<i aria-hidden="true">·</i>');
      return '<' + tag + ' class="work-archive-card reveal' + (coming ? ' work-archive-card--coming' : '') +
        (p.coverLight ? ' card--light' : '') + '"' + href + (coming ? ' aria-labelledby="' + titleId + '"' : '') + '>' +
        '<div class="work-archive-card-top"><span>' + number + '</span><span>' + esc(p.year) + '</span></div>' +
        '<div class="work-archive-media"><div class="scene p' + ((i % 4) + 1) + '">' + projectMedia(p, 639) + '</div></div>' +
        '<div class="work-archive-info">' +
          '<div><h2 id="' + titleId + '" data-pt="' + esc(p.titlePt) + '" data-en="' + esc(p.titleEn) + '">' + esc(p.titlePt) + '</h2>' +
          /* Sem subtítulo, nada no lugar: a categoria não tem versão em inglês
             e repetiria as tags que o card já mostra logo abaixo. */
          (String(p.subtitlePt || '').trim() || String(p.subtitleEn || '').trim()
            ? '<p data-pt="' + esc(p.subtitlePt) + '" data-en="' + esc(p.subtitleEn) + '">' + esc(p.subtitlePt) + '</p>'
            : '') + '</div>' +
          (coming ? '<span class="work-archive-state" data-pt="Em breve" data-en="Coming soon">Em breve</span>' : '') +
        '</div>' +
        (tags ? '<div class="work-archive-tags">' + tags + '</div>' : '') +
        '</' + tag + '>';
    }).join('');
  }

  function urlDoVimeoDeBloco(cfg) {
    var u = 'https://player.vimeo.com/video/' + encodeURIComponent(cfg.videoId) +
      '?autopause=0&dnt=1';
    if (cfg.hash) u += '&h=' + encodeURIComponent(cfg.hash);
    return u;
  }

  /* Vídeo curto em loop, sem som: tela gravada, no lugar de um GIF. Não tem
     controles nem autoplay: quem toca e pausa é o main.js, pela distância até a
     tela (o mesmo .parado dos fundos animados), porque IntersectionObserver não
     reavalia sob o transform do .smooth-holder. preload="none" pelo mesmo
     motivo: só baixa quando chega perto. O botão existe porque movimento
     contínuo precisa poder ser parado por quem lê. */
  function htmlDoVideoEmLoop(src, poster, altPt, altEn) {
    return '<video data-video-loop muted loop playsinline preload="none" src="' + esc(resolveAssetUrl(src)) + '"' +
      (poster ? ' poster="' + esc(resolveAssetUrl(poster)) + '"' : '') +
      (altPt || altEn ? ' role="img" data-pt-label="' + esc(altPt || altEn) + '" data-en-label="' + esc(altEn || altPt) + '" aria-label="' + esc(altPt || altEn) + '"' : '') +
      '></video><button class="video-pausa" type="button" data-video-pausa data-pt-label="Pausar a animação" data-en-label="Pause the animation" aria-label="Pausar a animação">' +
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path class="vp-pausa" d="M8 6h2.6v12H8zM13.4 6H16v12h-2.6z"/><path class="vp-toca" d="M9 6.2v11.6l9-5.8z"/></svg></button>';
  }

  function bilingue(tag, classe, pt, en, extra) {
    if (!pt && !en) return '';
    return '<' + tag + (classe ? ' class="' + classe + '"' : '') + (extra || '') +
      ' data-pt="' + esc(pt || en) + '" data-en="' + esc(en || pt) + '">' + esc(pt || en) + '</' + tag + '>';
  }

  /* Texto ao lado da mídia: uma decisão de projeto e a tela que a mostra.
     No celular o texto vem sempre antes, qualquer que seja o lado. */
  function htmlDoSplit(b, css) {
    var ehVideo = /\.(mp4|webm)(\?|$)/i.test(String(b.src || ''));
    var midia = !b.src ? '' : ehVideo
      ? htmlDoVideoEmLoop(b.src, b.poster, b.altPt, b.altEn)
      : '<img fetchpriority="low" src="' + esc(resolveAssetUrl(b.src)) + '" data-pt-label="' + esc(b.altPt || '') + '" data-en-label="' + esc(b.altEn || '') + '" alt="' + esc(b.altPt || '') + '" onerror="this.remove()">';
    return '<div class="case-split' + (b.side === 'left' ? ' is-left' : '') + '" style="' + css + '">' +
      '<div class="case-split-text reveal">' + bilingue('h2', '', b.titlePt, b.titleEn) + bilingue('p', '', b.textPt, b.textEn) + '</div>' +
      '<div class="case-split-media reveal" data-case-media>' + midia + '</div></div>';
  }

  /* Comparação em duas colunas. Com posições (from/to) vira um mapa: cada item
     sai do lugar que ocupava e uma linha o leva ao lugar novo. Sem posições,
     são pares lado a lado (a dúvida e a resposta, o antes e o depois). */
  function htmlDaComparacao(b, css) {
    var itens = (Array.isArray(b.items) ? b.items : []).filter(function (it) { return it && (it.pt || it.en); }).map(function (it) {
      return Object.assign({}, it, { from: parseInt(it.from, 10) || 0, to: parseInt(it.to, 10) || 0 });
    });
    var ehMapa = itens.some(function (it) { return it.from && it.to; });
    var cab = [bilingue('h3', '', b.beforePt, b.beforeEn), bilingue('h3', '', b.afterPt, b.afterEn)];
    if (!ehMapa) {
      return '<div class="case-compare reveal" style="' + css + '"><div class="cp-cab">' + cab.join('') + '</div><ul class="cp-pares">' +
        itens.map(function (it, i) {
          return '<li style="--i:' + i + '">' + bilingue('span', 'cp-de', it.pt, it.en) + '<div>' + bilingue('span', 'cp-para', it.toPt, it.toEn) + bilingue('small', '', it.notePt, it.noteEn) + '</div></li>';
        }).join('') + '</ul></div>';
    }
    var dois = function (n) { return (n < 10 ? '0' : '') + n; };
    var linhas = 0;
    itens.forEach(function (it) { linhas = Math.max(linhas, it.from || 0, it.to || 0); });
    var antes = itens.filter(function (it) { return it.from; }).sort(function (x, y) { return x.from - y.from; });
    /* dois itens podem chegar ao mesmo lugar (blocos que viraram um): o
       primeiro da lista dá o nome, o outro só contribui com a linha */
    var ocupado = {};
    var depois = itens.filter(function (it) {
      if (!it.to || ocupado[it.to]) return false;
      ocupado[it.to] = true;
      return true;
    }).sort(function (x, y) { return x.to - y.to; });
    var lado = function (lista, chave) {
      return lista.map(function (it) {
        var n = it[chave];
        return '<li' + (it.highlight ? ' class="is-forte"' : '') + ' style="--l:' + n + '"><div><i aria-hidden="true">' + dois(n) + '</i>' +
          bilingue('span', '', chave === 'to' && it.toPt ? it.toPt : it.pt, chave === 'to' && it.toEn ? it.toEn : it.en) +
          (chave === 'to' ? bilingue('small', '', it.notePt, it.noteEn) : '') + '</div></li>';
      }).join('');
    };
    /* A linha usa a mesma régua das colunas: cada fileira vale 100 unidades, e
       o preserveAspectRatio none a estica junto com a altura delas. */
    var fios = itens.filter(function (it) { return it.from && it.to; }).map(function (it) {
      var y0 = (it.from - .5) * 100, y1 = (it.to - .5) * 100;
      return '<path' + (it.highlight ? ' class="is-forte"' : '') + ' d="M0 ' + y0 + 'C50 ' + y0 + ' 50 ' + y1 + ' 100 ' + y1 + '"/>';
    }).join('');
    return '<div class="case-compare is-mapa reveal" style="' + css + ';--linhas:' + linhas + '"><div class="cp-cab">' + cab.join('') + '</div>' +
      '<div class="cp-mapa"><ol class="cp-antes">' + lado(antes, 'from') + '</ol>' +
      '<svg viewBox="0 0 100 ' + linhas * 100 + '" preserveAspectRatio="none" aria-hidden="true">' + fios + '</svg>' +
      '<ol class="cp-depois">' + lado(depois, 'to') + '</ol></div></div>';
  }

  /* Tela comentada: marcadores numerados sobre a imagem (x e y em % dela) e,
     embaixo, a frase que cada um aponta e o motivo dela. A frase vai repetida
     na nota porque no celular o texto da tela não se lê. */
  function htmlDaTelaComentada(b, css) {
    var itens = (Array.isArray(b.items) ? b.items : []).filter(function (it) { return it && (it.quote || it.titlePt || it.titleEn); });
    var pct = function (v) { return Math.max(0, Math.min(100, Number(v) || 0)); };
    return '<div class="case-notas" style="' + css + '"><div class="cn-tela reveal" data-case-media>' +
      (b.src ? '<img fetchpriority="low" src="' + esc(resolveAssetUrl(b.src)) + '" data-pt-label="' + esc(b.altPt || '') + '" data-en-label="' + esc(b.altEn || '') + '" alt="' + esc(b.altPt || '') + '" onerror="this.remove()">' : '') +
      itens.map(function (it, i) {
        return '<i class="cn-pino" style="--i:' + i + ';left:' + pct(it.x) + '%;top:' + pct(it.y) + '%" aria-hidden="true">' + (i + 1) + '</i>';
      }).join('') + '</div><ol class="cn-lista reveal"' + (itens.length < 6 ? ' style="--n:' + (itens.length || 1) + '"' : '') + '>' +
      itens.map(function (it, i) {
        return '<li style="--i:' + i + '"><div class="cn-cab"><i aria-hidden="true">' + (i + 1) + '</i>' + bilingue('h3', '', it.titlePt, it.titleEn) + '</div>' +
          (it.quote ? '<q class="cn-frase">' + esc(it.quote) + '</q>' : '') + bilingue('p', '', it.textPt, it.textEn) + '</li>';
      }).join('') + '</ol></div>';
  }

  function htmlDoBloco(b, css) {
    if (b.type === 'annotated') return htmlDaTelaComentada(b, css);
    if (b.type === 'split') return htmlDoSplit(b, css);
    if (b.type === 'compare') return htmlDaComparacao(b, css);
    if (b.type === 'gallery') {
      var imgs = Array.isArray(b.images) ? b.images : [];
      var galleryLayout = ['adaptive', 'single', 'two', 'three'].indexOf(b.layout) !== -1 ? b.layout : '';
      var galleryClass = 'case-gallery' + (galleryLayout ? ' case-gallery--' + galleryLayout : '');
      return '<div class="' + galleryClass + '" style="' + css + '">' + imgs.map(function (img) {
        return '<div class="thumb reveal" data-case-media><div class="scene"><img fetchpriority="low" src="' + esc(resolveAssetUrl(img.src)) +
          '" alt="' + esc(img.alt || '') + '" onerror="this.remove()"></div></div>';
      }).join('') + '</div>';
    }
    if (b.type === 'image') {
      /* is-auto e is-full são as duas únicas variações de enquadramento. Mais
         que isso já seria construtor de página, que não é o que este CMS é. */
      var cls = 'case-figure reveal' + (b.fit === 'auto' ? ' is-auto' : '') + (b.width === 'full' ? ' is-full' : '');
      var cap = (b.captionPt || b.captionEn)
        ? '<figcaption data-pt="' + esc(b.captionPt || '') + '" data-en="' + esc(b.captionEn || '') + '">' + esc(b.captionPt || '') + '</figcaption>'
        : '';
      return '<figure class="' + cls + '" data-case-media style="' + css + '">' +
        '<div class="scene"><img fetchpriority="low" src="' + esc(resolveAssetUrl(b.src)) + '" alt="' + esc(b.alt || '') +
        '" onerror="this.remove()"></div>' + cap + '</figure>';
    }
    if (b.type === 'quote') {
      var autor = (b.authorPt || b.authorEn)
        ? '<cite data-pt="' + esc(b.authorPt || '') + '" data-en="' + esc(b.authorEn || '') + '">' + esc(b.authorPt || '') + '</cite>'
        : '';
      return '<blockquote class="case-quote reveal" style="' + css + '">' +
        '<p data-pt="' + esc(b.quotePt || '') + '" data-en="' + esc(b.quoteEn || '') + '">' + esc(b.quotePt || '') + '</p>' +
        autor + '</blockquote>';
    }
    if (b.type === 'video') {
      var capV = (b.captionPt || b.captionEn)
        ? '<figcaption data-pt="' + esc(b.captionPt || '') + '" data-en="' + esc(b.captionEn || '') + '">' + esc(b.captionPt || '') + '</figcaption>'
        : '';
      /* O iframe do Vimeo NÃO é montado aqui: fica um marcador, e o elemento é
         criado com createElement logo abaixo, com a URL remontada a partir de
         id e hash. É a mesma regra do vídeo de fundo da capa — nada do
         endereço colado pela pessoa entra numa string de HTML. */
      var miolo = (b.mode === 'vimeo' && b.vimeo && b.vimeo.videoId)
        ? '<div class="scene" data-vimeo="1"></div>'
        : b.loop === true
        ? '<div class="scene">' + htmlDoVideoEmLoop(b.src, b.poster, b.captionPt, b.captionEn) + '</div>'
        : '<div class="scene"><video src="' + esc(resolveAssetUrl(b.src)) + '"' +
          (b.poster ? ' poster="' + esc(resolveAssetUrl(b.poster)) + '"' : '') +
          ' controls playsinline preload="metadata"></video></div>';
      return '<figure class="case-video reveal" data-case-media style="' + css + '">' + miolo + capV + '</figure>';
    }
    return '';
  }

  /* O texto na posição i está em par com o anterior? Os pares se formam de dois
     em dois: um terceiro `beside` seguido abre um par novo, não uma terceira
     coluna. */
  function emPar(g, i) {
    if (i < 1 || !g[i] || g[i].beside !== true) return false;
    return !emPar(g, i - 1);
  }

  function renderBlocks(blocks, blockStyleCss) {
    var host = document.querySelector('.case-blocks');
    if (!host) return;
    var validos = blocks.filter(function (b) { return b && TIPOS_DE_BLOCO.indexOf(b.type) !== -1; });
    if (!validos.length) { host.innerHTML = ''; return; }

    /* Agrupa em fatias: uma sequência de textos vira um grupo, cada bloco de
       outro tipo vira um grupo de um. */
    var grupos = [];
    validos.forEach(function (b) {
      var ultimo = grupos[grupos.length - 1];
      if (b.type === 'text' && ultimo && ultimo[0].type === 'text') ultimo.push(b);
      else grupos.push([b]);
    });

    var vimeos = [];
    host.innerHTML = grupos.map(function (g) {
      if (g[0].type === 'text') {
        var textoComRotulo = function (b) {
          var hasLabel = String(b.labelPt || '').trim() || String(b.labelEn || '').trim();
          var label = b.showLabel !== false && hasLabel
            ? '<div class="k reveal" data-pt="' + esc(b.labelPt) + '" data-en="' + esc(b.labelEn) + '">' + esc(b.labelPt) + '</div>'
            : '';
          return label + '<p class="reveal" data-pt="' + esc(b.textPt) + '" data-en="' + esc(b.textEn) + '">' + esc(b.textPt) + '</p>';
        };
        var corpo = g.map(function (b, i) {
          /* `beside` põe o texto ao lado do anterior, em duas colunas. O par é
             um bloco só para o espaçamento: margem de cima do primeiro, de
             baixo do segundo. */
          if (i > 0 && emPar(g, i)) return '';
          var par = emPar(g, i + 1) ? g[i + 1] : null;
          var fim = i + (par ? 1 : 0) === g.length - 1;
          if (par) {
            var cssPar = blockStyleCss({ marginTop: (b.spacing || {}).marginTop, marginBottom: (par.spacing || {}).marginBottom }, 0, fim ? 0 : 18);
            return '<div class="case-section case-par" style="' + cssPar + '"><div>' + textoComRotulo(b) + '</div><div>' + textoComRotulo(par) + '</div></div>';
          }
          /* O último não leva espaço depois, porque o próximo bloco carrega a
             própria margem anterior. Textos consecutivos usam 18px. */
          var cssT = blockStyleCss(b.spacing, 0, fim ? 0 : 18);
          return '<div class="case-section" style="' + cssT + '">' + textoComRotulo(b) + '</div>';
        }).join('');
        return '<section class="case-block-group case-block-group--text" data-case-block="text"><div class="case-body">' + corpo + '</div></section>';
      }
      var b = g[0];
      var gap = b.type === 'gallery' ? 18 : null;
      var css = blockStyleCss(b.spacing, 18, 0, gap);
      if (b.type === 'video' && b.mode === 'vimeo' && b.vimeo && b.vimeo.videoId) vimeos.push(b.vimeo);
      return '<section class="case-block-group case-block-group--' + esc(b.type) + '" data-case-block="' + esc(b.type) + '">' + htmlDoBloco(b, css) + '</section>';
    }).join('');

    host.querySelectorAll('.case-gallery:not(.case-gallery--legacy) img').forEach(function (img) {
      var gallery = img.closest('.case-gallery');
      if (!gallery || !/case-gallery--(adaptive|single|two|three)/.test(gallery.className)) return;
      function aplicarProporcao() {
        if (!img.naturalWidth || !img.naturalHeight) return;
        var thumb = img.closest('.thumb');
        if (!thumb) return;
        var ratio = img.naturalWidth / img.naturalHeight;
        thumb.style.setProperty('--gallery-ratio', String(ratio));
        thumb.style.setProperty('--gallery-basis', Math.round(ratio * 240) + 'px');
      }
      if (img.complete) aplicarProporcao();
      else img.addEventListener('load', aplicarProporcao, { once: true });
    });

    host.querySelectorAll('.case-video .scene[data-vimeo]').forEach(function (slot, i) {
      var cfg = vimeos[i];
      if (!cfg) return;
      var frame = document.createElement('iframe');
      frame.setAttribute('src', urlDoVimeoDeBloco(cfg));
      frame.setAttribute('title', '');
      frame.setAttribute('allow', 'fullscreen; picture-in-picture');
      frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      slot.appendChild(frame);
    });
  }

  function renderProject(overrideProject, overrideIndex) {
    if (!isProjectPage()) return;
    var P = overrideProject || window.__CMS_PROJECT__;
    if (!P || !P.hero) return;
    aplicarAparenciaPagina();
    var h = P.hero;
    setOptionalLabel(document.querySelector('.case-hero .eyebrow'), h.eyebrowPt, h.eyebrowEn, h.showEyebrow);
    setText(document.querySelector('.case-hero h1'), h.titlePt, h.titleEn);
    /* Subtítulo vazio nos dois idiomas some do layout: o contexto do case já
       abre a leitura logo abaixo, e um <p> vazio ainda empurraria a meta. */
    setOptionalLabel(document.querySelector('.case-hero .sub'), h.subtitlePt, h.subtitleEn);
    aplicarBreadcrumb(document.querySelector('.case-hero'), [
      { pt: 'Início', en: 'Home', href: '/', inicio: true },
      { pt: 'Trabalhos', en: 'Work', href: hrefDosTrabalhos() },
      { pt: h.titlePt || '', en: h.titleEn || h.titlePt || '' }
    ]);

    var metaEl = document.querySelector('.case-meta');
    if (metaEl) {
      metaEl.innerHTML =
        '<div><span data-pt="papel" data-en="role">papel</span><p data-pt="' + esc(h.rolePt) + '" data-en="' + esc(h.roleEn) + '">' + esc(h.rolePt) + '</p></div>' +
        '<div><span data-pt="ano" data-en="year">ano</span><p>' + esc(P.year) + '</p></div>' +
        '<div><span data-pt="escopo" data-en="scope">escopo</span><p data-pt="' + esc(h.scopePt) + '" data-en="' + esc(h.scopeEn) + '">' + esc(h.scopePt) + '</p></div>';
    }

    /* Espaçamento por bloco: sempre escreve --block-mt-desktop e
       --block-mb-desktop (o número já resolvido — a personalização do bloco,
       se houver, ou o valor de contexto que reproduz o espaçamento atual) e
       só escreve as variáveis de tablet/celular quando existe mesmo um
       número próprio para aquele nível — sem isso, o CSS já cai em cascata
       para o nível anterior (ver css/style.css, bloco "ESPAÇAMENTO POR
       BLOCO"). É o mesmo desenho de content.js para o espaçamento de seção,
       só que embutido no próprio elemento em vez de em :root, porque aqui
       quem varia é a instância do bloco, não a página inteira. */
    function tierVars(prop, spacingField, contextualDesktopDefault) {
      var obj = spacingField || {};
      var d = typeof obj.desktop === 'number' ? obj.desktop : contextualDesktopDefault;
      var out = ['--' + prop + '-desktop:' + d + 'px'];
      if (typeof obj.tablet === 'number') out.push('--' + prop + '-tablet:' + obj.tablet + 'px');
      if (typeof obj.mobile === 'number') out.push('--' + prop + '-mobile:' + obj.mobile + 'px');
      return out;
    }
    /* devolve o CSS "nu" (sem o wrapper style="..."), para tanto montar um
       atributo dentro de um innerHTML quanto chamar setAttribute direto */
    function blockStyleCss(spacing, mtDefault, mbDefault, gapDefault) {
      spacing = spacing || {};
      var parts = tierVars('block-mt', spacing.marginTop, mtDefault).concat(tierVars('block-mb', spacing.marginBottom, mbDefault));
      if (gapDefault != null) parts = parts.concat(tierVars('block-gap', spacing.gap, gapDefault));
      return parts.join(';');
    }

    var coverScene = document.querySelector('.case-cover .scene');
    var coverImg = coverScene && coverScene.querySelector('img');
    /* Capas de listagem e do case são superfícies independentes. A ordem
       mobile preserva rigorosamente o comportamento legado: antes desta
       separação o case nunca lia coverMobile, então um projeto antigo segue
       usando cover dentro do case em todas as larguras. Só um campo interno
       explícito muda isso. */
    var caseCover = P.caseCover || P.cover;
    var caseCoverMobile = P.caseCoverMobile || P.caseCover || P.cover;
    if (coverImg && caseCover) {
      var picture = coverImg.parentElement && coverImg.parentElement.tagName === 'PICTURE'
        ? coverImg.parentElement : null;
      if (!picture && coverScene) {
        picture = document.createElement('picture');
        coverImg.parentNode.insertBefore(picture, coverImg);
        picture.appendChild(coverImg);
      }
      var source = picture && picture.querySelector('source[data-case-cover-mobile]');
      var mobileEhDiferente = caseCoverMobile && caseCoverMobile !== caseCover;
      if (mobileEhDiferente) {
        if (!source) {
          source = document.createElement('source');
          source.setAttribute('data-case-cover-mobile', '');
          source.setAttribute('media', '(max-width:639px)');
          picture.insertBefore(source, coverImg);
        }
        source.setAttribute('srcset', resolveAssetUrl(caseCoverMobile));
      } else if (source) source.remove();
      coverImg.setAttribute('src', resolveAssetUrl(caseCover));
    } else if (coverImg) {
      var oldSource = coverScene && coverScene.querySelector('source[data-case-cover-mobile]');
      if (oldSource) oldSource.remove();
      coverImg.removeAttribute('src');
    }
    var coverEl = document.querySelector('.case-cover');
    /* A proporção panorâmica que já veio no HTML estático sobrevive ao
       setAttribute até a imagem confirmar; sem isso a capa voltaria a 16:9
       por um instante e saltaria de volta no load. */
    var ratioDaCapaNoHtml = coverEl ? coverEl.style.getPropertyValue('--case-cover-ratio') : '';
    if (coverEl) coverEl.setAttribute('style', blockStyleCss(P.coverSpacing, 18, 0));
    if (coverEl && ratioDaCapaNoHtml) coverEl.style.setProperty('--case-cover-ratio', ratioDaCapaNoHtml);

    /* Capa panorâmica aparece inteira. A moldura padrão é 16:9 com recorte, o
       que funciona para capas de 1:1 até ~2:1 (todas as atuais). Uma faixa de
       3:1 como a do dgzin perderia as laterais, onde mora o enquadramento da
       foto. A partir de 2,4:1 a moldura passa a seguir a proporção da própria
       imagem. Lido do arquivo carregado, não de um campo do CMS: vale também
       para a capa mobile, que pode ter outra proporção, e não exige mudar o
       esquema validado pelo Worker. A variável é escrita depois do
       setAttribute acima, que apagaria qualquer estilo anterior. */
    if (coverEl && coverImg) {
      var ajustarMolduraDaCapa = function () {
        var w = coverImg.naturalWidth, h = coverImg.naturalHeight;
        if (!w || !h) return;
        var panoramica = w / h >= 2.4;
        coverEl.classList.toggle('is-panoramica', panoramica);
        if (panoramica) coverEl.style.setProperty('--case-cover-ratio', String(w / h));
        else coverEl.style.removeProperty('--case-cover-ratio');
      };
      coverImg.addEventListener('load', ajustarMolduraDaCapa);
      if (coverImg.complete) ajustarMolduraDaCapa();
    }

    var blocks = Array.isArray(P.blocks) ? P.blocks : [];
    renderBlocks(blocks, blockStyleCss);

    /* navegação anterior/próximo: calculada pela posição do projeto
       atual na lista visível e ordenada, nunca por um campo prevProject/
       nextProject gravado à mão. Um campo gravado à mão é exatamente o tipo
       de coisa que quebra sem avisar quando um projeto novo é criado: o
       vizinho de cima continuaria apontando para o antigo "próximo", porque
       nada o obrigaria a saber que alguém foi inserido no meio. Calculando
       na hora, inserir um projeto em qualquer posição já encaixa ele na
       sequência dos vizinhos automaticamente, sem editar mais nada. */
    try {
      var idx = overrideIndex || window.__CMS_PROJECTS_INDEX__;
      var navEl = document.querySelector('.case-nav');
      if (navEl && idx && Array.isArray(idx.projects)) {
        var visible = projetosPublicos(idx).filter(function (p) { return !emBreve(p); });
        /* sem "Todos os trabalhos", a volta é só pelos destaques da Home: um
           case não pode levar a um projeto que não aparece em lugar nenhum */
        if (!arquivoLigado()) visible = visible.filter(function (p) { return p.featured === true; });
        var myPos = -1;
        for (var vi = 0; vi < visible.length; vi++) if (visible[vi].slug === P.slug) { myPos = vi; break; }
        var prevP = myPos !== -1 && visible.length > 1 ? visible[(myPos - 1 + visible.length) % visible.length] : null;
        var nextP = myPos !== -1 && visible.length > 1 ? visible[(myPos + 1) % visible.length] : null;
        navEl.hidden = !nextP;
        if (prevP && nextP) {
          var links = navEl.querySelectorAll('a');
          if (links[0]) {
            links[0].setAttribute('href', projectUrl(prevP.slug));
            var prevSpans = links[0].querySelectorAll('span');
            setText(prevSpans[0], 'anterior', 'previous');
            setText(prevSpans[1], prevP.titlePt, prevP.titleEn);
          }
          if (links[1]) {
            links[1].setAttribute('href', projectUrl(nextP.slug));
            var nextSpans = links[1].querySelectorAll('span');
            setText(nextSpans[0], 'próximo', 'next');
            setText(nextSpans[1], nextP.titlePt, nextP.titleEn);
          }
        }
      }
    } catch (e) { /* navegação estática continua valendo */ }

    if (P.seo && P.seo.title) document.title = P.seo.title;
  }

  /* Ponte da prévia. O listener de postMessage NÃO mora aqui: ele é único e
     fica em js/content.js, que é quem valida origem e formato antes de
     qualquer coisa. Este arquivo só expõe o que sabe fazer.

     A versão anterior tinha um segundo listener aqui, com um reapplyLanguage
     próprio que repetia à mão o laço de data-pt/data-en do main.js. Isso
     deixava três coisas para trás a cada atualização de texto: os spans da
     divisão por palavra eram apagados e não voltavam, os acordeões
     reconstruídos de FAQ e "O que eu faço" perdiam o clique, e as entradas
     não eram remedidas. Quem cuida disso agora é window.__CMS_REINIT__, em
     js/main.js, que reaproveita o setLang de verdade em vez de imitá-lo. */
})();
