// "Hear us out": después de la pausa en negro aparece una foto del grupo con la frase;
// luego se abre un celular con una red social y la segunda parte de la historia son posts del grupo.
// Los posts pasan con el scroll NORMAL del navegador por debajo del celular (por eso van fluidos
// en cualquier navegador); el celular es una capa fija con un hueco en la pantalla.
// Al final el feed se "recarga" y aparece una publicación nueva en carrusel (la nueva pregunta).
// Igual que el resto del sitio: el scroll solo decide cuándo pasa cada cosa y el navegador anima
// (Web Animations que se rebobinan al regresar, js/anim.js).
(() => {
  const section = document.getElementById("feed");
  const bg = section.querySelector(".feed-bg");
  const photo = bg.querySelector(".feed-photo");
  const shade = bg.querySelector(".feed-shade");
  const credit = bg.querySelector(".feed-credit");
  const hear = document.getElementById("hear");
  const phoneAround = section.querySelector(".phone-around");
  const phone = section.querySelector(".phone");
  const posts = section.querySelector(".posts");
  const startSpacer = section.querySelector(".feed-spacer-start");
  const endSpacer = section.querySelector(".feed-spacer-end");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = ms => reduce ? 1 : ms;

  // fondo oscuro de la app (debajo de los posts)
  const screenBg = document.createElement("div");
  screenBg.className = "screen-bg";
  shade.after(screenBg);

  // ---------- frases grandes: palabra por palabra y luego el marcador ----------
  function splitWords(node, cls) {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement("span");
          w.className = cls; w.textContent = part;
          frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && !(cls === "sw" && child.matches("b:first-child"))) {
        splitWords(child, cls);                          // (el nombre de usuario del post se queda fijo)
      }
    });
  }
  splitWords(hear, "w");

  function setLine(line, on) {
    if (line.__on === on) return;
    line.__on = on;
    const words = [...line.querySelectorAll(".w")];
    words.forEach((w, i) => Anim.play(w, "in", on, () => w.animate(
      [{ opacity: 0, transform: "translateY(.6em) scale(1.2)" }, { opacity: 1, transform: "none" }],
      { duration: dur(620), delay: reduce ? 0 : i * 110, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }), 2));
    line.style.setProperty("--mark-delay", (on && !reduce ? words.length * 110 + 400 : 0) + "ms");
    line.classList.toggle("marked", on);
  }
  const fadeIn = (el, key, on, ms, backRate = 1.5, delay = 0) =>
    Anim.play(el, key, on, () => el.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: dur(ms), delay: reduce ? 0 : delay, easing: "ease-in-out", fill: "both" }), backRate);

  // ---------- 1) la foto del grupo y la frase ----------
  let hearOn = false;
  function setHear(on) {
    if (on === hearOn) return;
    hearOn = on;
    fadeIn(photo, "in", on, 1600);
    fadeIn(shade, "in", on, 1600);
    fadeIn(credit, "in", on, 1200, 1.5, 600);
    setLine(hear, on);
  }

  // ---------- 2) se abre el celular ----------
  let phoneOn = false;
  function setPhone(on) {
    if (on === phoneOn) return;
    phoneOn = on;
    // la frase se va
    Anim.play(hear, "out", on, () => hear.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.94)" }],
      { duration: dur(600), easing: "ease-in", fill: "both" }), 1.5);
    // el celular sube y crece un poquito, como cuando se abre una app
    Anim.play(phone, "open", on, () => phone.animate(
      [{ opacity: 0, transform: "translate(-50%, -46%) scale(.9)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(1)" }],
      { duration: dur(900), delay: reduce ? 0 : 150, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }), 1.6);
    fadeIn(phoneAround, "open", on, 600, 1.6, 150);
    fadeIn(screenBg, "open", on, 700, 1.6, 300);
    fadeIn(posts, "open", on, 700, 1.6, 300);
    if (on) Sound.whoosh();
  }

  // ---------- 3) el celular se expande: quedamos DENTRO de la red social ----------
  // La pantalla del celular crece hasta llenar toda la pantalla, el marco se agranda y desaparece
  // (como si nos acercáramos hasta entrar), y las barras de la app pasan a ocupar todo lo ancho.
  // Todo son movimientos/opacidad (tarjeta gráfica): fluido en cualquier navegador.
  const appFull = document.createElement("div");
  appFull.className = "app-full";
  appFull.append(phone.querySelector(".app-top").cloneNode(true), phone.querySelector(".app-bottom").cloneNode(true));
  phone.after(appFull);

  let expandOn = false;
  function setExpand(on) {
    if (on === expandOn) return;
    expandOn = on;
    document.documentElement.classList.toggle("in-app", on);   // el botón de sonido se baja para no tapar la app
    const sx = innerWidth / screenBg.offsetWidth, sy = innerHeight / screenBg.offsetHeight;
    const k = Math.max(sx, sy) * 1.12;
    const ease = "cubic-bezier(.65,0,.25,1)";
    // la pantalla de la app crece hasta llenar todo
    Anim.play(screenBg, "expand", on, () => screenBg.animate(
      [{ transform: "translate(-50%, -50%) scale(1)" }, { transform: `translate(-50%, -50%) scale(${sx * 1.02}, ${sy * 1.02})` }],
      { duration: dur(1100), easing: ease, fill: "both" }), 1.6);
    // el marco del celular se agranda más allá de la pantalla y desaparece
    Anim.play(phone, "expand", on, () => phone.animate(
      [{ opacity: 1, transform: "translate(-50%, -50%) scale(1)" }, { opacity: 0, transform: `translate(-50%, -50%) scale(${k})` }],
      { duration: dur(1100), easing: ease, fill: "both" }), 1.6);
    // lo de alrededor (la foto) se va: ya estamos adentro
    Anim.play(phoneAround, "expand", on, () => phoneAround.animate([{ opacity: 1 }, { opacity: 0 }],
      { duration: dur(700), delay: reduce ? 0 : 250, easing: "ease-in-out", fill: "both" }), 1.6);
    // las barras de la app aparecen a todo lo ancho
    Anim.play(appFull, "in", on, () => appFull.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: dur(500), delay: reduce ? 0 : 650, easing: "ease-out", fill: "both" }), 1.6);
    if (on) Sound.whoosh();
  }

  // ---------- 4) el feed se "recarga" y aparece una publicación nueva (carrusel) ----------
  // Como cuando la app actualiza: los posts se van, aparece la ruedita, la pastilla "New post",
  // un esqueleto gris por un instante, y luego la publicación nueva. La página NO se recarga:
  // es una sola secuencia de animaciones que se rebobina si regresas.
  const npLayer = section.querySelector(".newpost-layer");
  const refresh = npLayer.querySelector(".refresh");
  const pill = npLayer.querySelector(".new-pill");
  const skeleton = npLayer.querySelector(".skeleton");
  const newPost = npLayer.querySelector(".np");
  let newPostOn = false;
  function setNewPost(on) {
    if (on === newPostOn) return;
    newPostOn = on;
    if (on) { npLayer.classList.add("live"); Sound.cue("feed-refresh", Sound.refresh); }   // sonido sutil de "recargando"
    const t = ms => reduce ? 1 : ms;
    // los posts anteriores se van hacia arriba
    Anim.play(posts, "close", on, () => posts.animate(
      [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-40px)" }],
      { duration: t(450), easing: "ease-in", fill: "both" }), 1.6);
    // la ruedita de "recargando" aparece, gira y se va
    Anim.play(refresh, "show", on, () => refresh.animate([
      { opacity: 0, transform: "translateY(-16px) scale(.7)" },
      { opacity: 1, transform: "none", offset: .2 },
      { opacity: 1, transform: "none", offset: .75 },
      { opacity: 0, transform: "scale(.7)" },
    ], { duration: t(1300), delay: t(250), fill: "both" }), 1.8);
    // esqueleto gris mientras "carga"
    Anim.play(skeleton, "show", on, () => skeleton.animate([
      { opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .75 }, { opacity: 0 },
    ], { duration: t(1100), delay: t(450), fill: "both" }), 1.8);
    // la publicación nueva entra desde abajo
    Anim.play(newPost, "show", on, () => newPost.animate(
      [{ opacity: 0, transform: "translateY(36px) scale(.98)" }, { opacity: 1, transform: "none" }],
      { duration: t(700), delay: t(1350), easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }), 1.8);
    // la pastilla "New post" baja, se queda un momento y se va
    Anim.play(pill, "show", on, () => pill.animate([
      { opacity: 0, transform: "translate(-50%, -20px)" },
      { opacity: 1, transform: "translate(-50%, 0)", offset: .15 },
      { opacity: 1, transform: "translate(-50%, 0)", offset: .8 },
      { opacity: 0, transform: "translate(-50%, -10px)" },
    ], { duration: t(2200), delay: t(1350), fill: "both" }), 2);
    clearTimeout(npLayer.__t);
    if (!on) npLayer.__t = setTimeout(() => !newPostOn && npLayer.classList.remove("live"), 700);
  }

  // ---------- texto de los posts: aparece palabra por palabra con el scroll ----------
  const captions = [...posts.querySelectorAll(".caption")];
  captions.forEach(c => splitWords(c, "sw"));
  const capWords = [...posts.querySelectorAll(".caption .sw")];
  const capMarks = [...posts.querySelectorAll(".caption mark")];
  let lastLit = -1;
  function revealCaptions() {
    // una palabra aparece cuando sube a 72% de la pantalla (dentro del celular)
    const line = innerHeight * .72;
    let lit = 0;
    while (lit < capWords.length && capWords[lit].getBoundingClientRect().top < line) lit++;
    if (reduce) lit = capWords.length;
    if (lit === lastLit) return;
    const from = Math.max(0, Math.min(lit, lastLit)), to = Math.max(lit, lastLit);
    for (let i = from; i < to; i++) capWords[i].classList.toggle("lit", i < lit);
    lastLit = lit;
    capMarks.forEach(m => m.classList.toggle("lit", [...m.querySelectorAll(".sw")].every(w => w.classList.contains("lit"))));
  }

  // ---------- tiempos según el scroll ----------
  function measure() {
    startSpacer.style.height = (innerHeight * 1.4) + "px";   // así el perfil ya se ve dentro del celular al abrirse
    endSpacer.style.height = (innerHeight * 3.2) + "px";      // tiempo para recorrer el carrusel con calma
  }
  let ticking = false, started = false;
  function update() {
    ticking = false;
    if (!started) return;
    const rect = section.getBoundingClientRect();
    if (rect.top > innerHeight * 1.5 || rect.bottom < -innerHeight) return;   // lejos: nada que hacer
    const s = -rect.top / innerHeight;                     // pantallas avanzadas dentro de la sección
    setHear(s >= .05);
    setPhone(s >= 1.2);
    setExpand(s >= 2.1);                                   // después de leer lo que tiene, el celular se expande
    setNewPost(s >= endSpacer.offsetTop / innerHeight - .15);   // cuando los posts ya casi salieron
    if (phoneOn && !newPostOn) revealCaptions();
    // sonido de cada momento (solo cuando esta sección es la que se ve)
    // (mientras la historia de Olivia está abierta, el sonido lo maneja js/olivia.js)
    const storyOpen = window.Olivia && Olivia.isOpen();
    if (rect.top < innerHeight * .5 && rect.bottom > innerHeight * .5 && !storyOpen) {
      Sound.scene(s < .05 ? "waves" : !phoneOn ? "gathering" : newPostOn ? "campus" : "app");
      // cuando ya suenan las canciones del sitio (js/music.js) la música original se calla
      Sound.music(newPostOn && !Music.active() ? "sunny" : null);
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  measure();
  addEventListener("site:enter", () => { started = true; onScroll(); });
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { measure(); onScroll(); });
})();
