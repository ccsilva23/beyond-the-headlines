const section = document.getElementById("headlines");
const stage = document.getElementById("stage");
const hint = document.getElementById("hint");
const rnd = (a, b) => Math.random() * (b - a) + a;
const sizeClass = h => h.replace(/\*/g, "").length < 30 ? "short" : h.replace(/\*/g, "").length < 62 ? "mid" : "long";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Texturas hechas UNA vez en un canvas y reusadas como imagen.
// (Un filtro SVG en cada papel obligaba al navegador a redibujarlo al caer, y eso trababa.)
function noiseTexture(size, alpha, tint) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = tint[0] * v / 255;
    img.data[i + 1] = tint[1] * v / 255;
    img.data[i + 2] = tint[2] * v / 255;
    img.data[i + 3] = Math.random() * alpha;
  }
  g.putImageData(img, 0, 0);
  // fibras del papel: rayitas cortas y claras/oscuras
  for (let k = 0; k < size * 1.2; k++) {
    g.strokeStyle = Math.random() < .5 ? "rgba(255,255,255,.08)" : "rgba(60,50,35,.07)";
    g.lineWidth = Math.random() * 1.2;
    const x = Math.random() * size, y = Math.random() * size, a = Math.random() * Math.PI;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); g.stroke();
  }
  return `url(${c.toDataURL("image/png")})`;
}
document.documentElement.style.setProperty("--paper-tex", noiseTexture(256, 70, [90, 80, 62]));
document.documentElement.style.setProperty("--grain-tex", noiseTexture(200, 150, [255, 255, 255]));

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const chance = p => Math.random() < p;

// Orillas: cada lado sale "cortado con tijera" (casi recto, un poco chueco)
// o "roto a mano" (picos irregulares). Siempre hay al menos un lado roto.
function tornEdge() {
  const sides = [0, 1, 2, 3].map(() => chance(.45) ? "torn" : "cut");
  if (!sides.includes("torn")) sides[Math.floor(rnd(0, 4))] = "torn";
  const steps = 16;
  const edge = (mode) => {
    const tilt = rnd(-.8, .8);          // los cortes de tijera nunca salen perfectos
    return k => mode === "torn"
      ? rnd(0, 2.2) + (chance(.12) ? rnd(.8, 1.8) : 0)
      : Math.max(0, .4 + tilt * k + rnd(0, .25));
  };
  const [top, right, bottom, left] = sides.map(edge);
  const pts = [], p = (x, y) => pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  for (let k = 0; k <= steps; k++) p(k / steps * 100, top(k / steps));
  for (let k = 1; k <= steps; k++) p(100 - right(k / steps), k / steps * 100);
  for (let k = steps - 1; k >= 0; k--) p(k / steps * 100, 100 - bottom(k / steps));
  for (let k = steps - 1; k > 0; k--) p(left(k / steps), k / steps * 100);
  return `polygon(${pts.join(",")})`;
}

// líneas grises que imitan texto de noticia (no es texto real, solo la forma)
function lines(n, paragraph = true) {
  let html = "";
  for (let k = 0; k < n; k++) {
    const last = paragraph && (k % Math.floor(rnd(5, 9)) === 0) && k > 0;
    html += last
      ? `<i class="ln" style="width:${rnd(30, 70).toFixed(0)}%"></i><i class="ln gap"></i>`
      : `<i class="ln" style="width:${rnd(92, 100).toFixed(0)}%"></i>`;
  }
  return html;
}
const cols = (count, n) => Array.from({ length: count }, () => `<div class="col">${lines(n)}</div>`).join("");

// Distintos tipos de hoja para que no se vean todas iguales
const LAYOUTS = {
  columns:  () => ({ before: "", after: `<div class="body">${cols(3, 26)}</div>` }),
  photo:    () => ({ before: "", after: `<div class="body"><div class="photo" style="--photo-angle:${rnd(0, 360).toFixed(0)}deg"></div><div class="col">${lines(26)}</div></div>` }),
  clipping: () => ({ before: "", after: `<div class="deck">${lines(2, false)}</div>` }),
  fragment: () => ({ before: `<div class="cutoff">${lines(2, false)}</div>`, after: `<div class="body">${cols(2, 24)}</div>` }),
};
// orden fijo de tipos para que se vayan alternando (y no salgan dos iguales seguidos).
// El último es hoja grande a propósito: es el final y tiene que pegar.
const ORDER = ["columns", "clipping", "photo", "fragment", "clipping", "columns", "photo", "clipping", "fragment", "clipping", "photo", "fragment", "clipping", "columns"];

