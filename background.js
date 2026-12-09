importScripts('ai.js');
const tabMeeting = {};

function stampOf(t) { return (t.startedAt || new Date().toISOString()).replace(/[:.]/g, '-').slice(0, 19); }

function download(content, filename, type = 'text/plain') {
  const url = `data:${type};charset=utf-8,` + encodeURIComponent(content);
  chrome.downloads.download({ url, filename: `meet-transcripts/${filename}`, conflictAction: 'uniquify' });
}

function saveTranscript(t) {
  if (!t || !t.entries?.length) return;
  download(formatTranscript(t), `${t.meetingId}_${stampOf(t)}.txt`);
}

async function runNotes(t, { open = true } = {}) {
  if (open) chrome.tabs.create({ url: `report.html?id=${encodeURIComponent(t.meetingId)}` });
  const notes = await runNotesJob(t);
  if (notes) download(notes, `${t.meetingId}_${stampOf(t)}_notes.md`, 'text/markdown');
}

// Process each meeting session only once (tab-close + "ended" can both fire).
async function finish(t) {
  if (!t || !t.entries?.length) return;
  const id = t.meetingId + '|' + t.startedAt;
  const { processed = [] } = await chrome.storage.local.get('processed');
  if (processed.includes(id)) return;
  await chrome.storage.local.set({ processed: [...processed.slice(-50), id] });
  saveTranscript(t);
  const s = await getSettings();
  if (s.autoSummarize) runNotes(t, { open: s.autoOpen });
}

function finishFromStorage(m) {
  setTimeout(() => chrome.storage.local.get('t_' + m, r => finish(r['t_' + m])), 1500);
}

chrome.tabs.onUpdated.addListener((id, _c, tab) => {
  if (!tab.url) return;
  if (tab.url.startsWith('https://meet.google.com/')) {
    const m = new URL(tab.url).pathname.slice(1);
    if (m && m !== tabMeeting[id]) {
      if (tabMeeting[id]) finishFromStorage(tabMeeting[id]);
      tabMeeting[id] = m;
    }
  } else if (tabMeeting[id]) { finishFromStorage(tabMeeting[id]); delete tabMeeting[id]; }
});
chrome.tabs.onRemoved.addListener(id => {
  if (tabMeeting[id]) { finishFromStorage(tabMeeting[id]); delete tabMeeting[id]; }
});

chrome.runtime.onMessage.addListener(msg => {
  if (msg.type === 'ended') finish(msg.transcript);
  if (msg.type === 'save') saveTranscript(msg.transcript);
  if (msg.type === 'notes') runNotes(msg.transcript, { open: true });
  if (msg.type === 'regen') runNotes(msg.transcript, { open: false });
});
