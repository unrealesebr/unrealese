/* ═══════════════════════════════════════════════════════════════════
   AquaZinc — Calha Escadinha 3D (divisória)
   Calha galvalume com água transparente correndo, em WebGL puro, na
   emenda entre o fechamento do orçamento e a faixa laranja.

   Adaptações em relação ao componente original:
   - com "menos movimento" ligado, desenha um quadro só e para;
   - sem WebGL, a divisória some (classe .calha--off) em vez de deixar
     um vão vazio na folha.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  // === CONFIGURAÇÃO RÁPIDA ===
  const CALHA_CONFIG = {
    finish: 'galvalume', // 'galvalume' | 'preto' | 'cobre'
    water: true,         // água transparente cristalina correndo no canal
    angleDeg: 48,        // ângulo de inclinação (18 a 68 graus)
    waterSpeed: 3.1,     // velocidade da correnteza
    scrollTilt: true,    // inclinação sutil da câmera ao rolar a página
    mouseReact: true     // reflexo metálico acompanha o cursor
  };

  const canvas = document.getElementById('calha-gl');
  if (!canvas) return;
  const wrap = canvas.parentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    powerPreference: 'high-performance'
  });
  if (!gl) { wrap.classList.add('calha--off'); return; }

  const FINISH_MAP = { galvalume: 0, preto: 1, cobre: 2 };

  const VS = `
    precision highp float;
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aMeta;
    uniform float uAspect;
    uniform float uPitch;
    uniform float uSpanScale;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vNormal;
    varying float vAo;
    varying float vPart;
    varying vec2 vUv;

    mat3 rotX(float a) {
      float c = cos(a), s = sin(a);
      return mat3(1.0, 0.0, 0.0,  0.0, c, s,  0.0, -s, c);
    }

    void main() {
      vec3 p = aPosition;
      p.x *= uSpanScale;
      mat3 R = rotX(uPitch);
      vec3 rp = R * p;

      vLocalPos = p;
      vWorldPos = rp;
      vNormal = normalize(R * aNormal);
      vAo = aMeta.x;
      vPart = aMeta.y;
      vUv = vec2(p.x, aMeta.z);

      vec3 rel = rp - vec3(0.0, 0.01, 4.15);
      float fov = 1.0 / tan(radians(19.5) * 0.5);
      gl_Position = vec4(
        rel.x * fov / uAspect,
        rel.y * fov,
        (rel.z * 25.2 + 10.0) / -24.8,
        -rel.z
      );
    }
  `;

  const FS = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vNormal;
    varying float vAo;
    varying float vPart;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uWaterSpeed;
    uniform vec2 uMouse;
    uniform float uFinish;
    uniform float uWater;

    vec2 hash22(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return fract(sin(p) * 43758.5453);
    }

    vec3 galvalumeSpangle(vec2 uv) {
      vec2 n = floor(uv);
      vec2 f = fract(uv);
      float md = 8.0;
      vec2 id = vec2(0.0);
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash22(n + g);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < md) { md = d; id = o; }
        }
      }
      return vec3(id.x * 2.0 - 1.0, id.y * 2.0 - 1.0, fract(id.x * 17.3 + id.y * 29.7));
    }

    float softbox(vec3 dir, vec3 center, vec2 size, float softness) {
      vec3 up = abs(center.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 right = normalize(cross(up, center));
      vec3 bitan = cross(center, right);
      float d = dot(dir, center);
      if (d <= 0.0) return 0.0;
      vec2 p = vec2(dot(dir, right), dot(dir, bitan)) / max(d, 0.15);
      vec2 box = smoothstep(size + softness, size - softness, abs(p));
      return box.x * box.y * smoothstep(0.0, 0.22, d);
    }

    vec3 sampleStudio(vec3 R, float rough, float time, vec2 mouse) {
      vec3 dir = normalize(R);
      float s = mix(0.05, 0.48, rough);
      vec3 env = mix(vec3(0.06, 0.07, 0.09), vec3(0.32, 0.36, 0.42), smoothstep(0.0, 0.85, dir.y));
      env = mix(env, vec3(0.14, 0.16, 0.19), smoothstep(0.0, -0.75, dir.y));

      env += vec3(1.0, 1.0, 1.03) * softbox(dir, normalize(vec3(mouse.x * 0.28, 0.88, 0.44)), vec2(2.6, 0.26), s) * mix(3.1, 1.45, rough);
      env += vec3(0.96, 0.98, 1.04) * softbox(dir, normalize(vec3(mouse.x * 0.90 + sin(time * 0.45) * 0.22, 0.38 + mouse.y * 0.24, 0.88)), vec2(0.58, 0.45), s) * mix(2.5, 1.15, rough);
      env += vec3(0.78, 0.86, 1.0) * softbox(dir, normalize(vec3(-0.82, 0.25, 0.50)), vec2(0.50, 0.90), s * 1.2) * 1.1;
      env += vec3(0.56, 0.62, 0.72) * softbox(dir, normalize(vec3(0.10, -0.66, 0.74)), vec2(1.8, 0.36), s * 1.4) * 0.85;
      return env;
    }

    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      if (vPart > 2.5 && uWater < 0.5) discard;
      vec3 N = normalize(vNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(vec3(0.0, 0.01, 4.15) - vWorldPos);

      // ============================================================
      // ÁGUA CRISTALINA TRANSPARENTE (vPart == 3)
      // ============================================================
      if (vPart > 2.5) {
        float flow = uTime * uWaterSpeed;
        float w1 = sin(vLocalPos.x * 9.0 - flow + vLocalPos.z * 12.0);
        float w2 = cos(vLocalPos.x * 16.5 - flow * 1.40 - vLocalPos.z * 18.0);
        float w3 = sin(vLocalPos.x * 29.0 - flow * 1.90 + vLocalPos.z * 9.0);
        vec3 wN = normalize(N + vec3((w1 * 0.48 + w2 * 0.34 + w3 * 0.22) * 0.11, 0.0, (w2 * 0.52 - w1 * 0.36) * 0.11));

        float NoV = clamp(dot(wN, V), 0.0, 1.0);
        vec3 env = sampleStudio(reflect(-V, wN), 0.025, uTime, uMouse);
        float fres = 0.04 + 0.96 * pow(max(1.0 - NoV, 0.0001), 3.8);

        // Brilhos especulares cristalinos nas cristas das ondas
        vec3 L = normalize(vec3(uMouse.x * 0.85 + 0.18, 0.88, 0.62));
        vec3 H = normalize(L + V);
        float NoH = max(dot(wN, H), 0.0);
        float glint = pow(max(NoH, 0.0001), 150.0) * 2.2;
        float sheen = pow(max(NoH, 0.0001), 28.0) * 0.38;

        // Menisco fino translúcido onde a água encosta nas paredes da chapa
        float edgeMeniscus = smoothstep(0.058, 0.112, abs(vLocalPos.z + 0.020));
        float rippleLine = smoothstep(0.55, 0.98, w1 * 0.55 + w2 * 0.45);

        vec3 clearTint = vec3(0.84, 0.93, 0.98);
        vec3 reflCol = env * vec3(0.95, 0.98, 1.02);
        vec3 col = mix(clearTint * 0.55, reflCol, 0.72)
                 + vec3(1.0, 1.0, 1.0) * (glint + sheen + rippleLine * 0.18)
                 + clearTint * edgeMeniscus * 0.42;

        // Transparência física real: deixa ver o metal galvalume e as cáusticas no fundo!
        float alpha = clamp(0.13 + fres * 0.44 + glint * 0.55 + sheen * 0.28 + rippleLine * 0.10 + edgeMeniscus * 0.22, 0.11, 0.78);

        col = pow(max(acesFilm(col * 1.12), vec3(0.0001)), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, alpha);
        return;
      }

      // ============================================================
      // CHAPA METÁLICA + EFEITO MOLHADO E CÁUSTICAS NO FUNDO SUBMERSO
      // ============================================================
      vec3 sp = galvalumeSpangle(vUv * vec2(15.0, 26.0));
      float rollGrain = sin(vUv.y * 340.0 + sin(vUv.x * 12.0)) * 0.5 + sin(vUv.y * 720.0 + vUv.x * 18.0) * 0.35;

      vec3 albedo = vec3(0.46, 0.49, 0.53);
      vec3 F0 = vec3(0.78, 0.81, 0.85) * (0.88 + 0.22 * sp.z);
      float rough = 0.24 + (sp.z - 0.5) * 0.11;
      float metallic = 0.86;
      vec3 microPerturb = vec3(sp.x * 0.036, sp.y * 0.036 + rollGrain * 0.016, sp.x * 0.018);

      if (uFinish > 0.5 && uFinish < 1.5) {
        albedo = vec3(0.052, 0.056, 0.065);
        F0 = vec3(0.11, 0.12, 0.14);
        rough = 0.33;
        metallic = 0.28;
        microPerturb = vec3(0.0, rollGrain * 0.014, rollGrain * 0.008);
      } else if (uFinish >= 1.5) {
        albedo = vec3(0.20, 0.08, 0.045);
        F0 = vec3(0.95, 0.57, 0.39);
        rough = 0.20;
        metallic = 0.93;
        microPerturb = vec3(0.0, rollGrain * 0.030, rollGrain * 0.014);
      }

      // Metal submerso fica levemente mais escuro e mais brilhante (efeito molhado real)
      float submerged = (uWater > 0.5 && vPart > 0.5 && vPart < 1.5)
        ? smoothstep(0.024, 0.006, vLocalPos.y)
        : 0.0;
      rough = mix(rough, rough * 0.65, submerged);
      albedo *= mix(1.0, 0.78, submerged);

      N = normalize(N + microPerturb);
      float NoV = clamp(dot(N, V), 0.0, 1.0);
      vec3 env = sampleStudio(reflect(-V, N), rough, uTime, uMouse);

      vec3 L1 = normalize(vec3(uMouse.x * 0.8 + 0.15, 0.85, 0.72));
      float diff1 = max(dot(N, L1), 0.0);
      float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0001), mix(95.0, 22.0, rough));
      float diff2 = max(dot(N, normalize(vec3(-0.45, -0.55, 0.72))), 0.0) * 0.34;

      vec3 F = F0 + (vec3(1.0) - F0) * pow(max(1.0 - NoV, 0.0001), 5.0);
      vec3 diffuse = albedo * (0.34 + diff1 * 1.10 + diff2) * (1.0 - metallic * 0.76);
      vec3 specular = env * F * mix(0.85, 1.05, metallic) + F0 * spec1 * mix(0.70, 1.05, metallic);

      // Cáusticas sutis de luz refratada dançando no fundo metálico através da água transparente
      vec3 caustics = vec3(0.0);
      if (submerged > 0.01) {
        float fl = uTime * uWaterSpeed;
        float c1 = sin(vLocalPos.x * 13.0 - fl * 1.05 + vLocalPos.z * 16.0);
        float c2 = sin(vLocalPos.x * 21.0 - fl * 1.42 - vLocalPos.z * 23.0);
        float c3 = cos(vLocalPos.x * 9.0 - fl * 0.82 + vLocalPos.z * 11.0);
        float patt = pow(max(0.5 + 0.5 * (c1 * c2 * 0.65 + c3 * 0.35), 0.0001), 4.5);
        caustics = vec3(0.82, 0.93, 1.0) * patt * submerged * 0.42;
      }

      vec3 rimCol = mix(vec3(0.32, 0.36, 0.44), F0, metallic) * pow(max(1.0 - NoV, 0.0001), 3.4) * 0.22;
      vec3 color = acesFilm((diffuse + specular + rimCol + caustics) * vAo * 1.08);
      gl_FragColor = vec4(pow(max(color, vec3(0.0001)), vec3(1.0 / 2.2)), 1.0);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  function buildGeometry() {
    const pos = [], nrm = [], meta = [], idx = [];
    const baseHalfW = 2.6;
    const thick = 0.0055;

    const centerPts = [
      [ 0.074,  0.072],
      [ 0.074,  0.086],
      [ 0.026,  0.087],
      [ 0.020,  0.116],
      [-0.026,  0.117],
      [-0.032,  0.146],
      [-0.082,  0.146],
      [-0.082, -0.130],
      [ 0.080, -0.130],
      [ 0.080, -0.172]
    ];

    const segNorms = [];
    for (let i = 0; i < centerPts.length - 1; i++) {
      const dy = centerPts[i + 1][0] - centerPts[i][0];
      const dz = centerPts[i + 1][1] - centerPts[i][1];
      const l = Math.hypot(dz, -dy) || 1;
      segNorms.push([dz / l, -dy / l]);
    }

    const outer = [], inner = [];
    for (let i = 0; i < centerPts.length; i++) {
      let ny, nz;
      if (i === 0) [ny, nz] = segNorms[0];
      else if (i === centerPts.length - 1) [ny, nz] = segNorms[segNorms.length - 1];
      else {
        const n0 = segNorms[i - 1], n1 = segNorms[i];
        ny = n0[0] + n1[0]; nz = n0[1] + n1[1];
        const l = Math.hypot(ny, nz) || 1; ny /= l; nz /= l;
        const dot = Math.max(0.45, ny * n0[0] + nz * n0[1]);
        ny /= dot; nz /= dot;
      }
      outer.push([centerPts[i][0] + ny * thick * 0.5, centerPts[i][1] + nz * thick * 0.5]);
      inner.push([centerPts[i][0] - ny * thick * 0.5, centerPts[i][1] - nz * thick * 0.5]);
    }

    const loop = [];
    for (let i = 0; i < outer.length; i++) {
      let ao = 0.96;
      if (i === 2 || i === 4) ao = 0.84;
      if (i === 6 || i === 7) ao = 0.72;
      loop.push({ y: outer[i][0], z: outer[i][1], ao, part: 0.0 });
    }
    for (let i = inner.length - 1; i >= 0; i--) {
      const depth = Math.max(0, (0.08 - inner[i][0]) / 0.162);
      loop.push({ y: inner[i][0], z: inner[i][1], ao: 0.94 - depth * 0.42, part: (i >= 1 && i <= 8) ? 1.0 : 0.0 });
    }

    const beveled = [], L = loop.length, bevAmt = 0.0018;
    for (let i = 0; i < L; i++) {
      const prev = loop[(i - 1 + L) % L], curr = loop[i], next = loop[(i + 1) % L];
      const d1y = curr.y - prev.y, d1z = curr.z - prev.z, l1 = Math.hypot(d1y, d1z) || 1;
      const d2y = next.y - curr.y, d2z = next.z - curr.z, l2 = Math.hypot(d2y, d2z) || 1;
      const b1 = Math.min(bevAmt, l1 * 0.28), b2 = Math.min(bevAmt, l2 * 0.28);
      beveled.push({ y: curr.y - (d1y / l1) * b1, z: curr.z - (d1z / l1) * b1, ao: curr.ao, part: curr.part });
      beveled.push({ y: curr.y + (d2y / l2) * b2, z: curr.z + (d2z / l2) * b2, ao: curr.ao, part: curr.part });
    }

    const xSegs = 28, B = beveled.length;
    let accUv = 0;
    for (let f = 0; f < B; f++) {
      const p0 = beveled[f], p1 = beveled[(f + 1) % B];
      const dy = p1.y - p0.y, dz = p1.z - p0.z, segLen = Math.hypot(dy, dz);
      if (segLen < 0.0002) continue;
      const ny = dz / segLen, nz = -dy / segLen;
      const uv0 = accUv, uv1 = accUv + segLen; accUv = uv1;
      const partId = (p0.part > 0.5 && p1.part > 0.5) ? 1.0 : 0.0;
      const start = pos.length / 3;
      for (let ix = 0; ix <= xSegs; ix++) {
        const x = -baseHalfW + (2 * baseHalfW * ix) / xSegs;
        pos.push(x, p0.y, p0.z); nrm.push(0, ny, nz); meta.push(p0.ao, partId, uv0);
        pos.push(x, p1.y, p1.z); nrm.push(0, ny, nz); meta.push(p1.ao, partId, uv1);
      }
      for (let ix = 0; ix < xSegs; ix++) {
        const a = start + ix * 2;
        idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
      }
    }

    // Água transparente desenhada por último para blend real sobre o metal interno
    const wSegs = 36, wY = 0.015, wSt = pos.length / 3;
    for (let ix = 0; ix <= wSegs; ix++) {
      const x = -baseHalfW + (2 * baseHalfW * ix) / wSegs;
      pos.push(x, wY, -0.125); nrm.push(0, 1, 0); meta.push(0.82, 3.0, 0.0);
      pos.push(x, wY,  0.084); nrm.push(0, 1, 0); meta.push(0.98, 3.0, 1.0);
    }
    for (let ix = 0; ix < wSegs; ix++) {
      const a = wSt + ix * 2;
      idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }

    const mk = (arr, target) => {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, target === gl.ELEMENT_ARRAY_BUFFER ? new Uint16Array(arr) : new Float32Array(arr), gl.STATIC_DRAW);
      return b;
    };
    return {
      pb: mk(pos, gl.ARRAY_BUFFER),
      nb: mk(nrm, gl.ARRAY_BUFFER),
      mb: mk(meta, gl.ARRAY_BUFFER),
      ib: mk(idx, gl.ELEMENT_ARRAY_BUFFER),
      count: idx.length,
      baseHalfW
    };
  }

  const geo = buildGeometry();
  const bind = (name, buf) => {
    const l = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
  };
  bind('aPosition', geo.pb);
  bind('aNormal', geo.nb);
  bind('aMeta', geo.mb);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geo.ib);

  const uLoc = {
    uAspect: gl.getUniformLocation(prog, 'uAspect'),
    uPitch: gl.getUniformLocation(prog, 'uPitch'),
    uSpanScale: gl.getUniformLocation(prog, 'uSpanScale'),
    uTime: gl.getUniformLocation(prog, 'uTime'),
    uWaterSpeed: gl.getUniformLocation(prog, 'uWaterSpeed'),
    uMouse: gl.getUniformLocation(prog, 'uMouse'),
    uFinish: gl.getUniformLocation(prog, 'uFinish'),
    uWater: gl.getUniformLocation(prog, 'uWater')
  };

  const basePitch = (CALHA_CONFIG.angleDeg * Math.PI) / 180;
  const st = { mx: 0, my: 0, tx: 0, ty: 0, pitch: basePitch, targetPitch: basePitch, visible: true };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    // parada, a calha precisa ser redesenhada quando muda de tamanho
    if (calm) requestAnimationFrame(render);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  if (CALHA_CONFIG.mouseReact) {
    window.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      st.tx = Math.max(-1.1, Math.min(1.1, ((e.clientX - r.left) / Math.max(r.width, 1)) * 2 - 1));
      st.ty = Math.max(-1.1, Math.min(1.1, -(((e.clientY - r.top) / Math.max(r.height, 1)) * 2 - 1)));
    }, { passive: true });
  }

  if (CALHA_CONFIG.scrollTilt) {
    const onScroll = () => {
      const r = canvas.getBoundingClientRect();
      const centerNorm = Math.max(-1, Math.min(1, ((r.top + r.height * 0.5) / Math.max(1, window.innerHeight)) * 2 - 1));
      st.targetPitch = basePitch + centerNorm * 0.16;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      st.visible = entries[0]?.isIntersecting ?? true;
    }, { rootMargin: '120px' }).observe(canvas);
  }

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const finishId = FINISH_MAP[CALHA_CONFIG.finish] ?? 0;
  const waterFlag = CALHA_CONFIG.water ? 1.0 : 0.0;
  const t0 = performance.now();

  function render(now) {
    // com "menos movimento", um quadro só: a calha aparece parada
    if (!calm) requestAnimationFrame(render);
    if (!st.visible) return;

    const t = (now - t0) * 0.001;
    st.mx += (st.tx - st.mx) * 0.08;
    st.my += (st.ty - st.my) * 0.08;
    const mousePitch = CALHA_CONFIG.mouseReact ? st.my * 0.06 : 0;
    st.pitch += ((st.targetPitch + mousePitch) - st.pitch) * 0.09;

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const aspect = canvas.width / Math.max(1, canvas.height);
    const halfWorldY = 4.15 * Math.tan((19.5 * Math.PI) / 360);
    const spanScale = Math.max(0.65, (halfWorldY * aspect * 1.16) / geo.baseHalfW);

    gl.uniform1f(uLoc.uAspect, aspect);
    gl.uniform1f(uLoc.uPitch, st.pitch);
    gl.uniform1f(uLoc.uSpanScale, spanScale);
    gl.uniform1f(uLoc.uTime, t);
    gl.uniform1f(uLoc.uWaterSpeed, CALHA_CONFIG.waterSpeed);
    gl.uniform2f(uLoc.uMouse, st.mx, st.my);
    gl.uniform1f(uLoc.uFinish, finishId);
    gl.uniform1f(uLoc.uWater, waterFlag);

    gl.drawElements(gl.TRIANGLES, geo.count, gl.UNSIGNED_SHORT, 0);
  }
  requestAnimationFrame(render);
})();
