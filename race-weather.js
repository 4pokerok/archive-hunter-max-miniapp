'use strict';

class RaceWeather extends HTMLElement {
  connectedCallback() {
    this.canvas = document.createElement('canvas');
    this.replaceChildren(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.root = this.closest('.plate-arcade');
    this.dialog = this.root.querySelector('.legend-scene');
    this.rear = this.hasAttribute('rear');
    this.photo = this.parentElement.querySelector('img');
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.width = this.rear ? 1774 : 2060;
    this.height = this.rear ? 887 : 763;
    this.time = 0;
    this.speed = 1;
    this.drops = Array.from({length: 580}, () => ({
      phase: Math.random(), drift: Math.random(), lift: Math.random(), depth: Math.random()
    }));
    this.resize = new ResizeObserver(() => {
      const ratio = Math.min(1, this.clientWidth * Math.min(devicePixelRatio, 2) / this.width);
      this.sprayScale = this.clientWidth < 720 ? 1.65 : 1;
      this.canvas.width = Math.round(this.width * ratio);
      this.canvas.height = Math.round(this.height * ratio);
      this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    });
    this.resize.observe(this);
    this.visibility = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.update();
    });
    this.visibility.observe(this);
    this.observer = new MutationObserver(this.update);
    this.observer.observe(this.dialog, { attributes: true, attributeFilter: ['open'] });
    this.motion.addEventListener('change', this.update);
    document.addEventListener('visibilitychange', this.update);
  }

  disconnectedCallback() {
    this.resize.disconnect();
    this.visibility.disconnect();
    this.observer.disconnect();
    this.motion.removeEventListener('change', this.update);
    document.removeEventListener('visibilitychange', this.update);
    cancelAnimationFrame(this.frame);
  }

  update = () => {
    cancelAnimationFrame(this.frame);
    if (!this.isConnected || !this.visible || document.hidden || this.motion.matches || this.rear !== this.dialog.open) {
      this.ctx.clearRect(0, 0, this.width, this.height);
      return;
    }
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  };

  draw = now => {
    this.frame = requestAnimationFrame(this.draw);
    const dt = (now - this.last) / 1000;
    if (dt < .015 || !this.photo.naturalWidth) return;
    this.last = now;
    const target = this.root.hasAttribute('data-spinning') ? 1.8 : 1 + (this.root.throttle || 0) * .85;
    this.speed += (target - this.speed) * Math.min(1, dt * 5);
    this.time += Math.min(.05, dt) * this.speed;
    const c = this.ctx;
    c.clearRect(0, 0, this.width, this.height);
    if (!this.rear) {
      this.wheel(778, 451, 29, 83);
      this.wheel(1166, 489, 56, 114);
      this.road();
    }
    this.spray();
  };

  wheel(x, y, rx, ry) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    c.beginPath();
    c.arc(0, 0, 1, 0, Math.PI * 2);
    c.clip();
    c.rotate(-this.time * 9.5);
    c.drawImage(this.photo, x - rx, y - ry, rx * 2, ry * 2, -1, -1, 2, 2);
    const finish = c.createLinearGradient(0, -.92, 0, 0);
    finish.addColorStop(0, '#f4f4f496');
    finish.addColorStop(.38, '#49494990');
    finish.addColorStop(1, '#101010');
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.fillStyle = finish;
      c.beginPath();
      c.moveTo(-.08, -.12);
      c.lineTo(.01, -.93);
      c.lineTo(.18, -.91);
      c.lineTo(.035, -.12);
      c.fill();
    }
    c.fillStyle = '#171717';
    c.beginPath();
    c.arc(0, 0, .17, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  road() {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const t = (this.time * .86 + i / 5) % 1;
      const z = .08 + 1.85 * t ** 2;
      c.save();
      c.translate(300, 346);
      c.scale(z, z);
      c.rotate(-.38);
      c.globalAlpha = .68 * Math.sin(t * Math.PI);
      c.fillStyle = 'white';
      c.fillRect(468, -17, 108, 10);
      c.restore();
    }
    for (let i = 0; i < 42; i++) {
      const d = this.drops[i];
      const z = ((this.time * .95 + d.phase) % 1) ** 2;
      const x = 340 + z * 1800;
      const y = 425 + z * (342 + d.lift * 450);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 360 * z, y + (y - 425) * .2);
      c.lineWidth = 1 + d.depth * 4;
      c.strokeStyle = 'white';
      c.globalAlpha = .34 * Math.sin(z * Math.PI);
      c.stroke();
    }
    c.restore();
  }

  spray() {
    const c = this.ctx;
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = this.rear ? '#ffe4ae' : '#f1f6ff';
    for (let i = 0; i < this.drops.length; i++) {
      const { phase, drift, lift, depth } = this.drops[i];
      const life = (phase + this.time * (1.45 + depth)) % 1;
      let x, y, dx, dy;
      if (i < 145) {
        x = (drift * this.width + this.time * (this.rear ? 66 : 940) * (1 + depth)) % this.width;
        y = (phase * this.height + this.time * (480 + 360 * depth)) % this.height;
        dx = (this.rear ? 3 : 55) * depth * this.speed;
        dy = 20 * depth;
        c.globalAlpha = (.08 + depth * .24) * (this.rear ? .52 : 1);
      } else {
        const far = i % 4 === 0;
        const sign = this.rear && i % 2 ? -1 : 1;
        const scale = this.rear ? 1 : far ? .54 : 1;
        const travel = (95 + 615 * drift) * scale;
        const arc = (30 + lift ** 3 * (this.rear ? 270 : 175)) * scale;
        const originX = this.rear ? 887 + sign * 535 : far ? 802 : 1202;
        const originY = this.rear ? 867 : far ? 550 : 634;
        x = originX + sign * (life * travel + depth * 65);
        y = originY - 4 * arc * life * (1 - life) + (this.rear ? 0 : life * travel * .17);
        dx = sign * travel * .022;
        dy = -4 * arc * (1 - 2 * life) * .022;
        c.globalAlpha = (.32 + .6 * depth) * (1 - life);
      }
      c.lineWidth = (.8 + depth * 2.8) * this.sprayScale;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + dx, y + dy);
      c.stroke();
    }
    c.restore();
  }
}

customElements.define('race-weather', RaceWeather);
