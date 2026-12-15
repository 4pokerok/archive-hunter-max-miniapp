'use strict';

function prepareNavRefraction(nav) {
  if (!CSS.supports('backdrop-filter', 'url("#nav-refraction")')) return;
  const source = document.querySelector('#nav-refraction-field');
  const map = document.createElement('canvas');
  map.width = 120;
  map.height = 80;
  const ctx = map.getContext('2d');
  if (!source || !ctx) return;
  const image = ctx.createImageData(map.width, map.height);
  const radius = map.height * 0.5;
  const straight = map.width * 0.5 - radius;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const px = x + 0.5 - map.width / 2;
      const py = y + 0.5 - radius;
      const dx = Math.sign(px) * Math.max(0, Math.abs(px) - straight);
      const distance = Math.hypot(dx, py);
      const ramp = Math.max(0, Math.min(1, (distance / radius - 0.53) / 0.47));
      const pull = distance > 0 ? 105 * ramp * ramp / distance : 0;
      const offset = (y * map.width + x) * 4;
      image.data[offset] = 128 - dx * pull;
      image.data[offset + 1] = 128 - py * pull;
      image.data[offset + 2] = 128;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  source.setAttribute('href', map.toDataURL());
  nav.classList.add('has-refraction');
}

function liquidOutline(left, right) {
  const reach = right.x - left.x;
  const angle = Math.min(0.65, reach / (left.radius + right.radius) * 0.88);
  const sine = Math.sqrt(1 - angle * angle);
  const a = left.x + left.radius * angle;
  const b = right.x - right.radius * angle;
  const handle = (b - a) * 0.37;
  const bend = handle * angle / sine;
  const l = left.radius * sine;
  const r = right.radius * sine;

  return [
    `M ${a} ${left.y - l}`,
    `C ${a + handle} ${left.y - l + bend} ${b - handle} ${right.y - r + bend} ${b} ${right.y - r}`,
    `A ${right.radius} ${right.radius} 0 1 1 ${b} ${right.y + r}`,
    `C ${b - handle} ${right.y + r - bend} ${a + handle} ${left.y + l - bend} ${a} ${left.y + l}`,
    `A ${left.radius} ${left.radius} 0 1 1 ${a} ${left.y - l}`,
    'Z',
  ].join(' ');
}

