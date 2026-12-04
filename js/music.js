// Reproductor de canciones del sitio (archivos en audio/music/).
// - Empieza solo cuando la pantalla se va a negro (pausa después de la primera parte) y entra con un fade in.
// - Dos "tornamesas" como un DJ: cuando una canción va terminando, la siguiente entra mientras la otra se va
//   (crossfade de 8 s). Además se cambian los bajos: la que entra trae los bajos cortados y los recupera
//   mientras la que sale los pierde, para que no choquen.
// - Anterior / siguiente también mezclan (más rápido). Pausa y play con fade.
// - Todo pasa por el volumen general del sitio (botón "Sound on" y la barra), en js/sound.js.
// - El reproductor muestra el nombre de la canción y el artista; los stickers de música de los posts también.
const Music = (() => {
  const TRACKS = [
    { src: "audio/music/the-less-i-know-the-better.mp3", title: "The Less I Know The Better", artist: "Tame Impala" },
    { src: "audio/music/on-melancholy-hill.mp3", title: "On Melancholy Hill", artist: "Gorillaz" },
    { src: "audio/music/feel-good-inc.mp3", title: "Feel Good Inc.", artist: "Gorillaz" },
    { src: "audio/music/redred.mp3", title: "REDRED", artist: "CORTIS" },
    { src: "audio/music/supernatural.mp3", title: "Supernatural", artist: "NewJeans" },
    { src: "audio/music/go-big-or-go-home.mp3", title: "모 아니면 도 (Go Big or Go Home)", artist: "ENHYPEN" },
  ];
  const LEVEL = .8;          // volumen de las canciones (antes del volumen general)
  const XF = 8;              // segundos de mezcla entre canciones
  const XF_MANUAL = 2.5;     // al tocar anterior / siguiente
  const BASS_CUT = 380;      // Hz: hasta dónde se cortan los bajos al mezclar

  const box = document.getElementById("now-playing");
  const hint = box.querySelector(".pl-hint");
  const info = box.querySelector(".pl-info");
  const titleEl = box.querySelector(".pl-title");
  const artistEl = box.querySelector(".pl-artist");
  const bar = box.querySelector(".pl-bar i");
  const btnPrev = box.querySelector(".pl-prev");
  const btnPlay = box.querySelector(".pl-toggle");
  const btnNext = box.querySelector(".pl-next");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const disc = box.querySelector(".pl-disc");
  const vinyl = box.querySelector(".pl-vinyl");
  const volInput = box.querySelector(".pl-vol input");
  // volumen de la música (solo las canciones; el resto del sitio se controla con "Sound on")
  let musicVol = Math.min(1, Math.max(0, parseFloat(localStorage.getItem("wrt-music-vol") ?? ".8")));
  volInput.value = Math.round(musicVol * 100);
  const lvl = () => LEVEL * musicVol;

  const decks = [0, 1].map(() => {
    const el = new Audio();
    el.preload = "auto";
    return { el, ch: null, track: -1, mixing: false };
  });
  let cur = 1, index = 0, started = false, playing = false, failed = false, barAnim = null, hintTimer = null;

  const ctx = () => decks[0].ch && decks[0].ch.ctx;
  function wire() {                                     // conecta las tornamesas al sonido del sitio (una vez)
    if (decks[0].ch) return true;
    decks.forEach(d => { d.ch = Sound.songChannel(d.el); });
    return !!decks[0].ch;
  }
  function ramp(param, value, secs, exp = false) {
    const t = ctx().currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    if (exp) param.exponentialRampToValueAtTime(Math.max(value, 10), t + secs);
    else param.linearRampToValueAtTime(value, t + secs);
  }
  function load(d, i) {
    d.track = i; d.mixing = false;
    if (d.el.src.endsWith(TRACKS[i].src)) d.el.currentTime = 0;   // ya estaba cargada
    else d.el.src = TRACKS[i].src;
  }

  // ---------- lo que se ve ----------
  function updateUI() {
    const t = TRACKS[index];
    titleEl.textContent = t.title;
    artistEl.textContent = t.artist;
    if (!reduce) info.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: "ease-out" });
    document.querySelectorAll(".music[data-song]").forEach(b => {
      const name = b.querySelector(".music-name");
      if (name) name.textContent = `${t.title} · ${t.artist}`;
    });
  }
  function setPlaying(on) {
    playing = on;
    box.classList.toggle("playing", on);
    btnPlay.classList.toggle("is-paused", !on);
    btnPlay.setAttribute("aria-label", on ? "Pause" : "Play");
    document.querySelectorAll(".music[data-song]").forEach(b => b.setAttribute("aria-pressed", String(on)));
    Sound.duck(on);                                      // el ambiente del sitio baja mientras suena una canción
    spin(on);
    if (on) { hint.hidden = true; clearTimeout(hintTimer); }
    syncBar();
  }
  // la barrita de avance la anima el navegador (sin trabajo en cada cuadro)
  function syncBar() {
    const el = decks[cur].el;
    if (barAnim) barAnim.cancel();
    const d = el.duration, t = el.currentTime;
    if (!d || !isFinite(d)) { bar.style.transform = "scaleX(0)"; return; }
    bar.style.transform = `scaleX(${t / d})`;
    if (!playing) return;
    barAnim = bar.animate([{ transform: `scaleX(${t / d})` }, { transform: "scaleX(1)" }],
      { duration: Math.max(0, (d - t) * 1000), easing: "linear", fill: "forwards" });
  }

  // ---------- mezclar ----------
  function mixTo(i, secs) {
    if (!wire()) return;
    const out = decks[cur], inn = decks[1 - cur];
    const outWasPlaying = playing && !out.el.paused;
    index = (i + TRACKS.length) % TRACKS.length;
    load(inn, index);
    inn.ch.gain.gain.cancelScheduledValues(0);
    inn.ch.gain.gain.value = 0;
    inn.ch.hp.frequency.cancelScheduledValues(0);
    inn.ch.hp.frequency.value = outWasPlaying ? BASS_CUT : 10;
    const p = inn.el.play();
    if (p) p.catch(blocked);
    ramp(inn.ch.gain.gain, lvl(), secs);
    if (outWasPlaying) {
      ramp(inn.ch.hp.frequency, 10, secs * .8, true);   // la que entra recupera sus bajos
      ramp(out.ch.hp.frequency, BASS_CUT, secs * .5, true);   // la que sale los pierde
      ramp(out.ch.gain.gain, 0, secs);
      const leaving = out.el;
      setTimeout(() => { if (decks[cur].el !== leaving) leaving.pause(); }, secs * 1000 + 150);
    } else {
      out.el.pause();
    }
    cur = 1 - cur;
    updateUI();
    setPlaying(true);
  }
  function blocked() {                                  // el navegador no dejó que empezara solo
    setPlaying(false);
    clearTimeout(hintTimer);
    hint.hidden = false;
  }

  decks.forEach((d, k) => {
    // cuando la canción va terminando, entra la siguiente
    d.el.addEventListener("timeupdate", () => {
      if (k !== cur || d.mixing || !playing) return;
      const left = d.el.duration - d.el.currentTime;
      if (isFinite(left) && left <= XF) { d.mixing = true; mixTo(index + 1, Math.max(1.5, left - .2)); }
    });
    d.el.addEventListener("ended", () => { if (k === cur && !d.mixing) { d.mixing = true; mixTo(index + 1, 1); } });
    d.el.addEventListener("playing", () => { if (k === cur) syncBar(); });
    d.el.addEventListener("loadedmetadata", () => { if (k === cur) syncBar(); });
    d.el.addEventListener("error", () => { if (k === cur && !failed) { failed = true; box.classList.remove("show"); } });
  });

  function pause() {
    if (!playing || !wire()) return;
    const d = decks[cur];
    setPlaying(false);
    ramp(d.ch.gain.gain, 0, .45);
    decks.forEach(x => setTimeout(() => { if (!playing) x.el.pause(); }, 480));
  }
  function resume() {
    if (playing || !wire()) return;
    const d = decks[cur];
    if (d.track < 0) { mixTo(index, 3); return; }
    const p = d.el.play();
    if (p) p.catch(blocked);
    d.ch.hp.frequency.value = 10;
    ramp(d.ch.gain.gain, lvl(), 1.2);
    setPlaying(true);
  }
  const toggle = () => (playing ? pause() : resume());

  // ---------- empieza una sola vez; después sigue sonando aunque cambies de sección ----------
  function start() {
    if (started || failed || !wire()) return;
    started = true;
    box.classList.add("show");
    requestAnimationFrame(place);
    mixTo(0, reduce ? .5 : 3);                           // fade in de la primera canción
    hintTimer = setTimeout(() => { if (!playing) hint.hidden = false; }, 2500);
  }

  // ---------- el disco gira mientras suena; al pausar frena poco a poco (y arranca igual) ----------
  const spinAnim = reduce ? null : vinyl.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 2400, iterations: Infinity });
  if (spinAnim) spinAnim.playbackRate = 0.0001;
  let spinRate = 0, spinRaf = 0;
  function spin(on) {
    if (!spinAnim) return;
    cancelAnimationFrame(spinRaf);
    const from = spinRate, to = on ? 1 : 0, t0 = performance.now(), len = on ? 700 : 1400;
    const step = now => {
      const k = Math.min(1, (now - t0) / len);
      spinRate = from + (to - from) * (1 - (1 - k) ** 3);          // arranca y frena con suavidad
      spinAnim.playbackRate = Math.max(0.0001, spinRate);
      if (k < 1) spinRaf = requestAnimationFrame(step);
    };
    spinRaf = requestAnimationFrame(step);
  }

  // ---------- volumen de la música ----------
  volInput.addEventListener("input", () => {
    musicVol = volInput.value / 100;
    localStorage.setItem("wrt-music-vol", musicVol);
    if (!wire()) return;
    const d = decks[cur];
    if (playing && !d.mixing) ramp(d.ch.gain.gain, lvl(), .15);
  });

  // ---------- arrastrar el reproductor a donde quieras; tocar el disco muestra más controles ----------
  let px = 0, py = 0;
  try { const p = JSON.parse(localStorage.getItem("wrt-player-pos") || "null"); if (p) { px = p.x; py = p.y; } } catch {}
  const place = () => {
    const r = box.getBoundingClientRect();
    const baseL = r.left - px, baseT = r.top - py;                     // dónde estaría sin moverlo
    px = Math.min(innerWidth - 8 - r.width - baseL, Math.max(8 - baseL, px));
    py = Math.min(innerHeight - 8 - r.height - baseT, Math.max(8 - baseT, py));
    box.style.setProperty("--px", px + "px");
    box.style.setProperty("--py", py + "px");
  };
  box.style.setProperty("--px", px + "px");
  box.style.setProperty("--py", py + "px");
  let drag = null;
  disc.addEventListener("pointerdown", e => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px, py, moved: false };
    try { disc.setPointerCapture(e.pointerId); } catch {}
  });
  disc.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;                // un toque, no un arrastre
    drag.moved = true;
    box.classList.add("dragging");
    px = drag.px + dx; py = drag.py + dy;
    box.style.setProperty("--px", px + "px");
    box.style.setProperty("--py", py + "px");
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    box.classList.remove("dragging");
    if (moved) { place(); localStorage.setItem("wrt-player-pos", JSON.stringify({ x: px, y: py })); return; }
    const open = !box.classList.contains("open");                      // toque: abre / cierra los controles
    box.classList.toggle("open", open);
    disc.setAttribute("aria-expanded", String(open));
    if (open) fit(); else inner.style.marginLeft = "";
  };
  disc.addEventListener("pointerup", endDrag);
  disc.addEventListener("pointercancel", endDrag);
  disc.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const o = !box.classList.contains("open"); box.classList.toggle("open", o); disc.setAttribute("aria-expanded", String(o)); requestAnimationFrame(place); } });
  addEventListener("resize", () => box.classList.contains("show") && place());
  // si el disco está pegado a la orilla derecha, la información se abre hacia la izquierda (que no se salga)
  const inner = box.querySelector(".pl-box");
  const fit = () => {
    const r = disc.getBoundingClientRect();
    const over = r.left - 5 + 250 - (innerWidth - 8);
    inner.style.marginLeft = over > 0 ? -over + "px" : "";
  };
  box.addEventListener("pointerenter", fit);
  box.addEventListener("focusin", fit);
  box.addEventListener("pointerleave", () => { if (!box.classList.contains("open")) inner.style.marginLeft = ""; });

  btnPrev.addEventListener("click", () => { if (started) mixTo(index - 1, XF_MANUAL); });
  btnNext.addEventListener("click", () => { if (started) mixTo(index + 1, XF_MANUAL); });
  btnPlay.addEventListener("click", () => { if (!started) start(); else toggle(); });

  // ¿ya llegó el lector a la pausa en negro (o más adelante)?
  const headlines = document.getElementById("headlines");
  const feed = document.getElementById("feed");
  const partOne = document.getElementById("story");
  let ticking = false, siteStarted = false;
  function update() {
    ticking = false;
    if (!siteStarted || started) return;
    const atBlackout = headlines.classList.contains("blackout") && partOne.getBoundingClientRect().top < 0;
    const inFeed = feed.getBoundingClientRect().top < innerHeight * .5;
    if (atBlackout || inFeed) start();
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("site:enter", () => {
    siteStarted = true;
    decks[0].el.src = TRACKS[0].src;                     // la primera canción se va descargando desde ya
    onScroll();
  });
  new MutationObserver(onScroll).observe(headlines, { attributes: true, attributeFilter: ["class"] });

  return {
    toggle: () => (started ? toggle() : start()),
    active: () => started && !failed,                    // ya empezó: la música original del sitio se calla
    playing: () => playing,
    tracks: TRACKS,
    state: () => ({ index, cur, playing, t: decks[cur].el.currentTime, d: decks[cur].el.duration }),   // para revisar (consola)
    seek: sec => { decks[cur].el.currentTime = sec; syncBar(); },                                       // para probar la mezcla
  };
})();
