// La gran pregunta. Vive en la misma escena fija que los periódicos.
// js/headlines.js decide cuándo pasa cada cosa según el scroll:
//   Question.setQuestion(true/false) → las palabras entran una por una y el rojo marca "leave out?"
//   Question.setColor(true/false)    → la foto recupera el color y aparece la respuesta
// El movimiento lo anima el navegador por su cuenta (Web Animations): fluido también en Firefox.
const Question = (() => {
  const scene = document.getElementById("headlines");
  const title = scene.querySelector(".q-title");
  const answer = scene.querySelector(".q-answer");
  const credit = scene.querySelector(".q-credit");
  const colorPhoto = scene.querySelector(".q-color");
  const photos = scene.querySelectorAll(".q-photo");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // separa la pregunta en palabras (lo que está dentro de <mark> se queda junto)
  function splitWords(node) {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement("span");
          w.className = "w"; w.textContent = part;
          frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeName === "MARK") {
        const w = document.createElement("span");
        w.className = "w";
        child.replaceWith(w); w.append(child);
      }
    });
  }
  splitWords(title);
  const words = [...title.querySelectorAll(".w")];

  const dur = ms => reduce ? 1 : ms;
  // cada cosa tiene UNA animación: al bajar corre hacia adelante y al regresar se rebobina
  // desde donde va (js/anim.js), así no hay saltos en ninguna dirección
  const ani = (el, key, on, frames, opts, backRate = 1.5) =>
    Anim.play(el, key, on, () => el.animate(frames, { fill: "both", ...opts }), backRate);

  let questionOn = false;
  function setQuestion(on) {
    if (on === questionOn) return;
    questionOn = on;
    words.forEach((w, i) => ani(w, "in", on,
      [{ opacity: 0, transform: "translateY(.6em) scale(1.25)" }, { opacity: 1, transform: "none" }],
      { duration: dur(560), delay: reduce ? 0 : i * 90, easing: "cubic-bezier(.2,.8,.2,1)" }, 2));
    // el marcador rojo pasa cuando ya entraron todas las palabras
    title.style.setProperty("--mark-delay", (on && !reduce ? words.length * 90 + 380 : 0) + "ms");
    title.classList.toggle("marked", on);
  }

  let colorOn = false;
  function setColor(on) {
    if (on === colorOn) return;
    colorOn = on;
    ani(colorPhoto, "color", on, [{ opacity: 0 }, { opacity: 1 }], { duration: dur(1800), easing: "ease-in-out" }, 1.8);
    // la foto se acerca despacio cuando regresa el color
    photos.forEach(ph => ani(ph, "zoom", on, [{ transform: "scale(1.12)" }, { transform: "scale(1)" }],
      { duration: dur(2600), easing: "cubic-bezier(.2,.7,.2,1)" }, 2));
    [answer, credit].forEach(el => ani(el, "in", on,
      [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }],
      { duration: dur(800), delay: reduce ? 0 : 900, easing: "cubic-bezier(.2,.8,.2,1)" }, 2));
  }

  // ---------- las letras se van con el viento ----------
  // Cada letra es su propio pedacito (.ch) para poder volar sola.
  // La palabra "color" de la respuesta se va completa (su degradado de atardecer no se parte).
  function splitChars(root) {
    const texts = [];
    const walk = node => node.childNodes.forEach(c => {
      if (c.nodeType === Node.TEXT_NODE) texts.push(c);
      else if (!c.classList?.contains("sunset")) walk(c);
      else c.classList.add("ch");
    });
    walk(root);
    texts.forEach(t => {
      const frag = document.createDocumentFragment();
      // cada palabra queda junta (.keep) para que la línea nunca se corte a media palabra;
      // los espacios se quedan como texto para que las líneas se acomoden normal
      t.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(part); return; }
        const keep = document.createElement("span");
        keep.className = "keep";
        [...part].forEach(ch => {
          const s = document.createElement("span");
          s.className = "ch"; s.textContent = ch;
          keep.append(s);
        });
        frag.append(keep);
      });
      t.replaceWith(frag);
    });
  }
  splitChars(title);
  splitChars(answer);
  const letters = [...title.querySelectorAll(".ch"), ...answer.querySelectorAll(".ch")];
  const marks = [...title.querySelectorAll("mark")];
  // cada letra tiene su propio rumbo: hacia la derecha y hacia arriba, como arena con el viento
  const drift = letters.map(() => ({
    x: 50 + Math.random() * 110, y: -(20 + Math.random() * 70), r: (Math.random() - .5) * 80, d: Math.random() * 160,
  }));

  let fadeOn = false;
  function setFade(on) {
    if (on === fadeOn) return;
    fadeOn = on;
    letters.forEach((el, i) => {
      const { x, y, r, d } = drift[i];
      ani(el, "wind", on,
        [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translate(${x}px, ${y}px) rotate(${r}deg)` }],
        { duration: dur(1100), delay: reduce ? 0 : i * 12 + d, easing: "cubic-bezier(.4,0,.7,.4)" }, 2.2);
    });
    // el marcador rojo de "leave out?" se desvanece junto con sus letras
    marks.forEach(m => ani(m, "wind", on, [{ opacity: 1 }, { opacity: 0 }],
      { duration: dur(700), delay: reduce ? 0 : 450, easing: "ease-in-out" }, 2.2));
  }

  return { setQuestion, setColor, setFade };
})();
