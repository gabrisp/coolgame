// Laberinto multijugador: el mismo laberinto en cada móvil (sale de la semilla)
// y cada uno ve a los demás moverse. Gana quien llega antes a la salida.
let N = 12; // celdas por lado (ajuste «size»)
let colors = { ink: '#f3f0e8', accent: '#ff6a33', ok: '#2e7d4f', line: 'rgba(120,170,255,.7)' };
const info = document.getElementById('info');
const canvas = document.getElementById('maze');
const ctx = canvas.getContext('2d');
let walls = null, me = null, others = {}, myId = '', started = 0, done = false, showOthers = true;

// same seed, same maze on every phone
function seeded(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
}

// walls[y][x] = { up, right, down, left }: true where there is a wall (depth-first carving)
function makeMaze(rand) {
  const w = Array.from({ length: N }, () => Array.from({ length: N }, () => ({ up: true, right: true, down: true, left: true })));
  const seen = Array.from({ length: N }, () => Array(N).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;
  const dirs = [['up', 0, -1, 'down'], ['right', 1, 0, 'left'], ['down', 0, 1, 'up'], ['left', -1, 0, 'right']];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = dirs.filter(([, dx, dy]) => seen[y + dy]?.[x + dx] === false);
    if (!next.length) { stack.pop(); continue; }
    const [d, dx, dy, back] = next[Math.floor(rand() * next.length)];
    w[y][x][d] = false;
    w[y + dy][x + dx][back] = false;
    seen[y + dy][x + dx] = true;
    stack.push([x + dx, y + dy]);
  }
  return w;
}

function draw() {
  const px = canvas.clientWidth * devicePixelRatio;
  if (canvas.width !== px) canvas.width = canvas.height = px;
  const s = px / N;
  ctx.clearRect(0, 0, px, px);
  ctx.fillStyle = colors.ok;
  ctx.fillRect((N - 1) * s, (N - 1) * s, s, s); // exit
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = Math.max(2, s / 10);
  ctx.beginPath();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = walls[y][x];
    if (c.up) { ctx.moveTo(x * s, y * s); ctx.lineTo((x + 1) * s, y * s); }
    if (c.left) { ctx.moveTo(x * s, y * s); ctx.lineTo(x * s, (y + 1) * s); }
    if (y === N - 1 && c.down) { ctx.moveTo(x * s, (y + 1) * s); ctx.lineTo((x + 1) * s, (y + 1) * s); }
    if (x === N - 1 && c.right) { ctx.moveTo((x + 1) * s, y * s); ctx.lineTo((x + 1) * s, (y + 1) * s); }
  }
  ctx.stroke();
  const dot = (p, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc((p.x + 0.5) * s, (p.y + 0.5) * s, s / 3, 0, 7); ctx.fill(); };
  if (showOthers) for (const p of Object.values(others)) dot(p, colors.line);
  dot(me, colors.accent);
}

function step(d) {
  if (!walls || done || walls[me.y][me.x][d]) return;
  me = { x: me.x + (d === 'right') - (d === 'left'), y: me.y + (d === 'down') - (d === 'up') };
  // the whole state each time: if messages are dropped, the next one fixes it
  parent.postMessage({ type: 'send', data: { x: me.x, y: me.y } }, '*');
  draw();
  if (me.x === N - 1 && me.y === N - 1) finish(true);
}

function finish(arrived) {
  if (done) return;
  done = true;
  // faster is better: the score goes down with every second
  const score = arrived ? Math.max(1, 1000 - Math.round((Date.now() - started) / 100)) : 0;
  info.textContent = arrived ? '¡Fuera! ' + score + ' puntos' : 'Se acabó el tiempo';
  parent.postMessage({ type: 'finish', score }, '*');
}

document.getElementById('pad').addEventListener('pointerdown', (e) => { const d = e.target.dataset.d; if (d) step(d); });
addEventListener('keydown', (e) => { const d = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key]; if (d) { e.preventDefault(); step(d); } });
// swipes on the maze
let touch = null;
canvas.addEventListener('pointerdown', (e) => (touch = [e.clientX, e.clientY]));
canvas.addEventListener('pointerup', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch[0], dy = e.clientY - touch[1];
  touch = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) step(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
addEventListener('resize', () => walls && draw());

addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'start') {
    // the slide's colours and fonts: CSS variables for the page, plain values for the canvas
    const theme = m.theme || {};
    for (const [k, v] of Object.entries(theme)) document.documentElement.style.setProperty('--' + k, v);
    colors = { ...colors, ...Object.fromEntries(Object.entries(theme).filter(([k, v]) => v && k in colors)) };
    const cfg = m.config || {};
    N = { 'pequeño': 8, 'mediano': 12, 'grande': 16 }[cfg.size] || 12;
    showOthers = cfg.showOthers !== false;
    walls = makeMaze(seeded(m.seed));
    myId = m.me;
    me = { x: 0, y: 0 };
    started = Date.now();
    info.textContent = 'Llega a la salida, abajo a la derecha';
    draw();
  }
  if (m.type === 'message' && m.from !== myId && m.data && Number.isInteger(m.data.x) && Number.isInteger(m.data.y)) {
    others[m.from] = { x: m.data.x, y: m.data.y };
    if (walls) draw();
  }
  if (m.type === 'end') finish(false);
});
parent.postMessage({ type: 'ready' }, '*');
