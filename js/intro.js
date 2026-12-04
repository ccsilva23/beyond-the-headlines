// Pantalla de entrada: primero el título, luego texto de máquina de escribir y un botón para entrar.
// El botón es necesario porque el navegador solo deja prender el sonido después de un click.
const gate = document.getElementById("gate");
const typed = document.getElementById("typed");
const enterBtn = document.getElementById("enter");
const muteBtn = document.getElementById("mute");
const soundCtl = document.getElementById("sound-ctl");
const vol = document.getElementById("vol");
const siteTitle = document.getElementById("site-title");
const gateBody = gate.querySelector(".gate-body");
const reduceIntro = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = ms => new Promise(r => setTimeout(r, reduceIntro ? 0 : ms));

// "Beyond the Headlines": aparece, se queda un momento y se desvanece
async function showTitle() {
  await wait(400);
  siteTitle.animate(
    [{ opacity: 0, transform: "scale(1.06)", letterSpacing: ".06em" }, { opacity: 1, transform: "none", letterSpacing: "0em" }],
    { duration: reduceIntro ? 1 : 1400, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
  siteTitle.classList.add("ruled");
  await wait(3000);
  await siteTitle.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.98)" }],
    { duration: reduceIntro ? 1 : 900, easing: "ease-in", fill: "both" }).finished;
  siteTitle.style.visibility = "hidden";
  gateBody.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduceIntro ? 1 : 400, fill: "both" });
}

const LINES = ["Isla Vista, California.", "This is what the news says."];

document.documentElement.classList.add("locked");   // sin scroll hasta entrar
history.scrollRestoration = "manual";
scrollTo(0, 0);

async function typeLines() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const line of LINES) {
    const p = document.createElement("p");
    typed.appendChild(p);
    for (const ch of line) {
      p.textContent += ch;
      if (!reduce) await new Promise(r => setTimeout(r, ch === "," || ch === "." ? 260 : 55));
    }
    await new Promise(r => setTimeout(r, reduce ? 0 : 450));
  }
  enterBtn.classList.add("ready");
  enterBtn.focus({ preventScroll: true });
}

function enter() {
  Sound.start();
  gate.classList.add("gone");
  document.documentElement.classList.remove("locked");
  soundCtl.hidden = false;
  dispatchEvent(new Event("site:enter"));
  setTimeout(() => gate.remove(), 1200);
}

enterBtn.addEventListener("click", enter);
function showMuted(muted) {
  muteBtn.classList.toggle("is-muted", muted);
  muteBtn.setAttribute("aria-label", muted ? "Turn sound on" : "Mute sound");
  muteBtn.setAttribute("aria-pressed", String(muted));
}
// en pantallas táctiles (sin mouse) el primer toque muestra el volumen; el segundo silencia
const noHover = matchMedia("(hover: none)");
let ctlTimer = 0;
muteBtn.addEventListener("click", () => {
  if (noHover.matches && !soundCtl.classList.contains("open")) {
    soundCtl.classList.add("open");
    clearTimeout(ctlTimer); ctlTimer = setTimeout(() => soundCtl.classList.remove("open"), 3500);
    return;
  }
  showMuted(Sound.toggleMute());
});
vol.addEventListener("pointerdown", () => { clearTimeout(ctlTimer); ctlTimer = setTimeout(() => soundCtl.classList.remove("open"), 3500); });
vol.addEventListener("input", () => showMuted(Sound.setVolume(vol.value / 100)));

showTitle().then(typeLines);
