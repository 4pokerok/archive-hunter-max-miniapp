'use strict';

function mountProfitWave(canvas, reducedMotion) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;

  const vertexSource = `
    attribute vec2 position;
    varying vec2 uv;

    void main() {
      uv = (position + 1.0) * 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `;
  const fragmentSource = `
    precision mediump float;
    varying vec2 uv;
    uniform vec3 palette[5];
    uniform float time;

    float glow(vec2 point, vec2 center, vec2 spread) {
      vec2 distance = (point - center) * spread;
      return exp(-dot(distance, distance));
    }

    void main() {
      vec2 p = uv;
      float t = time * 0.54;
      float crest = 0.56 + 0.22 * sin(p.x * 5.3 - t)
        + 0.09 * cos(p.x * 9.1 + t * 0.65);
      float fold = p.y - crest;

      vec3 back = mix(palette[4], palette[0], smoothstep(0.0, 0.93, p.x));
      back = mix(back, palette[3], 0.78 * glow(p, vec2(0.82 + 0.14 * sin(t), 0.94), vec2(2.4, 2.45)));
      back = mix(back, palette[2], 0.55 * glow(p, vec2(0.64 + 0.26 * cos(t * 0.71), 0.85), vec2(2.9, 3.2)));

      vec3 front = mix(palette[0], palette[1], 0.62 * glow(p, vec2(0.92, 0.31 + 0.16 * sin(t)), vec2(1.7, 2.1)));
      float gleam = exp(-abs(fold) * 9.0) * (0.33 + 0.55 * glow(p, vec2(0.72 + 0.23 * sin(t * 0.78), crest), vec2(3.0, 1.0)));
      front = mix(front, palette[2], gleam);
      vec3 color = mix(front, back, smoothstep(-0.02, 0.032, fold));

      float lowerCrest = 0.21 + 0.12 * sin(p.x * 5.7 + t * 0.68 + 1.5);
      float underglow = (1.0 - smoothstep(-0.15, 0.08, p.y - lowerCrest)) *
        glow(p, vec2(0.73 + 0.14 * cos(t * 0.85), 0.1), vec2(2.1, 1.8));
      color = mix(color, palette[3], 0.75 * underglow);
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function compile(type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (vertex && fragment && program) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (program) gl.deleteProgram(program);
    return;
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const paletteUniform = gl.getUniformLocation(program, 'palette[0]');
  const timeUniform = gl.getUniformLocation(program, 'time');
  const colors = ['--balance-bg', '--balance-a', '--balance-b', '--balance-c', '--balance-dark'];
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  let onScreen = false;
  let lost = false;

  function draw() {
    gl.uniform1f(timeUniform, elapsed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function refresh() {
    if (lost) return;
    const style = getComputedStyle(canvas);
    const palette = colors.flatMap((name) => {
      const color = style.getPropertyValue(name).trim().slice(1);
      return [0, 2, 4].map((offset) => parseInt(color.slice(offset, offset + 2), 16) / 255);
    });
    gl.uniform3fv(paletteUniform, new Float32Array(palette));
    draw();
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (lost || !width || !height) return;
    const scale = Math.min(devicePixelRatio || 1, 1.25, 800 / width, 420 / height);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
    canvas.setAttribute('data-ready', '');
  }

  function animate(now) {
    if (now - previous >= 30) {
      elapsed += Math.min(now - previous, 80) / 1000;
      previous = now;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (lost || !onScreen || document.hidden || reducedMotion.matches) return;
    previous = performance.now();
    frame = requestAnimationFrame(animate);
  }

  function contextLost() {
    lost = true;
    canvas.removeAttribute('data-ready');
    syncMotion();
  }

  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    syncMotion();
  });
  const sizes = new ResizeObserver(resize);
  observer.observe(canvas);
  sizes.observe(canvas);
  document.addEventListener('visibilitychange', syncMotion);
  reducedMotion.addEventListener('change', syncMotion);
  canvas.addEventListener('webglcontextlost', contextLost);

  refresh();
  resize();

  return {
    refresh,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizes.disconnect();
      document.removeEventListener('visibilitychange', syncMotion);
      reducedMotion.removeEventListener('change', syncMotion);
      canvas.removeEventListener('webglcontextlost', contextLost);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
