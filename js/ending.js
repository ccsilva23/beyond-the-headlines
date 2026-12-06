// El final: los posts de ucsb.raccoons llegan mientras bajas, y al último aparece el consejo, por partes.
// Solo se cambian clases; CSS anima transform y opacity. Todo se regresa con el scroll.
(() => {
  const sec = document.getElementById("ending");
  if (!sec) return;
  const io = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle("in", e.isIntersecting)),
    { rootMargin: "0px 0px -18% 0px", threshold: .15 });
  sec.querySelectorAll(".ef-post").forEach(p => io.observe(p));

  // videos de Claudia: quietos hasta que el lector toca play. Sin audio: la música del sitio sigue igual.
  const vids = [...sec.querySelectorAll(".ef-video")];
  const stop = fig => { fig.querySelector("video").pause(); fig.classList.remove("is-playing"); fig.querySelector(".ef-play").setAttribute("aria-label", "Play video"); };
  vids.forEach(fig => {
    const v = fig.querySelector("video"), btn = fig.querySelector(".ef-play");
    v.muted = true;
    const toggle = () => {
      if (fig.classList.contains("is-playing")) return stop(fig);
      vids.forEach(o => o !== fig && o.classList.contains("is-playing") && stop(o));
      const p = v.play(); if (p) p.catch(() => stop(fig));
      fig.classList.add("is-playing"); btn.setAttribute("aria-label", "Pause video");
    };
    btn.addEventListener("click", toggle);
    v.addEventListener("click", toggle);
  });
  // si el video sale de la pantalla, se pausa solo
  const vio = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting && e.target.classList.contains("is-playing")) stop(e.target); }), { threshold: .2 });
  vids.forEach(f => vio.observe(f));

  const fin = sec.querySelector(".end-final");
  const vh = () => innerHeight;
  const st = {};
  let ticking = false;
  function update() {
    ticking = false;
    const r = fin.getBoundingClientRect();
    if (r.bottom < -vh() || r.top > vh() * 1.5) return;
    const s = -r.top / vh();
    for (const [k, at] of [["lead", .1], ["advice", .9], ["sign", 1.8]]) {
      const on = s >= at;
      if (st[k] !== on) { st[k] = on; fin.classList.toggle(k, on); }
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();
