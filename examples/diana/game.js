// Diana: toca el círculo tantas veces como puedas.
// The app sends { type: 'start', seed, config, me, players, theme }; we answer { type: 'finish', score } once.
// config has the duration and this game's own settings (size, hint), set in the editor.
// Multiplayer: { type: 'send', data } reaches the other players as { type: 'message', from, data }.
const info = document.getElementById('info');
const dot = document.getElementById('dot');
let hits = 0, done = false, rand = Math.random;
const names = {}, best = {};
function rivals() {
  const top = Object.entries(best).sort((a, b) => b[1] - a[1])[0];
  return top ? ' · ' + (names[top[0]] || 'Otro') + ': ' + top[1] : '';
}

// same seed, same positions on every phone
function seeded(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
}
function move() {
  // percentages: the frame may still have no size when the game starts
  dot.style.left = (rand() * 85).toFixed(1) + '%';
  dot.style.top = 'calc(10% + ' + (rand() * 75).toFixed(1) + '%)';
}
function finish() {
  if (done) return;
  done = true;
  dot.hidden = true;
  info.textContent = 'Has acertado ' + hits + '. Mira el proyector.';
  parent.postMessage({ type: 'finish', score: hits }, '*');
}
dot.addEventListener('pointerdown', () => {
  if (done) return;
  hits++;
  info.textContent = hits + ' aciertos' + rivals();
  parent.postMessage({ type: 'send', data: { hits } }, '*');
  move();
});

addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'start') {
    rand = seeded(m.seed);
    for (const p of m.players || []) names[p.id] = p.name;
    // the slide's colours and fonts, as CSS variables
    for (const [k, v] of Object.entries(m.theme || {})) document.documentElement.style.setProperty('--' + k, v);
    const cfg = m.config || {};
    document.documentElement.style.setProperty('--size', (cfg.size || 64) + 'px');
    const seconds = Number(cfg.duration) || 30;
    info.textContent = cfg.hint || '¡Toca el círculo!';
    dot.hidden = false;
    move();
    setTimeout(finish, seconds * 1000 - 2000);
  }
  if (m.type === 'message' && m.data && typeof m.data.hits === 'number') {
    best[m.from] = m.data.hits;
    if (!done) info.textContent = hits + ' aciertos' + rivals();
  }
  if (m.type === 'end') finish();
});
parent.postMessage({ type: 'ready' }, '*');
