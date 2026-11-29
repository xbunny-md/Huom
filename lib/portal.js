// Enhanced Pairing & Connection Portal fallback templates
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  phone:
    'M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.6 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.6 3.6a1 1 0 01-.25 1z',
  lock:
    'M17 9h-1V7a4 4 0 00-8 0v2H7a2 2 0 00-2 2v8a2 2 0 002 2h10a2 2 0 002-2v-8a2 2 0 00-2-2zM10 7a2 2 0 014 0v2h-4V7z',
  shield: 'M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z',
  qr:
    'M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h3v3h-3v-3zm5 0h3v3h-3v-3zm-5 5h3v3h-3v-3zm5 0h3v3h-3v-3z',
  check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
};

export const svg = (name) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="${ICON[name] || ''}"/></svg>`;

export const CSS = `
:root {
  --bg: #090d16;
  --surface: #0f172a;
  --surface-alt: #1e293b;
  --border: #334155;
  --text: #f8fafc;
  --text-muted: #94a3b8;
  --accent: #10b981;
  --accent-hover: #059669;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
  color: var(--text);
  background-color: var(--bg);
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  line-height: 1.5;
}
.card {
  width: 100%;
  max-width: 440px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 32px 24px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
}
.header { text-align: center; margin-bottom: 24px; }
h1 { font-size: 22px; font-weight: 700; color: var(--text); letter-spacing: -0.02em; }
.sub { font-size: 11px; font-weight: 600; letter-spacing: 0.15em; color: var(--accent); margin-top: 4px; text-transform: uppercase; }
.label { display: block; font-size: 13px; font-weight: 500; color: var(--text-muted); margin-bottom: 6px; }
.field { position: relative; margin-bottom: 14px; }
.field input {
  width: 100%;
  height: 48px;
  padding: 0 16px 0 44px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: #020617;
  color: #fff;
  font-size: 15px;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s ease;
}
.field input:focus { border-color: var(--accent); }
.field .ico { position: absolute; left: 14px; top: 15px; color: var(--text-muted); }
.hint { font-size: 12px; color: var(--text-muted); display: flex; align-items: center; gap: 6px; margin-top: -6px; margin-bottom: 16px; }
.hint svg { width: 14px; height: 14px; color: var(--accent); }
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 48px;
  border-radius: 10px;
  border: none;
  cursor: pointer;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.15s ease;
}
.btn.primary { background: var(--accent); color: #022c22; }
.btn.primary:hover { background: var(--accent-hover); }
.btn.secondary { background: var(--surface-alt); color: var(--text); border: 1px solid var(--border); margin-top: 10px; }
.btn.secondary:hover { background: #334155; }
.divider { display: flex; align-items: center; gap: 12px; margin: 20px 0; font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.1em; }
.divider::before, .divider::after { content: ""; flex: 1; height: 1px; background: var(--border); }
.status-pill { text-align: center; font-size: 12px; color: var(--text-muted); margin-top: 18px; }
.code-display {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  margin: 16px 0;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 0.15em;
  color: #34d399;
  background: #020617;
  padding: 16px;
  border-radius: 10px;
  border: 1px solid var(--border);
}
.qr-box { width: fit-content; margin: 16px auto; padding: 16px; background: #fff; border-radius: 12px; }
.instruction { font-size: 13px; color: var(--text-muted); text-align: center; line-height: 1.6; margin-bottom: 16px; }
.back-link { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--accent); text-decoration: none; margin-top: 20px; font-weight: 500; }
.back-link:hover { text-decoration: underline; }
`;

export const page = (botName, body, subtitle = 'SESSION PORTAL') => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(botName)} · Session Portal</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@600;700&display=swap" rel="stylesheet">
  <style>${CSS}</style>
</head>
<body>
  <main class="card">
    <div class="header">
      <h1>${esc(botName)}</h1>
      <p class="sub">${esc(subtitle)}</p>
    </div>
    ${body}
  </main>
</body>
</html>`;

export const notice = (text, back = true) => `
  <div style="text-align:center;padding:12px 0">
    <p style="font-size:14px;color:#cbd5e1;line-height:1.6">${text}</p>
    ${back ? '<a class="back-link" href="/">← Back to Portal</a>' : ''}
  </div>
`;

export const homeBody = ({ online, total, pairKey = '' }) => `
<form method="post" action="/pair">
  <label class="label" for="number">WhatsApp Phone Number</label>
  <div class="field">
    <span class="ico">${svg('phone')}</span>
    <input id="number" name="number" placeholder="e.g. 254712345678" inputmode="numeric" autocomplete="tel" required>
  </div>
  <p class="hint">${svg('shield')}Country code without '+' or special symbols</p>
  
  <label class="label" for="key">Pair Key</label>
  <div class="field">
    <span class="ico">${svg('lock')}</span>
    <input id="key" name="key" type="password" placeholder="Enter pair key" autocomplete="off"${pairKey ? ` value="${esc(pairKey)}"` : ''} required>
  </div>
  
  <button class="btn primary" type="submit">Get 8-Digit Pairing Code</button>
  <button class="btn secondary" type="submit" formaction="/qr">${svg('qr')}Scan QR Code Instead</button>
</form>

<div class="divider">OR ACTIVATE</div>

<form method="post" action="/activate">
  <label class="label" for="sessid">Session ID</label>
  <div class="field">
    <span class="ico">${svg('lock')}</span>
    <input id="sessid" name="id" placeholder="Paste session ID (e.g. ABCD-EFGH-IJKL)" autocomplete="off" required>
  </div>
  <button class="btn secondary" type="submit">Activate Bot Session</button>
</form>

<p class="status-pill">${online} online · ${total} linked</p>
<div style="text-align:center;margin-top:16px">
  <a class="back-link" href="/admin">Open Admin Dashboard →</a>
</div>
`;

export const pairBody = ({ code, number, token }) => `
<div id="pairbox">
  <p class="instruction">Enter this 8-digit pairing code in WhatsApp now:</p>
  <div class="code-display" id="code-val">${esc(code)}</div>
  <button class="btn primary" id="copy" type="button">Copy Pairing Code</button>
</div>
<p class="instruction" style="margin-top:12px;font-size:12px" id="t">Expires in about 90s</p>

<form id="actform" method="post" action="/activate" style="display:none;margin-top:18px">
  <label class="label" for="sid2">Session ID</label>
  <div class="field">
    <span class="ico">${svg('lock')}</span>
    <input id="sid2" name="id" placeholder="Paste session ID from WhatsApp" autocomplete="off" required>
  </div>
  <button class="btn primary" type="submit">Start Bot Now</button>
</form>

<div class="divider">INSTRUCTIONS</div>
<p class="instruction" id="howto">
  In WhatsApp, go to <b>Settings</b> → <b>Linked Devices</b> → <b>Link a Device</b> → <b>Link with phone number instead</b>.
</p>
<div style="text-align:center">
  <a class="back-link" href="/">← Cancel and return</a>
</div>

<script>
(function(){
  var rawCode = '${esc(code)}';
  var copyBtn = document.getElementById('copy');
  copyBtn.onclick = function() {
    try {
      navigator.clipboard.writeText(rawCode.replace(/[^A-Za-z0-9]/g, ''));
      copyBtn.textContent = 'Copied to Clipboard ✓';
      setTimeout(function(){ copyBtn.textContent = 'Copy Pairing Code'; }, 2000);
    } catch(e){}
  };

  var s = 90;
  var done = false;
  var timerEl = document.getElementById('t');
  setInterval(function(){
    if (done) return;
    s--;
    timerEl.textContent = s > 0 ? 'Expires in ' + s + 's' : 'Code expired. Return to get a fresh code.';
  }, 1000);

  function poll() {
    if (done) return;
    fetch('/status?number=${number}&token=${token}')
      .then(function(r){ return r.json(); })
      .then(function(d){
        if (d.state === 'pending') {
          done = true;
          document.getElementById('pairbox').style.display = 'none';
          document.getElementById('howto').style.display = 'none';
          timerEl.innerHTML = '✅ <b>Device linked!</b> Your session ID was sent to your own WhatsApp chat. Paste it below to start:';
          document.getElementById('actform').style.display = 'block';
        } else if (d.state === 'online') {
          done = true;
          document.getElementById('pairbox').style.display = 'none';
          document.getElementById('howto').style.display = 'none';
          timerEl.innerHTML = '✅ <b>Bot is connected and running!</b> You may close this window.';
        }
      }).catch(function(){});
  }
  setInterval(poll, 2500);
})();
</script>
`;

export const qrBody = ({ number, token }) => `
<p class="instruction">Open WhatsApp → <b>Linked Devices</b> → <b>Link a Device</b> and scan the code below:</p>
<div class="qr-box"><div id="qr"></div></div>
<p class="instruction" style="font-size:12px" id="t">Loading QR Code…</p>
<div style="text-align:center">
  <a class="back-link" href="/">← Return to Portal</a>
</div>

<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<script>
(function(){
  var box = document.getElementById('qr');
  var t = document.getElementById('t');
  var qr = null;
  var last = '';
  var done = false;

  function show(text) {
    if (!qr) {
      qr = new QRCode(box, { text: text, width: 220, height: 220, colorDark: '#0f172a', colorLight: '#ffffff' });
    } else {
      qr.makeCode(text);
    }
  }

  function tick() {
    if (done) return;
    fetch('/status?number=${number}&token=${token}')
      .then(function(r){ return r.json(); })
      .then(function(d){
        if (d.state === 'online') {
          done = true;
          box.parentNode.style.display = 'none';
          t.innerHTML = '✅ <b>Bot connected and running!</b>';
        } else if (d.qr && d.qr !== last) {
          last = d.qr;
          show(d.qr);
          t.textContent = 'Scan code with WhatsApp (refreshes automatically)';
        }
      }).catch(function(){});
  }
  tick();
  setInterval(tick, 2000);
})();
</script>
`;

export const restoreBody = ({ number, token, online, done = 'Restored and online!', busy = 'Reconnecting with session…' }) => `
<div style="text-align:center;padding:16px 0">
  <p class="instruction" style="font-size:16px;color:#f8fafc">${online ? '✅ ' + done : busy}</p>
  <p class="instruction" style="font-size:12px" id="t">${online ? 'You can safely close this page.' : 'Establishing secure connection…'}</p>
  <a class="back-link" href="/">← Back to Portal</a>
</div>
<script>
(function(){
  var done = ${online ? 'true' : 'false'};
  if (done) return;
  var t = document.getElementById('t');
  var iv = setInterval(function(){
    fetch('/status?number=${number}&token=${token}')
      .then(function(r){ return r.json(); })
      .then(function(d){
        if (d.state === 'online') {
          clearInterval(iv);
          t.textContent = '✅ Connected and running!';
        }
      }).catch(function(){});
  }, 2000);
})();
</script>
`;
