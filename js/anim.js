// Animaciones que se pueden "rebobinar".
// play(el, key, on, create): la primera vez crea la animación (create) y la corre hacia adelante.
// Después, en vez de cancelarla y empezar otra (eso hacía saltos al regresar con el scroll),
// la misma animación se reproduce al revés desde donde va, como rebobinar un video.
const Anim = (() => {
  function play(el, key, on, create, backRate = 1) {
    const store = el.__anims || (el.__anims = {});
    let a = store[key];
    if (!a) {
      if (!on) return null;                      // nunca se ha animado: no hay nada que deshacer
      a = store[key] = create();
      // los navegadores borran solas las animaciones terminadas que otra tapa por completo
      // (p. ej. "abrir" cuando corre "cerrar"); persist() la conserva para poder rebobinar después
      if (a.persist) a.persist();
      // cuando termina de rebobinarse hasta el principio, se retira: el elemento vuelve a su estilo
      // normal (que es igual al inicio) y no se queda "pegada" encima de otras animaciones
      a.addEventListener("finish", () => {
        if (a.playbackRate < 0 && store[key] === a) { a.cancel(); delete store[key]; }
      });
      return a;
    }
    const goingForward = a.playbackRate > 0;
    if (goingForward !== on) a.reverse();        // cambia de dirección desde donde va
    else if (a.playState === "paused") a.play();
    a.updatePlaybackRate(on ? 1 : -backRate);    // de regreso puede ir un poco más rápido
    return a;
  }
  // milisegundos que faltan para llegar a cierto momento de la animación (para sincronizar sonidos)
  function msUntil(a, atMs) {
    const now = a.currentTime || 0;
    return Math.max(0, (atMs - now) / Math.abs(a.playbackRate || 1));
  }
  // glide(y, ms): lleva la página hasta "y" a un ritmo tranquilo (para que las animaciones de scroll
  // se vean en orden, como un video). Si el usuario hace scroll o toca la pantalla, se detiene.
  let glideRaf = 0;
  function stopGlide() { cancelAnimationFrame(glideRaf); glideRaf = 0; }
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(t => addEventListener(t, e => {
    if (glideRaf && !(e.target.closest && e.target.closest("[data-glide]"))) stopGlide();
  }, { passive: true }));
  function glide(y, ms) {
    stopGlide();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { scrollTo({ top: y, behavior: "auto" }); return; }
    const y0 = scrollY, t0 = performance.now();
    const ease = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    const step = now => {
      const k = Math.min(1, (now - t0) / ms);
      scrollTo({ top: y0 + (y - y0) * ease(k), behavior: "instant" });
      glideRaf = k < 1 ? requestAnimationFrame(step) : 0;
    };
    glideRaf = requestAnimationFrame(step);
  }
  return { play, msUntil, glide };
})();
