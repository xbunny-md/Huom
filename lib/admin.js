// Upgraded HTML fallback for Admin Dashboard
import { page, esc, svg, CSS } from './portal.js';

export const loginPage = (botName, message = '') =>
  page(
    botName,
    `${message ? `<p class="hint" style="color:#f87171;justify-content:center;margin-bottom:14px">${esc(message)}</p>` : ''}
<form method="post" action="/admin/login">
  <label class="label" for="key">Admin Secret Key</label>
  <div class="field">
    <span class="ico">${svg('lock')}</span>
    <input id="key" name="key" type="password" placeholder="Enter ADMIN_KEY" autocomplete="off" required>
  </div>
  <button class="btn primary" type="submit" style="margin-top:16px">Unlock Administration Portal</button>
  <div style="text-align:center;margin-top:16px">
    <a class="back-link" href="/">← Return to Session Portal</a>
  </div>
</form>`,
    'ADMIN AUTHENTICATION'
  );

const DASH_CSS = `
body { display: block; padding: 24px 16px 48px; max-width: 900px; margin: 0 auto; }
.card { max-width: 100%; }
.wrap { width: 100%; }
.top-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid var(--border); }
.top-bar h1 { text-align: left; font-size: 20px; }
.top-bar .sub { text-align: left; }
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 24px; }
.tile { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 14px; text-align: center; }
.tile b { display: block; font-family: 'JetBrains Mono', monospace; font-size: 26px; font-weight: 700; color: #34d399; }
.tile span { font-size: 11px; font-weight: 600; letter-spacing: 0.1em; color: var(--text-muted); text-transform: uppercase; margin-top: 4px; display: block; }
.panel { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 20px; margin-bottom: 20px; }
.panel h2 { margin: 0 0 16px; font-size: 13px; font-weight: 600; letter-spacing: 0.1em; color: var(--accent); text-transform: uppercase; display: flex; align-items: center; justify-content: space-between; }
.row { display: flex; align-items: center; gap: 14px; padding: 12px 0; border-top: 1px solid rgba(255,255,255,0.06); }
.row:first-of-type { border-top: 0; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #475569; flex: none; }
.dot.on { background: #10b981; box-shadow: 0 0 8px rgba(16,185,129,0.7); }
.dot.wait { background: #f59e0b; }
.grow { flex: 1; min-width: 0; }
.name { color: var(--text); font-size: 14px; font-weight: 600; font-family: 'JetBrains Mono', monospace; }
.sub2 { color: var(--text-muted); font-size: 12px; margin-top: 2px; }
.right { color: var(--text-muted); font-size: 12px; text-align: right; }
.btn-mini { background: #450a0a; border: 1px solid #7f1d1d; color: #f87171; border-radius: 6px; padding: 6px 12px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s ease; }
.btn-mini:hover { background: #7f1d1d; color: #fff; }
.search-input { width: 100%; height: 42px; padding: 0 14px; border-radius: 8px; border: 1px solid var(--border); background: #020617; color: #fff; font-size: 14px; margin-bottom: 12px; outline: none; }
.search-input:focus { border-color: var(--accent); }
.pill-tag { font-size: 11px; padding: 2px 6px; border-radius: 4px; background: var(--surface-alt); color: var(--text-muted); }
`;

export const dashboardPage = (botName) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(botName)} · Administration</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap" rel="stylesheet">
  <style>${CSS}${DASH_CSS}</style>
