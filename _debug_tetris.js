// Headless harness for the Tetris AI
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
let tetrisSrc = scripts.find(s => s.includes('tetris-board'));

const CAND = [
  "if (self.__cand++ < 30) console.log('CAND t', pieceType, 'r', r, 'x', x, 'f', f.toFixed(1));",
  "            if (!best || f > best.f) best = { f: f, x: x, rots: r, sim: s };"
].join('\n            ');
tetrisSrc = tetrisSrc.replace(
  "if (!best || f > best.f) best = { f: f, x: x, rots: r, sim: s };", CAND
);

function stubEl() {
  const el = {
    listeners: {}, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    parentElement: null, clientWidth: 400, clientHeight: 800, scrollWidth: 0, scrollHeight: 0, offsetWidth: 100,
    addEventListener(t, f) { (this.listeners[t] ||= []).push(f); },
    removeEventListener() {}, getContext() { return ctxStub; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 800 }; },
    getAnimations() { return []; }, animate() { return {}; }, querySelectorAll() { return []; },
    querySelector() { return null; }, click() { (this.listeners.click || []).forEach(f => f()); },
    appendChild() {}, focus() {}, setAttribute() {}, getAttribute() { return null; },
  };
  return el;
}

const ctxStub = new Proxy({}, {
  get: (t, k) => {
    if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (k === 'getImageData') return () => ({ data: [0, 0, 0, 255] });
    return typeof k === 'string' ? (() => {}) : undefined;
  },
  set: () => true
});

const elements = {};
const ids = ['tetris-board', 'tetris-preview', 'tetris-overlay', 'tetris-start', 'tetris-score',
  'tetris-lines', 'tetris-level', 'tetris-ai-toggle', 'tetris-restart', 'panel-tetris'];
ids.forEach(id => {
  const el = stubEl();
  el.parentElement = stubEl();
  elements[id] = el;
});
elements['tetris-ai-toggle'].checked = true;
const panel = elements['panel-tetris'];
panel.hidden = false;
panel.querySelectorAll = () => [];
const startBtn = elements['tetris-start'];

const documentStub = {
  getElementById: id => elements[id] || stubEl(),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  createElement: () => stubEl(),
};
let rafCb = null;
const sandbox = {
  document: documentStub,
  window: { addEventListener() {}, matchMedia: () => ({ matches: false }), innerHeight: 800, scrollY: 0, scrollTo() {} },
  requestAnimationFrame: cb => { rafCb = cb; return 1; },
  localStorage: { getItem: () => null, setItem() {} },
  location: { hash: '', protocol: 'http:' },
  history: { replaceState() {} },
  MutationObserver: class { observe() {} },
  IntersectionObserver: class { observe() {} unobserve() {} },
  navigator: { gpu: null },
  performance: { now: () => Date.now() },
  console,
};
sandbox.window.document = documentStub;
sandbox.self = sandbox;

const vm = require('vm');
const ctx = vm.createContext(sandbox);
vm.runInContext(tetrisSrc, ctx);

startBtn.click();

let ts = 0;
let gameOverSeen = false;
for (let frame = 0; frame < 300000; frame++) {
  sandbox.__frame = frame;
  ts += 16;
  const cb = rafCb; rafCb = null;
  try { cb && cb(ts); } catch (e) { console.log('THROW at frame', frame, e); break; }
  if (startBtn.textContent && /Play again/.test(startBtn.textContent)) { console.log('GAME OVER at frame', frame, startBtn.textContent); gameOverSeen = true; break; }
}
if (!gameOverSeen) console.log('survived all frames; score=', elements['tetris-score'].textContent);