// tonos de papel: gris, gris amarillento, más amarillo, más claro
const PAPERS = ["#cfccc2", "#d2cbb6", "#c8c5bc", "#d6cfbb", "#c3bfb2", "#d0c8b0"];

function tape() {
  const spots = [
    `top:-10px; left:${rnd(4, 18).toFixed(0)}%; transform:rotate(${rnd(-14, -4).toFixed(0)}deg)`,
    `top:-10px; right:${rnd(4, 18).toFixed(0)}%; transform:rotate(${rnd(4, 14).toFixed(0)}deg)`,
    `bottom:-10px; left:${rnd(30, 60).toFixed(0)}%; transform:rotate(${rnd(-6, 6).toFixed(0)}deg)`,
  ];
  const n = chance(.5) ? 0 : chance(.6) ? 1 : 2;
  return spots.sort(() => Math.random() - .5).slice(0, n).map(s => `<span class="tape" style="${s}"></span>`).join("");
}

// Toda la escena se mide en "pantallas" de scroll. El scroll decide cuándo pasa cada cosa:
//  · STEP: cada cuánto scroll cae el siguiente periódico (el primero cae solo al entrar)
//  · EXIT_START: el viento se lleva la pila y la foto de abajo se aclara
//  · Q_START: se abre la pregunta · COLOR_AT: la foto recupera el color (js/question.js)
//  · FADE_AT: las letras se van con el viento y suenan las olas
//  · después del espacio de la escena, la historia sube sobre la foto (STORY_AT la oscurece)
const STEP = .6;
const FALLS_END = (HEADLINES.length - 1) * STEP;          // aquí ya cayeron todos
const EXIT_START = FALLS_END + .5;                       // un respiro después del último
const Q_START = EXIT_START + .7;
const COLOR_AT = Q_START + 1;
const FADE_AT = COLOR_AT + 1.1;
const SCENE_END = FADE_AT + 1;                           // aquí empieza a subir la historia
const STORY_AT = SCENE_END - .35;
// la escena fija ocupa 1 pantalla; el espaciador pone el resto del scroll antes de la historia
section.querySelector(".scene-spacer").style.height = (SCENE_END * 100) + "vh";
const sticky = section.querySelector(".sticky");
const storyDim = sticky.querySelector(".story-dim");

const clips = HEADLINES.map(({ pub, date, url, h }, n) => {
  const layout = ORDER[n % ORDER.length];
  const { before, after } = LAYOUTS[layout]();
  // los recortes chiquitos son más angostos; las hojas grandes llenan casi todo
  const inset = layout === "clipping"
    ? `${rnd(12, 20).toFixed(0)}% ${rnd(8, 16).toFixed(0)}%`
    : `${rnd(0, 4).toFixed(0)}% ${rnd(0, 4).toFixed(0)}%`;
  const el = document.createElement("article");
  el.className = `clip v-${layout}`;
  el.style.zIndex = n + 1;
  el.style.setProperty("--inset", inset);
  el.innerHTML = `<div class="fly">
    <div class="shadow"></div>
    <div class="sheet" style="
      --torn:${tornEdge()};
      --paper:${pick(PAPERS)};
      --grad-angle:${rnd(120, 240).toFixed(0)}deg;
      --age:${rnd(.25, .6).toFixed(2)};
      --ink-a:${rnd(.86, 1).toFixed(2)};
      --fold:${rnd(30, 70).toFixed(0)}%;
      --vfold:${rnd(35, 65).toFixed(0)}%; --vfold-a:${chance(.4) ? rnd(.08, .14).toFixed(2) : 0};
      --tex-pos:${rnd(0, 256).toFixed(0)}px ${rnd(0, 256).toFixed(0)}px;
      --s1x:${rnd(10, 90).toFixed(0)}%; --s1y:${rnd(10, 90).toFixed(0)}%;
      --ring:${rnd(8, 13).toFixed(1)}%; --ring-a:${chance(.45) ? rnd(.12, .24).toFixed(2) : 0};
      --s2x:${rnd(5, 95).toFixed(0)}%; --s2y:${rnd(5, 95).toFixed(0)}%; --damp:${rnd(.05, .22).toFixed(2)};">
      <div class="ghost" aria-hidden="true">${cols(3, 18)}</div>
      ${before}
      <div class="meta"><span class="pub">${pub}</span><span>${date}</span></div>
      <div class="hl">
        <div class="hl-mask" aria-hidden="true"><div class="headline hl-ink ${sizeClass(h)}">${h.replace(/\*(.+?)\*/g, "<mark>$1</mark>")}</div></div>
        <h2 class="headline ${sizeClass(h)}">${h.replace(/\*(.+?)\*/g, "<mark>$1</mark>")}</h2>
      </div>
      ${after}
      <a class="src" href="${url}" target="_blank" rel="noopener">link ↗</a>
      ${chance(.3) ? `<span class="dogear ${chance(.5) ? "tr" : "bl"}"></span>` : ""}
    </div>
    ${tape()}</div>`;
  // dónde aterriza cada uno (un poco chueco)
  el.rest = { x: rnd(-24, 24), y: rnd(-16, 16), r: rnd(-6, 6) };
  stage.appendChild(el);
  return el;
});