</head>
<body>
  <div class="wrap">
    <div class="top-bar">
      <div>
        <h1>${esc(botName)}</h1>
        <p class="sub">FLEET ADMINISTRATION</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <a href="/" style="font-size:13px;color:var(--text-muted);text-decoration:none">Pair Portal</a>
        <form method="post" action="/admin/logout">
          <button class="btn-mini" style="background:#1e293b;border-color:#334155;color:#94a3b8" type="submit">Sign Out</button>
        </form>
      </div>
    </div>

    <div class="tiles">
      <div class="tile"><b id="s-online">–</b><span>Online Sockets</span></div>
      <div class="tile"><b id="s-linked">–</b><span>Total Linked</span></div>
      <div class="tile"><b id="s-users">–</b><span>Stored Users</span></div>
    </div>

    <section class="panel">
      <h2>Active WhatsApp Sessions</h2>
      <div id="numbers"></div>
    </section>

    <section class="panel">
      <h2>Recent Users & Contacts</h2>
      <input class="search-input" id="q" type="search" placeholder="Filter by phone number or name…" autocomplete="off">
      <div id="users"></div>
    </section>

    <p style="text-align:center;font-size:12px;color:var(--text-muted);margin-top:16px" id="upd">Refreshing telemetry…</p>
  </div>

  <script>
  (function(){
    var $ = function(id){ return document.getElementById(id); };
    var users = [];

    function ago(ms){
      var s = Math.max(0, Math.floor(ms/1000));
      if (s < 60) return s + 's ago';
      var m = Math.floor(s/60);
      if (m < 60) return m + 'm ago';
      var h = Math.floor(m/60);
      if (h < 24) return h + 'h ' + (m % 60) + 'm ago';
      var d = Math.floor(h/24);
      return d + 'd ago';
    }

    function disconnect(s, btn){
      var label = s.id === 'main' ? 'the main number' : '+' + s.id;
      if (!confirm('Disconnect and unlink ' + label + ' from WhatsApp?')) return;
      btn.disabled = true;
      btn.textContent = 'Disconnecting…';
      fetch('/admin/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: s.id })
      })
      .then(function(r){ return r.json(); })
      .then(function(d){ if(d.error) alert(d.error); load(); })
      .catch(function(){ load(); });
    }

    function renderNumbers(list, now){
      var box = $('numbers');
      box.innerHTML = '';
      if (!list.length) {
        box.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:12px">No WhatsApp numbers linked yet.</p>';
        return;
      }
      list.forEach(function(s){
        var row = document.createElement('div');
        row.className = 'row';
        var dotCls = s.online ? 'on' : (s.linked ? 'wait' : '');
        var statusText = s.online ? 'Online ' + (s.since ? '(' + ago(now - s.since) + ')' : '') : (s.pending ? 'Awaiting Session ID' : 'Disconnected');
        row.innerHTML = '<span class="dot ' + dotCls + '"></span>' +
          '<div class="grow">' +
            '<div class="name">' + (s.id === 'main' ? 'Main Default Session' : '+' + s.id) + '</div>' +
            '<div class="sub2">' + (s.name ? esc(s.name) + ' · ' : '') + (s.code ? 'Code: ' + esc(s.code) : '') + '</div>' +
          '</div>' +
          '<div class="right" style="display:flex;align-items:center;gap:12px">' +
            '<span style="font-size:12px">' + statusText + '</span>' +
            '<button class="btn-mini" type="button">Disconnect</button>' +
          '</div>';
        row.querySelector('button').onclick = function(){ disconnect(s, this); };
        box.appendChild(row);
      });
    }

    function renderUsers(){
      var q = ($('q').value || '').toLowerCase();
      var box = $('users');
      box.innerHTML = '';
      var filtered = users.filter(function(u){
        return !q || String(u.name || '').toLowerCase().indexOf(q) > -1 || String(u.jid || '').indexOf(q) > -1;
      });
      if (!filtered.length) {
        box.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:12px">No matching users found.</p>';
        return;
      }
      filtered.slice(0, 30).forEach(function(u){
        var row = document.createElement('div');
        row.className = 'row';
        var num = String(u.jid || '').replace(/@.*$/, '');
        row.innerHTML = '<div class="grow">' +
            '<div class="name" style="font-family:inherit;font-size:14px">' + esc(u.name || 'WhatsApp Contact') + '</div>' +
            '<div class="sub2" style="font-family:monospace">+' + esc(num) + '</div>' +
          '</div>' +
          '<div class="right">' + (u.last_seen ? ago(Date.now() - new Date(u.last_seen).getTime()) : 'recently') + '</div>';
        box.appendChild(row);
      });
    }

    function load(){
      fetch('/admin/data', { cache: 'no-store' })
        .then(function(r){
          if (r.status === 401) { location.href = '/admin'; throw new Error('Auth'); }
          return r.json();
        })
        .then(function(d){
          var online = d.sessions.filter(function(s){ return s.online; }).length;
          $('s-online').textContent = online;
          $('s-linked').textContent = d.sessions.length;
          $('s-users').textContent = d.users.enabled ? d.users.total : (d.users.recent ? d.users.recent.length : '0');
          renderNumbers(d.sessions, d.now);
          users = d.users.recent || [];
          renderUsers();
          $('upd').textContent = 'Live telemetry synchronized · Refreshes every 10s';
        }).catch(function(){});
    }

    $('q').addEventListener('input', renderUsers);
    load();
    setInterval(load, 10000);
  })();
  </script>
</body>
</html>`;
