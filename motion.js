// Movimento guiado pela rolagem. Com "reduzir movimento" ligado, só os vídeos visíveis e o menu ficam ativos.
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const anima = document.documentElement.classList.contains('anima');
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const faixa = (v, a, b) => lim((v - a) / (b - a));      // posição de v entre a e b, de 0 a 1
const suave = (v) => v * v * (3 - 2 * v);
const entre = (a, b, t) => a + (b - a) * t;
// Sem filter: blur() animado: no Safari do iPhone ele desenha uma linha colorida na borda do elemento
const some = (e, o) => { e.style.opacity = o; e.style.visibility = o < .01 ? 'hidden' : ''; };
const toca = (v, sim) => {
  if (modoLeve) return;
  if (!sim) { if (!v.paused) v.pause(); return; }
  if (!v.paused || v.espera) return;
  v.muted = true;
  v.play().then(() => { v.recusas = 0; }, (e) => {
    if (e.name !== 'NotAllowedError') return;
    // Só vale como limitação do aparelho se ele recusar duas vezes seguidas
    v.recusas = (v.recusas || 0) + 1; fazFoto(v).decode().catch(() => {});   // a foto já fica pronta, para a troca não piscar
    if (v.recusas > 1) { recusado = true; ligaLeve(); } else v.espera = setTimeout(() => { v.espera = 0; if (!v.closest('.peca')) toca(v, true); }, 500);
  });
};

// No celular, as capas usam a versão vertical
if (innerWidth <= 820) $$('video[data-v]').forEach((v) => { v.poster = v.dataset.v + '.webp'; v.src = v.dataset.v + '.mp4'; });

// Vídeos fora da galeria tocam só quando visíveis
const verVideo = new IntersectionObserver((es) => es.forEach((e) => toca(e.target, e.isIntersecting)), { threshold: .25 });
// revelada: a página vai aparecer (com ou sem transição) · pouso: a transição terminou. Antes do pouso, nenhum vídeo começa
const revelada = (fn) => { let foi = false; const vai = () => { if (!foi) { foi = true; fn(); } }; if (window.revelou || !('onpagereveal' in window)) vai(); else { addEventListener('pagereveal', vai, { once: true }); setTimeout(vai, 1500); } };
const pouso = new Promise((r) => revelada(() => r(window.pouso)));
if (anima) pouso.then(() => { if (!modoLeve) $$('video').filter((v) => !v.closest('.helice')).forEach((v) => verVideo.observe(v)); });
else $$('video').forEach((v) => { v.controls = !v.closest('a'); });

