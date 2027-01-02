/* Offline ambient backdrop, board VFX, and pentatonic Web Audio synth for Tetris Screensaver. */
(function () {
  'use strict';

  var THEME_ORDER = Object.freeze(['neon', 'amber', 'emerald', 'vapor']);

  var THEMES = Object.freeze({
    neon: freezeTheme({
      id: 'neon',
      name: 'Neon',
      bgTop: '#040714',
      bgMid: '#09102a',
      bgBottom: '#11163a',
      boardBg: 'rgba(6, 10, 26, 0.88)',
      gridLine: 'rgba(110, 148, 255, 0.10)',
      borderGlow: 'rgba(0, 240, 255, 0.45)',
      accent: '#00f0ff',
      accentSoft: 'rgba(0, 240, 255, 0.18)',
      textMain: '#eef6ff',
      textMuted: '#8ba4d0',
      pieceColors: {
        I: '#00f0ff',
        O: '#ffe600',
        T: '#c04dff',
        S: '#00ff88',
        Z: '#ff3366',
        J: '#3b82f6',
        L: '#ff8c24'
      },
      ambientOrbs: ['#00f0ff', '#a855f7', '#2563eb']
    }),
    amber: freezeTheme({
      id: 'amber',
      name: 'Amber',
      bgTop: '#0c0703',
      bgMid: '#180e06',
      bgBottom: '#241508',
      boardBg: 'rgba(18, 10, 4, 0.90)',
      gridLine: 'rgba(255, 176, 59, 0.10)',
      borderGlow: 'rgba(255, 179, 56, 0.46)',
      accent: '#ffb338',
      accentSoft: 'rgba(255, 179, 56, 0.18)',
      textMain: '#fff4e0',
      textMuted: '#c79a63',
      pieceColors: {
        I: '#ffd166',
        O: '#fff07c',
        T: '#ff8552',
        S: '#aacc00',
        Z: '#ff4d4d',
        J: '#f4a261',
        L: '#ff9f1c'
      },
      ambientOrbs: ['#ffb338', '#ff6b35', '#d97706']
    }),
    emerald: freezeTheme({
      id: 'emerald',
      name: 'Emerald',
      bgTop: '#030d09',
      bgMid: '#061a12',
      bgBottom: '#0a261b',
      boardBg: 'rgba(4, 16, 11, 0.90)',
      gridLine: 'rgba(52, 211, 153, 0.10)',
      borderGlow: 'rgba(16, 185, 129, 0.45)',
      accent: '#10b981',
      accentSoft: 'rgba(16, 185, 129, 0.18)',
      textMain: '#ecfdf5',
      textMuted: '#7fc2a7',
      pieceColors: {
        I: '#2dd4bf',
        O: '#bef264',
        T: '#a78bfa',
        S: '#34d399',
        Z: '#fb7185',
        J: '#38bdf8',
        L: '#fbbf24'
      },
      ambientOrbs: ['#10b981', '#2dd4bf', '#059669']
    }),
    vapor: freezeTheme({
      id: 'vapor',
      name: 'Vapor',
      bgTop: '#12061e',
      bgMid: '#1f0b33',
      bgBottom: '#13193b',
      boardBg: 'rgba(16, 7, 30, 0.88)',
      gridLine: 'rgba(244, 114, 182, 0.11)',
      borderGlow: 'rgba(244, 114, 182, 0.48)',
      accent: '#ff5edf',
      accentSoft: 'rgba(255, 94, 223, 0.18)',
      textMain: '#fdf2ff',
      textMuted: '#b794d4',
      pieceColors: {
        I: '#00f5d4',
        O: '#fee440',
        T: '#c77dff',
        S: '#72efdd',
        Z: '#ff4d8d',
        J: '#4cc9f0',
        L: '#ff9e64'
      },
      ambientOrbs: ['#ff5edf', '#00f5d4', '#7b2cbf']
    })
  });

  function freezeTheme(theme) {
    Object.freeze(theme.pieceColors);
    Object.freeze(theme.ambientOrbs);
    return Object.freeze(theme);
  }

  function hexToRgb(hex) {
    if (typeof hex !== 'string') return { r: 255, g: 255, b: 255 };
    var clean = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (!Number.isFinite(n)) return { r: 255, g: 255, b: 255 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbaStr(rgb, alpha) {
    return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + alpha + ')';
  }

  function resolveTheme(themeId) {
    return (themeId && THEMES[themeId]) ? THEMES[themeId] : THEMES.neon;
  }

  function createBackdrop(canvas) {
    var width = (canvas && Number(canvas.width) > 0) ? Number(canvas.width) : 800;
    var height = (canvas && Number(canvas.height) > 0) ? Number(canvas.height) : 600;
    var dpr = 1;
    var theme = THEMES.neon;
    var elapsed = 0;
    var pulseEnergy = 0;

    // Pre-allocated orb descriptors (zero allocations in update/render)
    var orbs = [
      { cx: 0.24, cy: 0.28, rx: 0.14, ry: 0.11, sx: 0.19, sy: 0.13, px: 0.0, py: 1.1, radiusScale: 0.42, stop0: '', stop1: '', stop2: '' },
      { cx: 0.76, cy: 0.34, rx: 0.16, ry: 0.14, sx: 0.15, sy: 0.21, px: 2.2, py: 0.4, radiusScale: 0.46, stop0: '', stop1: '', stop2: '' },
      { cx: 0.50, cy: 0.74, rx: 0.18, ry: 0.10, sx: 0.12, sy: 0.17, px: 4.1, py: 2.9, radiusScale: 0.50, stop0: '', stop1: '', stop2: '' }
    ];

    // Pre-allocated starfield motes
    var STAR_COUNT = 48;
    var stars = new Array(STAR_COUNT);
    var seed = 1337;
    function nextRand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (var s = 0; s < STAR_COUNT; s++) {
      stars[s] = {
        x: nextRand(),
        y: nextRand(),
        size: 0.7 + nextRand() * 1.5,
        phase: nextRand() * Math.PI * 2,
        speed: 0.7 + nextRand() * 1.6,
        baseAlpha: 0.12 + nextRand() * 0.26,
        driftX: (nextRand() - 0.5) * 0.004,
        driftY: -0.002 - nextRand() * 0.005
      };
    }

    var cachedBgGrad = null;
    var cachedBgCtx = null;
    var cachedBgThemeId = '';
    var cachedBgW = 0;
    var cachedBgH = 0;
    var cachedGridStroke = '';
    var cachedPulseStroke = '';
    var cachedPulseBloom = '';

    function refreshThemeCache() {
      for (var i = 0; i < orbs.length; i++) {
        var rgb = hexToRgb(theme.ambientOrbs[i % theme.ambientOrbs.length]);
        orbs[i].stop0 = rgbaStr(rgb, 0.34);
        orbs[i].stop1 = rgbaStr(rgb, 0.11);
        orbs[i].stop2 = rgbaStr(rgb, 0);
      }
      var accentRgb = hexToRgb(theme.accent);
      cachedGridStroke = rgbaStr(accentRgb, 0.06);
      cachedPulseStroke = rgbaStr(accentRgb, 0.22);
      cachedPulseBloom = rgbaStr(accentRgb, 0.16);
      cachedBgGrad = null;
    }

    refreshThemeCache();

    function setTheme(themeId) {
      if (!themeId || !THEMES[themeId]) return;
      if (theme.id === themeId) return;
      theme = THEMES[themeId];
      refreshThemeCache();
    }

    function resize(w, h, devicePixelRatio) {
      var nextW = Number(w);
      var nextH = Number(h);
      var nextDpr = Number(devicePixelRatio);
      if (Number.isFinite(nextW) && nextW > 0) width = nextW;
      if (Number.isFinite(nextH) && nextH > 0) height = nextH;
      if (Number.isFinite(nextDpr) && nextDpr > 0) {
        dpr = Math.max(1, Math.min(4, nextDpr));
      } else if (typeof window !== 'undefined' && Number(window.devicePixelRatio) > 0) {
        dpr = Math.max(1, Math.min(2, Number(window.devicePixelRatio)));
      } else {
        dpr = 1;
      }
      if (canvas) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      cachedBgGrad = null;
    }

    function pulse(intensity) {
      var amt = intensity === undefined ? 0.75 : Number(intensity);
      if (!Number.isFinite(amt) || amt <= 0) return;
      pulseEnergy = Math.min(1.5, Math.max(pulseEnergy, amt) + amt * 0.2);
    }

    function update(dtMs) {
      var dt = Number.isFinite(dtMs) && dtMs > 0 ? Math.min(dtMs, 250) : 0;
      if (dt === 0) return;
      var dtSec = dt / 1000;
      elapsed += dtSec;
      if (pulseEnergy > 0) {
        pulseEnergy *= Math.exp(-dt / 420);
        if (pulseEnergy < 0.001) pulseEnergy = 0;
      }
      for (var i = 0; i < STAR_COUNT; i++) {
        var st = stars[i];
        st.x += st.driftX * dtSec;
        st.y += st.driftY * dtSec;
        if (st.x < 0) st.x += 1;
        else if (st.x >= 1) st.x -= 1;
        if (st.y < 0) st.y += 1;
      }
    }

    function render(ctx) {
      var c = ctx || (canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null);
      if (!c) return;

      var minDim = Math.min(width, height);
      c.save();
      if (typeof c.setTransform === 'function') {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      // 1. Deep vertical gradient backdrop
      if (!cachedBgGrad || cachedBgCtx !== c || cachedBgThemeId !== theme.id || cachedBgW !== width || cachedBgH !== height) {
        cachedBgGrad = c.createLinearGradient(0, 0, 0, height);
        cachedBgGrad.addColorStop(0, theme.bgTop);
        cachedBgGrad.addColorStop(0.55, theme.bgMid);
        cachedBgGrad.addColorStop(1, theme.bgBottom);
        cachedBgCtx = c;
        cachedBgThemeId = theme.id;
        cachedBgW = width;
        cachedBgH = height;
      }
      c.fillStyle = cachedBgGrad;
      c.fillRect(0, 0, width, height);

      // 2. Drifting glowing ambient orbs
      for (var i = 0; i < orbs.length; i++) {
        var orb = orbs[i];
        var ox = (orb.cx + Math.sin(elapsed * orb.sx + orb.px) * orb.rx) * width;
        var oy = (orb.cy + Math.cos(elapsed * orb.sy + orb.py) * orb.ry) * height;
        var radius = minDim * orb.radiusScale * (1 + pulseEnergy * 0.14);
        var grad = c.createRadialGradient(ox, oy, 0, ox, oy, radius);
        grad.addColorStop(0, orb.stop0);
        grad.addColorStop(0.52, orb.stop1);
        grad.addColorStop(1, orb.stop2);
        c.globalAlpha = Math.min(1, 0.72 + pulseEnergy * 0.28);
        c.fillStyle = grad;
        c.beginPath();
        c.arc(ox, oy, radius, 0, Math.PI * 2);
        c.fill();
      }

      // 3. Faint drifting grid shimmer
      var gridStep = Math.max(36, Math.round(minDim / 14));
      var shiftX = (elapsed * 6) % gridStep;
      var shiftY = (elapsed * 4) % gridStep;
      c.strokeStyle = pulseEnergy > 0.35 ? cachedPulseStroke : cachedGridStroke;
      c.lineWidth = 1;
      c.globalAlpha = 0.55 + Math.sin(elapsed * 0.9) * 0.15 + pulseEnergy * 0.28;
      c.beginPath();
      for (var gx = shiftX; gx < width; gx += gridStep) {
        c.moveTo(gx, 0);
        c.lineTo(gx, height);
      }
      for (var gy = shiftY; gy < height; gy += gridStep) {
        c.moveTo(0, gy);
        c.lineTo(width, gy);
      }
      c.stroke();

      // 4. Twinkling ambient starfield
      c.fillStyle = theme.textMain;
      for (var j = 0; j < STAR_COUNT; j++) {
        var st = stars[j];
        var twinkle = 0.5 + 0.5 * Math.sin(elapsed * st.speed + st.phase);
        c.globalAlpha = Math.min(0.85, st.baseAlpha * (0.45 + twinkle * 0.85) + pulseEnergy * 0.12);
        c.fillRect(st.x * width, st.y * height, st.size, st.size);
      }

      // 5. Subtle center pulse wash on line clears / Tetris
      if (pulseEnergy > 0.02) {
        var bloomRadius = Math.max(width, height) * 0.55;
        var bloom = c.createRadialGradient(width * 0.5, height * 0.5, 0, width * 0.5, height * 0.5, bloomRadius);
        bloom.addColorStop(0, cachedPulseBloom);
        bloom.addColorStop(1, orbs[0].stop2);
        c.globalAlpha = Math.min(0.7, pulseEnergy * 0.55);
        c.fillStyle = bloom;
        c.fillRect(0, 0, width, height);
      }

      c.restore();
    }

    return {
      resize: resize,
      setTheme: setTheme,
      pulse: pulse,
      update: update,
      render: render
    };
  }

  function createBoardFX() {
    var theme = THEMES.neon;
    var trails = [];
    var flashes = [];
    var particles = [];
    var callouts = [];
    var MAX_PARTICLES = 240;

    function setTheme(themeId) {
      if (!themeId || !THEMES[themeId]) return;
      theme = THEMES[themeId];
    }

    function addDropTrail(cells, pieceType, startY) {
      if (!Array.isArray(cells) || cells.length === 0) return;
      var color = (pieceType && theme.pieceColors[pieceType]) ? theme.pieceColors[pieceType] : theme.accent;
      var rgb = hexToRgb(color);
      var colsMap = {};
      var minCellY = Infinity;
      for (var i = 0; i < cells.length; i++) {
        var cell = cells[i];
        if (!cell || !Number.isFinite(cell.x) || !Number.isFinite(cell.y)) continue;
        if (cell.y < minCellY) minCellY = cell.y;
        var existing = colsMap[cell.x];
        if (!existing) {
          colsMap[cell.x] = { x: cell.x, minY: cell.y, maxY: cell.y };
        } else {
          if (cell.y < existing.minY) existing.minY = cell.y;
          if (cell.y > existing.maxY) existing.maxY = cell.y;
        }
      }
      var colKeys = Object.keys(colsMap);
      if (colKeys.length === 0) return;
      var originY = Number.isFinite(startY) ? startY : Math.max(0, minCellY - 4);
      var beams = [];
      for (var k = 0; k < colKeys.length; k++) {
        var span = colsMap[colKeys[k]];
        beams.push({
          x: span.x,
          topY: Math.max(0, Math.min(originY, span.minY)),
          bottomY: span.maxY + 1
        });
      }
      trails.push({
        beams: beams,
        color: color,
        rgb: rgb,
        age: 0,
        life: 210
      });
    }

    function addCallout(text, color, row) {
      if (text === undefined || text === null || String(text).length === 0) return;
      var chosenColor = color || theme.accent;
      var baseRow = Number.isFinite(row) ? row : 6.2;
      if (!Number.isFinite(row) && callouts.length > 0) {
        baseRow = Math.max(2.5, 6.2 - Math.min(3, callouts.length) * 1.15);
      }
      callouts.push({
        text: String(text),
        color: chosenColor,
        x: 5,
        y: baseRow,
        vy: -1.35,
        age: 0,
        life: 950
      });
    }

    function addLineClear(rows, isTetris, combo) {
      var validRows = [];
      if (Array.isArray(rows)) {
        for (var i = 0; i < rows.length; i++) {
          if (Number.isFinite(rows[i])) validRows.push(rows[i]);
        }
      }
      var count = validRows.length;
      if (count === 0) return;

      var tetris = Boolean(isTetris || count >= 4);
      var flashColor = tetris ? theme.accent : theme.textMain;
      var flashRgb = hexToRgb(flashColor);
      var accentRgb = hexToRgb(theme.accent);
      var flashLife = tetris ? 360 : 260;
      var sparksPerRow = tetris ? 18 : 11;
      var rowSum = 0;

      for (var r = 0; r < count; r++) {
        var rowIdx = validRows[r];
        rowSum += rowIdx;
        flashes.push({
          row: rowIdx,
          color: flashColor,
          rgb: flashRgb,
          accentRgb: accentRgb,
          tetris: tetris,
          age: 0,
          life: flashLife
        });

        for (var p = 0; p < sparksPerRow; p++) {
          if (particles.length >= MAX_PARTICLES) particles.shift();
          var px = ((p + 0.5) / sparksPerRow) * 10 + (Math.random() - 0.5) * 0.45;
          var py = rowIdx + 0.5 + (Math.random() - 0.5) * 0.35;
          var speed = (tetris ? 3.8 : 2.6) + Math.random() * 4.5;
          var angle = (Math.random() - 0.5) * Math.PI * 1.4 - Math.PI * 0.5;
          var pColor = (p % 3 === 0)
            ? theme.textMain
            : (p % 3 === 1 ? theme.accent : theme.ambientOrbs[p % theme.ambientOrbs.length]);
          particles.push({
            x: px,
            y: py,
            vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1),
            vy: Math.sin(angle) * speed - 0.8,
            size: (tetris ? 0.14 : 0.11) + Math.random() * 0.12,
            color: pColor,
            rgb: hexToRgb(pColor),
            age: 0,
            life: (tetris ? 560 : 420) + Math.random() * 240
          });
        }
      }

      var midRow = rowSum / count;
      if (tetris) {
        addCallout('QUAD CLEAR!', theme.accent, Math.max(2, midRow));
      } else if (count === 3) {
        addCallout('TRIPLE', theme.pieceColors.T, Math.max(2, midRow));
      } else if (count === 2) {
        addCallout('DOUBLE', theme.pieceColors.I, Math.max(2, midRow));
      } else {
        addCallout('SINGLE', theme.textMain, Math.max(2, midRow));
      }

      if (Number.isFinite(combo) && combo >= 1) {
        addCallout('COMBO x' + combo, theme.pieceColors.O, Math.max(1.4, midRow - 1.45));
      }
    }

    function filterExpired(list) {
      var write = 0;
      for (var i = 0; i < list.length; i++) {
        if (list[i].age < list[i].life) {
          list[write++] = list[i];
        }
      }
      list.length = write;
    }

    function update(dtMs) {
      var dt = Number.isFinite(dtMs) && dtMs > 0 ? Math.min(dtMs, 250) : 0;
      if (dt === 0) return;
      var dtSec = dt / 1000;

      for (var t = 0; t < trails.length; t++) trails[t].age += dt;
      filterExpired(trails);

      for (var f = 0; f < flashes.length; f++) flashes[f].age += dt;
      filterExpired(flashes);

      for (var p = 0; p < particles.length; p++) {
        var pt = particles[p];
        pt.age += dt;
        pt.x += pt.vx * dtSec;
        pt.y += pt.vy * dtSec;
        pt.vy += 9.5 * dtSec;
      }
      filterExpired(particles);

      for (var c = 0; c < callouts.length; c++) {
        var co = callouts[c];
        co.age += dt;
        co.y += co.vy * dtSec;
      }
      filterExpired(callouts);
    }

    function render(ctx, layout) {
      if (!ctx || !layout) return;
      var cellSize = Number(layout.cellSize) > 0 ? Number(layout.cellSize) : 24;
      var cols = Number(layout.cols) > 0 ? Number(layout.cols) : 10;
      var rows = Number(layout.rows) > 0 ? Number(layout.rows) : 20;
      var offsetX = Number.isFinite(layout.offsetX) ? layout.offsetX : 0;
      var offsetY = Number.isFinite(layout.offsetY) ? layout.offsetY : 0;
      var boardW = cols * cellSize;
      var boardH = rows * cellSize;

      // Trails & row flashes are clipped cleanly to the board rectangle
      ctx.save();
      ctx.beginPath();
      ctx.rect(offsetX, offsetY, boardW, boardH);
      ctx.clip();

      for (var t = 0; t < trails.length; t++) {
        var tr = trails[t];
        var tProg = tr.age / tr.life;
        var tAlpha = Math.max(0, 1 - tProg);
        for (var b = 0; b < tr.beams.length; b++) {
          var beam = tr.beams[b];
          var bx = offsetX + beam.x * cellSize;
          var by1 = offsetY + beam.topY * cellSize;
          var by2 = offsetY + beam.bottomY * cellSize;
          var bh = Math.max(cellSize, by2 - by1);
          var grad = ctx.createLinearGradient(0, by1, 0, by1 + bh);
          grad.addColorStop(0, rgbaStr(tr.rgb, 0));
          grad.addColorStop(0.55, rgbaStr(tr.rgb, (0.18 * tAlpha).toFixed(3)));
          grad.addColorStop(1, rgbaStr(tr.rgb, (0.42 * tAlpha).toFixed(3)));
          ctx.fillStyle = grad;
          ctx.fillRect(bx + 1, by1, Math.max(2, cellSize - 2), bh);
        }
      }

      for (var f = 0; f < flashes.length; f++) {
        var fl = flashes[f];
        var fProg = fl.age / fl.life;
        var fAlpha = Math.max(0, 1 - fProg);
        var fy = offsetY + fl.row * cellSize;
        var expand = fProg * cellSize * 0.25;
        ctx.fillStyle = rgbaStr(fl.accentRgb, (0.35 * fAlpha).toFixed(3));
        ctx.fillRect(offsetX, fy - expand * 0.5, boardW, cellSize + expand);
        ctx.fillStyle = rgbaStr(fl.rgb, (0.78 * fAlpha * fAlpha).toFixed(3));
        ctx.fillRect(offsetX, fy + cellSize * 0.12, boardW, cellSize * 0.76);
      }

      ctx.restore();

      // Spark particles
      if (particles.length > 0) {
        ctx.save();
        for (var p = 0; p < particles.length; p++) {
          var pt = particles[p];
          var pAlpha = Math.max(0, 1 - pt.age / pt.life);
          var radius = Math.max(1.2, pt.size * cellSize * (0.5 + 0.5 * pAlpha));
          ctx.fillStyle = rgbaStr(pt.rgb, (0.9 * pAlpha).toFixed(3));
          ctx.beginPath();
          ctx.arc(offsetX + pt.x * cellSize, offsetY + pt.y * cellSize, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating callouts
      if (callouts.length > 0) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var fontSize = Math.max(13, Math.round(cellSize * 0.72));
        ctx.font = '800 ' + fontSize + 'px ui-sans-serif, system-ui, -apple-system, sans-serif';
        for (var c = 0; c < callouts.length; c++) {
          var co = callouts[c];
          var cProg = co.age / co.life;
          var cAlpha = cProg < 0.15 ? (cProg / 0.15) : Math.max(0, 1 - (cProg - 0.15) / 0.85);
          var cx = offsetX + co.x * cellSize;
          var cy = offsetY + co.y * cellSize;
          ctx.globalAlpha = cAlpha;
          ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.16));
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
          ctx.strokeText(co.text, cx, cy);
          ctx.fillStyle = co.color;
          ctx.fillText(co.text, cx, cy);
        }
        ctx.restore();
      }
    }

    function getStats() {
      return {
        particles: particles.length,
        flashes: flashes.length,
        trails: trails.length,
        callouts: callouts.length
      };
    }

    function clear() {
      trails.length = 0;
      flashes.length = 0;
      particles.length = 0;
      callouts.length = 0;
    }

    return {
      setTheme: setTheme,
      addDropTrail: addDropTrail,
      addLineClear: addLineClear,
      addCallout: addCallout,
      update: update,
      render: render,
      getStats: getStats,
      clear: clear
    };
  }

  function createAmbientAudio(options) {
    options = options || {};
    var storageKey = options.storageKey === undefined ? 'facade_tetris_ai_muted' : options.storageKey;
    var muted = true;

    if (options.muted !== undefined) {
      muted = Boolean(options.muted);
    } else {
      try {
        if (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.getItem === 'function') {
          var saved = localStorage.getItem(storageKey);
          if (saved === '0' || saved === 'false') muted = false;
        }
      } catch (_) {
        muted = true;
      }
    }

    var ctx = null;
    var master = null;
    // C major pentatonic across 3 octaves (C4..A6) for calm ambient chimes
    var PENTATONIC = [
      261.63, 293.66, 329.63, 392.00, 440.00,
      523.25, 587.33, 659.25, 783.99, 880.00,
      1046.50, 1174.66, 1318.51
    ];
    var stepIndex = 0;

    function getAudioCtor() {
      if (typeof options.AudioContext === 'function') return options.AudioContext;
      if (typeof window !== 'undefined') {
        return window.AudioContext || window.webkitAudioContext || null;
      }
      if (typeof globalThis !== 'undefined') {
        return globalThis.AudioContext || globalThis.webkitAudioContext || null;
      }
      return null;
    }

    function ensureContext(allowWhenMuted) {
      if (muted && !allowWhenMuted) return null;
      var AudioCtor = getAudioCtor();
      if (!AudioCtor) return null;
      if (!ctx) {
        try {
          ctx = new AudioCtor();
          master = ctx.createGain();
          if (master && master.gain) {
            master.gain.value = muted ? 0 : 0.22;
          }
          if (master && typeof master.connect === 'function' && ctx.destination) {
            master.connect(ctx.destination);
          }
        } catch (_) {
          ctx = null;
          master = null;
          return null;
        }
      }
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try {
          var res = ctx.resume();
          if (res && typeof res.catch === 'function') res.catch(function () {});
        } catch (_) {}
      }
      return ctx;
    }

    function scheduleTone(freqStart, freqEnd, durationSec, waveType, peakGain, delaySec) {
      if (muted) return;
      var audio = ensureContext(false);
      if (!audio || !master) return;
      try {
        var now = (Number.isFinite(audio.currentTime) ? audio.currentTime : 0) + (delaySec || 0);
        var osc = audio.createOscillator();
        var gain = audio.createGain();
        osc.type = waveType || 'sine';
        if (osc.frequency && typeof osc.frequency.setValueAtTime === 'function') {
          osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
          if (freqEnd && freqEnd !== freqStart && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
            osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
          }
        }
        if (gain.gain && typeof gain.gain.setValueAtTime === 'function') {
          gain.gain.setValueAtTime(0.0001, now);
          if (typeof gain.gain.linearRampToValueAtTime === 'function') {
            gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
          }
          if (typeof gain.gain.exponentialRampToValueAtTime === 'function') {
            gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
          }
        }
        osc.connect(gain);
        gain.connect(master);
        osc.start(now);
        osc.stop(now + durationSec + 0.02);
      } catch (_) {}
    }

    function isMuted() {
      return muted;
    }

    function setMuted(value) {
      muted = Boolean(value);
      try {
        if (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.setItem === 'function') {
          localStorage.setItem(storageKey, muted ? '1' : '0');
        }
      } catch (_) {}
      if (master && master.gain) {
        master.gain.value = muted ? 0 : 0.22;
      }
      if (!muted && ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try {
          var res = ctx.resume();
          if (res && typeof res.catch === 'function') res.catch(function () {});
        } catch (_) {}
      }
      return muted;
    }

    function toggleMute() {
      setMuted(!muted);
      if (!muted) unlock();
      return muted;
    }

    function unlock() {
      ensureContext(true);
    }

    function playMove() {
      if (muted) return;
      var note = PENTATONIC[5 + (stepIndex % 5)];
      stepIndex = (stepIndex + 1) % 10;
      scheduleTone(note, note * 1.01, 0.045, 'sine', 0.035, 0);
    }

    function playRotate() {
      if (muted) return;
      var note = PENTATONIC[6 + (stepIndex % 5)];
      stepIndex = (stepIndex + 2) % 10;
      scheduleTone(note, note * 1.12, 0.065, 'triangle', 0.045, 0);
    }

    function playDrop(isHard) {
      if (muted) return;
      if (isHard) {
        scheduleTone(165, 68, 0.11, 'sine', 0.14, 0);
        var chime = PENTATONIC[stepIndex % 5];
        scheduleTone(chime, chime, 0.14, 'triangle', 0.045, 0.01);
      } else {
        scheduleTone(220, 180, 0.04, 'sine', 0.025, 0);
      }
    }

    function playClear(lineCount, combo) {
      if (muted) return;
      var count = Math.max(1, Math.min(4, Number(lineCount) || 1));
      var comboShift = Math.max(0, Math.min(4, Number(combo) || 0));
      var notes = count >= 4 ? [0, 2, 4, 5, 7, 9] : count === 3 ? [0, 2, 4, 7] : count === 2 ? [0, 2, 5] : [2, 4];
      for (var i = 0; i < notes.length; i++) {
        var idx = Math.min(PENTATONIC.length - 1, notes[i] + comboShift);
        var freq = PENTATONIC[idx];
        scheduleTone(freq, freq, 0.28 + i * 0.04, count >= 4 ? 'triangle' : 'sine', 0.085, i * 0.045);
      }
    }

    function playLevelUp() {
      if (muted) return;
      var seq = [5, 6, 7, 9, 10];
      for (var i = 0; i < seq.length; i++) {
        var freq = PENTATONIC[seq[i]];
        scheduleTone(freq, freq, 0.24, 'triangle', 0.08, i * 0.06);
      }
    }

    function playGameOver() {
      if (muted) return;
      var seq = [7, 5, 4, 2, 0];
      for (var i = 0; i < seq.length; i++) {
        var freq = PENTATONIC[seq[i]];
        scheduleTone(freq, freq * 0.98, 0.34, 'sine', 0.075, i * 0.085);
      }
    }

    return {
      isMuted: isMuted,
      setMuted: setMuted,
      toggleMute: toggleMute,
      unlock: unlock,
      playMove: playMove,
      playRotate: playRotate,
      playDrop: playDrop,
      playClear: playClear,
      playLevelUp: playLevelUp,
      playGameOver: playGameOver
    };
  }

  var api = Object.freeze({
    THEME_ORDER: THEME_ORDER,
    THEMES: THEMES,
    createBackdrop: createBackdrop,
    createBoardFX: createBoardFX,
    createAmbientAudio: createAmbientAudio
  });

  if (typeof window !== 'undefined') window.TetrisScreensaverFX = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
