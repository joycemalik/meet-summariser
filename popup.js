let current = null;
const $ = id => document.getElementById(id);
const fmt = t => t.entries.map(e => `[${e.time}] ${e.speaker}: ${e.text}`).join('\n') || '(no captions yet — make sure CC is on)';
async function refresh() {
  const { recording = true } = await chrome.storage.local.get('recording');
  $('toggle').textContent = recording ? 'Pause' : 'Start';
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith('https://meet.google.com/')) { $('st').textContent = recording ? 'armed' : 'paused'; return; }
  chrome.tabs.sendMessage(tab.id, { type: 'get' }, r => {
    if (chrome.runtime.lastError || !r) return;
    current = r;
    $('st').textContent = !recording ? 'paused' : r.inCall ? '● recording' : 'waiting for call to start';
    const o = $('out'), atBottom = o.scrollTop + o.clientHeight >= o.scrollHeight - 5;
    o.textContent = fmt(r); if (atBottom) o.scrollTop = o.scrollHeight;
  });
}
$('toggle').onclick = async () => {
  const { recording = true } = await chrome.storage.local.get('recording');
  await chrome.storage.local.set({ recording: !recording }); refresh();
};
$('notes').onclick = () => {
  if (!current) return hint('Open a Google Meet tab first');
  if (!current.entries.length) return hint('No captions captured yet — turn on CC');
  chrome.runtime.sendMessage({ type: 'notes', transcript: current }); hint('');
};
$('dl').onclick = () => current ? (chrome.runtime.sendMessage({ type: 'save', transcript: current }), hint('Saved to Downloads/meet-transcripts')) : hint('Open a Google Meet tab first');
function hint(m) { $('hint').textContent = m; }
async function showJob() {
  const all = await chrome.storage.local.get(null);
  const jobs = Object.entries(all).filter(([k]) => k.startsWith('n_') && all[k].begun).sort((a, b) => b[1].begun - a[1].begun);
  const el = $('job');
  if (!jobs.length) { el.hidden = true; return; }
  const [k, j] = jobs[0], last = (j.steps || []).slice(-1)[0]?.msg || '';
  el.hidden = false; el.className = j.status;
  el.innerHTML = j.status === 'working' ? `<span class="spin"></span><b>Writing notes…</b> ${Math.round((Date.now() - j.begun) / 1000)}s<br><small>${last.replace(/</g, '&lt;')}</small>`
    : j.status === 'done' ? `✅ <b>Notes ready</b> for ${k.slice(2)} — click to open` : `⚠ <b>Notes failed</b> for ${k.slice(2)} — click for details`;
  el.onclick = () => chrome.tabs.create({ url: `report.html?id=${encodeURIComponent(k.slice(2))}` });
}
setInterval(showJob, 1000); showJob();
$('clr').onclick = async () => {
  const all = await chrome.storage.local.get(null);
  await chrome.storage.local.remove(Object.keys(all).filter(k => /^(t|n)_/.test(k)));
};
refresh(); setInterval(refresh, 1000);
