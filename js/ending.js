// El final: los posts de ucsb.raccoons llegan mientras bajas, y al último aparece el consejo, por partes.
// Solo se cambian clases; CSS anima transform y opacity. Todo se regresa con el scroll.
(() => {
  const sec = document.getElementById("ending");
  if (!sec) return;
  const io = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle("in", e.isIntersecting)),
    { rootMargin: "0px 0px -18% 0px", threshold: .15 });
  sec.querySelectorAll(".ef-post").forEach(p => io.observe(p));

  const fin = sec.querySelector(".end-final");
  const vh = () => innerHeight;
  const st = {};
  let ticking = false;
  function update() {
    ticking = false;
    const r = fin.getBoundingClientRect();
    if (r.bottom < -vh() || r.top > vh() * 1.5) return;
    const s = -r.top / vh();
    for (const [k, at] of [["lead", .1], ["advice", .75], ["sign", 1.5]]) {
      const on = s >= at;
      if (st[k] !== on) { st[k] = on; fin.classList.toggle(k, on); }
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();
