// Nueva publicación de ucsb.raccoons después de Jubi.
// Se ve la app ("You're all caught up") → baja la pastilla "New post" (suena una vez) → al tocarla, o si sigues
// bajando, el feed se recarga (ruedita + esqueleto gris) → aparece el carrusel. El carrusel lo maneja js/carousel.js.
(() => {
  const sec = document.getElementById("post2");
  if (!sec) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t = ms => reduce ? 1 : ms;
  const caught = sec.querySelector(".np2-caught");
  const pill = sec.querySelector(".np2-pill");
  const refresh = sec.querySelector(".refresh");
  const skeleton = sec.querySelector(".skeleton");
  const post = sec.querySelector(".np");
  const vh = () => innerHeight;

  let pillOn = false, loaded = false, clicked = false;
  function setPill(on) {
    if (on === pillOn) return;
    pillOn = on;
    pill.classList.toggle("on", on);
    Anim.play(pill, "show", on, () => pill.animate(
      [{ opacity: 0, transform: "translate(-50%, -24px) scale(.9)" }, { opacity: 1, transform: "translate(-50%, 0)" }],
      { duration: t(480), easing: "cubic-bezier(.2,.9,.3,1.2)", fill: "both" }), 1.6);
  }
  function setLoaded(on) {
    if (on === loaded) return;
    loaded = on;
    post.classList.toggle("on", on);
    if (on) Sound.cue("post2-refresh", Sound.refresh);
    Anim.play(caught, "hide", on, () => caught.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-12px)" }],
      { duration: t(300), fill: "both" }), 1.6);
    Anim.play(refresh, "show", on, () => refresh.animate([
      { opacity: 0, transform: "translateY(-16px) scale(.7)" },
      { opacity: 1, transform: "none", offset: .2 },
      { opacity: 1, transform: "none", offset: .75 },
      { opacity: 0, transform: "scale(.7)" },
    ], { duration: t(1100), delay: t(100), fill: "both" }), 1.8);
    Anim.play(skeleton, "show", on, () => skeleton.animate([
      { opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .75 }, { opacity: 0 },
    ], { duration: t(1000), delay: t(300), fill: "both" }), 1.8);
    Anim.play(post, "show", on, () => post.animate(
      [{ opacity: 0, transform: "translateY(36px) scale(.98)" }, { opacity: 1, transform: "none" }],
      { duration: t(700), delay: t(1150), easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }), 1.8);
  }

  let ticking = false, started = false;
  function update() {
    ticking = false;
    if (!started) return;
    const r = sec.getBoundingClientRect();
    if (r.bottom < -vh() || r.top > vh() * 1.5) return;
    const s = -r.top / vh();
    if (s < .02) clicked = false;                        // volviste a subir: se puede tocar otra vez
    const load = clicked || s >= .7;
    setLoaded(load);
    setPill(!load && s >= .12);
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  pill.addEventListener("click", () => {
    clicked = true;
    update();
    // deja la publicación centrada para leerla y deslizarla
    const target = sec.getBoundingClientRect().top + scrollY + .72 * vh();
    if (scrollY < target) scrollTo({ top: target, behavior: reduce ? "auto" : "smooth" });
  });
  // la flecha de "continuar" del último slide lleva a lo que sigue (el mensaje de Disson)
  sec.addEventListener("carousel:continue", () => {
    const target = sec.getBoundingClientRect().bottom + scrollY + .25 * vh();
    scrollTo({ top: target, behavior: reduce ? "auto" : "smooth" });
  });
  addEventListener("site:enter", () => { started = true; onScroll(); });
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
})();