// Os vídeos tocam sozinhos sempre que o aparelho deixa.
// MODO LEVE: só com pouca energia, economia de dados, internet muito lenta ou bateria no fim (15%, fora da tomada).
// Aí as capas viram foto, os efeitos só seguem o dedo e um botão toca o vídeo. Quando a limitação acaba, tudo volta sozinho.
let modoLeve = false, recusado = false, acorda = () => {}, tocando = null;
const en = document.documentElement.lang.startsWith('en');
const TXT = en ? ['Play video', 'Pause video'] : ['Ver vídeo', 'Pausar vídeo'];
const pinta = (b, sim) => { b.classList.toggle('tocando', sim); b.setAttribute('aria-label', TXT[+sim]); const s = $('span', b); if (s) s.textContent = TXT[+sim]; };
const criaBotao = (classe, texto, acao) => { const b = document.createElement('button'); b.type = 'button'; b.className = classe; b.innerHTML = '<i aria-hidden="true"></i>' + (texto ? '<span></span>' : ''); pinta(b, false); b.addEventListener('click', acao); return b; };
const para = () => { if (!tocando) return; const { v, foto, b } = tocando; tocando = null; v.pause(); foto.style.transform = v.style.transform; v.replaceWith(foto); pinta(b, false); };
const alterna = (foto, b) => {
  const mesmo = tocando?.foto === foto; para(); if (mesmo) return;
  const v = foto.video; v.tocado = true; v.style.transform = foto.style.transform; v.loop = false; v.poster = foto.src; v.onended = para;
  foto.replaceWith(v); tocando = { v, foto, b }; pinta(b, true); v.play().catch(para);
};
const verSaida = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting && tocando && e.target.contains(tocando.v)) para(); }));
const fazFoto = (v) => {
  if (v.foto) return v.foto;
  const foto = v.foto = new Image(), arq = v.getAttribute('src').match(/bts-[a-e](?=\.mp4)/);
  v.capa ??= v.poster;
  foto.src = arq ? `media/${arq[0]}-fixa.webp` : v.capa; foto.alt = v.getAttribute('aria-label') || ''; foto.decoding = 'sync'; foto.className = 'fixa'; foto.video = v;
  return foto;
};
const lembra = (sim) => { try { sim ? sessionStorage.setItem('leve', 1) : sessionStorage.removeItem('leve'); } catch { /* sem armazenamento, cada página descobre sozinha */ } };
function ligaLeve() {
  if (modoLeve || !anima) return;
  modoLeve = true; lembra(recusado); pouso.then(() => $$('.quadro-vindo').forEach(dissolve)); document.documentElement.classList.add('leve');
  $$('video').forEach((v) => {
    verVideo.unobserve(v); v.pause();
    const foto = fazFoto(v); foto.style.transform = v.style.transform;
    const caixa = v.closest('.capa-quadro') || v.closest('figure');
    v.replaceWith(foto);
    if (v.readyState || v.networkState === 2) { const u = v.getAttribute('src'); v.removeAttribute('src'); v.load(); v.setAttribute('src', u); }   // interrompe downloads em curso
    if (caixa) { const b = criaBotao('tocar', false, () => alterna(foto, b)); caixa.append(b); verSaida.observe(caixa); }
  });
  $$('[data-legenda] .botao').forEach((a) => {
    const g = document.createElement('div'); g.className = 'legenda-acoes'; a.replaceWith(g);
    const b = criaBotao('botao tocar-capa', true, () => { const f = tocando && $('.peca.atual')?.contains(tocando.v) ? tocando.foto : $('.peca.atual .fixa'); if (f) alterna(f, b); }); b.tabIndex = -1; g.append(a, b);
  });
  if ($('.projetos')) verSaida.observe($('.projetos'));
  acorda();
}
function desligaLeve() {
  if (!modoLeve) return;
  para(); modoLeve = recusado = false; lembra(false); document.documentElement.classList.remove('leve'); verSaida.disconnect();
  $$('.fixa').forEach((foto) => { const v = foto.video; v.loop = true; v.onended = null; v.poster = v.capa; v.recusas = 0; v.style.transform = foto.style.transform; foto.replaceWith(v); if (!v.closest('.helice')) verVideo.observe(v); });
  $$('.tocar').forEach((b) => b.replaceWith());
  $$('.legenda-acoes').forEach((g) => g.replaceWith($('a', g)));
  acorda();
}
// O aparelho recusou antes: tenta de novo, sem toque da pessoa, para saber se a economia de energia já foi desligada
let ultima = 0;
const tentaVoltar = () => {
  if (!modoLeve || !recusado || tocando || document.hidden || navigator.userActivation?.isActive || performance.now() - ultima < 4000) return;
  const foto = [$('.peca.atual .fixa'), ...$$('.fixa')].find((x) => x && !x.video.tocado); if (!foto) return;   // vídeo já tocado com o dedo não serve de prova
  ultima = performance.now();
  // o teste é feito num vídeo invisível ao lado da foto: nada pisca na tela
  const v = foto.video; v.muted = true; v.style.cssText = 'position:absolute;width:2px;height:2px;opacity:0;pointer-events:none'; foto.after(v);
  const volta = () => { v.style.cssText = ''; v.remove(); };
  v.play().then(() => { volta(); if (!limitado()) desligaLeve(); }, volta);
};
const rede = navigator.connection; let bateria = null;
const limitado = () => !!(rede?.saveData || /2g/.test(rede?.effectiveType || '') || matchMedia('(prefers-reduced-data: reduce)').matches || (bateria && !bateria.charging && bateria.level <= .15));
let lembrado = false; try { lembrado = !!sessionStorage.getItem('leve'); } catch { /* sem armazenamento */ }
const avalia = () => { if (lembrado) { lembrado = false; recusado = true; ligaLeve(); return; } if (limitado()) ligaLeve(); else if (modoLeve && !recusado) desligaLeve(); };
if (anima) {
  queueMicrotask(avalia);
  rede?.addEventListener?.('change', avalia);
  navigator.getBattery?.().then((b) => { bateria = b; avalia(); b.addEventListener('levelchange', avalia); b.addEventListener('chargingchange', avalia); }).catch(() => {});
  document.addEventListener('visibilitychange', () => setTimeout(tentaVoltar, 300)); addEventListener('pageshow', () => setTimeout(tentaVoltar, 1200));
  setInterval(tentaVoltar, 5000);
}

