// Chat grupal "UCSB soon???": ucsb.raccoons te agrega a un grupo y ahí llega la historia de Keira.
// 1) Notificación "ucsb.raccoons added you to the group" (suena una vez) → al tocarla, o con el scroll, se abre el chat.
// 2) Con el scroll van llegando los mensajes uno por uno (antes, "escribiendo…"); Keira manda sus fotos.
//    Cada mensaje tiene su tiempo según lo largo que es, para que alcance a leerse.
// 3) Al final regresa la pregunta del principio (eso lo anima js/jubi.js, como las otras preguntas).
// Todo se puede regresar con el scroll. Solo se mueve transform y opacity.
// También se usa para la última parte de Disson (un chat sin notificación): cada .gc-scene es un chat.
document.querySelectorAll(".gc-scene").forEach((scene, idx) => {
  const sec = scene;
  const KEY = scene.dataset.key || "gc" + idx;
  const notif = sec.querySelector(".gc-notif");
  const chat = sec.querySelector(".gc-chat");
  const body = sec.querySelector(".gc-body");
  const thread = sec.querySelector(".gc-thread");
  const typing = sec.querySelector(".gc-typing");
  const msgs = [...thread.querySelectorAll(".gc-msg")];
  // opcional: al terminar el chat, se agranda y aparece su retrato con su frase (como Jubi y Disson)
  const hero = sec.querySelector(".jb-hero");
  const EASE = "cubic-bezier(.2,.8,.2,1)";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = ms => reduce ? 1 : ms;
  const vh = () => innerHeight;
  const ani = (el, key, on, frames, opts, back = 1.5) =>
    Anim.play(el, key, on, () => el.animate(frames, { fill: "both", ...opts }), back);

  // avatar y nombre en el primer mensaje de cada racha del mismo remitente
  const AV = {
    raccoons: () => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 64 64"); s.setAttribute("class", "gc-av"); s.innerHTML = '<use href="#raccoon"/>'; return s; },
    disson: () => Object.assign(document.createElement("img"), { className: "gc-av", src: "images/disson/avatar.jpg", alt: "", width: 220, height: 220 }),
    keira: () => Object.assign(document.createElement("img"), { className: "gc-av", src: "images/keira/avatar.jpg", alt: "", width: 210, height: 210 }),
  };
  const NAME = { raccoons: "ucsb.raccoons", keira: "Keira", disson: "Disson" };
  msgs.forEach((m, i) => {
    const from = m.dataset.from;
    const prev = msgs[i - 1], next = msgs[i + 1];
    if (!prev || prev.dataset.from !== from || prev.classList.contains("gc-q") || m.classList.contains("gc-q")) {
      m.classList.add("first");
      const n = document.createElement("span"); n.className = "gc-name"; n.textContent = NAME[from]; m.prepend(n);
    }
    if (!next || next.dataset.from !== from || next.classList.contains("gc-q")) m.prepend(AV[from]());
  });

  // ---------- tiempos: cuándo llega cada mensaje (en pantallas de scroll) ----------
  // con notificación el chat se abre en .72; sin ella, apenas llegas
  const OPEN = notif ? .72 : .02;
  const START = notif ? 1.0 : .5;                         // el chat ya está abierto
  let at = [], end = 0, heroAt = Infinity;
  function plan() {
    let t = START;
    at = msgs.map(m => {
      const words = m.textContent.trim().split(/\s+/).length;
      const isPhoto = !!m.querySelector(".gc-photos"), isQ = m.classList.contains("gc-q");
      const step = isPhoto ? .8 : isQ ? 1 : Math.min(1.7, Math.max(.6, words / 40));
      const mine = t; t += step; return mine;
    });
    end = t + .4;
    if (hero) { heroAt = t + .5; end = heroAt + 1.6; }   // el retrato se queda un rato para leer su frase
    scene.style.height = (end + 1) * 100 + "vh";
  }
  // dónde termina cada mensaje dentro del hilo (se mide una vez; no cambia con el scroll)
  let bottoms = [];
  function measure() { bottoms = msgs.map(m => m.offsetTop + m.offsetHeight); }

  const st = {};
  const once = (key, on, fn) => { if (st[key] === on) return; st[key] = on; fn(on); };
  let shown = 0, lastShift = -1;
  function update() {
    const r = scene.getBoundingClientRect();
    if (r.bottom < -vh() || r.top > vh() * 1.5) return;
    const s = -r.top / vh();
    if (notif) once("notif", s >= .1 && s < .6, on => {
      ani(notif, "in", on, [{ opacity: 0, transform: "translate(-50%, -150%)" }, { opacity: 1, transform: "translate(-50%, 0)" }],
        { duration: dur(520), easing: "cubic-bezier(.2,.9,.3,1.15)" }, 1.6);
      if (on && s < .45) Sound.cue(KEY + "-notif", Sound.notify);
    });
    once("chat", s >= OPEN, on => {
      ani(chat, "open", on, [{ opacity: 0, transform: "translateY(-30%) scale(.2)" }, { opacity: 1, transform: "none" }],
        { duration: dur(600), easing: "cubic-bezier(.2,.85,.25,1)" }, 1.6);
      if (on) Sound.cue(KEY + "-open", Sound.storyOpen);
    });
    if (hero) once("hero", s >= heroAt, on => {
      ani(chat, "out", on, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.25)" }], { duration: dur(550), easing: "cubic-bezier(.4,0,1,1)" });
      ani(hero, "in", on, [{ opacity: 0 }, { opacity: 1 }], { duration: dur(700), delay: reduce ? 0 : 420 });
      ani(hero.querySelector(".jb-portrait-wrap"), "in", on, [{ transform: "translateX(-24px) scale(1.04)" }, { transform: "none" }], { duration: dur(1200), delay: reduce ? 0 : 420, easing: EASE });
      ani(hero.querySelector(".jb-quote"), "in", on, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: dur(900), delay: reduce ? 0 : 850, easing: EASE });
    });
    // cuántos mensajes ya llegaron
    let n = 0;
    while (n < msgs.length && s >= at[n]) n++;
    if (n !== shown) {
      for (let i = Math.min(n, shown); i < Math.max(n, shown); i++) msgs[i].classList.toggle("in", i < n);
      // sonido solo cuando llega un mensaje nuevo (hacia adelante), una vez
      if (n > shown) Sound.cue(KEY + "-msg-" + (n - 1), Sound.message, 60000);
      shown = n;
    }
    // "escribiendo…" del que sigue (en el último tramo antes de que llegue)
    const nextAt = at[n], pending = msgs[n];
    const typingOn = !!pending && s >= START - .1 && s >= nextAt - Math.min(.3, (nextAt - (at[n - 1] ?? START)) * .45);
    if (typingOn !== st.typing || (typingOn && st.typingFor !== n)) {
      st.typing = typingOn; st.typingFor = n;
      typing.classList.toggle("on", typingOn);
      if (pending) typing.classList.toggle("k", pending.dataset.from !== "raccoons");
    }
    // el hilo sube para que el último mensaje (y "escribiendo…") queden a la vista
    const lastBottom = n ? bottoms[n - 1] : 0;
    const room = body.clientHeight - (typingOn ? 56 : 24);
    const shift = Math.max(0, Math.round(lastBottom - room));
    if (shift !== lastShift) {
      lastShift = shift;
      thread.style.transform = `translate3d(0, ${-shift}px, 0)`;
    }
    typing.style.transform = `translate3d(0, ${Math.round(lastBottom - shift + 16)}px, 0)`;
  }

  let ticking = false, started = false;
  function frame() { ticking = false; if (started) update(); }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }

  // tocar la notificación abre el chat y llega el primer mensaje (la página avanza sola, despacio)
  if (notif) notif.setAttribute("data-glide", "");
  if (notif) notif.addEventListener("click", () => {
    const top = scene.getBoundingClientRect().top + scrollY;
    const now = -scene.getBoundingClientRect().top / vh();
    Anim.glide(top + (START + .15) * vh(), Math.max(900, (START + .15 - now) * 2200));
  });

  plan();
  measure();
  addEventListener("load", () => { measure(); onScroll(); });
  thread.querySelectorAll("img").forEach(img => img.addEventListener("load", () => { measure(); onScroll(); }));
  addEventListener("resize", () => { measure(); lastShift = -1; onScroll(); });
  addEventListener("site:enter", () => { started = true; onScroll(); });
  addEventListener("scroll", onScroll, { passive: true });
});
