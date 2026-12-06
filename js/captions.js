// Captions: cada foto lleva una línea que dice qué se ve, arriba de "Photo: …".
// Si el crédito ya trae su caption (o la foto es un post del final, que tiene su texto abajo), no se toca.
// La caption sale de data-caption del crédito, o del texto alternativo (alt) de la foto de al lado.
document.querySelectorAll(".credit").forEach(c => {
  if (c.querySelector(".jb-cap, .jb-cap-quote") || c.closest(".ef-photo, .jb-media")) return;
  let cap = c.dataset.caption;
  if (!cap) {
    const img = [...c.parentElement.querySelectorAll("img[alt]")].find(i => i.alt.trim());
    cap = img && img.alt.trim();
  }
  if (!cap) return;
  const t = document.createElement("span");
  t.className = "jb-cap";
  t.textContent = cap;
  c.prepend(t);
  c.classList.add("has-cap");
});
