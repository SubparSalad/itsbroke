// The public window into the café. Reads one snapshot file and shows it. It has no way to change anything.
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const label = { working: 'Working', blocked: 'Blocked', idle: 'Idle', error: 'Error', complete: 'Finished', bug_hunting: 'Fixing a bug' };
const tone = { working: 'ok', complete: 'ok', blocked: 'warn', bug_hunting: 'warn', error: 'bad', idle: 'off' };
const day = t => isNaN(Date.parse(t)) ? 'not recorded' : new Date(t).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const list = v => Array.isArray(v) ? v : [];
let cafe = null, agents = [], projects = [], opener = null;
const plates = new Map();

function show(d) {
  agents = list(d.agents).map((a, i) => ({ ...a, id: `a${i}-${a.name}`, status: label[a.status] ? a.status : 'idle' }));
  projects = list(d.projects).map((p, i) => ({ ...p, id: 'p' + i }));
  const n = s => agents.filter(a => a.status === s).length, many = (k, w) => `${k} ${k === 1 ? w : w + 's'}`;
  $('lead').textContent = agents.length || projects.length ? `${many(agents.length, 'agent')} and ${many(projects.length, 'project')} on show, ${n('working')} working` : 'The café is open, but nothing has been put on show yet.';
  $('when').textContent = d.generated_at ? `Snapshot from ${day(d.generated_at)}` : '';
  $('agents').innerHTML = agents.map(a => `<li><div><b>${esc(a.name)}</b><small>${esc(a.role)}</small></div><div class="c-${tone[a.status]}"><span class="st">${label[a.status]}</span>${Number.isFinite(a.progress) ? `, ${a.progress}%` : ''}<small>Last report: ${esc(day(a.last_update))}</small></div></li>`).join('') || '<li>No agents are on show.</li>';
  $('projects').innerHTML = projects.map(p => `<li><div><b>${esc(p.title)}</b><small>${esc(p.public_summary)}</small></div><div>${esc(p.status)}</div></li>`).join('') || '<li>No projects are on show.</li>';
  for (const p of plates.values()) p.el.remove(); plates.clear(); close();
  for (const a of agents) {
    const el = document.createElement('button'); el.className = 'plate c-' + tone[a.status];
    el.innerHTML = `<b>${esc(a.name)}</b><span class="st">${label[a.status]}</span>`; el.onclick = () => open('agent', a.id);
    $('plates').append(el); plates.set(a.id, { el, w: el.offsetWidth, h: el.offsetHeight });
  }
  const stuck = n('blocked'), broken = n('error'), bugs = n('bug_hunting');
  const health = !agents.length ? 'off' : broken ? 'bad' : stuck ? 'warn' : 'ok';
  cafe?.update({ records: { projects: projects.map(p => ({ id: p.id, title: p.title, status: p.status, category: p.category })), ideas: [], waiting: 0 },
    agents: agents.map(a => ({ id: a.id, status: a.status, live: true })), health,
    wall: { title: !agents.length ? 'Nothing on show yet' : { ok: 'No problems recorded', warn: 'Someone is stuck', bad: 'Something broke' }[health],
      cells: [{ n: n('working'), label: 'working' }, { n: stuck, label: 'blocked', hot: stuck }, { n: broken + bugs, label: 'errors and bugs', hot: broken + bugs }, { n: n('complete'), label: 'finished' }],
      foot: d.generated_at ? `Snapshot from ${day(d.generated_at)}` : '' } });
}

function open(kind, id) {
  const it = (kind === 'agent' ? agents : projects).find(x => x.id === id); if (!it) return close();
  const c = $('card'); opener = document.activeElement;
  c.innerHTML = kind === 'agent'
    ? `<h3>${esc(it.name)}</h3><p>${esc(it.role)}</p><p class="c-${tone[it.status]} st">${label[it.status]}</p><p>${Number.isFinite(it.progress) ? `Progress ${it.progress}%. ` : ''}Last report: ${esc(day(it.last_update))}</p>`
    : `<h3>${esc(it.title)}</h3><p>${esc(it.status)}</p><p>${esc(it.public_summary)}</p>`;
  const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Close'; b.onclick = close; c.append(b); c.hidden = false; c.focus();
}
function close() { const c = $('card'); if (c.hidden) return; c.hidden = true; cafe?.select(null); opener?.focus?.({ preventScroll: true }); }

function place(points, W, H) {
  const done = [];
  for (const q of points.sort((a, b) => b.y - a.y)) {
    const p = plates.get(q.id); if (!p) continue;
    const off = q.x < -20 || q.x > W + 20 || q.y < 0 || q.y > H + 40 || q.z > 1; p.el.style.visibility = off ? 'hidden' : 'visible'; if (off) continue;
    const x = Math.max(6, Math.min(W - p.w - 6, q.x - p.w / 2)); let y = q.y - p.h;
    for (let k = 0; k < 12; k++) { const hit = done.find(d => x < d.x + d.w + 4 && x + p.w + 4 > d.x && y < d.y + d.h + 4 && y + p.h + 4 > d.y); if (!hit) break; y = hit.y - p.h - 5; }
    y = Math.max(4, y); done.push({ x, y, w: p.w, h: p.h }); p.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
}

try {
  // Only agents and project posters open. Anything else in the room is scenery.
  cafe = createCafe($('cv'), { onPick: a => a && (a.kind === 'agent' || a.kind === 'project') ? open(a.kind, a.id) : close(), onProject: place, onNear: () => {}, onWalk: () => {}, audience: 'public' });
  const still = matchMedia('(prefers-reduced-motion: reduce)'); cafe.motion(!still.matches); still.addEventListener('change', e => cafe.motion(!e.matches));
  document.fonts?.load('40px Monoton').then(() => document.fonts.load('700 40px Rubik')).then(() => cafe.refreshText()).catch(() => {});
} catch (e) { console.warn('3D view unavailable', e); document.body.classList.add('minimal'); }
$('zones').onclick = e => { const z = e.target.dataset.z; if (z) cafe?.focus(z); };
$('tl').onclick = () => cafe?.turn(-.35); $('tr').onclick = () => cafe?.turn(.35); $('zi').onclick = () => cafe?.zoom(.8); $('zo').onclick = () => cafe?.zoom(1.25);
addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

const get = async f => { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
get('data.json').then(async real => {
  show(real);
  // sample.json exists only in the owner's private preview, never in a public build.
  if (!document.body.dataset.preview) return;
  const sample = await get('sample.json'), box = $('sampleSwitch'), b = document.createElement('button'); let on = false;
  b.className = 'btn'; b.textContent = 'Preview with sample data'; box.append(b); box.hidden = false;
  b.onclick = () => { on = !on; $('sampleBar').hidden = !on; show(on ? sample : real); b.textContent = on ? 'Back to the real snapshot' : 'Preview with sample data'; scrollTo(0, 0); };
}).catch(e => { console.warn(e); $('lead').textContent = 'The café record could not be loaded just now.'; cafe?.update({ agents: [], health: 'off', records: {}, wall: { title: 'No record', cells: [], foot: '' } }); });
}