// Menu do celular e cartão da foto: um abre por vez; fecham no link, no Esc, ao tocar fora ou ao rolar
const paineis = [[$('.menu-botao'), $('#menu')], [$('.avatar'), $('#cartao')]];
let yPainel = 0;
const aberto = () => paineis.find(([, p]) => p.classList.contains('aberto'));
const abre = (qual) => { paineis.forEach(([b, p]) => { const sim = p === qual; b.setAttribute('aria-expanded', sim); p.classList.toggle('aberto', sim); }); yPainel = scrollY; };
paineis.forEach(([b, p]) => {
  b.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); abre(p.classList.contains('aberto') ? null : p); });
  b.addEventListener('keydown', (e) => { if (e.key === ' ' && b.tagName === 'A') { e.preventDefault(); b.click(); } });
  p.addEventListener('click', (e) => { if (e.target.closest('a')) abre(null); });
});
addEventListener('keydown', (e) => { const a = aberto(); if (e.key === 'Escape' && a) { abre(null); a[0].focus(); } });
document.addEventListener('pointerdown', (e) => { if (aberto() && !e.target.closest('.menu-botao,.avatar,#menu,#cartao')) abre(null); });
addEventListener('scroll', () => { if (aberto() && Math.abs(scrollY - yPainel) > 80) abre(null); }, { passive: true });
// Copiar e-mail: tenta o modo atual e, se o navegador bloquear, o antigo. Se nenhum funcionar, mostra o endereço
const copiaAntiga = (texto) => {
  const c = document.createElement('textarea'), foco = document.activeElement; c.value = texto; c.readOnly = true; c.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(c); c.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* sem suporte */ }
  c.remove(); foco?.focus({ preventScroll: true }); return ok;
};
$$('[data-copia]').forEach((b) => b.addEventListener('click', async () => {
  const s = $('.copia-texto', b), aviso = b.nextElementSibling, antes = b.dataset.antes ??= s.textContent;
  let ok; try { await navigator.clipboard.writeText(b.dataset.copia); ok = true; } catch { ok = copiaAntiga(b.dataset.copia); }
  clearTimeout(b.volta); clearTimeout(b.anuncia); b.classList.toggle('copiado', ok); s.textContent = ok ? antes : b.dataset.copia;
  aviso.textContent = ''; b.anuncia = setTimeout(() => { aviso.textContent = ok ? b.dataset.ok : b.dataset.copia; }, 50);   // o leitor de tela anuncia de novo a cada cópia
  b.volta = setTimeout(() => { b.classList.remove('copiado'); s.textContent = antes; aviso.textContent = ''; }, ok ? 2600 : 8000);
}));
$$('[data-inicio]').forEach((a) => a.addEventListener('click', (e) => { if ($('.hero')) { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); } }));

// Fundo do topo e seção atual do menu: medidos pela posição real na tela.
// (A margem do IntersectionObserver é ignorada quando o site abre dentro de outra página, como na prévia.)
// O desfoque protege a leitura sobre textos; sobre foto e galeria ele sai; no contato vira a cor da seção, só quando ela chega ao topo.
const topo = $('.topo'), contato = $('.contato'), cenasTopo = anima ? $$('.hero .palco,.sobre .palco,.projetos .palco,.capa-quadro') : [];
const bioTopo = $('.sobre-grade'), bioFim = $('.marcas');
const marcas = $$('[data-secao]'), secoes = marcas.length ? $$('.case-secao') : [];
const cruza = (e, y) => { const r = e.getBoundingClientRect(); return r.top <= y && r.bottom > y; };
let medindo = false;
const medeTopo = () => {
  medindo = false;
  const c = contato.getBoundingClientRect().top;
  topo.classList.toggle('sobre-contato', c <= 1);
  topo.classList.toggle('sobre-imagem', c <= topo.offsetHeight || cenasTopo.some((e) => cruza(e, innerHeight * .06)));
  // texto do "Sobre mim" passando por baixo do menu: fundo escuro até a próxima seção, clara, encostar
  const faixaTopo = topo.offsetHeight + 16;
  topo.classList.toggle('sobre-escuro', !!bioTopo && bioTopo.getBoundingClientRect().top <= faixaTopo && bioFim.getBoundingClientRect().top > faixaTopo);
  const atual = secoes.find((e) => cruza(e, innerHeight * .42));
  if (atual) marcas.forEach((m) => m.classList.toggle('ativo', m.hash === '#' + atual.id));
};
const pedeTopo = () => { if (!medindo) { medindo = true; requestAnimationFrame(medeTopo); } };
addEventListener('scroll', pedeTopo, { passive: true }); addEventListener('resize', pedeTopo); addEventListener('load', pedeTopo); pedeTopo();

