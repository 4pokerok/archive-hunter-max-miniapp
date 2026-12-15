'use strict';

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
