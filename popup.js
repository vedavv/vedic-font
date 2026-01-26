document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('enableToggle');
  const debugToggle = document.getElementById('debugToggle');
  const statusLabel = document.getElementById('statusLabel');

  // Get current state
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (response) {
      toggle.checked = response.enabled;
      debugToggle.checked = response.debug || false;
      updateLabel(response.enabled);
    }
  });

  // Handle enable toggle change
  toggle.addEventListener('change', () => {
    const enabled = toggle.checked;
    chrome.runtime.sendMessage({ type: 'SET_STATE', enabled: enabled }, () => {
      updateLabel(enabled);
    });
  });

  // Handle debug toggle change
  debugToggle.addEventListener('change', () => {
    const debug = debugToggle.checked;
    chrome.runtime.sendMessage({ type: 'SET_DEBUG', debug: debug });
  });

  function updateLabel(enabled) {
    statusLabel.textContent = enabled ? 'Enabled' : 'Disabled';
  }
});
