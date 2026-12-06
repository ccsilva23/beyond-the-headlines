// Historias de Instagram: Olivia y luego Breck.
// 1) Al llegar al último slide del carrusel (o al seguir bajando) cae la notificación
//    "Olivia mentioned you in her story."
// 2) Al seguir bajando (o tocando la notificación) la historia se abre y la página se queda quieta.
// 3) Las pantallas no se pasan solas. Se avanza con el scroll (rueda, trackpad, teclado o deslizando hacia arriba)
//    y también tocando a los lados, deslizando de lado (celular) o con las flechas (computadora).
// 4) Al terminar la de Olivia sigue la de Breck: se desliza de lado, como cuando pasas a la historia de otra persona.
// 5) En la última pantalla, "siguiente" (o seguir bajando) cierra la historia y continúa la página.
//    En la primera, deslizar hacia abajo (o subir con el scroll) la cierra y regresa.
// 6) Cada pantalla tiene su sonido (ciudad, playa, campus…).
// Se usa dos veces: la historia de Olivia (en #feed, después del carrusel) y la de Breck (#breck, después
// de la lectura de Olivia). Al salir de una historia, la página salta a lo que sigue (su "after").
function setupStory(section, after) {
  const spacer = section.querySelector(".story-spacer");
  const layer = section.querySelector(".story-layer");
  const stage = layer.querySelector(".st-stage");
  const views = [...layer.querySelectorAll(".st-view")];          // [Olivia, Breck]
  const frames = [...layer.querySelectorAll(".st-frame")];       // todas las pantallas, en orden
  const owner = frames.map(f => views.indexOf(f.closest(".st-view")));
  const firstOf = views.map(v => frames.indexOf(v.querySelector(".st-frame")));
  const lastOf = views.map((v, u) => firstOf[u] + v.querySelectorAll(".st-frame").length - 1);
  const notif = section.querySelector(".st-notif");
  const prevBtns = layer.querySelectorAll(".st-prev");
  const nextBtns = layer.querySelectorAll(".st-next");
  const arrowsPrev = layer.querySelectorAll(".st-arrow.st-prev");
  const arrowsNext = layer.querySelectorAll(".st-arrow.st-next");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = ms => reduce ? 1 : ms;

  const HOLD = 1.2;                                        // pantallas de scroll donde la historia se queda abierta
  // sonido de cada pantalla. Olivia: Long Island/NY → ciudad; la playa → olas; la vida en UCSB → campus; la última → solo música.
  // (cada pantalla dice su sonido con data-scene)
  const FRAME_SCENE = frames.map(f => f.dataset.scene || "campus");

  function measure() { spacer.style.height = ((HOLD + 1) * innerHeight) + "px"; }
  const vh = () => innerHeight;
  const storyAt = () => spacer.offsetTop / vh() - .6;     // en "pantallas" dentro de la sección
  const openTop = () => section.getBoundingClientRect().top + scrollY + (storyAt() + .1) * vh();          // donde la página se queda quieta
  // lo que sigue: justo cuando llega la notificación del siguiente mensaje (y espera a que la toques)
  const afterTop = () => {
    const dm = document.querySelector(after);
    return dm ? dm.getBoundingClientRect().top + scrollY + .3 * vh() : section.getBoundingClientRect().bottom + scrollY + 2;
  };

  // ---------- 1) notificación ----------
  let notifOn = false, sawLast = false;
  function setNotif(on) {
    if (on === notifOn) return;
    notifOn = on;
    Anim.play(notif, "in", on, () => notif.animate(
      [{ opacity: 0, transform: "translate(-50%, -140%)" }, { opacity: 1, transform: "translate(-50%, 0)" }],
      { duration: dur(520), easing: "cubic-bezier(.2,.9,.3,1.15)", fill: "both" }), 1.6);
    if (on) Sound.cue(section.id + "-notif", Sound.storyNotify);
  }
  section.addEventListener("carousel:last", () => { sawLast = true; setTimeout(onScroll, 1400); });
  notif.addEventListener("click", () => scrollTo({ top: openTop(), behavior: reduce ? "auto" : "smooth" }));
  // la flecha de "continuar" del último slide del carrusel lleva a la historia
  section.addEventListener("carousel:continue", () => scrollTo({ top: openTop(), behavior: reduce ? "auto" : "smooth" }));

  // ---------- 2) se abre la historia ----------
  let open = false;
  function setOpen(on) {
    if (on === open) return;
    open = on;
    if (on) layer.classList.add("open");
    document.documentElement.classList.toggle("in-story", on);   // el control de sonido se baja para no tapar la historia
    Anim.play(layer, "open", on, () => layer.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: dur(350), easing: "ease-out", fill: "both" }), 1.6);
    // la historia crece desde la notificación (arriba), como cuando tocas una historia
    Anim.play(stage, "open", on, () => stage.animate(
      [{ transform: "translateY(-38%) scale(.12)", borderRadius: "50%" }, { transform: "none", borderRadius: "14px" }],
      { duration: dur(650), easing: "cubic-bezier(.2,.85,.25,1)", fill: "both" }), 1.6);
    clearTimeout(layer.__t);
    if (on) Sound.cue(section.id + "-story-open", Sound.storyOpen, 4000);
    else layer.__t = setTimeout(() => !open && layer.classList.remove("open"), 500);
    Sound.music(on && Story.musicOn && !Music.active() ? "olivia" : null);   // si ya suenan las canciones, no se encima
    if (!on) { showFrame(-1); lock(false); }
  }

  // ---------- el avioncito de Nueva York a UCSB (primera pantalla) ----------
  const flights = [...layer.querySelectorAll("#plane-fly, #plane-shadow-fly")];   // el avión y su sombra
  let flyTimer = null;
  function flyPlane() {
    if (reduce || !flights.length || !flights[0].beginElementAt) return;
    // primero se ve el mapa y suben los edificios de Nueva York; luego despega (los tiempos van con css/story-ig.css)
    flights.forEach(f => f.beginElementAt(.9));             // vuela siguiendo la ruta (SVG, en cualquier navegador)
    clearTimeout(flyTimer);
    flyTimer = setTimeout(() => current === 0 && Sound.plane(), 900);   // pasa un avión de derecha a izquierda
  }

  // ---------- 3) pantallas ----------
  let current = -1, user = 0;
  // de una persona a otra: la historia que sale se va a la izquierda y la nueva entra desde la derecha
  // (rebobinable: si regresas, se desliza al revés desde donde va)
  const SLIDE = { duration: dur(480), easing: "cubic-bezier(.3,.7,.2,1)", fill: "both" };
  function setUser(u) {
    if (u === user) return;
    const fwd = u > user;
    user = u;
    Anim.play(views[0], "slide", fwd, () => views[0].animate(
      [{ transform: "none" }, { transform: "translateX(-100%)" }], SLIDE), 1.2);
    Anim.play(views[1], "slide", fwd, () => views[1].animate(
      [{ transform: "translateX(100%)", visibility: "visible" }, { transform: "none", visibility: "visible" }], SLIDE), 1.2);
    if (open) Sound.swipe();
  }
  function showFrame(i) {
    if (i === current) return;
    current = i;
    if (i >= 0) setUser(owner[i]);
    // cada historia muestra su pantalla actual; la que no está al frente se queda en su primera o última
    // pantalla (así se ve bien mientras se desliza)
    const shown = views.map((v, u) => i < 0 ? -1 : u === user ? i : (u < user ? lastOf[u] : firstOf[u]));
    frames.forEach((f, k) => f.classList.toggle("now", k === shown[owner[k]]));
    views.forEach((v, u) => {
      v.classList.toggle("live", i >= 0 && u === user);
      v.querySelectorAll(".st-bars i").forEach((b, k) => {
        const at = shown[u] - firstOf[u];
        b.classList.toggle("done", k < at || u < user);
        b.classList.toggle("now", k === at && u === user);
      });
    });
    arrowsPrev.forEach(b => b.disabled = i <= 0);
    arrowsNext.forEach(b => b.disabled = i >= frames.length - 1);
    if (i >= 0) Sound.scene(FRAME_SCENE[i] || "campus");
    if (i === 0) flyPlane();
  }
  // ---------- la página se queda quieta mientras la historia está abierta ----------
  let locked = false, leaving = 0;          // leaving: +1 saliendo hacia abajo, -1 hacia arriba (no se vuelve a abrir)
  const root = document.documentElement;
  function lock(on) {
    if (on === locked) return;
    locked = on;
    root.classList.toggle("story-lock", on);
  }
  // salir: la pantalla se funde a oscuro, la página salta a lo que sigue y vuelve a aparecer
  // (así no se ve pasar otra vez el feed de atrás)
  const veil = document.createElement("div");
  veil.className = "veil";
  document.body.append(veil);
  function exit(dir) {
    if (leaving) return;
    leaving = dir;
    const jump = () => {
      lock(false);
      setOpen(false);
      scrollTo({ top: dir > 0 ? afterTop() : openTop() - 1.1 * vh(), behavior: "auto" });
      if (!reduce) veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: "ease-out", fill: "forwards" });
    };
    if (reduce) { jump(); return; }
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-in", fill: "forwards" }).finished.then(jump);
  }
  const go = d => {
    if (current < 0) return;
    if (d > 0 && current >= frames.length - 1) { exit(+1); return; }    // la última: cierra y sigue
    if (d < 0 && current <= 0) return;
    showFrame(current + d);
  };
  prevBtns.forEach(b => b.addEventListener("click", () => go(-1)));
  nextBtns.forEach(b => b.addEventListener("click", () => go(+1)));
  // deslizar con el dedo (celular): a los lados cambia de pantalla; hacia abajo cierra (como en Instagram)
  let x0 = null, y0 = null;
  stage.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; });
  stage.addEventListener("pointerup", e => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = y0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? +1 : -1);
    else if (dy < -80) go(+1);                                         // hacia arriba (como el scroll): la siguiente
    else if (dy > 80) current <= 0 ? exit(-1) : go(-1);                // hacia abajo: la anterior (en la primera, cierra)
  });
  // el scroll (rueda / trackpad) pasa las pantallas, una por gesto: en la última sigue la página, en la primera regresa
  let wheelSum = 0, wheelT = 0, wheelWait = 0;
  addEventListener("wheel", e => {
    if (!locked) return;
    const now = performance.now();
    if (now - wheelT > 300) wheelSum = 0;
    wheelT = now;
    if (now < wheelWait) { wheelSum = 0; return; }        // la inercia del trackpad no se salta pantallas
    wheelSum += e.deltaY;
    if (wheelSum > 120) { wheelSum = 0; wheelWait = now + 650; go(+1); }
    else if (wheelSum < -120) { wheelSum = 0; wheelWait = now + 650; current <= 0 ? exit(-1) : go(-1); }
  }, { passive: true });
  addEventListener("keydown", e => {
    if (!locked) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(+1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (["ArrowDown", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(+1); }
    else if (["ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); current <= 0 ? exit(-1) : go(-1); }
    else if (e.key === "Escape") exit(current <= 0 ? -1 : +1);
  });

  // ---------- según el scroll ----------
  let ticking = false, started = false;
  function update() {
    ticking = false;
    if (!started) return;
    const s = -section.getBoundingClientRect().top / vh();
    const at = storyAt();
    const inside = s >= at && s < at + HOLD;
    if (!inside) leaving = 0;                               // ya salió: la próxima vez se puede volver a abrir
    setNotif(!open && !leaving && (s >= at - .9 || (sawLast && s >= at - 2.6)) && s < at + HOLD);
    if (inside && !open && !leaving) {
      // llegando desde arriba empieza en la primera pantalla; regresando desde abajo, en la última
      const fromBelow = s > at + HOLD * .5;
      setOpen(true);
      showFrame(fromBelow ? frames.length - 1 : 0);
      lock(true);
      scrollTo({ top: openTop(), behavior: "auto" });       // la historia tapa toda la pantalla: el ajuste no se nota
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  measure();
  addEventListener("site:enter", () => { started = true; onScroll(); });
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { measure(); onScroll(); });
  return { isOpen: () => open };
}

const Story = { musicOn: true };
(() => {
  // ---------- música (sticker de canción) ----------
  // Cada publicación con canción tiene un botón ".music". Si ya empezaron las canciones del sitio (js/music.js),
  // el botón las pausa / reanuda. Si no, prende/apaga la música original del sitio.
  document.querySelectorAll(".music").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      if (Music.active()) { Music.toggle(); return; }               // las canciones: play/pausa
      Story.musicOn = !Story.musicOn;
      document.querySelectorAll(".music").forEach(b => b.setAttribute("aria-pressed", String(Story.musicOn)));
      Sound.setMusicEnabled(Story.musicOn);
    });
  });
  const feed = setupStory(document.getElementById("feed"), "#olivia .dm-scene");
  const breck = document.getElementById("breck") ? setupStory(document.getElementById("breck"), "#breck-msg .dm-scene") : null;
  window.Olivia = { isOpen: () => feed.isOpen() || !!(breck && breck.isOpen()) };
})();
