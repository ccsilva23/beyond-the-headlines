// Bloques de historia (.story): el texto se queda fijo en el centro y aparece palabra por palabra
// mientras se hace scroll. Cada palabra necesita su propio tramo de scroll (PX_PER_WORD),
// así el lector tiene tiempo de descubrir cada una.
// El scroll solo decide QUÉ palabras aparecen; el cambio lo anima el navegador (transición CSS),
// así se ve suave en cualquier navegador.
// data-end="blackout": al terminar de leer ese bloque, el texto se desvanece y todo se va a negro (pausa).
(() => {
  document.documentElement.classList.add("js");          // sin JavaScript, el texto se ve normal
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PX_PER_WORD = 34;                                 // cuánto scroll por palabra (más alto = más despacio)
  const READ_PAUSE = 1.1;                                 // pantallas extra para leer el bloque completo

  // separa los párrafos en palabras (.sw); lo que está dentro de <mark> o <a> también se separa
  function splitWords(node) {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement("span");
          w.className = "sw"; w.textContent = part;
          frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        splitWords(child);
      }
    });
  }

  const blocks = [...document.querySelectorAll(".story")].map(story => {
    story.querySelectorAll(".story-p").forEach(splitWords);
    return {
      story,
      label: story.querySelector(".story-label"),
      words: [...story.querySelectorAll(".sw")],
      marks: [...story.querySelectorAll("mark")],
      blackout: story.dataset.end === "blackout" ? story.closest("section") : null,
      lastLit: -1,
    };
  });

  // cada bloque mide lo que tarda en aparecer todo + un respiro al final para leerlo completo
  function measure() {
    blocks.forEach(b => {
      b.story.style.height = (b.words.length * PX_PER_WORD + innerHeight * (1 + READ_PAUSE)) + "px";
      b.lastLit = -1;
    });
  }

  function updateBlock(b) {
    const rect = b.story.getBoundingClientRect();
    if (rect.bottom < -innerHeight || rect.top > innerHeight * 2) return;   // lejos de la pantalla: nada que hacer
    // cuánto se ha avanzado desde que el texto quedó fijo en la pantalla
    const advanced = -rect.top + innerHeight * .15;
    const lit = reduce ? b.words.length : Math.max(0, Math.min(b.words.length, Math.floor(advanced / PX_PER_WORD)));
    b.label?.classList.toggle("lit", advanced > -innerHeight * .3);
    // pausa a negro cuando ya se leyó todo el bloque
    if (b.blackout) {
      const done = advanced > b.words.length * PX_PER_WORD + innerHeight * .55;
      b.story.classList.toggle("done", done);
      b.blackout.classList.toggle("blackout", done);
    }
    if (lit === b.lastLit) return;                        // nada cambió: no se toca nada
    const from = Math.max(0, Math.min(lit, b.lastLit)), to = Math.max(lit, b.lastLit);
    for (let i = from; i < to; i++) b.words[i].classList.toggle("lit", i < lit);
    b.lastLit = lit;
    // los marcadores pasan cuando sus palabras ya aparecieron completas
    b.marks.forEach(m => m.classList.toggle("lit", [...m.querySelectorAll(".sw")].every(w => w.classList.contains("lit"))));
  }

  let ticking = false;
  function update() { ticking = false; blocks.forEach(updateBlock); }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  if (reduce) {                                           // sin animaciones: todo visible
    blocks.forEach(b => {
      b.words.forEach(w => w.classList.add("lit"));
      b.marks.forEach(m => m.classList.add("lit"));
      b.label?.classList.add("lit");
    });
  }
  measure(); update();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { measure(); onScroll(); });
  if (document.fonts) document.fonts.ready.then(() => { measure(); onScroll(); });
})();
