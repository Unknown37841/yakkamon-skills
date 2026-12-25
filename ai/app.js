(() => {
  'use strict';

  const API_BASE = 'https://ai.pirooz.kdns.fr';
  // Exact same localStorage keys as widget.js -> 100% shared login, chats & theme on yakhub.zz.cd
  const LS_TOKEN = 'ykm_ai_user_token';
  const LS_GUEST = 'ykm_ai_guest_id';
  const LS_CONV = 'ykm_ai_active_conv';
  const LS_THEME = 'ykm_theme';
  const LS_SFX = 'ykm_sfx';
  const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

  const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let audioCtx = null;
  let masterFilter = null;
  function getAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      masterFilter = audioCtx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.value = 2800;
      masterFilter.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function isSfxOn() {
    try { return localStorage.getItem(LS_SFX) !== 'off'; } catch { return true; }
  }
  function tone(freq, endFreq, dur, gainVal = 0.04, type = 'sine', delay = 0) {
    try {
      const ac = getAudio();
      if (!ac || !masterFilter) return;
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gainVal, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(masterFilter);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {}
  }
  function playSfx(kind = 'tap', force = false) {
    if (!force && !isSfxOn()) return;
    switch (kind) {
      case 'tap': tone(500, 660, 0.055, 0.036, 'triangle'); break;
      case 'open': tone(440, 520, 0.07, 0.034, 'sine'); tone(660, 740, 0.09, 0.03, 'triangle', 0.045); break;
      case 'close': tone(460, 290, 0.08, 0.032, 'sine'); break;
      case 'toggle_on': tone(520, 780, 0.085, 0.038, 'triangle'); break;
      case 'toggle_off': tone(580, 390, 0.08, 0.03, 'sine'); break;
      case 'send': tone(360, 690, 0.11, 0.042, 'triangle'); tone(740, 880, 0.09, 0.026, 'sine', 0.055); break;
      case 'receive': tone(587, 587, 0.12, 0.034, 'sine'); tone(880, 880, 0.18, 0.032, 'sine', 0.085); break;
      case 'copy': tone(700, 760, 0.06, 0.035, 'sine'); tone(988, 1046, 0.09, 0.03, 'sine', 0.055); break;
      case 'theme_dark': tone(659, 622, 0.09, 0.03, 'sine'); tone(494, 392, 0.15, 0.03, 'triangle', 0.065); break;
      case 'theme_light': tone(392, 494, 0.09, 0.03, 'sine'); tone(659, 784, 0.15, 0.03, 'triangle', 0.065); break;
      case 'success': tone(523, 523, 0.09, 0.032, 'triangle'); tone(659, 659, 0.09, 0.032, 'triangle', 0.065); tone(784, 784, 0.16, 0.035, 'sine', 0.13); break;
    }
  }
  const SVG_MOON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const SVG_SUN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const SVG_VOL_ON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const SVG_VOL_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

  function applySfx(on, persist = true) {
    const btn = document.getElementById('btnSfx');
    if (btn) {
      btn.innerHTML = on ? SVG_VOL_ON : SVG_VOL_OFF;
      btn.title = on ? 'قطع افکت صوتی' : 'فعال کردن افکت صوتی';
      btn.setAttribute('aria-pressed', String(on));
    }
    if (persist) {
      try { localStorage.setItem(LS_SFX, on ? 'on' : 'off'); } catch {}
    }
  }
  function triggerAnim(el, cls) {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function spawnSparkles(elOrX, yArg, count = 6, palette = ['#ffdc53', '#44c4e4', '#4ade80', '#fffdf6']) {
    if (prefersReducedMotion()) return;
    let cx = 0, cy = 0;
    if (typeof elOrX === 'number') { cx = elOrX; cy = yArg; }
    else if (elOrX && elOrX.getBoundingClientRect) {
      const r = elOrX.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
    } else return;
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.className = 'yk-sparkle';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const dist = 20 + Math.random() * 28;
      dot.style.left = `${cx}px`;
      dot.style.top = `${cy}px`;
      dot.style.background = palette[i % palette.length];
      dot.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
      dot.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist - 6)}px`);
      dot.style.setProperty('--rot', `${Math.round(Math.random() * 140 - 70)}deg`);
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 560);
    }
  }
  function smoothCloseDlg(dlg) {
    if (!dlg || !dlg.open || dlg.classList.contains('closing')) return;
    if (prefersReducedMotion()) { dlg.close(); return; }
    dlg.classList.add('closing');
    setTimeout(() => {
      dlg.classList.remove('closing');
      if (dlg.open) dlg.close();
    }, 170);
  }
  function smoothCloseExport() {
    const menu = $('exportMenu');
    if (!menu || menu.hidden || menu.classList.contains('closing')) return;
    if (prefersReducedMotion()) { menu.hidden = true; return; }
    menu.classList.add('closing');
    setTimeout(() => {
      menu.classList.remove('closing');
      menu.hidden = true;
    }, 145);
  }

  function getTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(mode, persist = true) {
    const dark = mode === 'dark';
    if (dark) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    const meta = document.getElementById('metaTheme');
    if (meta) meta.setAttribute('content', dark ? '#08161f' : '#123746');
    const btn = document.getElementById('btnTheme');
    if (btn) {
      btn.innerHTML = dark ? SVG_SUN : SVG_MOON;
      btn.title = dark ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک';
      btn.setAttribute('aria-pressed', String(dark));
    }
    if (persist) {
      try { localStorage.setItem(LS_THEME, dark ? 'dark' : 'light'); } catch {}
    }
  }

  const state = {
    config: null,
    user: null,
    quota: null,
    token: localStorage.getItem(LS_TOKEN) || '',
    guestId: localStorage.getItem(LS_GUEST) || '',
    conversationId: localStorage.getItem(LS_CONV) || '',
    conversations: [],
    memories: [],
    messages: [],
    sbTab: 'history',
    pendingImages: [],
    useWebSearch: false,
    deepReasoning: false,
    sending: false,
    progressSteps: [],
    progressStartedAt: 0,
    progressTimerId: null,
    gisLoaded: false,
    pendingRetry: null,
    currentWallet: '',
    deferredInstall: null,
    animLastIdx: -1
  };

  const $ = (id) => document.getElementById(id);

  function ensureGuestId() {
    if (!state.guestId || !state.guestId.startsWith('gst_')) {
      const rand = Array.from(crypto.getRandomValues(new Uint8Array(12)))
        .map((b) => b.toString(16).padStart(2, '0')).join('');
      state.guestId = `gst_${rand}`;
      localStorage.setItem(LS_GUEST, state.guestId);
    }
    return state.guestId;
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(raw) {
    try {
      const u = new URL(String(raw || ''));
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
    } catch { return ''; }
  }

  function formatTehranTime(iso) {
    try {
      const d = iso ? new Date(iso) : new Date();
      if (Number.isNaN(d.getTime())) return '';
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Tehran',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(d).replace(',', '');
    } catch { return ''; }
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2400);
  }

  function renderInlineMd(escaped) {
    return escaped
      .replace(/`([^`\n]+)`/g, '<code class="md-code">$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, txt, url) => {
        const clean = safeUrl(url.replace(/&amp;/g, '&'));
        return clean ? `<a class="md-link" href="${escHtml(clean)}" target="_blank" rel="noopener noreferrer">${txt}</a>` : txt;
      });
  }

  function renderMarkdownSafe(raw) {
    const src = String(raw || '').replace(/\r\n/g, '\n');
    const codeBlocks = [];
    const withPlaceholders = src.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, body) => {
      const idx = codeBlocks.length;
      codeBlocks.push(body.replace(/\n$/, ''));
      return `\u0000CODE_${idx}\u0000`;
    });

    const lines = withPlaceholders.split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      const ph = trimmed.match(/^\u0000CODE_(\d+)\u0000$/);
      if (ph) {
        const codeText = codeBlocks[Number(ph[1])] || '';
        out.push(`<div class="md-pre-wrap"><button type="button" class="code-copy-btn" data-copy-code="${Number(ph[1])}">کپی</button><pre class="md-pre"><code>${escHtml(codeText)}</code></pre></div>`);
        i++;
        continue;
      }

      if (!trimmed) { i++; continue; }

      if (/^#{1,4}\s+/.test(trimmed)) {
        out.push(`<div class="md-h">${renderInlineMd(escHtml(trimmed.replace(/^#{1,4}\s+/, '')))}</div>`);
        i++;
        continue;
      }

      if (/^-{3,}$/.test(trimmed)) {
        out.push('<hr style="border:0;border-top:1.5px dashed #cbdce3;margin:8px 0">');
        i++;
        continue;
      }

      // Markdown table
      if (trimmed.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
        const parseRow = (r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => renderInlineMd(escHtml(c.trim())));
        const head = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes('|')) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        out.push(`<div class="md-table-wrap"><table class="md-table"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }

      // Bullet / numbered lists
      if (/^(?:[-*•]|\d+[.)])\s+/.test(trimmed)) {
        const ordered = /^\d+[.)]\s+/.test(trimmed);
        const tag = ordered ? 'ol' : 'ul';
        const items = [];
        while (i < lines.length && /^(?:[-*•]|\d+[.)])\s+/.test(lines[i].trim())) {
          items.push(`<li>${renderInlineMd(escHtml(lines[i].trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '')))}</li>`);
          i++;
        }
        out.push(`<${tag} class="md-list">${items.join('')}</${tag}>`);
        continue;
      }

      const para = [];
      while (i < lines.length && lines[i].trim() && !/^(?:#{1,4}\s+|[-*•]\s+|\d+[.)]\s+|\u0000CODE_|-{3,}$)/.test(lines[i].trim())) {
        if (lines[i].includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) break;
        para.push(renderInlineMd(escHtml(lines[i].trim())));
        i++;
      }
      if (para.length) out.push(`<p class="md-p">${para.join('<br>')}</p>`);
    }

    return { html: out.join(''), codeBlocks };
  }

  async function apiFetch(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    if (opts.body && typeof opts.body === 'string' && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const resp = await fetch(`${API_BASE}${path}`, { ...opts, headers, credentials: 'include' });
    const ct = resp.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await resp.json() : { ok: false, error: `HTTP ${resp.status}` };
    return { ok: resp.ok, status: resp.status, data };
  }

  function ping(ev) {
    try {
      const isPwa = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
      fetch(`${API_BASE}/api/widget/ping`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify(ev ? { event: ev } : { path: '/ai/', isPwa, referrer: document.referrer || '' })
      }).catch(() => {});
    } catch {}
  }

  // Export helpers (6 formats)
  function stripMdLight(s) {
    return String(s || '')
      .replace(/```[\s\S]*?```/g, (b) => b.replace(/^```[^\n]*\n?/, '').replace(/```$/, '').trim())
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1 ($2)')
      .trim();
  }

  function getExportMeta() {
    const msgs = state.messages.filter((m) => m && (m.role === 'user' || m.role === 'assistant'));
    const conv = state.conversations.find((c) => c.id === state.conversationId);
    const firstUser = msgs.find((m) => m.role === 'user');
    const title = (conv?.title || firstUser?.content || 'گفتگوی YakHub AI').replace(/\s+/g, ' ').trim().slice(0, 64);
    const nowStr = formatTehranTime(new Date().toISOString());
    return {
      msgs, title,
      fileSlug: `yakhub-ai-${nowStr.slice(0, 10) || 'chat'}`,
      exportedAt: nowStr,
      assistantName: state.config?.assistantName || 'YakHub AI'
    };
  }

  function buildExportTxt(meta) {
    const lines = [meta.title, `دستیار: ${meta.assistantName}`, `تاریخ خروجی: ${meta.exportedAt} (UTC+03:30)`, `تعداد پیام‌ها: ${meta.msgs.length}`, '='.repeat(48), ''];
    meta.msgs.forEach((m, i) => {
      lines.push(`[${i + 1}] ${m.role === 'user' ? 'پرسش کاربر' : `پاسخ (${meta.assistantName})`}${m.createdAt ? ` [${formatTehranTime(m.createdAt)}]` : ''}`);
      lines.push('-'.repeat(32));
      if (m.imageCount > 0 && m.role === 'user') lines.push(`(${m.imageCount} تصویر پیوست شده بود)`);
      lines.push(stripMdLight(m.content));
      if ((m.sources || []).length) {
        lines.push('', 'منابع:');
        m.sources.forEach((s) => lines.push(`- ${s.title || s.url}: ${s.url}`));
      }
      lines.push('', '='.repeat(48), '');
    });
    return '\uFEFF' + lines.join('\r\n');
  }

  function buildExportMd(meta) {
    const lines = [`# ${meta.title}`, '', `- **دستیار:** ${meta.assistantName}`, `- **تاریخ خروجی:** \`${meta.exportedAt}\` (تهران)`, `- **تعداد پیام‌ها:** ${meta.msgs.length}`, '', '---', ''];
    let q = 0;
    meta.msgs.forEach((m) => {
      const t = m.createdAt ? ` • \`${formatTehranTime(m.createdAt)}\`` : '';
      if (m.role === 'user') {
        q++;
        lines.push(`## پرسش ${q}${t}`);
        if (m.imageCount > 0) lines.push(`> *${m.imageCount} تصویر پیوست شده بود*`);
        lines.push('', String(m.content || '').trim());
      } else {
        lines.push(`### پاسخ ${meta.assistantName}${t}`, '', String(m.content || '').trim());
        if ((m.sources || []).length) {
          lines.push('', '**منابع:**');
          m.sources.forEach((s) => lines.push(`- [${s.title || s.url}](${s.url})`));
        }
      }
      lines.push('', '---', '');
    });
    return lines.join('\n');
  }

  function buildExportHtml(meta, { forPrint = false } = {}) {
    const cards = meta.msgs.map((m, i) => {
      const isUser = m.role === 'user';
      const srcs = (m.sources || []).length
        ? `<div class="srcs"><strong>منابع:</strong>${m.sources.map((s) => `<a href="${escHtml(safeUrl(s.url) || '#')}" target="_blank" rel="noopener noreferrer">↗ ${escHtml(s.title || s.url)}</a>`).join('')}</div>`
        : '';
      return `<article class="msg ${isUser ? 'user' : 'bot'}">
        <div class="meta"><span>#${i + 1} • ${escHtml(isUser ? 'پرسش کاربر' : meta.assistantName)}</span><span>${escHtml(m.createdAt ? formatTehranTime(m.createdAt) : '')}</span></div>
        ${m.imageCount > 0 && isUser ? `<div class="chip">🖼️ ${m.imageCount} تصویر پیوست شده بود</div>` : ''}
        <div>${renderMarkdownSafe(m.content).html}</div>${srcs}
      </article>`;
    }).join('\n');
    return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>${escHtml(meta.title)} | YakHub AI</title>
<style>*{box-sizing:border-box}body{margin:0;padding:${forPrint ? '0' : '22px 14px'};font:14px/1.85 Tahoma,Arial,sans-serif;background:${forPrint ? '#fff' : '#eaf4f7'};color:#142337;direction:rtl}
.wrap{max-width:820px;margin:0 auto;background:#fffdf6;border:${forPrint ? '0' : '3px solid #142337'};border-radius:${forPrint ? '0' : '20px'};overflow:hidden;box-shadow:${forPrint ? 'none' : '0 8px 0 #142337'}}
header{background:linear-gradient(135deg,#42bfde,#249fc2);color:#fff;padding:18px 22px;border-bottom:3px solid #142337;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header h1{margin:0 0 5px;font-size:20px;text-shadow:0 1px 0 #142337}main{padding:18px;display:flex;flex-direction:column;gap:12px}
.msg{border:2px solid #142337;border-radius:14px;padding:12px 14px;break-inside:avoid}.msg.user{background:#e3f6fc;border-color:#2b8fae}.msg.bot{background:#fff}
.meta{display:flex;justify-content:space-between;font-size:11px;font-weight:bold;color:#365e70;margin-bottom:6px;padding-bottom:5px;border-bottom:1px dashed #cbd5e1}
.chip{display:inline-block;font-size:11px;background:#ffdc53;border:1.5px solid #142337;border-radius:999px;padding:1px 9px;margin-bottom:6px;font-weight:bold}
.md-p{margin:0 0 6px}.md-h{font-weight:bold;margin:8px 0 4px}.md-list{margin:4px 0 6px;padding-right:20px}
.md-code{direction:ltr;unicode-bidi:embed;background:#edf2f7;border:1px solid #cbd5e1;border-radius:5px;padding:1px 5px;font-family:monospace}
.md-pre{direction:ltr;text-align:left;background:#0f1d2c;color:#e2e8f0;padding:10px;border-radius:10px;overflow-x:auto;font-size:12px}.code-copy-btn{display:none}
.md-table{border-collapse:collapse;width:100%;font-size:12px}.md-table th,.md-table td{border:1px solid #cbd5e1;padding:5px 7px;text-align:right}.md-table th{background:#eaf8fc;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.srcs{margin-top:8px;padding-top:6px;border-top:1px dashed #cbd5e1;font-size:12px}.srcs a{display:block;color:#0b6fa4;text-decoration:none;word-break:break-all;margin-top:2px}
footer{padding:12px;border-top:1.5px dashed #cbd5e1;text-align:center;font-size:11px;color:#527382}@page{size:A4;margin:14mm}</style></head>
<body><div class="wrap"><header><h1>${escHtml(meta.title)}</h1><div>YakHub AI • تاریخ: ${escHtml(meta.exportedAt)} • پیام‌ها: ${meta.msgs.length}</div></header><main>${cards}</main><footer>خروجی گرفته‌شده از YakHub AI (yakhub.zz.cd/ai)</footer></div></body></html>`;
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }

  async function exportChat(format) {
    $('exportMenu').hidden = true;
    const meta = getExportMeta();
    if (!meta.msgs.length) return showToast('هنوز پیامی برای خروجی گرفتن نیست.');
    if (format === 'html') { downloadFile(`${meta.fileSlug}.html`, buildExportHtml(meta), 'text/html;charset=utf-8'); return showToast('فایل HTML دانلود شد ✓'); }
    if (format === 'md') { downloadFile(`${meta.fileSlug}.md`, buildExportMd(meta), 'text/markdown;charset=utf-8'); return showToast('فایل پرسش‌وپاسخ Markdown دانلود شد ✓'); }
    if (format === 'txt') { downloadFile(`${meta.fileSlug}.txt`, buildExportTxt(meta), 'text/plain;charset=utf-8'); return showToast('فایل TXT دانلود شد ✓'); }
    if (format === 'json') {
      downloadFile(`${meta.fileSlug}.json`, JSON.stringify({ title: meta.title, exportedAt: new Date().toISOString(), messages: meta.msgs }, null, 2), 'application/json;charset=utf-8');
      return showToast('فایل JSON دانلود شد ✓');
    }
    if (format === 'copy') {
      const ok = await copyText(buildExportTxt(meta).replace(/^\uFEFF/, ''));
      return showToast(ok ? 'کل گفتگو کپی شد ✓' : 'کپی خودکار ناموفق بود.');
    }
    if (format === 'pdf') {
      const html = buildExportHtml(meta, { forPrint: true });
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(iframe);
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (doc) {
        doc.open(); doc.write(html); doc.close();
        setTimeout(() => {
          try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); }
          catch { const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); w.focus(); w.print(); } }
          setTimeout(() => iframe.remove(), 4000);
        }, 250);
      } else { iframe.remove(); }
      showToast('پنجره ذخیره PDF باز شد ✓');
    }
  }

  // Donate modal synced live with /admin
  function applyDonate(d) {
    if (!d || typeof d !== 'object') return;
    $('btnDonate').hidden = d.enabled === false;
    if (d.title) $('dnTitle').textContent = d.title;
    if (d.text) $('dnText').textContent = d.text;
    if (typeof d.networks === 'string') { $('dnNets').textContent = d.networks; $('dnNets').hidden = !d.networks.trim(); }
    const w = typeof d.wallet === 'string' ? d.wallet.trim() : '';
    if (/^0x[a-fA-F0-9]{40}$/.test(w)) {
      state.currentWallet = w; $('dnAddr').textContent = w; $('dnWalletBox').hidden = false; $('dnEmpty').hidden = true;
    } else {
      state.currentWallet = ''; $('dnAddr').textContent = ''; $('dnWalletBox').hidden = true; $('dnEmpty').hidden = false;
    }
    const u = safeUrl(d.contactUrl);
    if (u) { $('dnContact').href = u; $('dnContact').hidden = false; }
    if (d.contactLabel) $('dnContactLbl').textContent = d.contactLabel;
  }

  // Google Sign-In
  function loadGis() {
    if (state.gisLoaded && window.google?.accounts?.id) return Promise.resolve(true);
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      s.onload = () => { state.gisLoaded = true; resolve(true); };
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  async function handleGoogleCredential(idToken) {
    if (!idToken) return;
    const res = await apiFetch('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken, guestId: state.guestId || undefined })
    });
    if (!res.ok || !res.data?.ok) {
      return showToast(res.data?.error || 'ورود با گوگل ناموفق بود.');
    }
    state.token = res.data.token || '';
    if (state.token) localStorage.setItem(LS_TOKEN, state.token);
    state.user = res.data.user;
    state.quota = res.data.quota;
    $('loginDlg').close();
    showToast(`خوش اومدی ${state.user?.name || ''}! ✓`);
    await Promise.all([loadConversations(), loadMemories()]);
    renderAll();
    if (state.pendingRetry) {
      const retry = state.pendingRetry;
      state.pendingRetry = null;
      sendMessage(retry.text, retry.images);
    }
  }

  async function openLoginModal(reason) {
    $('loginReason').textContent = reason || 'با یک بار ورود گوگل، هم روی سایت اصلی YakHub و هم روی YakHub AI لاگین می‌شی و تاریخچه چت و حافظه‌ت کاملاً مشترک می‌مونه.';
    const container = $('gisContainer');
    container.innerHTML = '<span style="font-size:12px;color:#4b6978">در حال بارگذاری ورود گوگل...</span>';
    $('loginDlg').showModal();
    const clientId = state.config?.googleClientId || '';
    if (!clientId) {
      container.innerHTML = '<span style="font-size:12px;color:#b91c1c">کلاینت گوگل در پنل ادمین ثبت نشده است.</span>';
      return;
    }
    const ok = await loadGis();
    if (!ok || !window.google?.accounts?.id) {
      container.innerHTML = '<span style="font-size:12px;color:#b91c1c">دسترسی به سرویس گوگل برقرار نشد (VPN را بررسی کن).</span>';
      return;
    }
    container.innerHTML = '';
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (resp) => handleGoogleCredential(resp?.credential)
    });
    window.google.accounts.id.renderButton(container, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'fa' });
  }

  async function logoutUser() {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    state.token = ''; state.user = null; state.memories = [];
    localStorage.removeItem(LS_TOKEN);
    const cfgRes = await apiFetch('/api/widget/config');
    if (cfgRes.ok && cfgRes.data?.ok) state.quota = cfgRes.data.quota;
    state.conversationId = ''; state.messages = [];
    localStorage.removeItem(LS_CONV);
    await loadConversations();
    renderAll();
    showToast('از حساب خارج شدی.');
  }

  // Data loaders
  async function loadConversations() {
    const qs = !state.user && state.guestId ? `?guestId=${encodeURIComponent(state.guestId)}` : '';
    const res = await apiFetch(`/api/conversations${qs}`);
    if (res.ok && res.data?.ok) state.conversations = res.data.conversations || [];
  }

  async function openConversation(id) {
    if (state.sending) return showToast('لطفاً صبر کن پاسخ فعلی کامل شود.');
    const qs = !state.user && state.guestId ? `?guestId=${encodeURIComponent(state.guestId)}` : '';
    const res = await apiFetch(`/api/conversations/${encodeURIComponent(id)}/messages${qs}`);
    if (res.ok && res.data?.ok) {
      state.conversationId = id;
      localStorage.setItem(LS_CONV, id);
      state.messages = (res.data.messages || []).map((m) => ({
        role: m.role, content: m.content, imageCount: m.imageCount || 0,
        sources: m.sources || [], usedTools: m.usedTools || [], createdAt: m.createdAt || ''
      }));
      closeSidebar();
      renderAll();
      scrollToBottom(true);
    }
  }

  async function loadMemories() {
    if (!state.user) { state.memories = []; return; }
    const res = await apiFetch('/api/memories');
    if (res.ok && res.data?.ok) state.memories = res.data.memories || [];
  }

  // Live Progress (Antigravity-style)
  function startProgress() {
    state.progressStartedAt = Date.now();
    state.progressSteps = [{ step: 'start', state: 'running', label: 'در حال ارسال پیام به دستیار هوشمند...' }];
    clearInterval(state.progressTimerId);
    state.progressTimerId = setInterval(() => {
      const el = document.getElementById('progTimer');
      if (el) el.textContent = `${((Date.now() - state.progressStartedAt) / 1000).toFixed(1)}s`;
    }, 100);
  }

  function pushProgressEvent(ev) {
    if (!ev || !ev.label) return;
    // Mark previous running steps as done when a new distinct step arrives
    if (ev.state === 'done' && ev.tool) {
      const match = [...state.progressSteps].reverse().find((s) => s.tool === ev.tool && s.state === 'running');
      if (match) { match.state = 'done'; match.label = ev.label; }
      else state.progressSteps.push({ step: ev.step, tool: ev.tool, state: 'done', label: ev.label });
    } else if (ev.state === 'done') {
      state.progressSteps.forEach((s) => { if (s.state === 'running') s.state = 'done'; });
      const exists = state.progressSteps.find((s) => s.step === ev.step && s.state === 'done');
      if (exists) exists.label = ev.label;
      else state.progressSteps.push({ step: ev.step, state: 'done', label: ev.label });
    } else {
      state.progressSteps.forEach((s) => { if (s.state === 'running') s.state = 'done'; });
      state.progressSteps.push({ step: ev.step, tool: ev.tool || '', state: 'running', label: ev.label });
    }
    if (state.progressSteps.length > 10) state.progressSteps = state.progressSteps.slice(-10);
    updateProgressDom();
    scrollToBottom();
  }

  function stopProgress() {
    clearInterval(state.progressTimerId);
    state.progressTimerId = null;
  }

  function renderProgressHtml() {
    const active = [...state.progressSteps].reverse().find((s) => s.state === 'running') || state.progressSteps[state.progressSteps.length - 1];
    const elapsed = ((Date.now() - state.progressStartedAt) / 1000).toFixed(1);
    return `
      <div class="msg-row assistant" id="liveProgressRow">
        <div class="msg-avatar"><img src="icons/icon-192.png?v=2" alt="YakHub AI"></div>
        <div class="progress-card">
          <div class="prog-head">
            <div class="prog-active">
              <span class="prog-spinner" aria-hidden="true"></span>
              <span id="progActiveLbl">${escHtml(active?.label || 'در حال تفکر...')}</span>
            </div>
            <span class="prog-timer" id="progTimer">${elapsed}s</span>
          </div>
          <div class="prog-bar" aria-hidden="true"><span></span></div>
          <div class="prog-steps" id="progSteps">
            ${state.progressSteps.map((s) => `<div class="prog-step ${s.state}"><span class="prog-dot">${s.state === 'done' ? '✓' : ''}</span><span>${escHtml(s.label)}</span></div>`).join('')}
          </div>
        </div>
      </div>`;
  }

  function updateProgressDom() {
    const row = document.getElementById('liveProgressRow');
    if (!row) return;
    const active = [...state.progressSteps].reverse().find((s) => s.state === 'running') || state.progressSteps[state.progressSteps.length - 1];
    const lbl = document.getElementById('progActiveLbl');
    const stepsEl = document.getElementById('progSteps');
    if (lbl && active) lbl.textContent = active.label;
    if (stepsEl) {
      stepsEl.innerHTML = state.progressSteps.map((s) => `<div class="prog-step ${escHtml(s.state)}"><span class="prog-dot">${s.state === 'done' ? '✓' : ''}</span><span>${escHtml(s.label)}</span></div>`).join('');
    }
  }

  function getRemaining() {
    const q = state.quota || {};
    const msgLim = q.messagesLimit ?? (state.user ? 100 : 10);
    const imgLim = q.imagesLimit ?? (state.user ? 30 : 2);
    const msgRem = Math.max(0, msgLim - (q.messagesUsed || 0));
    const imgRem = Math.max(0, imgLim - (q.imagesUsed || 0));
    const srchRem = q.isLoggedIn ? Math.max(0, (q.searchesLimit ?? 20) - (q.searchesUsed || 0)) : 0;
    return { msgRem, imgRem, srchRem, msgLim, imgLim };
  }

  function openProfileModal() {
    const body = $('profileBody');
    const rem = getRemaining();
    if (state.user) {
      const initial = (state.user.name || state.user.email || 'U').slice(0, 1).toUpperCase();
      const pic = safeUrl(state.user.picture);
      body.innerHTML = `
        <div class="prof-head">
          <div class="prof-av-lg">${pic ? `<img src="${escHtml(pic)}" alt="">` : escHtml(initial)}</div>
          <div class="prof-meta">
            <div class="prof-name">${escHtml(state.user.name || 'کاربر گوگل')}</div>
            <div class="prof-mail">${escHtml(state.user.email || '')}</div>
            <span class="prof-badge">حساب گوگل • مشترک با YakHub</span>
          </div>
        </div>
        <div class="prof-quota-grid">
          <div class="prof-stat"><strong>${rem.msgRem}</strong><span>پیام باقی‌مانده (از ${rem.msgLim})</span></div>
          <div class="prof-stat"><strong>${rem.imgRem}</strong><span>عکس باقی‌مانده (از ${rem.imgLim})</span></div>
        </div>
        <button type="button" class="dlg-btn danger" id="profLogoutBtn">خروج از حساب</button>
      `;
      $('profLogoutBtn').onclick = () => { $('profileDlg').close(); logoutUser(); };
    } else {
      body.innerHTML = `
        <div class="prof-head">
          <div class="prof-av-lg" style="background:#cbd5e1;color:#142337">👤</div>
          <div class="prof-meta">
            <div class="prof-name">کاربر مهمان</div>
            <div class="prof-mail">وارد حساب گوگل نشده‌اید</div>
            <span class="prof-badge guest">محدودیت روزانه مهمان</span>
          </div>
        </div>
        <div class="prof-quota-grid">
          <div class="prof-stat"><strong>${rem.msgRem}</strong><span>پیام باقی‌مانده (از ${rem.msgLim})</span></div>
          <div class="prof-stat"><strong>${rem.imgRem}</strong><span>عکس باقی‌مانده (از ${rem.imgLim})</span></div>
        </div>
        <div class="prof-guest-note">بدون ورود با گوگل، روزانه <strong>${rem.msgLim} پیام</strong> و <strong>${rem.imgLim} عکس</strong> داری. با یک بار ورود، سهمیه‌ت به <strong>100 پیام و 30 عکس در روز</strong> افزایش پیدا می‌کنه!</div>
        <button type="button" class="dlg-btn" id="profLoginBtn">ورود با گوگل</button>
      `;
      $('profLoginBtn').onclick = () => { $('profileDlg').close(); openLoginModal(); };
    }
    $('profileDlg').showModal();
  }

  // Rendering
  function renderHeaderAndAccount() {
    const cfg = state.config || {};
    const conv = state.conversations.find((c) => c.id === state.conversationId);
    $('tbTitle').textContent = conv?.title || cfg.assistantName || 'دستیار هوشمند یاکامون';
    $('tbSub').textContent = cfg.assistantSubtitle || 'تحلیل اسکرین‌شات، منابع رسمی و تلگرام';

    const rem = getRemaining();
    const strip = $('quotaStrip');
    const qText = $('quotaText');
    const qBtn = $('quotaLoginBtn');
    const profBtn = $('btnProfile');
    const profAv = $('tbProfAv');
    const profTxt = $('tbProfTxt');

    if (state.user) {
      const initial = (state.user.name || state.user.email || 'U').slice(0, 1).toUpperCase();
      const pic = safeUrl(state.user.picture);
      const shortName = String(state.user.name || state.user.email || 'حساب').split(/\s+/)[0].slice(0, 14);
      strip.classList.add('signed');
      qText.textContent = `باقی‌مانده امروز: ${rem.msgRem} پیام • ${rem.imgRem} عکس`;
      qBtn.hidden = true;
      profBtn.classList.add('signed');
      profAv.innerHTML = pic ? `<img src="${escHtml(pic)}" alt="">` : escHtml(initial);
      profTxt.textContent = shortName;
    } else {
      strip.classList.remove('signed');
      qText.textContent = `مهمان: ${rem.msgRem} پیام • ${rem.imgRem} عکس باقی‌مانده`;
      qBtn.hidden = false;
      profBtn.classList.remove('signed');
      profAv.textContent = '👤';
      profTxt.textContent = 'ورود';
    }

    const f = cfg.features || {};
    const imgLocked = !state.user && rem.imgLim <= 0;
    const webLocked = !state.user && f.requireLoginForWebSearch;
    const deepLocked = !state.user && f.requireLoginForDeepReasoning;
    $('btnPickImg').textContent = `🖼️ تصویر${imgLocked ? ' 🔒' : (!state.user ? ` (${rem.imgRem})` : '')}`;
    $('btnPickImg').classList.toggle('locked', !!imgLocked);
    $('btnToggleWeb').hidden = f.webSearchEnabled === false;
    $('btnToggleWeb').textContent = `🌐 وب${webLocked ? ' 🔒' : ''}`;
    $('btnToggleWeb').classList.toggle('on', !!state.useWebSearch);
    $('btnToggleWeb').classList.toggle('locked', !!webLocked);
    $('btnToggleDeep').textContent = `🧩 تحلیل عمیق${deepLocked ? ' 🔒' : ''}`;
    $('btnToggleDeep').classList.toggle('on', !!state.deepReasoning);
    $('btnToggleDeep').classList.toggle('locked', !!deepLocked);
    $('chatInput').placeholder = 'سؤالت رو بنویس یا عکس بفرست...';
    $('hintImg').textContent = state.user
      ? 'امکان پیست (Ctrl+V) یا رها کردن عکس'
      : `مهمان: ${rem.msgLim} پیام و ${rem.imgLim} عکس روزانه`;
    updateImgTip();

    const acc = $('sbAccount');
    if (state.user) {
      const initial = (state.user.name || state.user.email || 'U').slice(0, 1).toUpperCase();
      const pic = safeUrl(state.user.picture);
      acc.innerHTML = `<div class="acc-user" style="cursor:pointer" id="sbAccOpen" title="مشاهده پروفایل و سهمیه">
        <div class="acc-avatar">${pic ? `<img src="${escHtml(pic)}" alt="">` : escHtml(initial)}</div>
        <div class="acc-info">
          <div class="acc-name">${escHtml(state.user.name || 'کاربر گوگل')}</div>
          <div class="acc-mail">${escHtml(state.user.email || '')}</div>
        </div>
        <button type="button" class="acc-out" id="btnLogout">خروج</button>
      </div>`;
      $('sbAccOpen').onclick = (e) => { if (e.target.closest('#btnLogout')) return; closeSidebar(); openProfileModal(); };
      $('btnLogout').onclick = logoutUser;
    } else {
      acc.innerHTML = `<button type="button" class="acc-btn" id="btnLoginSb">ورود با گوگل (100 پیام + 30 عکس)</button>`;
      $('btnLoginSb').onclick = () => openLoginModal();
    }
  }

  function renderSidebarList() {
    document.querySelectorAll('[data-sb-tab]').forEach((b) => b.classList.toggle('active', b.dataset.sbTab === state.sbTab));
    const el = $('sbList');
    if (state.sbTab === 'memory') {
      if (!state.user) {
        el.innerHTML = '<div class="sb-empty">برای دیدن و مدیریت حافظه شخصی، با گوگل وارد شو.</div>';
        return;
      }
      if (!state.memories.length) {
        el.innerHTML = '<div class="sb-empty">هنوز نکته‌ای درباره تیم یا سبک بازیت ذخیره نشده؛ حین چت خودکار یاد می‌گیرم!</div>';
        return;
      }
      el.innerHTML = state.memories.map((m) => `<div class="mem-item"><span>${escHtml(m.fact)}</span><button type="button" data-del-mem="${escHtml(m.id)}" title="حذف">✕</button></div>`).join('');
      el.querySelectorAll('[data-del-mem]').forEach((btn) => {
        btn.onclick = async () => {
          await apiFetch(`/api/memories/${encodeURIComponent(btn.dataset.delMem)}`, { method: 'DELETE' });
          await loadMemories();
          renderSidebarList();
        };
      });
      return;
    }
    if (!state.conversations.length) {
      el.innerHTML = '<div class="sb-empty">هنوز گفتگویی ذخیره نشده.<br>اولین سؤالت رو بپرس!</div>';
      return;
    }
    el.innerHTML = state.conversations.map((c) => `
      <div class="conv-item ${c.id === state.conversationId ? 'active' : ''}">
        <button type="button" class="conv-open" data-open-conv="${escHtml(c.id)}">
          <span class="conv-title">${escHtml(c.title || 'گفتگو')}</span>
          <span class="conv-date">${escHtml(formatTehranTime(c.updated_at || c.created_at))}</span>
        </button>
        <button type="button" class="conv-del" data-del-conv="${escHtml(c.id)}" title="حذف">🗑</button>
      </div>`).join('');
    el.querySelectorAll('[data-open-conv]').forEach((b) => { b.onclick = () => openConversation(b.dataset.openConv); });
    el.querySelectorAll('[data-del-conv]').forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.delConv;
        const qs = !state.user && state.guestId ? `?guestId=${encodeURIComponent(state.guestId)}` : '';
        await apiFetch(`/api/conversations/${encodeURIComponent(id)}${qs}`, { method: 'DELETE' });
        if (state.conversationId === id) { state.conversationId = ''; state.messages = []; localStorage.removeItem(LS_CONV); }
        await loadConversations();
        renderAll();
      };
    });
  }

  let imgTipTimer = null;
  function updateImgTip(forceShow = false) {
    const tip = $('imgTip');
    if (!tip) return;
    const f = state.config?.features || {};
    const rem = getRemaining();
    const maxPerMsg = f.maxImagesPerMessage || 4;
    const maxAllowed = state.user ? maxPerMsg : Math.min(maxPerMsg, Math.max(0, rem.imgRem));
    if (state.pendingImages.length > 0) {
      clearTimeout(imgTipTimer);
      imgTipTimer = null;
      tip.textContent = `📸 انتخاب‌شده: ${state.pendingImages.length} از ${maxAllowed} عکس هم‌زمان در این پیام • سهمیه امروز: ${rem.imgRem} عکس باقی مانده`;
      tip.hidden = false;
      return;
    }
    if (forceShow) {
      clearTimeout(imgTipTimer);
      tip.textContent = `📸 فقط فایل تصویر (JPG, PNG, WebP, GIF) • حداکثر ${maxAllowed} عکس هم‌زمان در هر پیام (سهمیه امروز: ${rem.imgRem} عکس باقی مانده)`;
      tip.hidden = false;
      imgTipTimer = setTimeout(() => { imgTipTimer = null; if (!state.pendingImages.length) tip.hidden = true; }, 5500);
      return;
    }
    if (!imgTipTimer) tip.hidden = true;
  }

  function renderPreviews() {
    const wrap = $('previews');
    if (!state.pendingImages.length) { wrap.hidden = true; wrap.innerHTML = ''; updateImgTip(false); return; }
    wrap.hidden = false;
    wrap.innerHTML = state.pendingImages.map((img, idx) => `<div class="thumb"><img src="${img.previewUrl}" alt=""><button type="button" data-rm="${idx}" aria-label="حذف تصویر">×</button></div>`).join('');
    wrap.querySelectorAll('[data-rm]').forEach((b) => {
      b.onclick = () => { state.pendingImages.splice(Number(b.dataset.rm), 1); renderPreviews(); };
    });
    updateImgTip(false);
  }

  const allCodeBlocks = [];

  function renderMessages() {
    allCodeBlocks.length = 0;
    const inner = $('chatInner');
    if (!state.messages.length && !state.sending) {
      const cfgSugs = state.config?.suggestions || [];
      const starters = [
        { title: '⚔️ تحلیل تیم و مبارزه', desc: 'عکس تیمت و حریف رو بفرست تا دقیق بگم کدوم اسکیل رو کی بزنی', q: 'تفاوت این دو ترکیب تیم رو برام بررسی کن' },
        { title: '📦 آپدیت‌ها و اقتصاد بازی', desc: 'درباره Release، چارم، بازار و Attraction Bin بپرس', q: 'سوزوندن یاکامون (Release) الان چقدر چارم می‌ده؟' },
        { title: '🌿 راهنمای شکار و مپ', desc: 'بهترین راه شکار یاکامون‌های نادر و استفاده از Guide', q: 'چطوری یاکامون‌های کمیاب رو توی مپ جذب و شکار کنم؟' },
        { title: '🧮 محاسبه و مقایسه آمار', desc: 'مقایسه عددی قدرت اسکیل‌ها و هزینه ارتقا', q: cfgSugs[1] || 'چطور آمار آسیب یک اسکیل رو محاسبه کنم؟' }
      ];
      inner.innerHTML = `
        <section class="hero">
          <div class="hero-emblem">
            <img src="icons/icon-192.png?v=2" alt="YakHub AI">
            <span class="hero-spark s1" aria-hidden="true">✦</span>
            <span class="hero-spark s2" aria-hidden="true">✦</span>
          </div>
          <h2>سلام! من دستیار هوشمند YakHub هستم</h2>
          <p>${escHtml(state.config?.welcomeMessage || 'درباره اسکیل‌ها، مبارزات، منابع رسمی یا تجربه کاربران گروه تلگرام یاکامون بپرس، یا اسکرین‌شات بفرست تا دقیق بررسی کنم.')}</p>
          <div class="starter-grid">
            ${starters.map((s) => `<button type="button" class="starter-card" data-q="${escHtml(s.q)}"><strong>${escHtml(s.title)}</strong><span>${escHtml(s.desc)}</span></button>`).join('')}
          </div>
        </section>`;
      inner.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => sendMessage(b.dataset.q); });
      return;
    }

    const parts = state.messages.map((m, mi) => {
      if (m.role === 'system') {
        return `<div class="msg-row system"><div class="msg-bubble">${escHtml(m.content)}<div style="margin-top:8px"><button type="button" class="dlg-btn" style="width:auto;padding:6px 16px" data-open-login="1">ورود با گوگل</button></div></div></div>`;
      }
      const isUser = m.role === 'user';
      const imgsHtml = (m.previews || []).length
        ? `<div class="msg-imgs">${m.previews.map((s) => `<img src="${s}" data-zoom="${s}" alt="تصویر">`).join('')}</div>`
        : (m.imageCount > 0 && isUser ? `<div class="msg-badges"><span class="badge">🖼️ ${m.imageCount} تصویر</span></div>` : '');

      const md = renderMarkdownSafe(m.content);
      const codeOffset = allCodeBlocks.length;
      allCodeBlocks.push(...md.codeBlocks);
      const fixedHtml = md.html.replace(/data-copy-code="(\d+)"/g, (_, n) => `data-copy-code="${codeOffset + Number(n)}"`);

      const traceHtml = (!isUser && (m.traceSteps || []).length)
        ? `<details class="trace-details"><summary>✦ انجام شد در ${Math.max(0.1, (m.latencyMs || 0) / 1000).toFixed(1)} ثانیه (${m.traceSteps.length} مرحله واقعی)</summary><div class="trace-list">${m.traceSteps.map((s) => `<div>✓ ${escHtml(s.label)}</div>`).join('')}</div></details>`
        : '';

      const tools = m.usedTools || [];
      const badges = [];
      if (tools.some((t) => t.name === 'calculate')) badges.push('🧮 محاسبه دقیق');
      if (tools.some((t) => t.name === 'search_game_kb')) badges.push('📚 پایگاه دانش بازی');
      if (tools.some((t) => t.name === 'search_game_archive')) badges.push('📜 آرشیو آپدیت‌ها');
      if (tools.some((t) => t.name === 'web_search' || t.name === 'fetch_url')) badges.push('🌐 جست‌وجوی وب');
      if ((m.savedMemories || []).length) badges.push('🧠 ذخیره در حافظه');

      const srcsHtml = (!isUser && (m.sources || []).length)
        ? `<div class="msg-sources"><strong>منابع:</strong>${m.sources.slice(0, 5).map((s) => `<a href="${escHtml(safeUrl(s.url) || '#')}" target="_blank" rel="noopener noreferrer">↗ ${escHtml(s.title || s.url)}</a>`).join('')}</div>`
        : '';

      const footHtml = !isUser
        ? `<div class="msg-actions"><button type="button" class="msg-copy-btn" data-copy-msg="${mi}">کپی پاسخ</button>${m.latencyMs ? `<span>${(m.latencyMs / 1000).toFixed(1)}s</span>` : ''}</div>`
        : '';

      const animCls = mi === state.animLastIdx ? (isUser ? ' anim-user' : ' anim-bot') : '';
      return `<div class="msg-row ${isUser ? 'user' : 'assistant'}${animCls}">
        ${isUser ? '' : '<div class="msg-avatar"><img src="icons/icon-192.png?v=2" alt="YakHub AI"></div>'}
        <div class="msg-bubble">
          ${traceHtml}
          ${imgsHtml}
          <div>${fixedHtml}</div>
          ${badges.length ? `<div class="msg-badges">${badges.map((b) => `<span class="badge">${b}</span>`).join('')}</div>` : ''}
          ${srcsHtml}
          ${footHtml}
        </div>
      </div>`;
    });

    if (state.sending) parts.push(renderProgressHtml());
    inner.innerHTML = parts.join('');

    inner.querySelectorAll('[data-open-login]').forEach((b) => { b.onclick = () => openLoginModal(); });
    inner.querySelectorAll('[data-zoom]').forEach((img) => {
      img.onclick = () => { $('lightboxImg').src = img.dataset.zoom; $('lightbox').hidden = false; };
    });
    inner.querySelectorAll('[data-copy-msg]').forEach((b) => {
      b.onclick = async () => {
        const msg = state.messages[Number(b.dataset.copyMsg)];
        const ok = await copyText(stripMdLight(msg?.content || ''));
        if (ok) { playSfx('copy'); spawnSparkles(b, 0, 5, ['#4ade80', '#ffdc53', '#67d4f0']); }
        showToast(ok ? 'پاسخ کپی شد ✓' : 'کپی ناموفق بود.');
      };
    });
    inner.querySelectorAll('[data-copy-code]').forEach((b) => {
      b.onclick = async () => {
        const ok = await copyText(allCodeBlocks[Number(b.dataset.copyCode)] || '');
        if (ok) { playSfx('copy'); spawnSparkles(b, 0, 5, ['#4ade80', '#ffdc53']); }
        showToast(ok ? 'کد کپی شد ✓' : 'کپی ناموفق بود.');
      };
    });
    state.animLastIdx = -1;
  }

  function renderAll() {
    renderHeaderAndAccount();
    renderSidebarList();
    renderPreviews();
    renderMessages();
    $('btnSend').disabled = state.sending;
  }

  function scrollToBottom(instant = false) {
    requestAnimationFrame(() => {
      const s = $('chatScroll');
      if (s) s.scrollTo({ top: s.scrollHeight, behavior: instant ? 'auto' : 'smooth' });
    });
  }

  // Image handling (Images ONLY!)
  async function addImageFiles(fileList) {
    const f = state.config?.features || {};
    const rem = getRemaining();
    if (!state.user && rem.imgLim <= 0) {
      return openLoginModal('برای ارسال و تحلیل تصویر، لطفاً ابتدا وارد حساب گوگل شو.');
    }
    if (!state.user && rem.imgRem <= 0) {
      return openLoginModal(`سهمیه ارسال عکس مهمان (${rem.imgLim} عکس در روز) تمام شده است. برای ارسال تا 30 عکس در روز، با گوگل وارد شو.`);
    }
    const maxCount = state.user ? (f.maxImagesPerMessage || 4) : Math.min(f.maxImagesPerMessage || 4, rem.imgRem);
    const maxMb = f.maxImageSizeMb || 5;
    for (const file of Array.from(fileList || [])) {
      if (state.pendingImages.length >= maxCount) {
        if (!state.user) {
          openLoginModal(`در حالت مهمان حداکثر ${rem.imgRem} عکس باقی مانده است. برای ارسال تا 30 عکس، با گوگل وارد شو.`);
        } else {
          showToast(`حداکثر ${maxCount} تصویر هم‌زمان مجاز است.`);
        }
        break;
      }
      if (!ALLOWED_MIMES.has(file.type)) {
        showToast('فقط فایل تصویر (JPG, PNG, WebP, GIF) پشتیبانی می‌شود.');
        continue;
      }
      if (file.size > maxMb * 1024 * 1024) {
        showToast(`حجم هر تصویر باید کمتر از ${maxMb} مگابایت باشد.`);
        continue;
      }
      const dataUrl = await new Promise((res) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result || ''));
        r.readAsDataURL(file);
      });
      const b64 = dataUrl.split(',')[1] || '';
      if (b64) {
        state.pendingImages.push({ name: file.name, mimeType: file.type, data: b64, previewUrl: dataUrl });
      }
    }
    renderPreviews();
  }

  // Send message with REAL SSE live-status streaming
  async function sendMessage(presetText = null, presetImages = null) {
    if (state.sending) return;
    const ta = $('chatInput');
    const text = (presetText !== null ? presetText : ta.value).trim();
    const imagesToSend = (presetImages || state.pendingImages).slice();
    if (!text && !imagesToSend.length) return;

    const f = state.config?.features || {};
    if (!state.user) {
      const rem = getRemaining();
      if (imagesToSend.length > 1 && f.requireLoginForMultiImage) {
        state.pendingRetry = { text, images: imagesToSend };
        return openLoginModal('برای مقایسه چند تصویر هم‌زمان، لطفاً ابتدا وارد حساب گوگل شو.');
      }
      if (imagesToSend.length >= 1 && rem.imgLim <= 0) {
        state.pendingRetry = { text, images: imagesToSend };
        return openLoginModal('برای تحلیل تصویر و اسکرین‌شات، لطفاً ابتدا وارد حساب گوگل شو.');
      }
      if (imagesToSend.length > rem.imgRem) {
        state.pendingRetry = { text, images: imagesToSend };
        return openLoginModal(`سهمیه ارسال عکس مهمان (${rem.imgLim} عکس در روز) کافی نیست. برای ارسال تا 30 عکس، با گوگل وارد شو.`);
      }
      if (state.useWebSearch && f.requireLoginForWebSearch) {
        state.pendingRetry = { text, images: imagesToSend };
        return openLoginModal('برای جست‌وجوی وب، لطفاً ابتدا وارد حساب گوگل شو.');
      }
      if (state.deepReasoning && f.requireLoginForDeepReasoning) {
        state.pendingRetry = { text, images: imagesToSend };
        return openLoginModal('برای حالت تحلیل عمیق، لطفاً ابتدا وارد حساب گوگل شو.');
      }
    }

    if (presetText === null) ta.value = '';
    autoGrowInput();
    state.pendingImages = [];
    state.messages.push({
      role: 'user',
      content: text || (imagesToSend.length > 1 ? `[${imagesToSend.length} تصویر ارسال شد]` : '[تصویر ارسال شد]'),
      imageCount: imagesToSend.length,
      previews: imagesToSend.map((i) => i.previewUrl),
      createdAt: new Date().toISOString()
    });
    state.animLastIdx = state.messages.length - 1;
    playSfx('send');
    triggerAnim($('btnSend'), 'send-pop');
    spawnSparkles($('btnSend'), 0, 7, ['#ffdc53', '#44c4e4', '#fffdf6']);
    state.sending = true;
    startProgress();
    renderAll();
    scrollToBottom();

    const payload = {
      message: text,
      images: imagesToSend.map((i) => ({ mimeType: i.mimeType, data: i.data })),
      conversationId: state.conversationId || undefined,
      guestId: state.user ? undefined : ensureGuestId(),
      useWebSearch: state.useWebSearch,
      deepReasoning: state.deepReasoning,
      stream: true
    };

    const headers = { 'Content-Type': 'application/json', Accept: 'text/event-stream' };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;

    try {
      const resp = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST', headers, body: JSON.stringify(payload), credentials: 'include'
      });
      const ct = resp.headers.get('content-type') || '';

      if (!ct.includes('text/event-stream')) {
        const data = ct.includes('application/json') ? await resp.json() : { ok: false, error: `HTTP ${resp.status}` };
        if (data?.code === 'LOGIN_REQUIRED') {
          state.messages.pop();
          state.pendingRetry = { text, images: imagesToSend };
          if (imagesToSend.length) state.pendingImages = imagesToSend;
          ta.value = text;
          openLoginModal(data.error);
        } else if (!resp.ok || !data?.ok) {
          state.messages.push({ role: 'assistant', content: `⚠️ ${data?.error || 'خطا در دریافت پاسخ.'}`, createdAt: new Date().toISOString() });
        } else {
          applyDonePayload(data);
        }
      } else {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let gotDone = false;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() || '';
          for (const chunk of chunks) {
            if (!chunk.trim() || chunk.startsWith(':')) continue;
            let eventName = 'message';
            let dataStr = '';
            for (const line of chunk.split('\n')) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;
            let parsed = null;
            try { parsed = JSON.parse(dataStr); } catch { continue; }
            if (eventName === 'status') {
              pushProgressEvent(parsed);
            } else if (eventName === 'done') {
              gotDone = true;
              applyDonePayload(parsed);
            } else if (eventName === 'error') {
              gotDone = true;
              state.messages.push({ role: 'assistant', content: `⚠️ ${parsed?.error || 'خطا در دریافت پاسخ.'}`, createdAt: new Date().toISOString() });
            }
          }
        }
        if (!gotDone) {
          state.messages.push({ role: 'assistant', content: '⚠️ ارتباط قبل از پایان پاسخ قطع شد. دوباره تلاش کن.', createdAt: new Date().toISOString() });
        }
      }
    } catch {
      state.messages.push({ role: 'assistant', content: '⚠️ ارتباط با سرور برقرار نشد. اینترنت یا VPN را بررسی کن.', createdAt: new Date().toISOString() });
    } finally {
      stopProgress();
      state.sending = false;
      renderAll();
      scrollToBottom();
    }
  }

  function applyDonePayload(data) {
    if (data.guestId && !state.user) {
      state.guestId = data.guestId;
      localStorage.setItem(LS_GUEST, state.guestId);
    }
    if (data.conversationId) {
      state.conversationId = data.conversationId;
      localStorage.setItem(LS_CONV, state.conversationId);
    }
    if (data.quota) state.quota = data.quota;
    const r = data.reply;
    const traceSteps = state.progressSteps.filter((s) => s.step !== 'done').map((s) => ({ label: s.label }));
    state.messages.push({
      role: 'assistant',
      content: r.content,
      sources: r.sources || [],
      usedTools: r.usedTools || [],
      savedMemories: r.savedMemories || [],
      latencyMs: r.latencyMs || (Date.now() - state.progressStartedAt),
      traceSteps,
      createdAt: r.createdAt || new Date().toISOString()
    });
    state.animLastIdx = state.messages.length - 1;
    playSfx('receive');
    loadConversations();
    if (r.savedMemories?.length) loadMemories();
  }

  function autoGrowInput() {
    const ta = $('chatInput');
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(140, Math.max(38, ta.scrollHeight))}px`;
  }

  function closeSidebar() {
    if ($('sidebar').classList.contains('open')) playSfx('close');
    $('sidebar').classList.remove('open');
    $('sbBackdrop').classList.remove('open');
  }

  function newChat() {
    if (state.sending) return showToast('لطفاً صبر کن پاسخ فعلی کامل شود.');
    playSfx('open');
    state.conversationId = '';
    state.messages = [];
    state.pendingImages = [];
    localStorage.removeItem(LS_CONV);
    closeSidebar();
    renderAll();
    $('chatInput').focus();
  }

  // Bind UI events
  function bindEvents() {
    $('btnOpenSb').onclick = () => { playSfx('open'); $('sidebar').classList.add('open'); $('sbBackdrop').classList.add('open'); };
    $('btnCloseSb').onclick = closeSidebar;
    $('sbBackdrop').onclick = closeSidebar;
    $('btnNewChat').onclick = newChat;
    $('btnTopNew').onclick = newChat;
    $('btnSfx').onclick = () => {
      const next = !isSfxOn();
      applySfx(next, true);
      triggerAnim($('btnSfx'), 'spin-pop');
      if (next) { playSfx('success', true); spawnSparkles($('btnSfx'), 0, 5, ['#4ade80', '#ffdc53']); }
    };
    applySfx(isSfxOn(), false);
    $('btnTheme').onclick = () => {
      const next = getTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      playSfx(next === 'dark' ? 'theme_dark' : 'theme_light');
      triggerAnim($('btnTheme'), 'spin-pop');
      spawnSparkles($('btnTheme'), 0, 6, next === 'dark' ? ['#67d4f0', '#ffdc53'] : ['#ffdc53', '#ff9f43', '#44c4e4']);
    };
    applyTheme(getTheme(), false);

    document.querySelectorAll('[data-sb-tab]').forEach((b) => {
      b.onclick = async () => {
        playSfx('tap');
        state.sbTab = b.dataset.sbTab;
        if (state.sbTab === 'memory' && state.user) await loadMemories();
        renderSidebarList();
      };
    });

    $('btnExport').onclick = (e) => {
      e.stopPropagation();
      const menu = $('exportMenu');
      const willOpen = menu.hidden || menu.classList.contains('closing');
      if (willOpen) {
        menu.classList.remove('closing');
        menu.hidden = false;
        playSfx('open');
        const r = $('btnExport').getBoundingClientRect();
        menu.style.top = `${Math.max(10, Math.min(window.innerHeight - 310, r.bottom + 8))}px`;
        menu.style.left = `${Math.max(10, Math.min(window.innerWidth - 266, r.left))}px`;
      } else {
        playSfx('close');
        smoothCloseExport();
      }
    };
    $('btnCloseExport').onclick = () => { playSfx('close'); smoothCloseExport(); };
    document.querySelectorAll('[data-export]').forEach((b) => {
      b.onclick = () => { playSfx('copy'); spawnSparkles(b, 0, 5); smoothCloseExport(); exportChat(b.dataset.export); };
    });
    document.addEventListener('click', (e) => {
      if (!$('exportMenu').hidden && !e.target.closest('#exportMenu') && !e.target.closest('#btnExport')) {
        smoothCloseExport();
      }
    });

    $('btnPickImg').onclick = () => {
      playSfx('tap');
      const rem = getRemaining();
      if (!state.user && rem.imgLim <= 0) {
        return openLoginModal('برای ارسال و تحلیل تصویر، لطفاً ابتدا وارد حساب گوگل شو.');
      }
      if (!state.user && rem.imgRem <= 0) {
        return openLoginModal(`سهمیه عکس مهمان (${rem.imgLim} عکس در روز) تمام شده است. برای ارسال تا 30 عکس، با گوگل وارد شو.`);
      }
      updateImgTip(true);
      $('fileInput').click();
    };
    $('fileInput').onchange = (e) => { if (e.target.files?.length) addImageFiles(e.target.files); e.target.value = ''; };
    $('btnToggleWeb').onclick = () => {
      if (!state.user && state.config?.features?.requireLoginForWebSearch) return openLoginModal('برای جست‌وجوی وب، لطفاً ابتدا وارد حساب گوگل شو.');
      state.useWebSearch = !state.useWebSearch;
      playSfx(state.useWebSearch ? 'toggle_on' : 'toggle_off');
      if (state.useWebSearch) spawnSparkles($('btnToggleWeb'), 0, 5, ['#44c4e4', '#ffdc53']);
      renderHeaderAndAccount();
    };
    $('btnToggleDeep').onclick = () => {
      if (!state.user && state.config?.features?.requireLoginForDeepReasoning) return openLoginModal('برای حالت تحلیل عمیق، لطفاً ابتدا وارد حساب گوگل شو.');
      state.deepReasoning = !state.deepReasoning;
      playSfx(state.deepReasoning ? 'toggle_on' : 'toggle_off');
      if (state.deepReasoning) spawnSparkles($('btnToggleDeep'), 0, 5, ['#ffdc53', '#ff6b8b']);
      renderHeaderAndAccount();
    };

    $('btnSend').onclick = () => sendMessage();
    $('chatInput').addEventListener('input', autoGrowInput);
    $('chatInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); }
    });
    $('chatInput').addEventListener('paste', (e) => {
      const files = Array.from(e.clipboardData?.items || []).filter((i) => i.kind === 'file').map((i) => i.getAsFile()).filter(Boolean);
      if (files.length) { e.preventDefault(); addImageFiles(files); }
    });

    // Drag & Drop anywhere on stage
    const stage = $('stage');
    stage.addEventListener('dragover', (e) => { e.preventDefault(); $('dropOverlay').hidden = false; });
    stage.addEventListener('dragleave', (e) => { if (!stage.contains(e.relatedTarget)) $('dropOverlay').hidden = true; });
    stage.addEventListener('drop', (e) => {
      e.preventDefault(); $('dropOverlay').hidden = true;
      if (e.dataTransfer?.files?.length) addImageFiles(e.dataTransfer.files);
    });

    // Dialogs & Lightbox (soft animated close + cozy chimes)
    $('btnCloseLogin').onclick = () => { playSfx('close'); smoothCloseDlg($('loginDlg')); };
    $('loginDlg').onclick = (e) => { if (e.target === $('loginDlg')) { playSfx('close'); smoothCloseDlg($('loginDlg')); } };
    $('btnProfile').onclick = () => { playSfx('open'); openProfileModal(); };
    $('quotaLoginBtn').onclick = () => { playSfx('open'); openLoginModal(); };
    $('btnCloseProfile').onclick = () => { playSfx('close'); smoothCloseDlg($('profileDlg')); };
    $('profileDlg').onclick = (e) => { if (e.target === $('profileDlg')) { playSfx('close'); smoothCloseDlg($('profileDlg')); } };
    $('btnCloseInstall').onclick = () => { playSfx('close'); smoothCloseDlg($('installDlg')); };
    $('btnOkInstall').onclick = () => { playSfx('close'); smoothCloseDlg($('installDlg')); };
    $('installDlg').onclick = (e) => { if (e.target === $('installDlg')) { playSfx('close'); smoothCloseDlg($('installDlg')); } };
    $('btnCloseDonate').onclick = () => { playSfx('close'); smoothCloseDlg($('donateDlg')); };
    $('donateDlg').onclick = (e) => { if (e.target === $('donateDlg')) { playSfx('close'); smoothCloseDlg($('donateDlg')); } };
    $('btnDonate').onclick = async () => {
      playSfx('open');
      spawnSparkles($('btnDonate'), 0, 6, ['#ff6b8b', '#ffdc53', '#fffdf6']);
      $('btnCopyWallet').textContent = 'کپی آدرس ولت';
      $('donateDlg').showModal();
      const res = await apiFetch('/api/widget/config');
      if (res.ok && res.data?.config?.donate) applyDonate(res.data.config.donate);
    };
    $('btnCopyWallet').onclick = async () => {
      if (!state.currentWallet) return;
      const ok = await copyText(state.currentWallet);
      if (ok) { playSfx('success'); spawnSparkles($('btnCopyWallet'), 0, 8, ['#4ade80', '#ffdc53', '#67d4f0']); }
      $('btnCopyWallet').textContent = ok ? 'کپی شد! ✓' : 'کپی دستی انجام بده';
    };
    $('lightbox').onclick = () => { $('lightbox').hidden = true; $('lightboxImg').src = ''; };

    // Separate PWA Install for YakHub AI (prominent in top bar AND sidebar, auto-hides once installed)
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const setInstallVisible = (show) => {
      const topBtn = $('btnTopInstall');
      const sbBtn = $('btnInstallApp');
      if (topBtn) topBtn.hidden = !show;
      if (sbBtn) sbBtn.hidden = !show;
    };
    const triggerInstall = async () => {
      ping('install_click');
      if (state.deferredInstall) {
        state.deferredInstall.prompt();
        try {
          const c = await state.deferredInstall.userChoice;
          if (c?.outcome === 'accepted') setInstallVisible(false);
        } catch {}
        state.deferredInstall = null;
        return;
      }
      const ua = navigator.userAgent || '';
      const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      $('installSteps').innerHTML = isIos
        ? '<div class="ig-step"><strong>مرحله 1:</strong> پایین Safari روی دکمه <b>Share</b> بزن.</div><div class="ig-step"><strong>مرحله 2:</strong> گزینه <b>Add to Home Screen</b> رو انتخاب کن تا اپ <b>YakHub AI</b> مستقل اضافه بشه.</div>'
        : '<div class="ig-step"><strong>مرحله 1:</strong> از منوی سه‌نقطه مرورگر (Chrome یا Edge) روی <b>Install app</b> بزن.</div><div class="ig-step"><strong>مرحله 2:</strong> دکمه <b>Install</b> رو تأیید کن تا آیکون اختصاصی <b>YakHub AI</b> اضافه بشه.</div>';
      $('installDlg').showModal();
    };
    setInstallVisible(!isStandalone);
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); state.deferredInstall = e; if (!isStandalone) setInstallVisible(true); });
    window.addEventListener('appinstalled', () => { ping('app_installed'); state.deferredInstall = null; setInstallVisible(false); $('installDlg').close(); });
    $('btnInstallApp').onclick = triggerInstall;
    $('btnTopInstall').onclick = triggerInstall;

    // Live cross-tab sync when user signs in/out or toggles dark mode/SFX on yakhub.zz.cd/
    window.addEventListener('storage', async (e) => {
      if (e.key === LS_THEME) {
        applyTheme(e.newValue === 'dark' ? 'dark' : 'light', false);
        return;
      }
      if (e.key === LS_SFX) {
        applySfx(e.newValue !== 'off', false);
        return;
      }
      if (e.key === LS_TOKEN) {
        state.token = localStorage.getItem(LS_TOKEN) || '';
        const res = await apiFetch('/api/widget/config');
        if (res.ok && res.data?.ok) {
          state.user = res.data.user;
          state.quota = res.data.quota;
          await Promise.all([loadConversations(), loadMemories()]);
          renderAll();
        }
      }
    });
  }

  async function bootstrap() {
    ensureGuestId();
    bindEvents();
    ping(null);
    let incomingQ = '';
    try {
      const sp = new URLSearchParams(location.search);
      incomingQ = (sp.get('q') || '').trim().slice(0, 1400);
      if (incomingQ && history.replaceState) {
        history.replaceState(null, '', location.pathname + location.hash);
      }
    } catch {}
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {}); });
    }
    const res = await apiFetch('/api/widget/config');
    if (res.ok && res.data?.ok) {
      state.config = res.data.config;
      state.user = res.data.user;
      state.quota = res.data.quota;
      if (state.config?.donate) applyDonate(state.config.donate);
      await loadConversations();
      if (incomingQ) {
        state.conversationId = '';
        state.messages = [];
      } else if (state.conversationId) {
        await openConversation(state.conversationId);
      }
      if (state.user) await loadMemories();
    }
    renderAll();
    if (incomingQ) {
      const inp = $('chatInput');
      const sendBtn = $('btnSend');
      if (inp) {
        inp.value = incomingQ;
        autoGrowInput();
        inp.focus();
        if (sendBtn) {
          sendBtn.classList.add('yk-send-ready');
          const clearReady = () => { sendBtn.classList.remove('yk-send-ready'); };
          sendBtn.addEventListener('click', clearReady, { once: true });
          inp.addEventListener('input', () => { if (!inp.value.trim()) clearReady(); });
        }
      }
    }
    ping('chat_open');
  }

  bootstrap();
})();
