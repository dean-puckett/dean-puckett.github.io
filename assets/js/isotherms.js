/*
  Hero background: isotherms (constant-temperature contour lines) of a slowly
  drifting temperature field, drawn with marching squares. The cursor acts as a
  heat source. Colors come from --flow / --flow-alpha so every color scheme works.
  Pauses off screen, draws one still frame for reduced motion.
*/
(function () {
  function startBackground(canvas) {
    var ctx = canvas.getContext("2d");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var W = 0, H = 0, dpr = 1, cell = 10, nx = 0, ny = 0, field = null;
    var raf = 0, running = true, last = 0, t = Math.random() * 100;
    var color = "45,90,57", alpha = 0.5;
    var heat = { x: 0, y: 0, tx: 0, ty: 0, k: 0, tk: 0 };
    var LEVELS = [];
    for (var L = -2.6; L <= 4.01; L += 0.4) LEVELS.push(Math.round(L * 10) / 10);

    function readColor() {
      var cs = getComputedStyle(document.documentElement);
      color = (cs.getPropertyValue("--flow") || "45,90,57").trim();
      alpha = parseFloat(cs.getPropertyValue("--flow-alpha")) || 0.5;
    }

    function resize() {
      var rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width; H = rect.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = W < 700 ? 12 : 10;
      nx = Math.ceil(W / cell) + 1; ny = Math.ceil(H / cell) + 1;
      field = new Float32Array(nx * ny);
    }

    // Smooth temperature field: three slow waves plus a Gaussian heat source at the cursor.
    function sample() {
      var s2 = 2 * 90 * 90;
      for (var j = 0; j < ny; j++) {
        var y = j * cell;
        for (var i = 0; i < nx; i++) {
          var x = i * cell;
          var v = Math.sin(x * 0.0075 + t * 0.22) +
                  Math.cos(y * 0.0105 - t * 0.17) +
                  0.8 * Math.sin((x + 1.4 * y) * 0.0052 + t * 0.13);
          if (heat.k > 0.001) {
            var dx = x - heat.x, dy = y - heat.y;
            v += 2.4 * heat.k * Math.exp(-(dx * dx + dy * dy) / s2);
          }
          field[j * nx + i] = v;
        }
      }
    }

    function contour(level) {
      ctx.beginPath();
      for (var j = 0; j < ny - 1; j++) {
        for (var i = 0; i < nx - 1; i++) {
          var a = field[j * nx + i], b = field[j * nx + i + 1];
          var c = field[(j + 1) * nx + i + 1], d = field[(j + 1) * nx + i];
          var x = i * cell, y = j * cell, n = 0, px = [0, 0, 0, 0], py = [0, 0, 0, 0], u;
          if ((a - level) * (b - level) < 0) { u = (level - a) / (b - a); px[n] = x + u * cell; py[n++] = y; }
          if ((b - level) * (c - level) < 0) { u = (level - b) / (c - b); px[n] = x + cell; py[n++] = y + u * cell; }
          if ((d - level) * (c - level) < 0) { u = (level - d) / (c - d); px[n] = x + u * cell; py[n++] = y + cell; }
          if ((a - level) * (d - level) < 0) { u = (level - a) / (d - a); px[n] = x; py[n++] = y + u * cell; }
          if (n >= 2) { ctx.moveTo(px[0], py[0]); ctx.lineTo(px[1], py[1]); }
          if (n === 4) { ctx.moveTo(px[2], py[2]); ctx.lineTo(px[3], py[3]); }
        }
      }
      ctx.stroke();
    }

    function draw() {
      heat.x += (heat.tx - heat.x) * 0.08;
      heat.y += (heat.ty - heat.y) * 0.08;
      heat.k += (heat.tk - heat.k) * 0.05;
      sample();
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "round";
      for (var n = 0; n < LEVELS.length; n++) {
        var major = n % 4 === 0;
        ctx.lineWidth = major ? 1.4 : 1;
        ctx.strokeStyle = "rgba(" + color + "," + (alpha * (major ? 0.95 : 0.6)).toFixed(3) + ")";
        contour(LEVELS[n]);
      }
    }

    function loop(ms) {
      raf = requestAnimationFrame(loop);
      if (!running) { last = ms; return; }
      var dt = last ? Math.min(0.1, (ms - last) / 1000) : 0;
      last = ms; t += dt;
      draw();
    }

    window.addEventListener("resize", function () { resize(); if (reduce) draw(); });
    canvas.parentElement.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var r = canvas.getBoundingClientRect();
      heat.tx = e.clientX - r.left; heat.ty = e.clientY - r.top;
      if (heat.tk === 0 && heat.k < 0.01) { heat.x = heat.tx; heat.y = heat.ty; }
      heat.tk = 1;
    });
    canvas.parentElement.addEventListener("pointerleave", function () { heat.tk = 0; });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { running = es[0].isIntersecting; }).observe(canvas);
    }
    document.addEventListener("visibilitychange", function () { running = !document.hidden; });

    readColor();
    resize();
    if (reduce) draw(); else raf = requestAnimationFrame(loop);

    return {
      refresh: function () { readColor(); draw(); },
      stop: function () { cancelAnimationFrame(raf); }
    };
  }
  window.startBackground = startBackground;
})();