// A escolha manual de idioma fica guardada e vence o idioma do aparelho
$$('.idioma a').forEach((a) => a.addEventListener('click', () => { try { localStorage.setItem('idioma', a.hreflang.slice(0, 2)); } catch { /* sem armazenamento, vale só nesta visita */ } }));

// Transição entre páginas: a capa tocada é marcada para virar a capa do case (.origem, no fim do style.css).
// O toque já começa a baixar a página seguinte, para a troca ser imediata
const interno = (a) => a && !a.target && a.origin === location.origin && a.pathname !== location.pathname;
const baixados = new Set();
const adianta = (e) => { const a = e.target.closest?.('a[href]'); if (!interno(a) || a.matches('.avatar') || baixados.has(a.pathname) || navigator.connection?.saveData) return; baixados.add(a.pathname); fetch(a.pathname).catch(() => {}); };
['pointerdown', 'pointerover'].forEach((t) => document.addEventListener(t, adianta, { passive: true }));
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]'); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || !interno(a)) return;
  $$('.origem').forEach((x) => x.classList.remove('origem'));
  const o = a.closest('.peca') ? a : a.closest('[data-legenda]') ? $('.peca.atual>a') : $('.proximo-capa', a); if (!o) return;
  o.classList.add('origem');
  // O quadro que está na tela viaja junto: a capa do case abre nele, sem pular de cena
  const v = $('video', o), foto = $('.fixa', o); if (!anima || !('onpagereveal' in window)) return;
  const guarda = (img, t) => sessionStorage.setItem('quadro', JSON.stringify({ para: a.pathname, src: v?.getAttribute('src'), t, prop: o.offsetHeight / o.offsetWidth, img }));
  if (foto) { try { guarda(foto.src); } catch { /* idem */ } return; }   // modo leve: viaja a própria foto
  if (!v || v.readyState < 2 || !v.videoWidth) return;
  v.pause();
  try {
    const c = document.createElement('canvas'), k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)); c.width = v.videoWidth * k; c.height = v.videoHeight * k;
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    guarda(c.toDataURL('image/jpeg', .86), v.currentTime);
  } catch { /* sem o quadro, a capa faz a transição comum */ }
});
addEventListener('pageshow', (e) => { if (e.persisted) $$('.origem:not(.peca *) video').forEach((v) => toca(v, true)); });

// Chegada no case: o quadro trazido cobre a capa durante o voo; depois do pouso o vídeo começa por baixo e ele se dissolve
function dissolve(q) { q.classList.add('sai'); setTimeout(() => q.remove(), 600); }
let vindo = null; try { vindo = JSON.parse(sessionStorage.getItem('quadro')); sessionStorage.removeItem('quadro'); } catch { /* sem quadro */ }
const capaCase = $('.capa-quadro');
const recebe = () => {
  if (vindo?.para !== location.pathname || !capaCase) return;
  const v = $('video,.fixa', capaCase), q = new Image(); q.src = vindo.img; q.className = 'quadro-vindo'; q.alt = ''; q.decoding = 'sync'; v.after(q); vindo.q = q;
  if (modoLeve) { pouso.then(() => dissolve(q)); return; }
  v.preload = 'auto';
  if (v.getAttribute('src') === vindo.src) v.addEventListener('loadedmetadata', () => { v.currentTime = vindo.t; }, { once: true });
  v.addEventListener('playing', () => { v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => dissolve(q)) : setTimeout(() => dissolve(q), 80); }, { once: true });
};
// Só solta a transição com fonte e capa prontas e a cena já medida; no máximo 300 ms de espera
revelada(() => {
  if (!window.pouso) return;
  recebe();
  const raiz = document.documentElement, solta = () => {
    if (capaCase) {
      raiz.style.setProperty('--raio-capa', getComputedStyle(capaCase).borderRadius);
      const v = $('video,.fixa', capaCase), q = vindo?.q;
      if (q) {
        const k = new DOMMatrix(getComputedStyle(v).transform).a; q.style.transform = v.style.transform; q.style.setProperty('--inverso', 1 / k);
        // mesma proporção: é a mesma imagem do começo ao fim, sem sobrepor duas
        if (Math.abs(vindo.prop / (capaCase.offsetHeight / capaCase.offsetWidth) - 1) < .08) raiz.classList.add('continua');
      }
    }
    raiz.classList.remove('espera');
  };
  const capaImg = () => { const i = vindo?.q || $('.fixa', capaCase || document.body); if (i) return i.decode(); const v = capaCase && $('video', capaCase); if (!v?.poster) return; const p = new Image(); p.src = v.poster; return p.decode(); };
  setTimeout(() => Promise.race([Promise.allSettled([document.fonts.load('500 1rem Manrope'), capaImg()]), new Promise((r) => setTimeout(r, 300))]).then(() => requestAnimationFrame(solta)));
});

