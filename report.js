const $ = id => document.getElementById(id);
const id = new URLSearchParams(location.search).get('id');
const key = 'n_' + id;
let data = null;

const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function md(src) { // minimal Markdown → HTML
  let html = '', inList = false;
  for (const raw of src.split('\n')) {
    let l = esc(raw).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
    const h = l.match(/^(#{1,4})\s+(.*)/), li = l.match(/^\s*[-*]\s+(\[[ x]\]\s*)?(.*)/);
    if (li) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${li[1] ? '☐ ' : ''}${li[2]}</li>`; continue; }
    if (inList) { html += '</ul>'; inList = false; }
    if (h) html += `<h${h[1].length + 1}>${h[2]}</h${h[1].length + 1}>`;
    else if (l.trim()) html += `<p>${l}</p>`;
  }
  return html + (inList ? '</ul>' : '');
}

let tick = null;
const ago = ms => { const x = Math.round(ms / 1000); return x < 60 ? x + 's' : Math.floor(x / 60) + 'm ' + (x % 60) + 's'; };
function renderStatus() {
  const box = $('status'), d = data;
  if (!d || !d.status) { box.className = 'status'; box.hidden = true; return; }
  box.hidden = false; box.className = 'status ' + d.status;
  const now = d.finished || Date.now(), steps = d.steps || [];
  const head = d.status === 'working' ? `<span class="spin"></span><b>AI is writing your notes…</b> <span class="t">${ago(now - (d.begun || now))}</span>`
    : d.status === 'done' ? `✅ <b>Notes ready</b> <span class="t">took ${ago(now - (d.begun || now))}</span>`
    : `⚠ <b>Couldn't generate notes</b> — click <b>↻ Regenerate</b> to try again`;
  const log = steps.map((x, i) => `<li class="${i === steps.length - 1 && d.status === 'working' ? 'cur' : ''}">${esc(x.msg)}</li>`).join('');
  box.innerHTML = head + (d.status === 'working' ? '<div class="bar"><i></i></div>' : '') + `<ul class="log">${log}</ul>`
    + (d.status === 'error' ? `<pre class="err">${esc(d.error || '')}</pre>` : '');
  clearInterval(tick);
  if (d.status === 'working') tick = setInterval(renderStatus, 1000);
}
function render() {
  if (!data) { $('notes').innerHTML = '<p><span class="spin"></span>Starting…</p>'; return; }
  const t = data.transcript;
  $('title').textContent = `Meeting notes — ${t.meetingId} (${new Date(t.startedAt).toLocaleString()})`;
  $('tx').textContent = formatTranscript(t);
  document.title = (data.status === 'working' ? '⏳ ' : data.status === 'error' ? '⚠ ' : '✅ ') + 'Meeting notes';
  for (const b of ['send', 'copy', 'dl']) $(b).disabled = data.status !== 'done';
  $('retry').disabled = data.status === 'working';
  $('retry').textContent = data.status === 'working' ? '⏳ Working…' : '↻ Regenerate';
  renderStatus();
  if (data.status === 'working') $('notes').innerHTML = '<div class="skel"><i></i><i></i><i></i><i></i></div>';
  else if (data.status === 'error') $('notes').innerHTML = '';
  else $('notes').innerHTML = md(data.notes || '');
}

async function load() { data = (await chrome.storage.local.get(key))[key]; render(); }
chrome.storage.onChanged.addListener(c => { if (c[key]) { data = c[key].newValue; render(); } });
load();

function section(name) {
  const m = (data.notes || '').match(new RegExp(`##\\s*${name}[\\s\\S]*?(?=\\n##\\s|$)`, 'i'));
  return m ? m[0].trim() : '';
}

$('send').onclick = async () => {
  if (data?.status !== 'done') return flash('Notes not ready yet');
  const s = await getSettings();
  const t = data.transcript;
  const subject = `Meeting notes – ${t.meetingId} – ${new Date(t.startedAt).toLocaleDateString()}`;
  let body = data.notes;
  if (body.length > 7000) {
    body = `${section('TL;DR')}\n\n${section('Action Items')}\n\n(Full detailed notes attached as .md file.)`;
    flash('Long notes: email has TL;DR + actions — attach the .md from Downloads/meet-transcripts');
  }
  const url = 'https://mail.google.com/mail/?view=cm&fs=1' +
    `&to=${encodeURIComponent(s.email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.open(url, '_blank');
};
$('copy').onclick = async () => { await navigator.clipboard.writeText(data?.notes || ''); flash('✓ Copied to clipboard'); };
$('dl').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data?.notes || ''], { type: 'text/markdown' }));
  a.download = `${id}_notes.md`; a.click();
};
$('retry').onclick = () => { if (data?.transcript && data.status !== 'working') chrome.runtime.sendMessage({ type: 'regen', transcript: data.transcript }); };
function flash(m) { $('msg').textContent = m; setTimeout(() => $('msg').textContent = '', 5000); }
