const $ = id => document.getElementById(id);
const hints = {
  gemini: 'Get a free key at aistudio.google.com → "Get API key".',
  claude: 'Get a key at console.anthropic.com (pay-as-you-go, separate from the Claude Pro plan).'
};
const showHint = () => $('keyhint').textContent = hints[$('provider').value];
(async () => {
  const s = await getSettings();
  for (const k of ['provider', 'apiKey', 'email']) $(k).value = s[k];
  for (const k of ['autoSummarize', 'autoOpen']) $(k).checked = s[k];
  showHint();
})();
$('provider').onchange = showHint;
$('save').onclick = async () => {
  await chrome.storage.local.set({ settings: {
    provider: $('provider').value, apiKey: $('apiKey').value.trim(), email: $('email').value.trim(),
    autoSummarize: $('autoSummarize').checked, autoOpen: $('autoOpen').checked
  }});
  $('msg').textContent = '✓ Saved';
};
