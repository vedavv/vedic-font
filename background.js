// Vedic Font - Background Service Worker

// Initialize default state
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ enabled: true, debug: false });
});

// Handle messages from popup to content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_STATE') {
    chrome.storage.local.get(['enabled', 'debug'], (result) => {
      sendResponse({
        enabled: result.enabled !== false,
        debug: result.debug || false
      });
    });
    return true; // Keep channel open for async response
  }

  if (message.type === 'SET_STATE') {
    chrome.storage.local.set({ enabled: message.enabled }, () => {
      // Notify all Google Docs tabs
      notifyTabs('VEDIC_FONT_TOGGLE', { enabled: message.enabled });
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'SET_DEBUG') {
    chrome.storage.local.set({ debug: message.debug }, () => {
      // Notify all Google Docs tabs
      notifyTabs('VEDIC_FONT_DEBUG', { debug: message.debug });
      sendResponse({ success: true });
    });
    return true;
  }
});

// Notify all Google Docs tabs
function notifyTabs(type, data) {
  chrome.tabs.query({ url: 'https://docs.google.com/*' }, (tabs) => {
    tabs.forEach((tab) => {
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: 'MAIN',
        func: (type, data) => {
          window.postMessage({ type: type, ...data }, '*');
        },
        args: [type, data]
      }).catch(() => {
        // Tab might not be ready, ignore
      });
    });
  });
}

// Update badge based on state
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.enabled) {
    updateBadge(changes.enabled.newValue);
  }
});

function updateBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
  chrome.action.setBadgeBackgroundColor({ color: '#666' });
}

// Initialize badge on startup
chrome.storage.local.get(['enabled'], (result) => {
  updateBadge(result.enabled !== false);
});
