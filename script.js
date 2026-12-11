(() => {
  'use strict';

  /* ========= НАЛАШТУВАННЯ ========= */
  const CONFIG = {
    candles: 27,         // кількість свічок (самі розкладаються в 1–3 ряди, до ~30)
    musicStart: 54,      // з якої секунди починати пісню (і куди повертатись після кінця)
    musicVolume: 0.75,   // гучність 0..1 (на iPhone ігнорується, грає на системній гучності)
    blowSensitivity: 1,  // >1 = легше задувати, <1 = важче
  };

  const $ = (s) => document.querySelector(s);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const screens = {
    intro: $('#intro'),
    cake: $('#cake'),
    final: $('#final'),
  };

  const music = $('#music');
  const soundBtn = $('#soundToggle');
  const startBtn = $('#startBtn');
  const micBtn = $('#micBtn');
  const nextBtn = $('#nextBtn');
  const replayBtn = $('#replayBtn');
  const cakeEl = $('#cakeEl');
  const candlesEl = $('#candles');
  const cakeTitle = $('#cakeTitle');
  const cakeHint = $('#cakeHint');

  const TEXT = {
    title: 'Загадай бажання',
    hint: 'і задуй свічки: проведи пальчиком<br>по вогниках або подмухай на свічечки',
    hintMic: 'подмухай на екран, як на справжні свічечки 🌬️',
    hintNoMic: 'нічого страшного, просто проведи<br>пальчиком по вогниках 🙂',
    doneTitle: 'Нехай все збудеться ☺️',
    doneHint: '',
  };

  /* ========= Утиліти ========= */
  const vibrate = (pattern) => {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_) {}
  };

  function show(name) {
    Object.entries(screens).forEach(([key, el]) => {
      const active = key === name;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-hidden', String(!active));
    });
  }

  /* ========= Музика ========= */
  let musicAvailable = true;
  let musicWanted = false;

  music.addEventListener('error', () => {
    musicAvailable = false;
    soundBtn.hidden = true;
  });

  // Після кінця пісні повертаємось до musicStart, а не до початку
  music.addEventListener('ended', () => {
    try { music.currentTime = CONFIG.musicStart; } catch (_) {}
    music.play().catch(() => {});
  });

  function fadeVolume(target, ms) {
    const from = music.volume;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      try { music.volume = from + (target - from) * k; } catch (_) {}
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function startMusic() {
    if (!musicAvailable) return;
    musicWanted = true;

    if (CONFIG.musicStart > 0) {
      const seek = () => { try { music.currentTime = CONFIG.musicStart; } catch (_) {} };
      if (music.readyState >= 1) seek();
      else music.addEventListener('loadedmetadata', seek, { once: true });
    }

    try { music.volume = 0; } catch (_) {}
    const p = music.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        soundBtn.hidden = false;
        fadeVolume(CONFIG.musicVolume, 1800);
      }).catch(() => { /* файл відсутній або браузер заблокував */ });
    }
  }

  function resumeMusic() {
    if (musicWanted && musicAvailable && music.paused) {
      music.play().catch(() => {});
    }
  }

  soundBtn.addEventListener('click', () => {
    music.muted = !music.muted;
    soundBtn.classList.toggle('is-muted', music.muted);
    soundBtn.setAttribute('aria-label', music.muted ? 'Увімкнути музику' : 'Вимкнути музику');
    if (!music.muted) resumeMusic();
  });

  // Пауза, коли вкладка у фоні
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) music.pause();
    else resumeMusic();
  });

  /* ========= Торт і свічки ========= */
  let lit = 0;
  let cakeDone = false;

  /* Розкладка свічок на еліптичній верхівці торта: 1–3 ряди з перспективою */
  function layoutCandles(n) {
    const rows = n <= 9 ? 1 : n <= 18 ? 2 : 3;
    const ys = rows === 1 ? [0] : rows === 2 ? [-0.55, 0.55] : [-0.78, 0, 0.78]; // -1 = задній край, 1 = передній
    const capRy = 1.9;           // має збігатися з --ry верхнього ярусу
    const a = 7.4;               // корисна піввісь по горизонталі (em)
    const b = capRy * 0.62;      // корисна піввісь по вертикалі (em)
    const widths = ys.map((y) => Math.sqrt(1 - (y * 0.62) ** 2));
    const total = widths.reduce((s, w) => s + w, 0);

    // розподіл свічок по рядах пропорційно ширині ряду
    const counts = widths.map((w) => Math.round((n * w) / total));
    const mid = Math.floor(rows / 2);
    counts[mid] += n - counts.reduce((s, c) => s + c, 0);

    const out = [];
    ys.forEach((y, r) => {
      const k = counts[r];
      const half = Math.min(a * widths[r], k * 0.95);
      for (let i = 0; i < k; i++) {
        out.push({
          x: -half + (2 * half * (i + 0.5)) / k,
          y: -y * b,
          z: 10 + r,
          s: rows === 1 ? 1 : 0.9 + (0.1 * r) / (rows - 1),
        });
      }
    });
    return out;
  }

  function buildCandles() {
    candlesEl.innerHTML = '';
    candlesEl.classList.toggle('is-many', CONFIG.candles > 9);

    layoutCandles(CONFIG.candles).forEach((p, i) => {
      const candle = document.createElement('span');
      candle.className = 'candle';
      candle.style.setProperty('--x', p.x.toFixed(3));
      candle.style.setProperty('--y', p.y.toFixed(3));
      candle.style.setProperty('--z', p.z);
      candle.style.setProperty('--s', p.s.toFixed(3));
      candle.innerHTML = '<span class="flame"></span>';

      const flame = candle.firstElementChild;
      flame.style.animationDelay = `${(-Math.random() * 1.6).toFixed(2)}s`;
      flame.style.animationDuration = `${(1.3 + Math.random() * 0.6).toFixed(2)}s`;
      candlesEl.appendChild(candle);
    });

    lit = CONFIG.candles;
    updateGlow();
  }

  /* Тап або свайп по вогниках гасить ті, що поруч */
  const stage = $('.cake-stage');
  let lastPt = null;

  function hitAt(x, y, isTap) {
    if (cakeDone) return;
    const R = 20;
    let nearest = null;
    let nearestD = Infinity;
    let hit = false;

    candlesEl.querySelectorAll('.candle:not(.is-out)').forEach((candle) => {
      const r = candle.firstElementChild.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.7;
      // еліпс, витягнутий по вертикалі: можна влучити і трохи нижче вогника
      const d = Math.hypot(cx - x, (cy - y) / 1.7);
      if (d < R) { extinguish(candle); hit = true; }
      else if (d < nearestD) { nearestD = d; nearest = candle; }
    });

    if (!hit && isTap && nearest && nearestD < 50) extinguish(nearest);
  }

  stage.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    lastPt = { x: e.clientX, y: e.clientY };
    hitAt(e.clientX, e.clientY, true);
  });

  stage.addEventListener('pointermove', (e) => {
    if (!lastPt || (e.pointerType === 'mouse' && !e.buttons)) return;
    // інтерполяція, щоб швидкий свайп не «перестрибував» свічки
    const dx = e.clientX - lastPt.x;
    const dy = e.clientY - lastPt.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
    for (let i = 1; i <= steps; i++) {
      hitAt(lastPt.x + (dx * i) / steps, lastPt.y + (dy * i) / steps, false);
    }
    lastPt = { x: e.clientX, y: e.clientY };
  });

  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
    stage.addEventListener(ev, () => { lastPt = null; })
  );

  function updateGlow() {
    cakeEl.style.setProperty('--lit', String(lit / CONFIG.candles));
  }

  function puffSmoke(candle) {
    const puffs = CONFIG.candles > 12 ? 2 : 3;
    for (let i = 0; i < puffs; i++) {
      const s = document.createElement('span');
      s.className = 'smoke';
      s.style.animationDelay = `${i * 0.18}s`;
      candle.appendChild(s);
      setTimeout(() => s.remove(), 2400);
    }
  }

  function extinguish(candle) {
    if (cakeDone || candle.classList.contains('is-out')) return;
    candle.classList.add('is-out');
    puffSmoke(candle);
    vibrate(25);
    lit -= 1;
    updateGlow();
    if (lit <= 0) allOut();
  }

  function blowOne() {
    const perTick = CONFIG.candles > 12 ? 2 : 1;
    for (let i = 0; i < perTick; i++) {
      const litCandles = candlesEl.querySelectorAll('.candle:not(.is-out)');
      if (!litCandles.length) return;
      extinguish(litCandles[Math.floor(Math.random() * litCandles.length)]);
    }
  }

  function allOut() {
    cakeDone = true;
    stopMic();
    micBtn.classList.add('is-hidden');

    setTimeout(() => {
      cakeTitle.textContent = TEXT.doneTitle;
      cakeHint.innerHTML = TEXT.doneHint;
      celebrate();
      vibrate([40, 70, 40]);
      setTimeout(() => nextBtn.classList.remove('is-hidden'), 900);
    }, 650);
  }

  function resetCake() {
    cakeDone = false;
    cakeTitle.textContent = TEXT.title;
    cakeHint.innerHTML = TEXT.hint;
    nextBtn.classList.add('is-hidden');
    resetMicButton();
    buildCandles();
  }

  /* ========= Мікрофон: задути по-справжньому ========= */
  let mic = null;
  const micSupported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
    (window.AudioContext || window.webkitAudioContext);

  function resetMicButton() {
    micBtn.disabled = false;
    micBtn.textContent = '🎤 Задути по-справжньому';
    micBtn.classList.remove('is-listening');
    micBtn.style.removeProperty('--lvl');
    micBtn.classList.toggle('is-hidden', !micSupported);
  }

  function micUnavailable() {
    stopMic();
    micBtn.classList.add('is-hidden');
    if (!cakeDone) cakeHint.innerHTML = TEXT.hintNoMic;
  }

  async function startMic() {
    if (!micSupported || mic || cakeDone) return;

    // На iOS Safari одночасне програвання <audio> і getUserMedia часто глушить мікрофон:
    // ставимо музику на коротку паузу під час задування і одразу відновлюємо після
    if (!music.paused) music.pause();

    // AudioContext створюємо та розблоковуємо синхронно в обробнику тапу (вимога iOS)
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    ctx.resume().catch(() => {});

    micBtn.disabled = true;
    micBtn.textContent = 'Слухаю… 🎤';

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (_) {
      ctx.close().catch(() => {});
      resumeMusic();
      micUnavailable();
      return;
    }

    if (cakeDone) { // встигла задути пальцем, поки думав браузер
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
      resumeMusic();
      return;
    }

    // Діалог дозволу мікрофона на iOS може перевести AudioContext у suspended/interrupted
    try { await ctx.resume(); } catch (_) {}

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.25;
    // Нульовий GainNode гарантує, що Safari на iPhone стабільно прокачує аудіо через analyser
    const sink = ctx.createGain();
    sink.gain.value = 0;
    source.connect(analyser);
    analyser.connect(sink);
    sink.connect(ctx.destination);

    const hasFloat = typeof analyser.getFloatTimeDomainData === 'function';
    const floatBuf = hasFloat ? new Float32Array(analyser.fftSize) : null;
    const byteBuf = hasFloat ? null : new Uint8Array(analyser.fftSize);
    const freqBuf = new Uint8Array(analyser.frequencyBinCount);
    mic = { stream, ctx, raf: 0 };

    cakeHint.innerHTML = TEXT.hintMic;
    micBtn.textContent = 'Дмухай! 🌬️';
    micBtn.classList.add('is-listening');

    const t0 = performance.now();
    let last = t0;
    let baseRms = 0;
    let basePeak = 0;
    let baseLow = 0;
    let baseCount = 0;
    let calibrated = false;
    let blowMs = 0;
    let smoothLvl = 0;

    const loop = (now) => {
      if (!mic) return;
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
        ctx.resume().catch(() => {});
      }

      let sum = 0;
      let peak = 0;
      if (hasFloat) {
        analyser.getFloatTimeDomainData(floatBuf);
        for (let i = 0; i < floatBuf.length; i++) {
          const v = floatBuf[i];
          const a = Math.abs(v);
          sum += v * v;
          if (a > peak) peak = a;
        }
      } else {
        analyser.getByteTimeDomainData(byteBuf);
        for (let i = 0; i < byteBuf.length; i++) {
          const v = (byteBuf[i] - 128) / 128;
          const a = Math.abs(v);
          sum += v * v;
          if (a > peak) peak = a;
        }
      }
      const rms = Math.sqrt(sum / analyser.fftSize);

      analyser.getByteFrequencyData(freqBuf);
      // Низькі частоти (~90–750 Гц): тут потік повітря в мікрофон iPhone дає помітний сплеск
      let lowSum = 0;
      for (let i = 1; i <= 8; i++) lowSum += freqBuf[i];
      const low = lowSum / 8;

      const dt = Math.min(64, now - last);
      last = now;
      const elapsed = now - t0;

      if (elapsed < 300) {
        // пропускаємо клацання після натискання кнопки і перемикання аудіо iOS
        micBtn.style.setProperty('--lvl', '0%');
      } else if (elapsed < 750) {
        baseRms += rms;
        basePeak += peak;
        baseLow += low;
        baseCount++;
        micBtn.style.setProperty('--lvl', '0%');
      } else {
        if (!calibrated) {
          calibrated = true;
          if (baseCount) {
            baseRms /= baseCount;
            basePeak /= baseCount;
            baseLow /= baseCount;
          }
        }

        const s = CONFIG.blowSensitivity;
        const rmsThresh = Math.max(0.030, baseRms * 2.1 + 0.016) / s;
        const peakThresh = Math.max(0.11, basePeak * 2.2 + 0.055) / s;
        const lowThresh = Math.max(46, baseLow + 26) / s;

        // Індикатор показує наближення саме до порогу задування (0..100%)
        const ratio = Math.max(
          (rms - baseRms) / Math.max(0.01, rmsThresh - baseRms),
          (low - baseLow) / Math.max(10, lowThresh - baseLow)
        );
        const targetLvl = Math.max(0, Math.min(100, ratio * 100));
        smoothLvl = smoothLvl * 0.6 + targetLvl * 0.4;
        micBtn.style.setProperty('--lvl', `${smoothLvl.toFixed(1)}%`);

        const isBlowing =
          rms > rmsThresh ||
          (peak > peakThresh && low > lowThresh);

        if (isBlowing) {
          const boost = rms > rmsThresh * 1.5 ? 1.5 : 1.05;
          blowMs += dt * boost;
          if (blowMs > 65) { blowMs = 0; blowOne(); }
        } else {
          blowMs = Math.max(0, blowMs - dt * 0.55);
          baseRms = baseRms * 0.96 + rms * 0.04;
          basePeak = basePeak * 0.96 + peak * 0.04;
          baseLow = baseLow * 0.96 + low * 0.04;
        }
      }
      mic.raf = requestAnimationFrame(loop);
    };
    mic.raf = requestAnimationFrame(loop);
  }

  function stopMic() {
    if (!mic) return;
    cancelAnimationFrame(mic.raf);
    mic.stream.getTracks().forEach((t) => t.stop());
    mic.ctx.close().catch(() => {});
    mic = null;
    micBtn.classList.remove('is-listening');
    micBtn.style.removeProperty('--lvl');
    resumeMusic();
    setTimeout(resumeMusic, 350);
  }

  micBtn.addEventListener('click', startMic);

  /* ========= Конфеті ========= */
  const confetti = (() => {
    const cv = $('#confetti');
    const ctx = cv.getContext('2d');
    const colors = ['#d8b878', '#f1dcae', '#e7c98f', '#d898a2', '#fffaf0', '#c29d5c'];
    let W = 0, H = 0, parts = [], raf = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function burst(x, y, count, angle, spread) {
      const power = Math.max(0.8, Math.min(1.3, H / 760));
      for (let i = 0; i < count; i++) {
        const a = angle + (Math.random() - 0.5) * spread;
        const speed = (8 + Math.random() * 10) * power;
        parts.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          w: 4 + Math.random() * 4,
          h: 7 + Math.random() * 7,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.3,
          tilt: Math.random() * Math.PI * 2,
          vt: 0.05 + Math.random() * 0.1,
          color: colors[(Math.random() * colors.length) | 0],
          round: Math.random() < 0.3,
        });
      }
      if (!raf) raf = requestAnimationFrame(tick);
    }

    function tick() {
      ctx.clearRect(0, 0, W, H);
      parts = parts.filter((p) => p.y < H + 30);

      for (const p of parts) {
        p.vx *= 0.982;
        p.vy = p.vy * 0.982 + 0.24;
        p.x += p.vx + Math.sin(p.tilt) * 0.4;
        p.y += p.vy;
        p.rot += p.vr;
        p.tilt += p.vt;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt));
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }

      if (parts.length) raf = requestAnimationFrame(tick);
      else { raf = 0; ctx.clearRect(0, 0, W, H); }
    }

    return { resize, burst };
  })();

  function celebrate() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const n = reducedMotion ? 40 : 90;
    confetti.burst(0, H * 0.95, n, -Math.PI / 3, 0.7);
    confetti.burst(W, H * 0.95, n, -Math.PI * 2 / 3, 0.7);
    setTimeout(() => confetti.burst(W / 2, H * 0.55, n * 0.6, -Math.PI / 2, 1.4), 280);
  }

  /* ========= Фонові золоті іскорки ========= */
  const sparkles = (() => {
    const cv = $('#sparkles');
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dots = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.round(Math.min(55, (W * H) / 11000));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.5 + Math.random() * 1.5,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -(0.04 + Math.random() * 0.18),
        a: Math.random() * Math.PI * 2,
        va: 0.008 + Math.random() * 0.02,
      }));
      if (reducedMotion) draw(false);
    }

    function draw(move) {
      ctx.clearRect(0, 0, W, H);
      for (const d of dots) {
        if (move) {
          d.x += d.vx;
          d.y += d.vy;
          d.a += d.va;
          if (d.y < -5) { d.y = H + 5; d.x = Math.random() * W; }
          if (d.x < -5) d.x = W + 5;
          if (d.x > W + 5) d.x = -5;
        }
        const alpha = 0.12 + 0.5 * (0.5 + 0.5 * Math.sin(d.a));
        ctx.beginPath();
        ctx.fillStyle = `rgba(236, 210, 155, ${alpha.toFixed(3)})`;
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop() {
      draw(true);
      requestAnimationFrame(loop);
    }

    return {
      resize,
      start() { if (!reducedMotion) requestAnimationFrame(loop); },
    };
  })();

  /* ========= Навігація ========= */
  startBtn.addEventListener('click', () => {
    startMusic();
    vibrate(15);
    show('cake');
  });

  nextBtn.addEventListener('click', () => {
    resumeMusic();
    vibrate(15);
    show('final');
  });

  replayBtn.addEventListener('click', () => {
    resetCake();
    show('cake');
  });

  /* ========= Старт ========= */
  function onResize() {
    confetti.resize();
    sparkles.resize();
  }
  window.addEventListener('resize', onResize);
  onResize();
  sparkles.start();
  resetCake();
})();
