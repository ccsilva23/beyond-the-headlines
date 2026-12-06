// Carrusel tipo Instagram.
// - En celular se desliza con el dedo: es scroll horizontal nativo con "scroll-snap",
//   así que se siente natural y suave en cualquier navegador.
// - En computadora: flechitas a los lados (y las flechas del teclado).
// - En el último slide, la flecha de la derecha cambia a "continuar" (apunta hacia abajo) y lleva a la
//   siguiente parte para seguir con el scroll (también se ve en celular). Avisa con "carousel:continue".
// - Los puntitos y el "1/7" muestran en qué slide vas.
(() => {
  document.querySelectorAll(".np .carousel").forEach((carousel, ci) => {
    const track = carousel.querySelector(".track");
    const slides = [...track.querySelectorAll(".slide")];
    const prev = carousel.querySelector(".nav.prev");
    const next = carousel.querySelector(".nav.next");
    const counter = carousel.querySelector(".counter");
    const dotsBox = carousel.closest(".np").querySelector(".dots");
    const dots = slides.map(() => dotsBox.appendChild(document.createElement("i")));

    let index = -1;
    function show(i) {
      if (i === index) return;
      const changed = index !== -1;
      index = i;
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
      counter.textContent = `${i + 1}/${slides.length}`;
      prev.disabled = i === 0;
      const last = i === slides.length - 1;
      next.disabled = false;
      next.classList.toggle("is-continue", last);
      next.setAttribute("aria-label", last ? "Continue to the next part" : "Next slide");
      slides.forEach((s, k) => {
        s.setAttribute("aria-hidden", String(k !== i));
        s.classList.toggle("active", k === i);            // (los slides de mensaje se animan al llegar)
      });
      if (changed) Sound.swipe();                        // deslizamiento suave al cambiar de slide
      if (slides[i].classList.contains("slide-chat")) setTimeout(() => index === i && Sound.cue("chat-slide-" + ci + "-" + i, Sound.message), 900);
      // al llegar al último slide, avisa (js/feed.js muestra la notificación de la historia)
      if (i === slides.length - 1) carousel.dispatchEvent(new CustomEvent("carousel:last", { bubbles: true }));
    }
    const go = i => track.scrollTo({ left: Math.max(0, Math.min(slides.length - 1, i)) * track.clientWidth });

    prev.addEventListener("click", () => go(index - 1));
    next.addEventListener("click", () => {
      if (index === slides.length - 1) carousel.dispatchEvent(new CustomEvent("carousel:continue", { bubbles: true }));
      else go(index + 1);
    });
    track.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
    });

    // qué slide se ve (se revisa máximo una vez por cuadro)
    let ticking = false;
    track.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        show(Math.round(track.scrollLeft / track.clientWidth));
      });
    }, { passive: true });
    addEventListener("resize", () => go(index));          // al cambiar el tamaño se queda en el mismo slide
    show(0);
  });
})();
