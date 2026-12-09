// Auto-records Meet captions while in a call; reports when the call ends.
let recording = false, entries = [], inCall = false, ended = false;
const meetingId = location.pathname.slice(1) || 'meet';
let startedAt = null;
const blockMap = new WeakMap();
let dirty = false;

const leaveBtn = () => document.querySelector('button[aria-label*="Leave call" i]');
const captionRegion = () =>
  document.querySelector('div[role="region"][aria-label*="aption" i]') ||
  document.querySelector('[jsname="dsyhDe"]');

function tryEnableCaptions() {
  const btn = [...document.querySelectorAll('button')].find(b =>
    /turn on captions/i.test(b.getAttribute('aria-label') || ''));
  if (btn) btn.click();
}

function transcript() { return { meetingId, startedAt, entries }; }

function checkCallState() {
  const present = !!leaveBtn();
  if (present && !inCall) {
    inCall = true; ended = false;
    startedAt = startedAt || new Date().toISOString();
  } else if (!present && inCall) {
    // Debounce: the button can briefly vanish during layout changes.
    setTimeout(() => {
      if (!leaveBtn() && inCall && !ended) endMeeting();
    }, 4000);
  }
}

function endMeeting() {
  ended = true; inCall = false;
  dirty = true; persist();
  if (entries.length) chrome.runtime.sendMessage({ type: 'ended', transcript: transcript() });
}

function scan() {
  checkCallState();
  if (!recording || !inCall) return;
  const region = captionRegion();
  if (!region) { tryEnableCaptions(); return; }
  const blocks = [...region.querySelectorAll(':scope > div > div, :scope > div')]
    .filter(b => b.innerText && b.innerText.includes('\n'));
  const seen = [];
  for (const b of blocks) {
    if (seen.some(s => s.contains(b) || b.contains(s))) continue;
    seen.push(b);
    const lines = b.innerText.split('\n').map(s => s.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const speaker = lines[0], text = lines.slice(1).join(' ');
    let e = blockMap.get(b);
    if (!e) {
      e = { time: new Date().toLocaleTimeString(), speaker, text };
      entries.push(e); blockMap.set(b, e); dirty = true;
    } else if (e.text !== text) { e.text = text; dirty = true; }
  }
}

function persist() {
  if (!dirty || !startedAt) return;
  dirty = false;
  chrome.storage.local.set({ ['t_' + meetingId]: transcript() });
}

new MutationObserver(scan).observe(document.body, { childList: true, subtree: true, characterData: true });
setInterval(scan, 1000);
setInterval(persist, 3000);

chrome.storage.local.get('recording', r => { recording = r.recording !== false; });
chrome.storage.onChanged.addListener(c => { if (c.recording) recording = c.recording.newValue; });

chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  if (msg.type === 'get') reply({ ...transcript(), recording, inCall });
});
window.addEventListener('beforeunload', () => { dirty = true; persist(); });