function mountNavLens(nav, reducedMotion) {
  const carrier = document.createElement('span');
  carrier.className = 'nav-droplet';
  carrier.setAttribute('aria-hidden', 'true');
  carrier.innerHTML = '<span class="nav-droplet-surface"></span><svg class="nav-droplet-edge" focusable="false"><path fill="none" stroke="url(#nav-liquid-rim)" stroke-width="1"/></svg>';
  nav.prepend(carrier);
  nav.classList.add('has-droplet');
  prepareNavRefraction(nav);

  const surface = carrier.querySelector('.nav-droplet-surface');
  const edge = carrier.querySelector('svg');
  const rim = edge.querySelector('path');
  const refraction = document.querySelector('#nav-refraction-strength');
  const count = nav.querySelectorAll('a').length;
  const last = count - 1;
  let geometry;
  let position = 0;
  let destination = 0;
  let trail = 0;
  let velocity = 0;
  let lift = 0;
  let tracking = false;
  let pressed = false;
  let frame = 0;
  let lastFrame = 0;
  let initialized = false;

  function paint() {
    if (!geometry) return;
    const { slot, padding, middle, radius } = geometry;
    const headAt = Math.max(0, Math.min(last, position));
    const trailAt = Math.max(0, Math.min(last, trail));
    const tension = Math.min(1, Math.abs(headAt - trailAt) / 0.77);
    const head = {
      x: padding + slot * (headAt + 0.5),
      y: middle - tension * (2 + 3 * lift),
      radius: radius * (1 + 0.075 * lift),
    };
    const tail = {
      x: padding + slot * (trailAt + 0.5),
      y: middle + tension * 2.5,
      radius: head.radius * (1 - 0.32 * tension),
    };
    const x = Math.floor(Math.min(head.x - head.radius, tail.x - tail.radius)) - 2;
    const y = Math.floor(Math.min(head.y - head.radius, tail.y - tail.radius)) - 2;
    const width = Math.ceil(Math.max(head.x + head.radius, tail.x + tail.radius) - x) + 2;
    const height = Math.ceil(Math.max(head.y + head.radius, tail.y + tail.radius) - y) + 2;
    head.x -= x;
    head.y -= y;
    tail.x -= x;
    tail.y -= y;
    const path = head.x < tail.x ? liquidOutline(head, tail) : liquidOutline(tail, head);
    carrier.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    carrier.style.width = `${width}px`;
    carrier.style.height = `${height}px`;
    carrier.style.setProperty('--drop-light', `${50 + 21 * tension * Math.sign(head.x - tail.x)}%`);
    surface.style.clipPath = `path("${path}")`;
    edge.setAttribute('viewBox', `0 0 ${width} ${height}`);
    rim.setAttribute('d', path);
    if (nav.classList.contains('has-refraction')) refraction.setAttribute('scale', Math.round(20 + 15 * tension + 4 * lift));
  }

  function measure() {
    if (!nav.clientWidth || !nav.clientHeight) {
      geometry = undefined;
      return;
    }
    const padding = parseFloat(getComputedStyle(nav).paddingLeft);
    const slot = (nav.clientWidth - 2 * padding) / count;
    const middle = nav.clientHeight / 2;
    geometry = { padding, slot, middle, radius: Math.min(middle - 7, slot * 0.42) };
    paint();
  }

  function keepTailClose() {
    trail = Math.max(position - 0.78, Math.min(position + 0.78, trail));
  }

  function tick(now) {
    frame = 0;
    const delta = Math.min(0.028, (now - lastFrame) / 1000);
    lastFrame = now;
    if (!tracking) {
      velocity += ((destination - position) * 390 - velocity * 30) * delta;
      position += velocity * delta;
    }
    keepTailClose();
    trail += (position - trail) * (1 - Math.exp(-delta * (tracking ? 9 : 12)));
    lift += ((pressed ? 1 : 0) - lift) * (1 - Math.exp(-delta * 15));

    const settled = Math.abs(position - destination) < 0.0015 && Math.abs(velocity) < 0.023;
    const settledTail = Math.abs(trail - position) < 0.003 && Math.abs((pressed ? 1 : 0) - lift) < 0.005;
    if (!tracking && settled && settledTail) {
      position = trail = destination;
      velocity = 0;
      lift = pressed ? 1 : 0;
      paint();
      return;
    }
    paint();
    if (!tracking || !settledTail) frame = requestAnimationFrame(tick);
  }

  function animate() {
    if (frame || reducedMotion.matches || !geometry) return;
    lastFrame = performance.now();
    frame = requestAnimationFrame(tick);
  }

  new ResizeObserver(measure).observe(nav);
  measure();

  return {
    press() {
      pressed = true;
      animate();
    },
    release() {
      pressed = false;
      tracking = false;
      animate();
    },
    follow(next) {
      carrier.hidden = false;
      if (!initialized) {
        initialized = true;
        trail = next;
      }
      position = next;
      velocity = 0;
      tracking = true;
      if (reducedMotion.matches) trail = next;
      keepTailClose();
      paint();
      animate();
    },
    settle(index) {
      pressed = false;
      tracking = false;
      if (index < 0) {
        cancelAnimationFrame(frame);
        frame = 0;
        initialized = false;
        carrier.hidden = true;
        return;
      }
      carrier.hidden = false;
      destination = index;
      if (!initialized || reducedMotion.matches || !geometry) {
        initialized = true;
        position = trail = index;
        velocity = lift = 0;
        paint();
        return;
      }
      animate();
    },
  };
}

{
  const controls = '.button, .icon-button, .account, .top-search, .theme-button, .quick-action, .filter, .segmented button, .palette-option';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let reflection;
  let frame = 0;

  function followLight(event) {
    if (reducedMotion.matches || (event.type === 'pointermove' && event.pointerType === 'touch')) return;
    const control = event.target.closest(controls);
    if (!control) return;
    reflection = { control, x: event.clientX, y: event.clientY };
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const { control, x, y } = reflection;
      const bounds = control.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      control.style.setProperty('--glint-x', `${(x - bounds.left) / bounds.width * 100}%`);
      control.style.setProperty('--glint-y', `${(y - bounds.top) / bounds.height * 100}%`);
    });
  }

  document.addEventListener('pointerdown', followLight, { passive: true });
  document.addEventListener('pointermove', followLight, { passive: true });
}
