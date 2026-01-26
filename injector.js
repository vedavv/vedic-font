// Vedic Font - Injector Script (runs in ISOLATED world)
// Passes extension URLs to the MAIN world script

(function() {
  // Get font URLs from extension
  const fontUrls = {
    woff2: chrome.runtime.getURL('fonts/VijayaDV.woff2'),
    ttf: chrome.runtime.getURL('fonts/VijayaDV.ttf')
  };

  // Inject font URLs into page as a data attribute on documentElement
  document.documentElement.dataset.vedicFontWoff2 = fontUrls.woff2;
  document.documentElement.dataset.vedicFontTtf = fontUrls.ttf;

  // Also inject @font-face immediately
  const style = document.createElement('style');
  style.id = 'vedic-font-face';
  style.textContent = `
    @font-face {
      font-family: 'VijayaDV';
      src: url('${fontUrls.woff2}') format('woff2'),
           url('${fontUrls.ttf}') format('truetype');
      font-weight: normal;
      font-style: normal;
      font-feature-settings: "kern" 1, "liga" 1, "clig" 1, "mark" 1, "mkmk" 1, "abvm" 1, "blwm" 1, "half" 1, "pres" 1, "abvs" 1, "blws" 1, "psts" 1, "haln" 1, "calt" 1;
    }
  `;
  (document.head || document.documentElement).appendChild(style);

  // Listen for messages from background and relay to page
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'VEDIC_FONT_TOGGLE' || message.type === 'VEDIC_FONT_DEBUG') {
      window.postMessage(message, '*');
    }
  });

  // Get initial state and send to page
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (response) {
      window.postMessage({ type: 'VEDIC_FONT_INIT', ...response }, '*');
    }
  });

  console.log('Vedic Font: Injector loaded, font URLs injected');
})();
