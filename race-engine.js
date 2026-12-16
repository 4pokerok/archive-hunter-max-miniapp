'use strict';

const raceEngine = (() => {
  // Time, crankshaft RPM, throttle, mix level.
  const curves = {
    idle: [[0, 960, .12, 0], [.16, 1130, .21, .19], [.44, 870, .08, .13], [1.5, 895, .08, .11], [3, 840, .06, 0]],
    rev: [[0, 980, .32, .3], [.42, 3420, .73, .55], [.96, 7200, .94, .72],
      [1.05, 7300, .36, .51], [1.46, 3950, .16, .45], [1.92, 1020, .24, .3]],
    launch: [[0, 1250, .76, .5], [.1, 2370, 1, .84], [.32, 5900, 1, .81], [.38, 6620, .85, .72],
      [.415, 6200, .04, .25], [.51, 3830, .84, .71], [.72, 5240, .62, .62], [.83, 4800, .06, .23], [1.35, 1360, .12, 0]],
    pull: [[0, 2410, .5, .45], [.18, 4090, .9, .74], [.34, 6250, 1, .78], [.395, 6300, .08, .28],
      [.47, 3720, .74, .6], [.64, 4780, .54, .45], [.76, 3700, .1, .21], [1.1, 1330, .05, 0]],
    boost: [[0, 5500, .95, .65], [.13, 7260, 1, .84], [.185, 6600, .05, .3], [.27, 4010, .88, .8],
      [.49, 5900, 1, .85], [.605, 6320, .12, .43], [.93, 2680, .07, .16], [1.2, 1300, .06, 0]],
    legend: [[0, 2070, .7, .07], [.34, 3870, .94, .31], [.58, 5840, 1, .6], [.68, 6400, .08, .4],
      [.8, 4270, .95, .85], [1.03, 5850, 1, 1], [1.16, 6060, .4, .94], [1.32, 3370, .05, .39],
      [1.66, 1940, .14, .26], [2.4, 880, .09, .19], [3.8, 870, .1, 0]],
    coast: [[0, 3430, .6, .38], [.09, 4070, .18, .46], [.36, 1850, .1, .22], [.94, 910, .06, 0]],
  };
  const rate = 24000;
  const samples = new Map();
  let active;
  const mix = (a, b, t) => a + (b - a) * t;

  function render(name) {
    const keys = curves[name];
    const pcm = new Float32Array(Math.round(keys.at(-1)[0] * rate));
    const exhaust = new Float32Array(pcm.length);
    const banks = [1, .56, .87, .4, .53, 1, .5, .84];
    let crank = 0, index = 1, shot = 0, air = 0, low = 0, body = 0, pipe = 0;
    let flutter = 0, pressure = 0, hiss = 0, turbo = 0, previous = 0;
    let seed = 173, rumble = 0, exhaustNoise = 0, throttleNoise = 0, pop = 0;
    function noise() {
      seed = Math.imul(1664525, seed) + 1013904223 | 0;
      return seed / 2147483648;
    }
    for (let i = 0; i < pcm.length; i++) {
      const t = i / rate;
      if (t > keys[index][0]) index++;
      const a = keys[index - 1], b = keys[index];
      const f = (t - a[0]) / (b[0] - a[0]);
      const load = mix(a[2], b[2], f);
      const volume = mix(a[3], b[3], f);
      const rpm = mix(a[1], b[1], f) + 14 * Math.sin(37 * t) + 9 * Math.sin(103 * t);
      const random = noise();
      rumble += .004 * (random - rumble);
      const last = Math.floor(crank);
      crank += rpm * (1 + rumble * .23) / (15 * rate);
      if (last !== Math.floor(crank)) {
        shot = banks[Math.floor(crank) % 8] * (.97 + random * .25);
        if (pressure - load > .36 && random > .74) pop = .5;
      }
      // Individual exhaust pulses feed a short resonant pipe and a slower intake chamber.
      shot *= .966 - load * .028;
      air += .34 * (random - air);
      const pulse = shot * (1 + .68 * air) + random * (.006 + load * .02);
      low += .015 * (pulse - low);
      const dry = pulse - low;
      exhaust[i] = dry + .54 * (exhaust[i - 155] || 0) - .22 * (exhaust[i - 67] || 0);
      body += .082 * (dry - body);
      pipe += (.14 + .22 * load) * (exhaust[i] - pipe);
      pressure += (load - pressure) * .00044;
      const release = Math.max(0, pressure - load);
      flutter += (.018 + .052 * release) * (random - flutter);
      hiss += .56 * (random - hiss);
      turbo += (380 + rpm * .142) * 2 * Math.PI / rate;
      const wastegate = release * (.6 + .4 * Math.sin(t * 128)) * (hiss - flutter);
      const engine = Math.tanh(3.2 * body + 1.36 * pipe + dry * load * .72);
      exhaustNoise += .079 * (random - exhaustNoise);
      throttleNoise += .46 * (random - throttleNoise);
      pop *= .994;
      const wind = (.06 + load * .27) * exhaustNoise + (.04 + .22 * shot + pop) * (throttleNoise - exhaustNoise);
      const raw = engine * .48 + .74 * wastegate + .027 * pressure * Math.sin(turbo) + wind;
      previous += .007 * (raw - previous);
      const fade = Math.min(1, i / 230, (pcm.length - i) / 420);
      pcm[i] = (raw - previous) * volume * fade;
    }
    return pcm;
  }

  function stop(fade = .045) {
    if (!active) return;
    const { source, gain, context } = active;
    active = null;
    gain.gain.setTargetAtTime(0, context.currentTime, fade / 4);
    source.stop(context.currentTime + fade);
  }

  function play(context, output, name) {
    if (!context || !output || document.hidden) return;
    if (!samples.has(name)) {
      const data = render(name);
      const buffer = context.createBuffer(2, data.length, rate);
      const echo = name === 'legend' ? .26 : .1;
      for (let channel = 0; channel < 2; channel++) {
        const track = buffer.getChannelData(channel);
        const delay = channel ? 1799 : 1147;
        for (let i = 0; i < data.length; i++) {
          track[i] = data[i] + echo * (track[i - delay] || 0);
        }
      }
      samples.set(name, buffer);
    }
    stop();
    const source = context.createBufferSource();
    source.buffer = samples.get(name);
    source.loop = name === 'rev';
    const gain = context.createGain();
    source.connect(gain).connect(output);
    active = { context, source, gain };
    source.onended = () => {
      if (active?.source === source) active = null;
      source.disconnect();
      gain.disconnect();
    };
    source.start();
  }

  function revLevel(elapsed) {
    const t = elapsed / 1000 % curves.rev.at(-1)[0];
    const i = curves.rev.findIndex(key => key[0] > t);
    const a = curves.rev[i - 1], b = curves.rev[i];
    return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0]));
  }

  return { play, stop, revLevel };
})();