// ---------- el motor ----------
// El scroll solo DECIDE qué pasa (qué periódico debe estar abajo, si ya se fue la pila,
// si ya se abre la pregunta). El movimiento en sí lo anima el navegador por su cuenta
// (Web Animations), que corre en la tarjeta gráfica y no depende del JavaScript cuadro por cuadro.
// Así va fluido también en Firefox, donde mover cosas con JavaScript en cada cuadro se traba.
const restTransform = ({ x, y, r }) => `translate(${x}px, ${y}px) rotate(${r}deg)`;

function slam() {
  stage.classList.remove("slam"); void stage.offsetWidth; stage.classList.add("slam");
  Sound.thud();
}

// Caída con "gravedad": acelera al bajar, golpea, rebota poquito y se acomoda.
// Al regresar con el scroll, la MISMA animación se rebobina desde donde va (js/anim.js):
// así subir se siente igual de suave que bajar, sin saltos.
const FALL_MS = reduceMotion ? 200 : 650;
function fall(el, delay) {
  el.classList.add("in");
  // si vuelve a caer desde arriba, usa el retraso de ahora (para que caigan uno tras otro)
  const prev = el.__anims && el.__anims.fall;
  if (prev && (prev.currentTime || 0) <= prev.effect.getTiming().delay) prev.effect.updateTiming({ delay });
  const a = Anim.play(el, "fall", true, () => {
    const { x, y, r } = el.rest;
    const spin = r * 4 + (Math.random() < .5 ? -10 : 10);
    const frames = reduceMotion
      ? [{ opacity: 0, transform: restTransform(el.rest) }, { opacity: 1, transform: restTransform(el.rest) }]
      : [
          { transform: `translate(${x * 3}px, -120vh) rotate(${spin}deg) scale(1.18)`, easing: "cubic-bezier(.55,0,.9,.6)" },
          { transform: `translate(${x}px, ${y + 6}px) rotate(${r * .7}deg) scale(1)`, offset: .72, easing: "ease-out" },
          { transform: `translate(${x}px, ${y - 4}px) rotate(${r * 1.15}deg) scale(1.006)`, offset: .86, easing: "ease-in-out" },
          { transform: restTransform(el.rest) },
        ];
    return el.animate(frames, { duration: FALL_MS, delay, fill: "both" });
  });
  // golpe y marcador rojo sincronizados con el aterrizaje (aunque la caída venga a medio camino)
  const startAt = a.effect.getTiming().delay;
  const landAt = startAt + FALL_MS * .72;
  clearTimeout(el.t1); clearTimeout(el.t2); clearTimeout(el.t3);
  if ((a.currentTime || 0) < startAt + 30) el.t3 = setTimeout(() => el.classList.contains("in") && Sound.whoosh(), Anim.msUntil(a, startAt));
  if ((a.currentTime || 0) < landAt) {
    el.t1 = setTimeout(() => el.classList.contains("in") && slam(), Anim.msUntil(a, landAt));
    el.t2 = setTimeout(() => el.classList.contains("in") && highlight(el, true), Anim.msUntil(a, landAt));
  } else {
    highlight(el, true);
  }
}

