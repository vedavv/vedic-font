// Vedic Font - Canvas Interception for Google Docs/Sheets
// Handles character-by-character rendering by accumulating and re-rendering text
// Runs in MAIN world - no access to chrome.* APIs
(function() {
  'use strict';

  let enabled = true;
  let debug = false;
  const FONT_NAME = 'VijayaDV';

  // Devanagari Unicode ranges
  const DEVANAGARI_REGEX = /[\u0900-\u097F\u1CD0-\u1CFF\uA8E0-\uA8FF\uE301-\uE303\uE339]/;

  function containsDevanagari(text) {
    return text && DEVANAGARI_REGEX.test(text);
  }

  // Parse and modify font string to use VijayaDV
  function substituteFont(fontString) {
    const match = fontString.match(/^(.+?\d+(?:\.\d+)?px(?:\/[\d.]+(?:px)?)?\s*)(.+)$/);
    if (match) {
      return match[1] + '"' + FONT_NAME + '", ' + match[2];
    }
    return fontString;
  }

  // Extract font size from font string
  function getFontSize(fontString) {
    const match = fontString.match(/(\d+(?:\.\d+)?)px/);
    return match ? parseFloat(match[1]) : 12;
  }

  // Get font URLs from data attributes (injected by injector.js)
  function getFontUrls() {
    const root = document.documentElement;
    return {
      woff2: root.dataset.vedicFontWoff2,
      ttf: root.dataset.vedicFontTtf
    };
  }

  // Preload font using FontFace API
  async function preloadFont() {
    const urls = getFontUrls();

    if (!urls.woff2) {
      console.log('Vedic Font: Waiting for font URLs...');
      // Wait for injector to set the data attributes
      setTimeout(preloadFont, 100);
      return;
    }

    try {
      const font = new FontFace(FONT_NAME, `url(${urls.woff2})`, {
        style: 'normal',
        weight: 'normal',
        display: 'swap'
      });
      await font.load();
      document.fonts.add(font);
      console.log('Vedic Font: VijayaDV loaded successfully');
    } catch (e) {
      console.error('Vedic Font: Failed to load font', e);
    }
  }

  // Apply optimal canvas settings for complex script rendering
  function applyCanvasSettings(ctx) {
    if ('fontKerning' in ctx) ctx.fontKerning = 'normal';
    if ('textRendering' in ctx) ctx.textRendering = 'optimizeLegibility';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    if ('wordSpacing' in ctx) ctx.wordSpacing = '0px';
  }

  // Store original canvas methods
  const originalFillText = CanvasRenderingContext2D.prototype.fillText;
  const originalStrokeText = CanvasRenderingContext2D.prototype.strokeText;
  const originalMeasureText = CanvasRenderingContext2D.prototype.measureText;

  // Text accumulator per canvas context
  const buffers = new WeakMap();
  const activeContexts = new Set();

  function getBuffer(ctx) {
    if (!buffers.has(ctx)) {
      buffers.set(ctx, {
        chars: [],
        startX: 0,
        y: 0,
        font: '',
        fillStyle: '',
        lastX: 0,
        fontSize: 12
      });
    }
    return buffers.get(ctx);
  }

  function flushBuffer(ctx) {
    const buffer = getBuffer(ctx);
    if (buffer.chars.length === 0) return;

    const text = buffer.chars.join('');

    if (debug) {
      console.log('Vedic Font FLUSH:', JSON.stringify(text), 'at', buffer.startX, buffer.y);
    }

    // Save context state
    const savedFont = ctx.font;
    const savedFillStyle = ctx.fillStyle;

    // Set our font and render the accumulated text
    ctx.font = substituteFont(buffer.font);
    ctx.fillStyle = buffer.fillStyle;

    // Apply optimal settings for complex script rendering
    applyCanvasSettings(ctx);

    // Render accumulated text as single unit for proper shaping
    originalFillText.call(ctx, text, buffer.startX, buffer.y);

    // Restore context
    ctx.font = savedFont;
    ctx.fillStyle = savedFillStyle;

    // Clear buffer
    buffer.chars = [];
    activeContexts.delete(ctx);
  }

  // Override fillText with accumulation logic
  CanvasRenderingContext2D.prototype.fillText = function(text, x, y, maxWidth) {
    if (!enabled || typeof text !== 'string') {
      return maxWidth !== undefined
        ? originalFillText.call(this, text, x, y, maxWidth)
        : originalFillText.call(this, text, x, y);
    }

    const hasDevanagari = containsDevanagari(text);
    const buffer = getBuffer(this);
    const fontSize = getFontSize(this.font);

    // Threshold for considering characters as part of same word
    const threshold = fontSize * 1.5;

    if (hasDevanagari) {
      // Check if this continues the current buffer
      const sameY = Math.abs(buffer.y - y) < 2;
      const closeX = buffer.chars.length === 0 || (x >= buffer.lastX && x - buffer.lastX < threshold);
      const sameStyle = buffer.font === this.font && buffer.fillStyle === this.fillStyle;

      if (buffer.chars.length > 0 && (!sameY || !closeX || !sameStyle)) {
        // Position changed significantly or style changed - flush previous buffer
        flushBuffer(this);
      }

      if (buffer.chars.length === 0) {
        // Start new buffer
        buffer.startX = x;
        buffer.y = y;
        buffer.font = this.font;
        buffer.fillStyle = this.fillStyle;
        buffer.fontSize = fontSize;
      }

      // Add to buffer
      buffer.chars.push(text);
      buffer.lastX = x;
      activeContexts.add(this);

      if (debug) {
        console.log('Vedic Font BUFFER:', JSON.stringify(text), 'at', x, y, 'total:', buffer.chars.join(''));
      }

      // Don't render yet - will be rendered on flush
      return;
    } else {
      // Non-Devanagari text - flush any pending buffer first
      if (buffer.chars.length > 0) {
        flushBuffer(this);
      }

      // Render normally
      return maxWidth !== undefined
        ? originalFillText.call(this, text, x, y, maxWidth)
        : originalFillText.call(this, text, x, y);
    }
  };

  // Override strokeText
  CanvasRenderingContext2D.prototype.strokeText = function(text, x, y, maxWidth) {
    if (enabled && typeof text === 'string' && containsDevanagari(text)) {
      const originalFont = this.font;
      this.font = substituteFont(originalFont);
      applyCanvasSettings(this);
      const result = maxWidth !== undefined
        ? originalStrokeText.call(this, text, x, y, maxWidth)
        : originalStrokeText.call(this, text, x, y);
      this.font = originalFont;
      return result;
    }
    return maxWidth !== undefined
      ? originalStrokeText.call(this, text, x, y, maxWidth)
      : originalStrokeText.call(this, text, x, y);
  };

  // Override measureText
  CanvasRenderingContext2D.prototype.measureText = function(text) {
    if (enabled && typeof text === 'string' && containsDevanagari(text)) {
      const originalFont = this.font;
      this.font = substituteFont(originalFont);
      const result = originalMeasureText.call(this, text);
      this.font = originalFont;
      return result;
    }
    return originalMeasureText.call(this, text);
  };

  // Intercept beginPath to trigger buffer flushes
  const originalBeginPath = CanvasRenderingContext2D.prototype.beginPath;
  CanvasRenderingContext2D.prototype.beginPath = function() {
    const buffer = buffers.get(this);
    if (buffer && buffer.chars.length > 0) {
      flushBuffer(this);
    }
    return originalBeginPath.call(this);
  };

  // Listen for messages from injector
  window.addEventListener('message', function(event) {
    if (!event.data || !event.data.type) return;

    if (event.data.type === 'VEDIC_FONT_TOGGLE') {
      enabled = event.data.enabled;
      console.log('Vedic Font:', enabled ? 'enabled' : 'disabled');
    }
    if (event.data.type === 'VEDIC_FONT_DEBUG') {
      debug = event.data.debug;
      console.log('Vedic Font debug:', debug ? 'on' : 'off');
    }
    if (event.data.type === 'VEDIC_FONT_INIT') {
      enabled = event.data.enabled !== false;
      debug = event.data.debug || false;
      console.log('Vedic Font initialized:', enabled ? 'enabled' : 'disabled');
    }
  });

  // Flush any pending buffers every 50ms as safety net
  setInterval(() => {
    activeContexts.forEach(ctx => {
      const buffer = buffers.get(ctx);
      if (buffer && buffer.chars.length > 0) {
        flushBuffer(ctx);
      }
    });
  }, 50);

  // Initialize
  preloadFont();
  console.log('Vedic Font extension loaded (with text accumulation)');
})();