// Trocar de idioma mantém a pessoa no mesmo ponto da página
try {
  const alto = () => document.documentElement.scrollHeight - innerHeight, volta = sessionStorage.getItem('posicao');
  if (volta) { sessionStorage.removeItem('posicao'); const vai = () => scrollTo({ top: volta * alto(), behavior: 'instant' }); if (!location.hash) { vai(); addEventListener('load', vai); } }
  $$('.idioma a').forEach((a) => a.addEventListener('click', () => sessionStorage.setItem('posicao', scrollY / alto())));
} catch { /* sem armazenamento, abre no topo */ }

if (anima) {
  const verTexto = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); verTexto.unobserve(e.target); } }), { rootMargin: '0px 0px -8%' });
  $$('[data-surge]').forEach((e) => verTexto.observe(e));

  let L = innerWidth, A = innerHeight, mx = 0, my = 0, sx = 0, sy = 0;
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { mx = e.clientX / L * 2 - 1; my = e.clientY / A * 2 - 1; } }, { passive: true });

  // Onda do hero, em duas camadas: a lavanda em repouso fica atrás dos elementos;
  // a da frente começa fora da tela e sobe com a rolagem, cobrindo foto, cards e texto
  function criaOnda(cv, frente) {
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const pr = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, `precision highp float;
uniform vec2 r;uniform float t,s,m;
float gr(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
void main(){
  vec2 u=gl_FragCoord.xy/r;
  float w=.045*sin(u.x*4.2+t*.55+m)+.028*sin(u.x*8.6-t*.4)+.05*m*(u.x-.5);
  float d=u.y-(${frente ? '-.62+w*(1.-s)+s*2.39' : '.02+w'});
  float a=smoothstep(.52,.0,d);
  float k=${frente ? 'smoothstep(.1,-.32,d)' : '0.'};
  vec3 c=mix(vec3(.80,.80,.90),vec3(.66,.67,.80),smoothstep(.3,-.05,d));
  c=mix(c,vec3(.0902),k);
  a=max(a*a*.95,k);
  a=clamp(a+(gr(gl_FragCoord.xy)-.5)/140.,0.,1.);
  gl_FragColor=vec4(c*a,a);
}`]]) { const sh = gl.createShader(tipo); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(pr, n), [r, t, s, m] = ['r', 't', 's', 'm'].map(u);
    return (tempo, sobe, mouse) => {
      const w = Math.round(cv.clientWidth / 2), h = Math.round(cv.clientHeight / 2);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(r, w, h); gl.uniform1f(t, tempo); gl.uniform1f(s, sobe); gl.uniform1f(m, mouse); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  let versao = 0;                                       // muda a cada nova medida da tela
  const CENAS = {
    hero(el) {
      const cortina = $('.onda', el).cloneNode(); $('.palco', el).append(cortina); cortina.classList.add('cortina');
      const onda = criaOnda($('.onda', el)), sobeOnda = criaOnda(cortina, true), texto = $('.hero-texto', el), orb = $('.orbita', el), sat = $$('.satelite', el), palco = $('.palco', el);
      // Mede o contorno da volta para converter distância percorrida em ângulo: sem isso, os cards quase param nas laterais
      const N = 240, soma = new Float32Array(N + 1); let medida = '';
      const volta = (rx, altura, chave) => {
        if (chave === medida) return; medida = chave;
        for (let i = 1, x0 = 0, y0 = altura(1); i <= N; i++) { const a = i / N * Math.PI * 2, x = Math.sin(a) * rx, y = altura(Math.cos(a)); soma[i] = soma[i - 1] + Math.hypot(x - x0, y - y0); x0 = x; y0 = y; }
      };
      const angulo = (v) => {
        const d = (v - Math.floor(v)) * soma[N]; let a = 0, b = N;
        while (b - a > 1) { const m = (a + b) >> 1; soma[m] <= d ? a = m : b = m; }
        return (a + (d - soma[a]) / (soma[b] - soma[a] || 1)) / N * Math.PI * 2;
      };
      return (p, t) => {
        const s = faixa(p, .02, .85), coberto = s > .85;   // termina quando a próxima frase começa a surgir
        palco.style.visibility = coberto ? 'hidden' : 'visible';
        if (!coberto) onda?.(t, 0, sx);
        cortina.style.visibility = s > 0 ? '' : 'hidden';
        if (sobeOnda) { if (s > 0) sobeOnda(t, s, sx); } else cortina.style.background = `rgb(23 23 23 / ${s})`;
        // nada desbota: os elementos ficam inteiros até a onda passar por cima, e só então saem
        texto.style.visibility = orb.style.visibility = coberto ? 'hidden' : '';
        orb.style.transform = `translate3d(${sx * -10}px,${sy * -8 - p * 60}px,0) scale(${1 - s * .08})`;
        // Peças dão a volta no retrato em ritmo constante: por trás, no alto, e pela frente, embaixo
        const H = orb.clientHeight, rx = L > 820 && L < 1200
          ? orb.clientWidth / 2 - sat[0].offsetWidth / 2 + 16   // telas médias: os cards não passam por cima do texto
          : Math.min(orb.clientWidth * .53, L * (L <= 820 ? .38 : .42));
        const tras = -H * .32;
        // quando a foto passa do fim da tela, os cards da frente sobem até ficarem visíveis
        const frente = L <= 820 ? Math.min(H * .44, Math.max(H * .04, palco.clientHeight - orb.offsetTop - sat[0].offsetHeight * .5 - 2 - H * .5)) : H * .44;
        const meio = (frente + tras) / 2, abre = (frente - tras) / 2, lado = Math.min(H * .12, abre * .5);
        const altura = (z) => meio + lado + z * abre - z * z * lado;
        volta(rx, altura, rx + '|' + H + '|' + frente);
        sat.forEach((e, i) => {
          const a = angulo(i / sat.length + t * .038 + p * .24), z = Math.cos(a);
          e.style.zIndex = z > 0 ? 60 : 10;
          e.style.transform = `translate(-50%,-50%) translate3d(${Math.sin(a) * rx + sx * 16 * z}px,${altura(z)}px,0) rotate(${Math.sin(a) * 7}deg) scale(${.82 + z * .2})`;
        });
      };
    },
    sobre(el) {
      const frase = $('.frase', el), linhas = $$('.frase>span', el), vaga = $('.vaga', el), foto = $('.foto', el), alvo = $('.foto-alvo', el), palco = $('.palco', el);
      const textos = [...$$('.sobre-textos>*', el), ...$$('.sobre-lado>p', el)];   // na ordem de leitura
      return (p) => {
        const c = suave(faixa(p, .8, 1.75));
        const b = palco.getBoundingClientRect(), v = vaga.getBoundingClientRect(), f = alvo.getBoundingClientRect();
        const [x, y, w, h] = [v.left - b.left, v.top - b.top, v.width, v.height];
        const [X, Y, W, H] = [f.left - b.left, f.top - b.top, f.width, f.height];   // a foto pousa no lugar dela na composição
        foto.style.width = entre(w, W, c) + 'px'; foto.style.height = entre(h, H, c) + 'px';
        foto.style.transform = `translate3d(${entre(x, X, c)}px,${entre(y, Y, c)}px,0)`;
        foto.style.borderRadius = entre(h * .22, 28, c) + 'px';
        foto.style.opacity = faixa(p, .1, .3);
        linhas.forEach((e, i) => { some(e, faixa(p, .08 + i * .06, .28 + i * .06) * (1 - faixa(c, .1, .6))); e.style.transform = `translate3d(${(i ? 1 : -1) * c * 12}vw,${(1 - suave(faixa(p, .08 + i * .06, .34 + i * .06))) * 38}px,0)`; });
        textos.forEach((e, i) => { const o = faixa(p, 1.55 + i * .07, 1.9 + i * .07); some(e, o); e.style.translate = `0 ${(1 - o) * 36}px`; });
      };
    },
    projetos(el) {
      const pecas = $$('.peca', el), cena = $('.helice', el), leg = $$('[data-legenda]', el), palco = $('.palco', el), CORES = { bitpanda: '#148696', 'bitpanda-original': '#2b6f9e', boticario: '#2d6a4f' };
      let atual = -1, medida = -1, teto = 0, chao = 0;
      const rotulo = $('.projetos-titulo', el), legenda = $('.legenda', el);
      const ir = (i) => scrollTo({ top: el.offsetTop + (.6 + (i + .5) * .7) * A, behavior: 'smooth' });
      pecas.forEach((e, i) => {
        const a = $('a', e);
        a.addEventListener('click', (ev) => { if (i !== atual && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey) { ev.preventDefault(); ir(i); } });
        a.addEventListener('focus', () => { if (a.matches(':focus-visible') && i !== atual) ir(i); });
      });
      return (p) => {
        const pequeno = L <= 820, n = pecas.length, f = lim((p - .6) / .7 - .5, 0, n - 1);
        // cada projeto "segura" a tela antes de dar lugar ao próximo
        const q = Math.floor(f) + suave(faixa(f % 1, .28, .78)), chega = suave(faixa(p, -.7, .1));
        // a capa ocupa só o espaço entre o rótulo e o título mais alto, com respiro fixo antes do título
        if (medida !== versao) { medida = versao; teto = rotulo.offsetTop + rotulo.offsetHeight * .4; chao = legenda.offsetTop + Math.min(...leg.map((x) => x.offsetTop)) - (pequeno ? 32 : 40); }
        const prop = pequeno ? 1.3333 : .62, base = Math.min(pequeno ? L * .8 : Math.min(L * .58, A * 1.02), Math.max(160, chao - teto) / prop), meio = pequeno ? (teto + chao) / 2 : Math.min(A * .42, chao - base * prop / 2);
        cena.style.top = meio + 'px';
        const R = pequeno ? L * .98 : base * 1.2;
        // a primeira capa entra ocupando a tela inteira e só depois vira peça da galeria
        const cheia = 1 - suave(faixa(p, .12, .72));
        el.classList.toggle('em-cheia', cheia > .5);
        cena.style.transform = `rotateX(${(-7 + sy * 2) * (1 - cheia)}deg) rotateY(${sx * 3 * (1 - cheia)}deg)`;
        pecas.forEach((e, i) => {
          const d = i - q, a = d * .86, o = faixa(Math.abs(d), 4, 3) * (i ? 1 - cheia : 1);
          e.style.visibility = o > .01 ? 'visible' : 'hidden';
          toca2(e, Math.abs(d) < .4 && p > -.9 && p < n * .7 + 1.6);
          if (o <= .01) return;
          const alt = pequeno ? base * 1.3333 : base * (e.classList.contains('v') ? .62 : .5625), larg = pequeno ? base : e.classList.contains('v') ? alt * .75 : base, C = i ? 0 : cheia;
          e.style.width = entre(larg, L + 2, C) + 'px'; e.style.height = entre(alt, A + 2, C) + 'px'; e.firstElementChild.style.borderRadius = entre(pequeno ? 22 : 24, 0, C) + 'px'; e.style.opacity = o;
          e.style.transform = `translate(-50%,-50%) translate3d(${Math.sin(a) * R}px,${d * A * .16 + C * (A / 2 - meio)}px,${(Math.cos(a) - 1) * R}px) rotateY(${a}rad)`;
          $('.sombra', e).style.opacity = lim(Math.abs(d) * .42 + C * .12, 0, .78);
        });
        $('video,img', pecas[0]).style.transform = `scale(${entre(1.25, 1, chega)})`;
        const novo = Math.round(q);
        if (novo !== atual) { atual = novo; if (tocando && el.contains(tocando.v)) para(); pecas.forEach((x, i) => x.classList.toggle('atual', i === novo)); const c = pecas[novo].dataset.case; palco.style.setProperty('--cor', CORES[c]); leg.forEach((x) => x.classList.toggle('ativo', x.dataset.legenda === c)); }
      };
    },
    marcas(el) {
      const aneis = $$('.orbitas ul', el).map((u) => [u, $$('li', u)]), centro = $('.centro', el);
      return (p, t) => {
        // Dois anéis em sentidos opostos; os logos nascem do centro e ficam sempre em pé
        const abre = suave(faixa(p, -.75, -.15));
        centro.style.transform = `scale(${entre(.7, 1, abre)})`;
        aneis.forEach(([u, it], k) => {
          const R = u.clientWidth / 2 * abre, G = (k ? 1 : -1) * (t * .11 + p * .55);
          it.forEach((e, i) => { const a = i / it.length * Math.PI * 2 + G - Math.PI / 2; e.style.transform = `translate3d(${Math.cos(a) * R}px,${Math.sin(a) * R}px,0) scale(${entre(.4, 1, abre)})`; e.style.opacity = faixa(abre, .1, .6); });
        });
      };
    },
    livros(el) {
      const it = $$('.leque li', el), lista = $('.leque', el);
      return (p) => {
        const a = suave(faixa(p, -.75, -.05)), centro = lista.clientWidth / 2;
        it.forEach((e, i) => { const k = i - 2, meio = e.offsetLeft - lista.offsetLeft + e.offsetWidth / 2; e.style.transform = `translate3d(${(centro - meio) * (1 - a)}px,${Math.abs(k) * 14 * a + (1 - a) * 60}px,0) rotate(${k * entre(1.5, 4, a)}deg)`; e.style.zIndex = 5 - Math.abs(k); });
      };
    },
    // Capa do case: cresce até tomar a tela, segura a pessoa ali e só então libera o texto
    capa(el) {
      const quadro = $('.capa-quadro', el), margem = $('.case-topo');
      return (p) => {
        const M = parseFloat(getComputedStyle(margem).paddingLeft), c = suave(faixa(p, -.75, -.08)), w = L - M * 2;
        quadro.style.width = entre(w, L, c) + 'px'; quadro.style.height = entre(L <= 820 ? w * 1.15 : w * .5625, A, c) + 'px';
        quadro.style.borderRadius = entre(24, 0, c) + 'px'; $$('video,img', el).forEach((e) => { e.style.transform = `scale(${entre(1.18, 1, suave(faixa(p, -.9, .4)))})`; });
      };
    },
  };
  const toca2 = (e, sim) => { const v = $('video', e); if (v) toca(v, sim); };

  // Frases de destaque dos cases: as palavras acendem conforme a leitura
  const frases = $$('.case:not(.original) blockquote').map((b) => {
    if (b.children.length) return null;
    const partes = b.textContent.split(' '); b.textContent = '';
    return [b, partes.map((x, i) => { const s = document.createElement('span'); s.textContent = x; b.append(i ? ' ' : '', s); return s; })];
  }).filter(Boolean);
  const acende = () => frases.forEach(([b, ps]) => {
    const r = b.getBoundingClientRect(); if (r.bottom < 0 || r.top > A) return;
    const k = faixa(r.top + r.height * .5, A * .82, A * .45) * ps.length;
    ps.forEach((s, i) => { s.style.opacity = .22 + .78 * lim(k - i); });
  });

  const cenas = $$('[data-cena]').map((el) => ({ el, faz: CENAS[el.dataset.cena](el), topo: 0, alt: 0 }));
  const mede = () => { versao++; L = document.documentElement.clientWidth; A = innerHeight; cenas.forEach((c) => { let y = 0, e = c.el; while (e) { y += e.offsetTop; e = e.offsetParent; } c.topo = y; c.alt = c.el.offsetHeight; }); acorda(); };
  mede(); addEventListener('resize', mede); addEventListener('load', mede); document.fonts?.ready.then(mede);
  new ResizeObserver(mede).observe(document.body);

  let y = scrollY, antes = 0, parado = false, tempo = 0;
  function quadro(ms) {
    const dt = lim(ms - antes, 0, 50); antes = ms;       // o 1º quadro pode vir com horário anterior ao da abertura
    if (!modoLeve) tempo += dt / 1000;                  // relógio próprio: retoma de onde parou, sem salto; no modo leve ele para
    const k = 1 - Math.exp(-dt / 75);                   // amortece a rolagem sem sequestrar o scroll nativo
    y = Math.abs(scrollY - y) > A * 3 ? scrollY : entre(y, scrollY, k); sx = entre(sx, mx, k * .5); sy = entre(sy, my, k * .5);
    if (modoLeve && Math.abs(scrollY - y) < .4) { y = scrollY; parado = true; }
    for (const c of cenas) {
      const perto = c.topo < y + A * 1.3 && c.topo + c.alt > y - A * .3;
      if (perto || c.perto !== false) c.faz((y - c.topo) / A, tempo);
      c.perto = perto;
    }
    acende();
    if (!parado) requestAnimationFrame(quadro);
  }
  acorda = () => { if (parado) { parado = false; antes = performance.now(); requestAnimationFrame(quadro); } };
  addEventListener('scroll', acorda, { passive: true });
  quadro(performance.now());
}
}
