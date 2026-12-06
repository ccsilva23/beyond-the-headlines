// Historias de los entrevistados que llegan por mensaje (Jubi, Disson). Cada <section class="jubi"> puede tener:
// 1) Notificación "X sent you a message" → se abre el chat → "escribiendo…" → foto → su frase
//    → el chat se agranda y queda la foto junto a la frase. Cada paso espera a que el anterior termine (no se enciman).
// 2) Lectura: la foto se queda fija y cambia según el párrafo que estás leyendo; los párrafos aparecen al llegar.
// 3) Preguntas inmersivas: las palabras entran una por una y la foto recupera el color.
// 4) (Disson) fotos que pasan de lado con el scroll, barras de la encuesta, la balanza de "Opportunity Cost"
//    y su último mensaje.
// Todo se puede regresar con el scroll (las animaciones se rebobinan: js/anim.js).
// Los sonidos suenan solo cuando la animación avanza, y no se repiten si subes y bajas (Sound.cue).
(() => {
  const sections = [...document.querySelectorAll("section.jubi")];
  if (!sections.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = ms => reduce ? 1 : ms;
  const vh = () => innerHeight;
  const ani = (el, key, on, frames, opts, back = 1.5) =>
    Anim.play(el, key, on, () => el.animate(frames, { fill: "both", ...opts }), back);
  const EASE = "cubic-bezier(.2,.8,.2,1)";
  const near = (r, before = 1.5) => !(r.bottom < -vh() || r.top > vh() * before);

  // los párrafos, marcos de fotos y barras aparecen al llegar a la pantalla
  const io = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle("in", e.isIntersecting)),
    { rootMargin: "0px 0px -12% 0px", threshold: .12 });
  document.querySelectorAll(".jubi .jb-p, .jubi .jb-polaroid, .jubi .ds-stats").forEach(el => io.observe(el));

  function splitWords(node) {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement("span"); w.className = "w"; w.textContent = part; frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeName === "MARK") {
        const w = document.createElement("span"); w.className = "w";
        child.replaceWith(w); w.append(child);
      }
    });
  }

  function setup(section) {
    const id = section.id;
    const parts = [];

    // ---------- 1) el mensaje ----------
    const dm = section.querySelector(".dm-scene");
    if (dm) {
      const notif = dm.querySelector(".dm-notif");
      const chat = dm.querySelector(".dm-chat");
      const typing = dm.querySelector(".dm-typing");
      const photo = dm.querySelector(".dm-photo");
      const bubble = dm.querySelector(".dm-bubble");
      const hero = dm.querySelector(".jb-hero");
      const portrait = hero.querySelector(".jb-portrait-wrap") || hero.querySelector(".jb-portrait");
      const quote = hero.querySelector(".jb-quote");
      const state = {};
      const once = (key, on, fn) => { if (state[key] === on) return; state[key] = on; fn(on); };
      parts.push(() => {
        const r = dm.getBoundingClientRect();
        if (!near(r)) return;
        const s = -r.top / vh();
        // la notificación baja, se queda, y se va ANTES de que se abra el chat
        once("notif", s >= .1 && s < .6, on => {
          ani(notif, "in", on, [{ opacity: 0, transform: "translate(-50%, -150%)" }, { opacity: 1, transform: "translate(-50%, 0)" }],
            { duration: dur(520), easing: "cubic-bezier(.2,.9,.3,1.15)" }, 1.6);
          if (on && s < .45) Sound.cue(id + "-notif", Sound.notify);
        });
        once("chat", s >= .72, on => {
          // el chat se abre desde donde estaba la notificación (arriba)
          ani(chat, "open", on, [{ opacity: 0, transform: "translateY(-30%) scale(.2)" }, { opacity: 1, transform: "none" }],
            { duration: dur(600), easing: "cubic-bezier(.2,.85,.25,1)" }, 1.6);
          if (on) Sound.cue(id + "-open", Sound.storyOpen);
        });
        once("typing", (s >= .95 && s < 1.25) || (s >= 1.4 && s < 1.6), on =>
          ani(typing, "in", on, [{ opacity: 0 }, { opacity: 1 }], { duration: dur(200) }, 1.5));
        once("photo", s >= 1.25, on => {
          ani(photo, "in", on, [{ opacity: 0, transform: "translateY(10px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: dur(380), easing: EASE });
          if (on) Sound.cue(id + "-photo", Sound.message);
        });
        once("bubble", s >= 1.6, on => {
          ani(bubble, "in", on, [{ opacity: 0, transform: "translateY(10px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: dur(380), easing: EASE });
          if (on) Sound.cue(id + "-bubble", Sound.message);
        });
        once("hero", s >= 2.05, on => {
          // el chat se agranda y se desvanece primero; después aparece la foto junto a la frase
          ani(chat, "out", on, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.25)" }], { duration: dur(550), easing: "cubic-bezier(.4,0,1,1)" });
          ani(hero, "in", on, [{ opacity: 0 }, { opacity: 1 }], { duration: dur(700), delay: reduce ? 0 : 420 });
          ani(portrait, "in", on, [{ transform: "translateX(-24px) scale(1.04)" }, { transform: "none" }], { duration: dur(1200), delay: reduce ? 0 : 420, easing: EASE });
          ani(quote, "in", on, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: dur(900), delay: reduce ? 0 : 850, easing: EASE });
        });
      });
      // al tocar la notificación se abre el mensaje: la página avanza sola, despacio, y se ve todo en orden
      // (el chat, "escribiendo…", la foto, el mensaje y su retrato)
      notif.setAttribute("data-glide", "");
      notif.addEventListener("click", () => {
        const top = dm.getBoundingClientRect().top + scrollY;
        const now = -dm.getBoundingClientRect().top / vh();
        Anim.glide(top + 2.25 * vh(), Math.max(1200, (2.25 - now) * 2300));
      });
    }

    // ---------- 2) lectura ----------
    section.querySelectorAll(".jb-read").forEach(block => {
      const rd = { block, imgs: [...block.querySelectorAll(".jb-img")], paras: [...block.querySelectorAll(".jb-p")], active: null };
      // el crédito de la foto que se ve (cambia junto con la foto)
      const credit = document.createElement("span");
      credit.className = "credit jb-credit";
      block.querySelector(".jb-media").append(credit);
      const setCredit = k => {
        const img = rd.imgs.find(img => img.dataset.k === k);
        const c = img?.dataset.credit, cap = img?.dataset.caption || img?.alt, quote = img?.dataset.quote;
        credit.textContent = "";
        credit.classList.toggle("has-quote", !!quote);
        if (quote) {                                       // una cita del entrevistado sobre su foto
          const q = document.createElement("span"); q.className = "jb-cap-quote";
          q.textContent = "“" + quote + "”";
          const by = document.createElement("span"); by.className = "jb-cap-by"; by.textContent = "— " + (section.dataset.person || c);
          credit.append(q, by);
        } else if (cap) { const t = document.createElement("span"); t.className = "jb-cap"; t.textContent = cap; credit.append(t); }
        if (c) credit.append("Photo: " + c);
        credit.hidden = !c && !cap;
      };
      rd.imgs.find(img => img.dataset.k === rd.paras[0].dataset.media)?.classList.add("on");
      setCredit(rd.paras[0].dataset.media);
      parts.push(() => {
        const r = block.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh()) return;
        // la foto que se ve es la del párrafo más cercano al centro (antes del primero: la del primero)
        let k = rd.paras[0].dataset.media;
        for (const p of rd.paras) if (p.getBoundingClientRect().top < vh() * .6) k = p.dataset.media;
        if (k === rd.active) return;
        rd.active = k;
        rd.imgs.forEach(img => img.classList.toggle("on", img.dataset.k === k));
        setCredit(k);
      });
    });

    // ---------- 3) preguntas inmersivas ----------
    section.querySelectorAll(".jb-question").forEach(q => {
      const title = q.querySelector(".jb-q-title");
      splitWords(title);
      const o = { words: [...title.querySelectorAll(".w")], color: q.querySelector(".jb-q-color"), imgs: q.querySelectorAll(".jb-q-img"),
        pre: q.querySelector(".jb-q-pre"), answer: q.querySelector(".jb-q-answer"), scale: q.querySelector(".ds-scale"), st: {} };
      const beam = o.scale && o.scale.querySelector(".ds-beam");
      const wordsAt = o.pre ? .35 : .1;                  // si hay una frase antes, primero se lee esa
      parts.push(() => {
        const r = q.getBoundingClientRect();
        if (!near(r)) return;
        const s = -r.top / vh();
        if (o.pre && o.st.pre !== s >= .05) {
          o.st.pre = s >= .05;
          ani(o.pre, "in", o.st.pre, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: dur(700), easing: EASE }, 2);
        }
        const on1 = s >= wordsAt, on2 = s >= .85, on3 = s >= 1.15;
        if (o.st.words !== on1) {
          o.st.words = on1;
          o.words.forEach((w, i) => ani(w, "in", on1,
            [{ opacity: 0, transform: "translateY(.6em) scale(1.25)" }, { opacity: 1, transform: "none" }],
            { duration: dur(560), delay: reduce ? 0 : i * 90, easing: EASE }, 2));
          title.style.setProperty("--mark-delay", (on1 && !reduce ? o.words.length * 90 + 380 : 0) + "ms");
          title.classList.toggle("marked", on1);
        }
        if (o.st.color !== on2) {
          o.st.color = on2;
          ani(o.color, "color", on2, [{ opacity: 0 }, { opacity: 1 }], { duration: dur(1800), easing: "ease-in-out" }, 1.8);
          o.imgs.forEach(img => ani(img, "zoom", on2, [{ transform: "scale(1.1)" }, { transform: "scale(1)" }], { duration: dur(2600), easing: EASE }, 2));
        }
        if (o.answer && o.st.answer !== on3) {
          o.st.answer = on3;
          ani(o.answer, "in", on3, [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: dur(800), easing: EASE }, 2);
        }
        // la balanza aparece y se inclina hacia un lado (lo que dejas por lo que eliges)
        if (o.scale && o.st.scale !== s >= .75) {
          o.st.scale = s >= .75;
          ani(o.scale, "in", o.st.scale, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: dur(600), easing: EASE }, 2);
          ani(beam, "tilt", o.st.scale, [{ transform: "rotate(0deg)" }, { transform: "rotate(-9deg)", offset: .55 }, { transform: "rotate(10deg)" }],
            { duration: dur(1800), delay: reduce ? 0 : 400, easing: "cubic-bezier(.45,0,.2,1)" }, 2);
        }
      });
    });

    // ---------- 4) fotos que pasan de lado con el scroll ----------
    section.querySelectorAll(".ds-strip").forEach(strip => {
      const track = strip.querySelector(".ds-track");
      let dist = 0, last = -1;
      const measure = () => { dist = Math.max(0, track.scrollWidth - innerWidth); last = -1; };
      addEventListener("resize", measure);
      addEventListener("load", measure);
      track.querySelectorAll("img").forEach(img => img.addEventListener("load", measure));
      measure();
      parts.push(() => {
        const r = strip.getBoundingClientRect();
        if (!near(r, 1.2)) return;
        const p = Math.min(1, Math.max(0, -r.top / (r.height - vh())));
        const x = Math.round(p * dist);
        if (x === last) return;
        last = x;
        track.style.transform = `translate3d(${-x}px,0,0)`;
      });
    });

    // ---------- 5) su último mensaje ----------
    section.querySelectorAll(".ds-last").forEach(box => {
      const lead = box.querySelector(".ds-last-lead");
      const av = box.querySelector(".ds-last-av");
      const typing = box.querySelector(".ds-last-typing");
      const bubble = box.querySelector(".ds-last-bubble");
      const st = {};
      const once = (key, on, fn) => { if (st[key] === on) return; st[key] = on; fn(on); };
      parts.push(() => {
        const r = box.getBoundingClientRect();
        if (!near(r)) return;
        const s = -r.top / vh();
        once("lead", s >= .05, on => ani(lead, "in", on, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: dur(700), easing: EASE }, 2));
        once("av", s >= .3, on => ani(av, "in", on, [{ opacity: 0 }, { opacity: 1 }], { duration: dur(300) }));
        once("typing", s >= .3 && s < .6, on => ani(typing, "in", on, [{ opacity: 0 }, { opacity: 1 }], { duration: dur(200) }));
        once("bubble", s >= .6, on => {
          ani(bubble, "in", on, [{ opacity: 0, transform: "translateY(12px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: dur(450), easing: "cubic-bezier(.2,.9,.3,1.2)" });
          if (on) Sound.cue(id + "-last", Sound.message);
        });
      });
    });

    // ---------- sonido de fondo: el del bloque que está a media pantalla ----------
    const sceneEls = [...section.querySelectorAll("[data-scene]")];
    if (sceneEls.length) parts.push(() => {
      const r = section.getBoundingClientRect();
      if (r.top > vh() * .5 || r.bottom < vh() * .5) return;
      let name = sceneEls[0].dataset.scene;
      for (const el of sceneEls) if (el.getBoundingClientRect().top < vh() * .5) name = el.dataset.scene;
      Sound.scene(name);
    });

    return () => {
      const r = section.getBoundingClientRect();
      if (r.bottom < -vh() || r.top > vh() * 2) return;   // lejos: no se revisa nada
      parts.forEach(fn => fn());
    };
  }

  const updates = sections.map(setup);
  let ticking = false, started = false;
  function update() {
    ticking = false;
    if (!started) return;
    updates.forEach(fn => fn());
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  addEventListener("site:enter", () => { started = true; onScroll(); });
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
})();
