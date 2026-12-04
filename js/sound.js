// Sonido del sitio (Web Audio).
// Usa grabaciones de ElevenLabs (carpeta audio/) y, si no cargan, sonidos generados por código.
//
// Efectos sueltos:
// - whoosh:  papel crujiendo y aire mientras cae
// - thud:    golpe del papel contra la pila + la mesa + papel acomodándose
// - notify:  "ding" suave de publicación nueva
// - tick:    toque suave · swipe: deslizar el carrusel · refresh: el feed se recarga
// - message: llega un mensaje · storyNotify: te etiquetaron en una historia · storyOpen: se abre la historia
//
// Música original por publicación (Sound.music(nombre)): "sunny" (carrusel) y "olivia" (su historia).
//
// Ambientes por escena (Sound.scene(nombre)): solo suena UNO a la vez; al cambiar de escena
// el anterior se desvanece y el nuevo entra (crossfade), y lo que ya no suena se apaga y se libera.
// - room:      cuarto en silencio (periódicos)
// - waves:     olas de la playa (letras que se lleva el viento, primera parte, pausa)
// - gathering: gente platicando y platos, de noche (la cena: "hear us out")
// - app:       casi silencio, un fondo digital muy suave (dentro de la red social)
// - campus:    pájaros, gente platicando a lo lejos y bicicletas (la publicación nueva, vida en UCSB)
// - city:      ciudad a lo lejos (cuando se habla de Long Island / Nueva York)
const Sound = (() => {
  let ctx = null, master = null, dry = null, wet = null, ambBus = null, muted = false;
  let volume = 0.85;

  // grabaciones reales (Sound effects: elevenlabs.io)
  const FILES = { flutter: "audio/paper-flutter.mp3", thud: "audio/desk-thud.mp3" };
  const samples = {};
  function loadSamples() {
    return Promise.all(Object.entries(FILES).map(async ([name, url]) => {
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        // forma con callbacks: también funciona en Safari viejito
        samples[name] = await new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail));
      } catch (e) { /* sin archivo (p. ej. abierto como file://): se usa el sonido generado */ }
    }));
  }
  function playSample(name, { t = ctx.currentTime, offset = 0, dur, gain = 1, rate = 1, to = dry, fadeAt, pan = 0 } = {}) {
    const src = ctx.createBufferSource();
    src.buffer = samples[name];
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    if (fadeAt) { g.gain.setValueAtTime(gain, t + fadeAt); g.gain.exponentialRampToValueAtTime(.0001, t + fadeAt + .12); }
    src.connect(g).connect(panner(pan)).connect(to);
    src.start(t, offset, dur);
    return src;
  }

  const cache = {};
  function noise(seconds, color = "white") {
    const key = seconds + color;
    if (cache[key]) return cache[key];           // se calcula una sola vez
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (color === "pink") {                    // más natural que el blanco
        b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527;
        d[i] = (b0 + b1 + b2 + w * .1848) * .2;
      } else if (color === "brown") {            // grave, como un zumbido
        last = (last + .02 * w) / 1.02; d[i] = last * 3.5;
      } else d[i] = w;
    }
    return (cache[key] = buf);
  }

  // eco de cuarto: respuesta de impulso hecha con ruido que se apaga
  function roomImpulse(seconds = 0.9) {
    const len = Math.ceil(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return buf;
  }

  // un sonido corto de ruido filtrado (la pieza básica de casi todo)
  function burst({ t, dur, buf = "white", type = "bandpass", freq = 2000, q = 1, gain = .3, attack = .002, to = dry, pan = 0 }) {
    const src = ctx.createBufferSource();
    src.buffer = noise(Math.max(dur, .05), buf);
    src.playbackRate.value = rnd(.9, 1.1);
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(panner(pan)).connect(to);
    src.start(t, rnd(0, .02)); src.stop(t + dur + .05);
  }
  // un tono corto (campanitas, pájaros, notificaciones)
  function tone({ t, freq, to, gain = .1, dur = .3, type = "sine", glideTo, attack = .005, pan = 0 }) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur * .8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(panner(pan)).connect(to);
    o.start(t); o.stop(t + dur + .05);
  }
  const rnd = (a, b) => Math.random() * (b - a) + a;
  // izquierda/derecha; en navegadores sin StereoPanner el sonido simplemente sale al centro
  function panner(value) {
    if (!ctx.createStereoPanner) return ctx.createGain();
    const p = ctx.createStereoPanner(); p.pan.value = value; return p;
  }
  // un ruido continuo y filtrado (base de los ambientes)
  function bed(bus, { color = "pink", type = "lowpass", freq = 500, q = .7, gain = .1 }) {
    const src = ctx.createBufferSource(); src.buffer = noise(4, color); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(bus);
    src.start(0, rnd(0, 3));
    return { src, g, f };
  }
  // repite algo cada cierto tiempo al azar (pájaros, platos, bicicletas...) mientras la escena viva
  function every(scene, minS, maxS, fn) {
    const loop = () => {
      if (scene.dead) return;
      fn(ctx.currentTime + .05);
      scene.timers.push(setTimeout(loop, rnd(minS, maxS) * 1000));
    };
    scene.timers.push(setTimeout(loop, rnd(minS * .3, maxS * .6) * 1000));
  }

  // ---------- ambientes ----------
  // Voces a lo lejos: varias "bandas" de ruido con la forma de la voz humana que suben y bajan
  // al azar; juntas suenan como gente platicando (sin que se entienda nada).
  function babble(scene, bus, { voices = 5, gain = .12, lowpass = 2000 }) {
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = lowpass;
    lp.connect(bus);
    for (let v = 0; v < voices; v++) {
      const b = bed(lp, { type: "bandpass", freq: rnd(380, 1300), q: rnd(3, 6), gain: 0 });
      const p = panner(rnd(-.7, .7)); b.g.disconnect(); b.g.connect(p).connect(lp);
      // cada "voz" sube y baja como sílabas y frases
      const talk = () => {
        if (scene.dead) return;
        const t = ctx.currentTime;
        const speaking = Math.random() < .7;
        b.g.gain.setTargetAtTime(speaking ? rnd(.4, 1) * gain : .02 * gain, t, rnd(.05, .15));
        b.f.frequency.setTargetAtTime(rnd(380, 1300), t, .2);
        scene.timers.push(setTimeout(talk, rnd(120, 420)));
      };
      talk();
    }
  }

  const SCENES = {
    room(bus) {
      bed(bus, { freq: 500, gain: .06 });
    },

    // olas: el agua sube (el sonido crece y se vuelve más brillante), revienta y se retira
    // dejando la espuma; debajo, un murmullo constante del mar
    waves(bus, scene) {
      bed(bus, { freq: 520, gain: .22 });
      let next = ctx.currentTime + .3;
      const schedule = () => {
        if (scene.dead) return;
        while (next < ctx.currentTime + 6) {
          const t = next, len = rnd(5.5, 7.5), peak = rnd(2, 2.8), vol = rnd(.35, .6);
          const src = ctx.createBufferSource(); src.buffer = noise(4, "pink"); src.loop = true;
          const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = .4;
          lp.frequency.setValueAtTime(220, t);
          lp.frequency.exponentialRampToValueAtTime(rnd(2000, 3200), t + peak);
          lp.frequency.exponentialRampToValueAtTime(420, t + len);
          const g = ctx.createGain();
          g.gain.setValueAtTime(.0001, t);
          g.gain.exponentialRampToValueAtTime(vol, t + peak);
          g.gain.exponentialRampToValueAtTime(.0001, t + len);
          src.connect(lp).connect(g).connect(panner(rnd(-.5, .5))).connect(bus);
          src.start(t, rnd(0, 3)); src.stop(t + len + .1);
          burst({ t: t + peak - .1, dur: rnd(2.2, 3), buf: "pink", type: "highpass", freq: 2600, q: .5, gain: vol * .35, attack: .25, to: bus, pan: rnd(-.4, .4) });
          next += rnd(4.5, 7);
        }
        scene.timers.push(setTimeout(schedule, 2000));
      };
      schedule();
    },

    // la cena de noche: gente platicando cerca (sin tintineos: sonaban como notificaciones)
    gathering(bus, scene) {
      bed(bus, { freq: 300, gain: .05 });                                   // noche, aire
      babble(scene, bus, { voices: 6, gain: .1, lowpass: 2400 });
      every(scene, 9, 18, t => {                                            // grillos lejanos
        for (let k = 0; k < 3; k++) tone({ t: t + k * .09, freq: 4300, to: bus, gain: .008, dur: .05 });
      });
    },

    // dentro de la app: casi silencio, un fondo digital muy suave
    app(bus) {
      bed(bus, { freq: 400, gain: .035 });
      [110, 164.8].forEach((f, i) => {                                     // nota grave suave que "respira"
        const o = ctx.createOscillator(); o.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = .012 - i * .004;
        const lfo = ctx.createOscillator(); lfo.frequency.value = .08 + i * .03;
        const lg = ctx.createGain(); lg.gain.value = .006;
        lfo.connect(lg).connect(g.gain);
        o.connect(g).connect(bus); o.start(); lfo.start();
      });
    },

    // ciudad a lo lejos (Nueva York): tráfico grave, autos que pasan y algún claxon muy distante
    city(bus, scene) {
      bed(bus, { color: "brown", freq: 240, gain: .16 });                   // rumor del tráfico
      bed(bus, { freq: 700, gain: .03 });
      every(scene, 3.5, 8, t => {                                            // auto que pasa
        const src = ctx.createBufferSource(); src.buffer = noise(4, "pink");
        const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = .8;
        f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(900, t + 1.4); f.frequency.exponentialRampToValueAtTime(260, t + 3);
        const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + 1.4); g.gain.exponentialRampToValueAtTime(.0001, t + 3);
        const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
        if (p.pan) { const d = Math.random() < .5 ? -1 : 1; p.pan.setValueAtTime(-.8 * d, t); p.pan.linearRampToValueAtTime(.8 * d, t + 3); }
        src.connect(f).connect(g).connect(p).connect(bus); src.start(t, rnd(0, 1)); src.stop(t + 3.1);
      });
      every(scene, 12, 24, t => {                                            // claxon lejano
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.connect(bus);
        [415, 494].forEach(f => tone({ t, freq: f, to: lp, gain: .012, dur: .45, type: "sawtooth", pan: rnd(-.7, .7) }));
      });
    },

    // el campus de día: pájaros, gente platicando a lo lejos, bicicletas que pasan (sin timbre: sonaba como notificación)
    campus(bus, scene) {
      bed(bus, { freq: 900, gain: .035 });                                  // aire abierto
      babble(scene, bus, { voices: 4, gain: .045, lowpass: 1200 });         // voces lejanas
      every(scene, 1.5, 4.5, t => {                                         // pájaros
        const n = Math.floor(rnd(2, 6)), base = rnd(2800, 4600), pan = rnd(-.8, .8);
        for (let k = 0; k < n; k++) {
          tone({ t: t + k * rnd(.08, .16), freq: base * rnd(.9, 1.15), glideTo: base * rnd(1.1, 1.5), to: bus, gain: .02, dur: rnd(.06, .12), pan });
        }
      });
      every(scene, 8, 16, t => {                                            // rueda de bici pasando (tic-tic-tic)
        const pan0 = rnd(-.9, -.3), n = 14;
        for (let k = 0; k < n; k++) {
          burst({ t: t + k * .07, dur: .012, type: "highpass", freq: 3500, gain: .02 * Math.sin(Math.PI * k / n) + .002, to: bus, pan: pan0 + (k / n) * 1.2 });
        }
      });
    },
  };

  // ---------- cambio de escena con crossfade ----------
  let current = null, currentScene = null;
  const LEVEL = { room: .9, waves: 1, gathering: .9, app: .8, campus: .9, city: .8 };
  function scene(name) {
    if (!ctx || name === current) return;
    const t = ctx.currentTime;
    if (currentScene) {                                                     // el anterior se desvanece y se apaga
      const old = currentScene;
      old.bus.gain.cancelScheduledValues(t);
      old.bus.gain.setValueAtTime(old.bus.gain.value, t);
      old.bus.gain.linearRampToValueAtTime(0, t + 2);
      setTimeout(() => {
        old.dead = true;
        old.timers.forEach(clearTimeout);
        old.bus.disconnect();                                               // se libera: no se acumulan sonidos
      }, 2300);
    }
    current = name;
    currentScene = null;
    if (!name || !SCENES[name]) return;
    const sc = { bus: ctx.createGain(), timers: [], dead: false };
    sc.bus.gain.setValueAtTime(0, t);
    sc.bus.gain.linearRampToValueAtTime(LEVEL[name] ?? 1, t + 2.5);        // el nuevo entra despacio
    sc.bus.connect(ambBus);
    SCENES[name](sc.bus, sc);
    currentScene = sc;
  }

  function start() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    const comp = ctx.createDynamicsCompressor();   // evita que los golpes truenen
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);

    dry = ctx.createGain(); dry.connect(master);
    ambBus = ctx.createGain(); ambBus.connect(master);       // todos los ambientes pasan por aquí (para bajarlos juntos)
    const verb = ctx.createConvolver(); verb.buffer = roomImpulse();
    wet = ctx.createGain(); wet.gain.value = .22;
    dry.connect(verb); verb.connect(wet).connect(master);

    loadSamples();
    noise(.6); noise(.3, "pink"); noise(.4, "brown"); noise(4, "pink");   // listos antes del primer sonido
    scene("room");
  }

  // ---------- efectos sueltos ----------
  // papel cayendo: aire + crujidos sueltos que se van haciendo más fuertes
  function whoosh() {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (samples.flutter) {
      // cada caída suena un poquito distinta (tono, volumen y lado)
      playSample("flutter", { t, gain: rnd(.45, .6), rate: rnd(.9, 1.1), fadeAt: .42, pan: rnd(-.25, .25) });
      return;
    }
    const air = ctx.createBufferSource(); air.buffer = noise(.6, "pink");
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = .7;
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.exponentialRampToValueAtTime(1600, t + .45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(.22, t + .38);
    g.gain.exponentialRampToValueAtTime(.0001, t + .5);
    air.connect(bp).connect(g).connect(dry);
    air.start(t); air.stop(t + .6);
    const grains = 9;                                                       // crujidos del papel aleteando
    for (let k = 0; k < grains; k++) {
      const at = t + .05 + (k / grains) * .38 + rnd(-.02, .02);
      burst({ t: at, dur: rnd(.008, .025), freq: rnd(2500, 6500), q: rnd(.8, 2), gain: .05 + .1 * (k / grains), pan: rnd(-.2, .2) });
    }
  }

  // aterrizaje: palmada del papel + golpe sordo de la mesa + papel acomodándose
  function thud() {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (samples.thud) {
      // la grabación está muy bajita y el golpe llega a los 0.9 s: se toca desde ahí y más fuerte
      playSample("thud", { t, offset: .84, dur: .5, gain: rnd(9, 11), rate: rnd(.95, 1.05) });
    } else {
      burst({ t, dur: .09, freq: 1200, q: .5, gain: .55, attack: .001 });                       // palmada
      burst({ t, dur: .03, type: "highpass", freq: 4000, gain: .25, attack: .0005 });            // chasquido
    }
    const osc = ctx.createOscillator(); osc.type = "sine";                                       // mesa
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + .18);
    const og = ctx.createGain();
    og.gain.setValueAtTime(.7, t);
    og.gain.exponentialRampToValueAtTime(.0001, t + .28);
    osc.connect(og).connect(dry);
    osc.start(t); osc.stop(t + .3);
    burst({ t, dur: .16, buf: "brown", type: "lowpass", freq: 300, gain: .5 });                 // cuerpo
    for (let k = 0; k < 4; k++) {                                                               // se acomoda
      burst({ t: t + .07 + k * rnd(.03, .06), dur: rnd(.01, .03), freq: rnd(3000, 6000), q: 1.5, gain: .06 / (k + 1) });
    }
  }

  // "ding" de publicación nueva: dos notas suaves que suben
  function notify() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone({ t, freq: 880, to: master, gain: .09, dur: .22 });
    tone({ t: t + .1, freq: 1318.5, to: master, gain: .08, dur: .35 });
  }
  // toque suave al cambiar de slide
  function tick() {
    if (!ctx) return;
    burst({ t: ctx.currentTime, dur: .03, freq: 2400, q: 2, gain: .05, to: master });
  }
  // deslizar en el carrusel: un "swish" corto y suave
  function swipe() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noise(.3, "pink");
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(4200, t + .18);
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.07, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
    src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + .3);
  }
  // el feed "recargando": un tirón suave hacia abajo y un clic
  function refresh() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone({ t, freq: 520, glideTo: 300, to: master, gain: .05, dur: .25 });
    burst({ t: t + .22, dur: .025, freq: 3000, q: 2, gain: .05, to: master });
  }
  // llega un mensaje (los slides de "escribiendo…")
  function message() {
    if (!ctx) return;
    tone({ t: ctx.currentTime, freq: 1046.5, to: master, gain: .05, dur: .18 });
  }
  // notificación de historia: tres notas cortas, distinta al "ding" de publicación
  function storyNotify() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [[1318.5, 0], [1568, .09], [2093, .18]].forEach(([f, d]) => tone({ t: t + d, freq: f, to: master, gain: .06, dur: .2 }));
  }
  // un avión que pasa (de Nueva York, a la derecha, hacia California, a la izquierda)
  function plane() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noise(4, "pink");
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = .9;
    f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(950, t + 1.1); f.frequency.exponentialRampToValueAtTime(320, t + 2.4);
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + 1); g.gain.exponentialRampToValueAtTime(.0001, t + 2.6);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) { p.pan.setValueAtTime(.8, t); p.pan.linearRampToValueAtTime(-.8, t + 2.4); }
    src.connect(f).connect(g).connect(p).connect(master); src.start(t, rnd(0, 1)); src.stop(t + 2.7);
  }
  // se abre la historia: un "fwip" suave hacia arriba
  function storyOpen() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone({ t, freq: 300, glideTo: 900, to: master, gain: .05, dur: .3 });
    burst({ t, dur: .35, buf: "pink", freq: 1200, q: .7, gain: .06, attack: .12, to: master });
  }

  // ---------- música original por publicación ----------
  // Como en Instagram cuando una publicación o historia tiene canción: cada una tiene su propia pieza,
  // hecha aquí mismo (sin derechos de autor de por medio). Suena en su propio canal, separada del
  // ambiente, con crossfade al cambiar y el mismo control general de volumen.
  // - sunny:  arpegios ligeros y luminosos (la publicación del carrusel)
  // - olivia: acordes cálidos y nostálgicos con un poco de "vinilo" (la historia de Olivia)
  const MUSIC = {
    sunny: { bpm: 92, chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]], style: "arp", level: .16 },
    olivia: { bpm: 68, chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], style: "pad", level: .2 },
  };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // una nota de "piano eléctrico": seno + armónico suave, ataque suave y cola larga
  function keyNote(bus, t, midi, len, gain) {
    const f = hz(midi);
    [[1, gain], [2, gain * .18], [3, gain * .05]].forEach(([mult, g0]) => {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f * mult;
      o.detune.value = rnd(-4, 4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(g0, t + .03);
      g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(bus); o.start(t); o.stop(t + len + .05);
    });
  }
  let musicName = null, musicCh = null, musicEnabled = true;
  function music(name) {
    if (!ctx) return;
    const want = musicEnabled ? name : null;
    if (want === musicName) return;
    const t = ctx.currentTime;
    if (musicCh) {                                                          // la anterior se desvanece
      const old = musicCh;
      old.bus.gain.cancelScheduledValues(t);
      old.bus.gain.setValueAtTime(old.bus.gain.value, t);
      old.bus.gain.linearRampToValueAtTime(0, t + 2.2);
      setTimeout(() => { old.dead = true; old.timers.forEach(clearTimeout); old.bus.disconnect(); }, 2500);
    }
    musicName = want; musicCh = null;
    if (!want) return;
    const m = MUSIC[want];
    const ch = { bus: ctx.createGain(), timers: [], dead: false };
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = m.style === "pad" ? 1600 : 2600;
    ch.bus.gain.setValueAtTime(0, t);
    ch.bus.gain.linearRampToValueAtTime(m.level, t + 3);
    ch.bus.connect(lp).connect(master); lp.connect(wet);                    // un poco de eco de cuarto
    if (m.style === "pad") bed(ch.bus, { type: "highpass", freq: 3000, gain: .015 });   // "vinilo" muy suave
    const beat = 60 / m.bpm;
    let bar = 0, next = t + .2;
    const schedule = () => {
      if (ch.dead) return;
      while (next < ctx.currentTime + 2) {
        const chord = m.chords[bar % m.chords.length];
        if (m.style === "arp") {                                            // 8 notas por compás, subiendo y bajando
          const seq = [0, 1, 2, 3, 2, 1, 2, 3];
          seq.forEach((n, k) => keyNote(ch.bus, next + k * beat / 2, chord[n] + 12, beat * 1.6, .16));
          keyNote(ch.bus, next, chord[0] - 12, beat * 4, .22);              // bajo
        } else {                                                            // acordes largos + una notita de melodía
          chord.forEach((n, k) => keyNote(ch.bus, next + k * .03, n, beat * 4.2, .12));
          keyNote(ch.bus, next, chord[0] - 12, beat * 4.5, .2);
          if (bar % 2 === 1) keyNote(ch.bus, next + beat * 2, chord[3] + 12, beat * 2.5, .07);
        }
        next += beat * 4; bar++;
      }
      ch.timers.push(setTimeout(schedule, 900));
    };
    schedule();
    musicCh = ch;
  }
  function setMusicEnabled(on) {
    if (musicEnabled === on) return;
    musicEnabled = on;
    if (!on) { pendingMusic = musicName; music(null); }
    else { music(pendingMusic); pendingMusic = null; }
  }
  let pendingMusic = null;
  // (si la música está apagada, se recuerda cuál tocaría para retomarla al prenderla)
  const musicRequest = name => { if (musicEnabled) music(name); else pendingMusic = name; };

  // mientras suena una canción del reproductor, el ambiente baja para no encimarse (y sube al terminar)
  function duck(on) {
    if (!ctx || !ambBus) return;
    ambBus.gain.setTargetAtTime(on ? .3 : 1, ctx.currentTime, .8);
  }

  // ---------- control general ----------
  function apply() {
    if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
  }
  function toggleMute() { muted = !muted; apply(); return muted; }
  function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (muted && volume > 0) muted = false; apply(); return muted; }

  // ---------- sonidos de aviso que no deben repetirse ----------
  // cue("clave", fn): toca el sonido solo en el momento de la animación; si alguien sube y baja con el scroll
  // por el mismo punto, no vuelve a sonar hasta que pase un rato (gap).
  const lastCue = {};
  function cue(key, fn, gap = 30000) {
    const now = performance.now();
    if (lastCue[key] && now - lastCue[key] < gap) return;
    lastCue[key] = now;
    fn();
  }

  // ---------- canciones (js/music.js) ----------
  // Cada "tornamesa" del reproductor entra por aquí: filtro (para mezclar los bajos) → volumen propio → volumen general.
  // Así el botón "Sound on" y la barra de volumen también controlan las canciones.
  function songChannel(el) {
    if (!ctx) return null;
    const src = ctx.createMediaElementSource(el);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 10; hp.Q.value = .7;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(hp).connect(g).connect(master);
    return { ctx, gain: g, hp };
  }

  return { start, whoosh, thud, notify, tick, swipe, refresh, message, storyNotify, storyOpen, plane, scene,
           music: musicRequest, setMusicEnabled, duck, toggleMute, setVolume, songChannel, cue };
})();