// marcador rojo: la ventana se corre a la derecha y el rojo de adentro a la izquierda (se ve como un barrido)
function highlight(el, on) {
  const mask = el.querySelector(".hl-mask"), ink = el.querySelector(".hl-ink");
  const opts = { duration: reduceMotion ? 1 : 420, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" };
  Anim.play(mask, "hl", on, () => mask.animate([{ transform: "translateX(-101%)" }, { transform: "none" }], opts), 2);
  Anim.play(ink, "hl", on, () => ink.animate([{ transform: "translateX(101%)" }, { transform: "none" }], opts), 2);
}

// De regreso hacia arriba: la caída se rebobina (un poco más rápido que al bajar).
function rise(el) {
  clearTimeout(el.t1); clearTimeout(el.t2); clearTimeout(el.t3);
  el.classList.remove("in");
  highlight(el, false);
  Anim.play(el, "fall", false, null, 1.6);
}

// Salida: el viento se lleva los periódicos (primero el de encima) y la foto de abajo se aclara.
// Se mueve la envoltura .fly de cada periódico, así no choca con la animación de caída.
// Al regresar, todo se rebobina desde donde va.
const dim = sticky.querySelector(".h-dim");
let exitOn = false;
function setExit(on) {
  if (on === exitOn) return;
  exitOn = on;
  const n = clips.length;
  clips.forEach((el, i) => {
    const fly = el.querySelector(".fly");
    const order = n - 1 - i;                              // 0 = el de hasta arriba
    Anim.play(fly, "exit", on, () => {
      const side = (i % 2 ? 1 : -1) * (40 + order * 6);
      const away = `translate(${side}px, -125vh) rotate(${(i % 2 ? 1 : -1) * 18}deg)`;
      return fly.animate([{ transform: "none" }, { transform: away }], {
        duration: reduceMotion ? 1 : 950, delay: reduceMotion ? 0 : order * 45,
        easing: "cubic-bezier(.45,0,.7,.2)", fill: "both",
      });
    }, 1.3);
  });
  Anim.play(dim, "fade", on, () => dim.animate([{ opacity: 1 }, { opacity: 0 }],
    { duration: reduceMotion ? 1 : 1100, easing: "ease-in-out", fill: "both" }), 1.3);
  if (on) { Sound.whoosh(); setTimeout(Sound.whoosh, 140); }
}

// la foto se oscurece cuando sube la historia, para que el texto se lea bien
let storyDimOn = false;
function setStoryDim(on) {
  if (on === storyDimOn) return;
  storyDimOn = on;
  Anim.play(storyDim, "fade", on, () => storyDim.animate([{ opacity: 0 }, { opacity: 1 }],
    { duration: reduceMotion ? 1 : 1200, easing: "ease-in-out", fill: "both" }));
}

// ¿qué debe estar pasando según el scroll? (solo cambia cosas cuando cruza un punto)
let started = false, ticking = false;
const isDown = clips.map(() => false);
function update() {
  ticking = false;
  if (!started) return;
  const rect = section.getBoundingClientRect();
  const s = Math.max(0, -rect.top) / innerHeight;          // pantallas de scroll

  // periódicos: el primero siempre; los demás cuando el scroll llega a su turno
  let fallDelay = 0;
  for (let i = clips.length - 1; i >= 0; i--) {             // los que suben: primero el de encima
    const want = i === 0 || s >= (i - 1) * STEP + STEP * .3;
    if (!want && isDown[i]) { isDown[i] = false; rise(clips[i]); }
  }
  for (let i = 0; i < clips.length; i++) {                  // los que caen: en orden, uno tras otro
    const want = i === 0 || s >= (i - 1) * STEP + STEP * .3;
    if (want && !isDown[i]) { isDown[i] = true; fall(clips[i], fallDelay); fallDelay += 150; }
  }
  // solo el de hasta arriba recibe clicks
  const top = isDown.lastIndexOf(true);
  clips.forEach((el, i) => el.classList.toggle("top", i === top));

  setExit(s >= EXIT_START);
  Question.setQuestion(s >= Q_START);
  Question.setColor(s >= COLOR_AT);
  Question.setFade(s >= FADE_AT);                           // las letras se van con el viento
  // sonido de cada momento (solo mientras esta sección es la que se ve; después manda js/feed.js):
  // cuarto en silencio con los periódicos → olas cuando las letras se van y durante la primera parte
  if (rect.bottom > innerHeight * .5) Sound.scene(s >= FADE_AT - .1 ? "waves" : "room");
  setStoryDim(s >= STORY_AT);
  hint.style.opacity = s > .08 ? 0 : 1;
}

// máximo una revisión por cuadro, aunque el scroll mande muchos eventos
function onScroll() {
  if (!ticking) { ticking = true; requestAnimationFrame(update); }
}
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", onScroll);

// el primero cae en cuanto la persona entra al sitio (ver intro.js)
stage.classList.add("warm");
addEventListener("site:enter", () => {
  stage.classList.remove("warm");
  started = true;
  setTimeout(update, 250);
});
