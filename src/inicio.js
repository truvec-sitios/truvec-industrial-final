// =============================================================================
// INICIO (index.html): menú y pie (comun.js), mapa de sucursales y los tres
// videos (public/video/), que se reproducen solos, sin sonido y en bucle.
// El mapa se carga recién cuando su sección se acerca a la pantalla, para que
// la portada (video) cargue primero.
// =============================================================================
import { $, $$ } from './comun.js';
import { WHATSAPP } from './datos.js';
import { gsap } from 'gsap';
import { reproducir } from './reproducir.js';

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

const seccion = $('#mapa');
const cargar = () => import('./mapaSucursales.js')
  .then(({ crearMapa }) => crearMapa(seccion, { whatsapp: WHATSAPP }))
  .catch((error) => {
    seccion.querySelector('.mapa-estado').textContent = 'No se pudo cargar el mapa de sucursales.';
    console.error(error);
  });

new IntersectionObserver((entradas, obs) => {
  if (!entradas.some((e) => e.isIntersecting)) return;
  obs.disconnect();
  cargar();
}, { rootMargin: '600px 0px' }).observe(seccion);

// Cifras de la portada: suben desde 0 la primera vez que se ven (1,2 s).
// Con movimiento reducido quedan quietas en su valor.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const cifras = document.querySelectorAll('[data-cuenta]');
  const contar = (b) => {
    const fin = +b.dataset.cuenta;
    const antes = b.dataset.antes || '';
    const inicio = performance.now();
    const paso = (ahora) => {
      const t = Math.min(1, (ahora - inicio) / 1200);
      b.textContent = antes + Math.round(fin * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  };
  cifras.forEach((b) => { b.textContent = (b.dataset.antes || '') + '0'; });
  const observador = new IntersectionObserver((entradas) => entradas.forEach((e) => {
    if (!e.isIntersecting) return;
    observador.unobserve(e.target);
    contar(e.target);
  }), { threshold: 0.6 });
  cifras.forEach((b) => observador.observe(b));
}

// ---------------------------------------------------------------------------
// ESCENAS CON VIDEO (portada, polipropileno y planta): el video corre solo, sin
// sonido y en bucle, mientras la escena está en pantalla; fuera de ella se pausa.
// Las leyendas .cap se turnan según el avance de un ciclo que dura
// data-vueltas vueltas del video: cada una se ve en su tramo
// data-tramo="inicio,fin" (0 = comienzo del ciclo, 1 = final).
// Con «movimiento reducido» el video corre igual y las leyendas cambian sin deslizarse.
// ---------------------------------------------------------------------------
// Envuelve cada palabra de los títulos de las escenas en <span class="palabra"><span>…
// para que suba desde una ranura (overflow: hidden) cuando aparece su leyenda.
// Respeta los <em> (la parte en cursiva naranja).
const partirPalabras = (titulo) => {
  const envolver = (nodo) => {
    [...nodo.childNodes].forEach((hijo) => {
      if (hijo.nodeType === Node.ELEMENT_NODE) return envolver(hijo);
      const trozos = hijo.textContent.split(/(\s+)/);
      const fragmento = document.createDocumentFragment();
      trozos.forEach((t) => {
        if (!t) return;
        if (/^\s+$/.test(t)) return fragmento.append(' ');
        const caja = document.createElement('span');
        caja.className = 'palabra';
        caja.innerHTML = '<span></span>';
        caja.firstChild.textContent = t;
        fragmento.append(caja);
      });
      hijo.replaceWith(fragmento);
    });
  };
  envolver(titulo);
  return titulo.querySelectorAll('.palabra > span');
};

$$('.escena').forEach((escena) => {
  const video = escena.querySelector('video');
  const vueltas = +(escena.dataset.vueltas || 1);
  const portada = escena.classList.contains('escena-portada');
  const leyendas = [...escena.querySelectorAll('[data-tramo]')].map((el) => {
    const [a, b] = el.dataset.tramo.split(',').map(Number);
    const palabras = quieto ? [] : partirPalabras(el.querySelector('h1, h2'));
    return { el, a, b, palabras, desde: el.classList.contains('cap-der') ? 60 : -60, visible: a === 0 };
  });
  // Entrada: la leyenda se desliza y sus palabras suben desde la ranura; salida: se desvanece.
  const mostrar = (l, si) => {
    if (l.visible === si) return;
    l.visible = si;
    gsap.killTweensOf([l.el, ...l.palabras]);
    // Con «movimiento reducido» las leyendas se turnan sin deslizarse.
    if (quieto) return gsap.set(l.el, { autoAlpha: si ? 1 : 0 });
    if (si) {
      gsap.fromTo(l.el, { autoAlpha: 0, x: l.desde }, { autoAlpha: 1, x: 0, duration: 0.6, ease: 'power2.out' });
      if (l.palabras.length) gsap.fromTo(l.palabras, { yPercent: 110 }, { yPercent: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out', delay: 0.1 });
    } else gsap.to(l.el, { autoAlpha: 0, x: -l.desde / 2, duration: 0.45, ease: 'power2.in' });
    // WhatsApp no tapa el título de la portada: aparece desde la segunda leyenda.
    if (portada && l.a === 0) document.body.classList.toggle('wa-oculto', si);
  };
  leyendas.forEach((l) => {
    if (!l.visible) gsap.set(l.el, { autoAlpha: 0 });
    else if (l.palabras.length) gsap.from(l.palabras, { yPercent: 110, duration: 0.9, stagger: 0.08, ease: 'power3.out', delay: 0.2 });
  });
  // El video corre también con «movimiento reducido» (pedido de Henry, 2026-11-30).
  if (portada) document.body.classList.add('wa-oculto');

  // En cada cuadro: se cuenta la vuelta (el tiempo vuelve a 0 al repetirse el
  // video) y se muestra la leyenda del tramo en que está el ciclo.
  let vuelta = 0;
  let anterior = 0;
  let cuadro = 0;
  const seguir = () => {
    const t = video.currentTime;
    if (t < anterior - 0.5) vuelta = (vuelta + 1) % vueltas;
    anterior = t;
    if (video.duration) {
      const p = (vuelta * video.duration + t) / (vueltas * video.duration);
      leyendas.forEach((l) => mostrar(l, p >= l.a && p < l.b));
    }
    cuadro = requestAnimationFrame(seguir);
  };
  video.loop = true;
  video.addEventListener('play', () => { cancelAnimationFrame(cuadro); seguir(); });
  video.addEventListener('pause', () => cancelAnimationFrame(cuadro));
  new IntersectionObserver(([e]) => (e.isIntersecting ? reproducir(video) : video.pause()), { threshold: 0.2 }).observe(escena);
});

// ---------------------------------------------------------------------------
// MATERIALES: pestañas (teclado: flechas, Inicio y Fin). Mientras la sección está
// en pantalla, pasan solas al siguiente material cada 7 s; en cuanto se toca o se
// enfoca una pestaña, dejan de girar. Con «movimiento reducido» no giran.
// ---------------------------------------------------------------------------
const vitrina = $('.vitrina');
const pestanas = [...vitrina.querySelectorAll('[role="tab"]')];
const seccionMateriales = $('#materiales');
const panelDe = (p) => $('#' + p.getAttribute('aria-controls'));
let espera = null;
const elegir = (i, enfocar = false) => {
  const actual = pestanas.find((p) => p.getAttribute('aria-selected') === 'true');
  pestanas.forEach((p, k) => {
    const activa = k === i;
    p.setAttribute('aria-selected', String(activa));
    p.tabIndex = activa ? 0 : -1;
  });
  seccionMateriales.style.setProperty('--c', pestanas[i].style.getPropertyValue('--c'));
  if (enfocar) pestanas[i].focus();
  // El panel que sale se desvanece (0,35 s) y después aparece el nuevo.
  // Con «movimiento reducido», o si es el mismo, el cambio es inmediato.
  clearTimeout(espera);
  const mostrar = () => pestanas.forEach((p, k) => { const panel = panelDe(p); panel.classList.remove('saliendo'); panel.hidden = k !== i; });
  if (quieto || !actual || actual === pestanas[i]) return mostrar();
  pestanas.forEach((p) => panelDe(p).classList.remove('saliendo'));
  panelDe(actual).classList.add('saliendo');
  espera = setTimeout(mostrar, 350);
};
let giro = null;
const parar = () => { clearInterval(giro); giro = null; vitrina.classList.remove('girando'); };
pestanas.forEach((p, i) => {
  p.addEventListener('click', () => { parar(); elegir(i); });
  p.addEventListener('keydown', (e) => {
    const destino = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: pestanas.length - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault(); parar();
    elegir((destino + pestanas.length) % pestanas.length, true);
  });
});
elegir(0);
if (!quieto) {
  let tocada = false;
  vitrina.addEventListener('pointerdown', () => { tocada = true; }, { once: true });
  vitrina.addEventListener('focusin', () => { tocada = true; parar(); });
  new IntersectionObserver(([e]) => {
    if (tocada) return;
    if (e.isIntersecting && !giro) {
      vitrina.classList.add('girando');
      giro = setInterval(() => {
        const i = pestanas.findIndex((p) => p.getAttribute('aria-selected') === 'true');
        elegir((i + 1) % pestanas.length);
        // Reinicia la barra de avance de la pestaña nueva.
        vitrina.classList.remove('girando'); void vitrina.offsetWidth; vitrina.classList.add('girando');
      }, 7000);
    } else if (!e.isIntersecting) parar();
  }, { threshold: 0.4 }).observe(vitrina);
}
