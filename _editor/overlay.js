/* At-Etudes Sitebuilder: in-page controls. A port of the LOF Sitebuilder's overlay; lofed names kept on purpose.
   Loaded only by the local editor (editor.py). Never saved into the pages. */
(function () {
  'use strict';
  var PAGE = document.currentScript.getAttribute('data-page');
  var API = '/__editor/api/';
  var mode = 'edit';
  try { mode = localStorage.getItem('lofed-mode') || 'edit'; } catch (e) {}
  var editing = null;
  var status = null;

  // ---------- helpers
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function norm(s) { return (s || '').replace(/\s+/g, ' ').trim(); }
  function digits(s) { return (s || '').replace(/\D/g, ''); }
  function post(name, body) {
    return fetch(API + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-LOF-Editor': '1' },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, message: 'The editor is not responding. Is its Terminal window still open?' }; });
  }
  function get(name) {
    return fetch(API + name, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }
  function inUI(node) { return node && node.closest && node.closest('.lofed'); }

  // ---------- toast
  var toastTimer;
  var toastBox = el('div', { 'class': 'lofed lofed-toast', role: 'status', 'aria-live': 'polite' });
  function toast(msg, bad) {
    toastBox.textContent = msg;
    toastBox.className = 'lofed lofed-toast lofed-show' + (bad ? ' lofed-bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastBox.className = 'lofed lofed-toast'; }, bad ? 9000 : 3500);
  }

  // ---------- modal
  var modalWrap = null;
  function closeModal() { if (modalWrap) { modalWrap.remove(); modalWrap = null; } }
  function modal(title, body, buttons) {
    closeModal();
    var foot = el('div', { 'class': 'lofed-foot' }, buttons);
    var box = el('div', { 'class': 'lofed-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      [el('h2', { text: title }), body, foot]);
    modalWrap = el('div', { 'class': 'lofed lofed-modal' }, [box]);
    modalWrap.addEventListener('mousedown', function (e) { if (e.target === modalWrap) closeModal(); });
    document.body.appendChild(modalWrap);
    var first = box.querySelector('input, textarea, button');
    if (first) first.focus();
    return box;
  }
  function btn(label, onclick, kind) {
    return el('button', { type: 'button', 'class': 'lofed-btn' + (kind ? ' lofed-' + kind : ''), text: label, onclick: onclick });
  }
  function ask(title, lines, yesLabel) {
    return new Promise(function (resolve) {
      var body = el('div', {}, lines.map(function (l) { return el('p', { text: l }); }));
      modal(title, body, [
        btn('Cancel', function () { closeModal(); resolve(false); }),
        btn(yesLabel || 'Confirm', function () { closeModal(); resolve(true); }, 'primary')
      ]);
    });
  }

  // ---------- toolbar
  var countLabel = el('span', { 'class': 'lofed-count', text: '' });
  var modeBtn = btn('', function () { setMode(mode === 'edit' ? 'browse' : 'edit'); });
  var undoBtn = btn('Undo', doUndo);
  var staleNote = el('span', { 'class': 'lofed-stale', hidden: '', text: 'The Sitebuilder was updated. Double-click edit.command again, then reload this page.' });
  var bar = el('div', { 'class': 'lofed lofed-bar' }, [
    el('strong', { text: 'At-Etudes Sitebuilder' }),
    modeBtn,
    countLabel,
    staleNote,
    el('span', { 'class': 'lofed-gap' }),
    undoBtn,
    btn('Changes', showChanges),
    btn('Publish to staging', showPublish, 'primary'),
    btn('Go live', showGoLive, 'danger')
  ]);

  function setMode(m) {
    mode = m;
    try { localStorage.setItem('lofed-mode', m); } catch (e) {}
    document.documentElement.classList.toggle('lofed-edit', m === 'edit');
    modeBtn.textContent = m === 'edit' ? 'Editing: click text, a photo, or point at a link' : 'Browsing: links work normally';
    modeBtn.className = 'lofed-btn lofed-mode' + (m === 'edit' ? ' lofed-on' : '');
    modeBtn.title = m === 'edit' ? 'Click text or a photo to edit it. Select words and choose Add link to make a link. Point at a link and choose Change link or Remove link. Switch to browsing so links can be clicked (or hold Cmd and click a link).' : 'Switch to editing';
    if (m !== 'edit') hideChip();
  }

  function refresh() {
    return get('status').then(function (s) {
      status = s;
      var n = s.changed.length;
      var parts = [];
      if (n) parts.push(n + ' file' + (n === 1 ? '' : 's') + ' changed, not published');
      else if (s.unpushed) parts.push('Saved versions waiting to publish');
      else parts.push('Everything is published to staging');
      if (s.branch !== 'staging') parts.push('WARNING: on branch "' + s.branch + '"');
      countLabel.textContent = parts.join(' · ');
      var stale = !s.build || s.build !== s.disk_build;
      staleNote.hidden = !stale;
      if (stale) hideChip();
      undoBtn.disabled = !s.can_undo;
      return s;
    }).catch(function () { countLabel.textContent = 'Editor not responding'; });
  }

  // ---------- text editing
  function startEdit(span) {
    if (editing) return;
    editing = span;
    span.setAttribute('data-lof-orig', span.textContent);
    try { span.contentEditable = 'plaintext-only'; } catch (e) { span.contentEditable = 'true'; }
    if (span.contentEditable !== 'plaintext-only') span.contentEditable = 'true';
    span.classList.add('lofed-editing');
    span.focus();
  }
  function stopEdit(span, text) {
    // first, because switching contentEditable off drops the focus, and losing focus saves: Escape must not save
    editing = null;
    var orig = span.getAttribute('data-lof-orig');
    span.removeAttribute('data-lof-orig');
    if (text === undefined) text = orig;
    span.contentEditable = 'false';
    span.removeAttribute('contenteditable');
    span.classList.remove('lofed-editing');
    if (text !== null) span.textContent = text;
  }
  function finishEdit(span, cancel) {
    var orig = span.getAttribute('data-lof-orig');
    if (orig === null) return;
    var text = norm(span.textContent);
    if (cancel || text === norm(orig)) { stopEdit(span, orig); return; }
    if (!text) {
      stopEdit(span, orig);
      toast('Text can’t be left empty. Removing a piece of the page is a structural change; ask Claude.', true);
      return;
    }
    span.contentEditable = 'false';
    span.classList.remove('lofed-editing');
    var link = span.getAttribute('data-lof-link');
    var gate = Promise.resolve(true);
    if ((link === 'tel' || link === 'sms') && digits(text) && digits(text) !== digits(orig)) {
      gate = ask('Change this phone number?', [
        'Was: ' + norm(orig),
        'Now: ' + text,
        'The link will ' + (link === 'sms' ? 'text ' : 'dial ') + digits(text) + '. Check the number carefully.',
        span.hasAttribute('data-lof-shared') ? 'This number appears on every page and will change on all of them.' : ''
      ].filter(Boolean), 'Yes, change the number');
    } else if (link === 'mailto' && /@/.test(orig) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text)) {
      gate = ask('Change this email address?', ['Was: ' + norm(orig), 'Now: ' + text, 'The link will send mail to the new address.'], 'Yes, change it');
    }
    gate.then(function (go) {
      if (!go) { stopEdit(span, orig); return; }
      post('text', { page: PAGE, key: span.getAttribute('data-lof-t'), old: norm(orig), 'new': text }).then(function (res) {
        if (!res.ok) { stopEdit(span, orig); toast(res.message, true); return; }
        stopEdit(span, text);
        if (res.href) { var a = span.closest('a'); if (a) a.setAttribute('href', res.href); }
        toast(res.message);
        refresh();
      });
    });
  }

  document.addEventListener('click', function (e) {
    if (inUI(e.target) || mode !== 'edit') return;
    if (e.metaKey || e.ctrlKey) return;               // Cmd-click follows links
    var span = e.target.closest('[data-lof-t]');
    if (span) {
      e.preventDefault(); e.stopPropagation();
      hideChip();
      var selNow = window.getSelection();
      if (!editing && selNow && !selNow.isCollapsed && span.contains(selNow.anchorNode)) return;   // a drag-select: leave it for Add link
      if (editing && editing !== span) editing.blur();
      if (editing !== span) startEdit(span);
      return;
    }
    var img = e.target.closest('img[data-lof-i]');
    if (img) { e.preventDefault(); e.stopPropagation(); showImage(img); return; }
    if (editing) return;
  }, true);
  document.addEventListener('focusout', function (e) {
    if (editing && e.target === editing) finishEdit(editing, false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalWrap && !editing) { closeModal(); return; }
    if (!editing || e.target !== editing) return;
    if (e.key === 'Enter') { e.preventDefault(); editing.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); var s = editing; finishEdit(s, true); s.blur(); }
  });
  document.addEventListener('paste', function (e) {
    if (!editing || e.target !== editing && !editing.contains(e.target)) return;
    e.preventDefault();
    var t = norm((e.clipboardData || window.clipboardData).getData('text/plain'));
    var sel = window.getSelection();
    if (!sel.rangeCount) return;
    sel.deleteFromDocument();
    sel.getRangeAt(0).insertNode(document.createTextNode(t));
    sel.collapseToEnd();
  });

  // ---------- links: change where a link goes
  var chipFor = null, chipTimer;
  var chip = el('button', { type: 'button', 'class': 'lofed lofed-chip', text: 'Change link', hidden: '',
    onclick: function () { var a = chipFor; hideChip(); if (a) showLink(a); } });
  var rmChip = el('button', { type: 'button', 'class': 'lofed lofed-chip', text: 'Remove link', hidden: '',
    onclick: function () { var a = chipFor; hideChip(); if (a) removeLink(a); } });
  function hideChip() {
    clearTimeout(chipTimer);
    if (chipFor) chipFor.classList.remove('lofed-linkhot');
    chipFor = null; chip.hidden = true; rmChip.hidden = true;
  }
  function removable(a) {
    return (a.getAttribute('data-lof-a') || '').indexOf('main:') === 0 && !a.hasAttribute('data-lof-ashared') &&
      !a.querySelector('img') && !/\bbtn\b|button/.test(a.className);
  }
  function removeLink(a) {
    var label = norm(a.textContent);
    var lines = ['“' + (label.length > 90 ? label.slice(0, 90) + '…' : label) + '” will stay on the page as plain words and stop linking.'];
    ask('Remove this link?', lines, 'Yes, remove the link').then(function (go) {
      if (!go) return;
      post('unlink', { page: PAGE, key: a.getAttribute('data-lof-a'), old: a.getAttribute('href') }).then(function (res) {
        if (!res.ok) { toast(res.message, true); return; }
        toast(res.message);
        setTimeout(function () { location.reload(); }, 500);
      });
    });
  }
  function showChip(a) {
    clearTimeout(chipTimer);
    if (chipFor === a) return;
    if (chipFor) chipFor.classList.remove('lofed-linkhot');
    chipFor = a; a.classList.add('lofed-linkhot');
    chip.hidden = false;
    var r = a.getBoundingClientRect();
    var top = r.top - chip.offsetHeight + 2;
    if (top < 4) top = Math.min(r.bottom - 2, window.innerHeight - chip.offsetHeight - 70);
    var left = Math.max(4, Math.min(r.right - chip.offsetWidth, window.innerWidth - chip.offsetWidth - 4));
    chip.style.top = top + 'px'; chip.style.left = left + 'px';
    if (removable(a)) {
      rmChip.hidden = false;
      var rl = left - rmChip.offsetWidth - 4;
      if (rl < 4) rl = left + chip.offsetWidth + 4;
      rmChip.style.top = top + 'px'; rmChip.style.left = rl + 'px';    } else { rmChip.hidden = true; }
  }
  document.addEventListener('mouseover', function (e) {
    if (mode !== 'edit' || modalWrap || editing) return;
    if (e.target === chip || e.target === rmChip) { clearTimeout(chipTimer); return; }
    var a = e.target.closest && e.target.closest('a[data-lof-a]');
    if (a) showChip(a);
    else if (chipFor) { clearTimeout(chipTimer); chipTimer = setTimeout(hideChip, 450); }
  });
  window.addEventListener('scroll', hideChip, true);

  function destShown(a) {
    var raw = a.getAttribute('href') || '';
    if (/^(mailto:|tel:)/i.test(raw)) return raw.replace(/^[a-z]+:/i, '').split('?')[0];
    if (/^(https?:|sms:|#)/i.test(raw)) return raw;
    try { var u = new URL(a.href); return decodeURI(u.pathname) + u.hash; } catch (e) { return raw; }
  }
  var pageList = null;
  function showLink(a) {
    var shared = a.hasAttribute('data-lof-ashared');
    var label = norm(a.textContent) || 'image link';
    var cur = destShown(a);
    var input = el('input', { type: 'text', 'class': 'lofed-input', value: cur, spellcheck: 'false', autocomplete: 'off' });
    var pick = el('select', { 'class': 'lofed-input' }, [el('option', { value: '', text: 'Pick a page on this site…' })]);
    (pageList ? Promise.resolve({ pages: pageList }) : get('pages')).then(function (r) {
      pageList = r.pages;
      pageList.forEach(function (p) { pick.appendChild(el('option', { value: p.path, text: p.label + '  (' + p.path + ')' })); });
    }).catch(function () {});
    pick.addEventListener('change', function () { if (pick.value) { input.value = pick.value; input.focus(); } });
    function save() {
      var val = input.value.trim();
      if (val === cur) { closeModal(); return; }
      var isPhone = /^(tel:|sms:)?\+?[\d\s().-]+$/i.test(val) && digits(val).length >= 3;
      var gate = isPhone
        ? ask('Make this a phone link?', ['“' + label + '” will dial or text ' + digits(val) + '.', 'Check the number carefully.'], 'Yes, use this number')
        : Promise.resolve(true);
      gate.then(function (go) {
        if (!go) { showLink(a); return; }
        post('link', { page: PAGE, key: a.getAttribute('data-lof-a'), old: a.getAttribute('href'), 'new': val }).then(function (res) {
          if (!res.ok) { toast(res.message, true); return; }
          closeModal();
          a.setAttribute('href', res.href);
          if (res.external) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); }
          else if (res.was_external) { a.removeAttribute('target'); a.removeAttribute('rel'); }
          toast(res.message);
          refresh();
        });
      });
    }
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    var body = el('div', {}, [
      el('p', {}, ['Link: ', el('strong', { text: '“' + (label.length > 90 ? label.slice(0, 90) + '…' : label) + '”' })]),
      el('label', { 'class': 'lofed-field' }, ['Where it goes ', input]),
      el('label', { 'class': 'lofed-field' }, ['Or choose ', pick]),
      el('p', { 'class': 'lofed-hint', text: 'Type or paste a web address (https://…), an email address or a phone number, or pick a page on this site. Links to other websites open in a new tab. To change the words of a link, close this and click the words.' }),
      shared ? el('p', { 'class': 'lofed-hint lofed-sharednote', text: 'This link is in the header or footer. It will change on every page.' }) : null
    ]);
    modal('Change link', body, [btn('Cancel', closeModal), btn('Save', save, 'primary')]);
    input.select();
  }

  // ---------- links: turn selected words into a link
  var pendingSel = null, selTimer;
  var addChip = el('button', { type: 'button', 'class': 'lofed lofed-chip', text: 'Add link', hidden: '',
    onmousedown: function (e) { e.preventDefault(); },
    onclick: function () { var p = pendingSel; hideAdd(); if (p) showAddLink(p); } });
  function hideAdd() { pendingSel = null; addChip.hidden = true; }
  function spanOf(n) { var e = n && (n.nodeType === 1 ? n : n.parentElement); return e && e.closest ? e.closest('[data-lof-t]') : null; }
  function updateAdd() {
    if (mode !== 'edit' || modalWrap) { hideAdd(); return; }
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) { hideAdd(); return; }
    var r = sel.getRangeAt(0), sp = spanOf(r.startContainer);
    if (!sp || sp !== spanOf(r.endContainer) || inUI(sp) || (sp.getAttribute('data-lof-t') || '').indexOf('main:') !== 0 || sp.closest('a')) { hideAdd(); return; }
    if (editing === sp && sp.textContent !== sp.getAttribute('data-lof-orig')) { hideAdd(); return; }   // unsaved typing: offsets would be wrong
    if (!norm(r.toString())) { hideAdd(); return; }
    var pre = document.createRange(); pre.selectNodeContents(sp); pre.setEnd(r.startContainer, r.startOffset);
    var start = pre.toString().length;
    pendingSel = { key: sp.getAttribute('data-lof-t'), run: sp.textContent, start: start, end: start + r.toString().length, text: r.toString() };
    var b = r.getBoundingClientRect();
    addChip.hidden = false;
    var top = b.top - addChip.offsetHeight - 6;
    if (top < 4) top = Math.min(b.bottom + 6, window.innerHeight - addChip.offsetHeight - 70);
    addChip.style.top = top + 'px';
    addChip.style.left = Math.max(4, Math.min(b.left, window.innerWidth - addChip.offsetWidth - 4)) + 'px';
  }
  document.addEventListener('selectionchange', function () { clearTimeout(selTimer); selTimer = setTimeout(updateAdd, 120); });
  window.addEventListener('scroll', hideAdd, true);

  function showAddLink(p) {
    var label = norm(p.text);
    var input = el('input', { type: 'text', 'class': 'lofed-input', value: '', placeholder: 'https://…', spellcheck: 'false', autocomplete: 'off' });
    var pick = el('select', { 'class': 'lofed-input' }, [el('option', { value: '', text: 'Pick a page on this site…' })]);
    (pageList ? Promise.resolve({ pages: pageList }) : get('pages')).then(function (r) {
      pageList = r.pages;
      pageList.forEach(function (q) { pick.appendChild(el('option', { value: q.path, text: q.label + '  (' + q.path + ')' })); });
    }).catch(function () {});
    pick.addEventListener('change', function () { if (pick.value) { input.value = pick.value; input.focus(); } });
    function save() {
      var val = input.value.trim();
      if (!val) { toast('Type where the link should go, or pick a page.', true); return; }
      var isPhone = /^(tel:|sms:)?\+?[\d\s().-]+$/i.test(val) && digits(val).length >= 3;
      var gate = isPhone
        ? ask('Make this a phone link?', ['“' + label + '” will dial or text ' + digits(val) + '.', 'Check the number carefully.'], 'Yes, use this number')
        : Promise.resolve(true);
      gate.then(function (go) {
        if (!go) { showAddLink(p); return; }
        post('addlink', { page: PAGE, key: p.key, run: p.run, start: p.start, end: p.end, 'new': val }).then(function (res) {
          if (!res.ok) { toast(res.message, true); return; }
          closeModal();
          toast(res.message);
          setTimeout(function () { location.reload(); }, 500);
        });
      });
    }
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    var body = el('div', {}, [
      el('p', {}, ['Words: ', el('strong', { text: '“' + (label.length > 90 ? label.slice(0, 90) + '…' : label) + '”' })]),
      el('label', { 'class': 'lofed-field' }, ['Where it goes ', input]),
      el('label', { 'class': 'lofed-field' }, ['Or choose ', pick]),
      el('p', { 'class': 'lofed-hint', text: 'Type or paste a web address (https://…), an email address or a phone number, or pick a page on this site. Links to other websites open in a new tab.' })
    ]);
    modal('Add link', body, [btn('Cancel', closeModal), btn('Add link', save, 'primary')]);
  }

  // ---------- image replacement. The file is sent exactly as chosen: no crop, no recompression.
  function showImage(img) {
    var srcAttr = img.getAttribute('src').split('?')[0];
    var chosen = null;   // {data, w, h}
    var view = el('img', { 'class': 'lofed-canvas', src: img.currentSrc || img.src, alt: '' });
    var alt = el('input', { type: 'text', 'class': 'lofed-input', value: img.getAttribute('alt') || '', maxlength: '400' });
    var file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
    file.addEventListener('change', function () {
      var f = file.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        var im = new Image();
        im.onload = function () { chosen = { data: reader.result, w: im.naturalWidth, h: im.naturalHeight }; view.src = reader.result; };
        im.onerror = function () { toast('That file could not be read as an image. Try a PNG, JPG or WebP.', true); };
        im.src = reader.result;
      };
      reader.readAsDataURL(f);
    });
    var body = el('div', {}, [
      view,
      el('label', { 'class': 'lofed-field' }, ['Choose a new picture (optional) ', file]),
      el('p', { 'class': 'lofed-hint', text: 'The file is used exactly as it is, in its own shape: nothing is cropped or recompressed. PNG is best for notation and fretboards.' }),
      el('label', { 'class': 'lofed-field' }, ['Description for screen readers ', alt])
    ]);
    modal('Replace picture', body, [
      btn('Cancel', closeModal),
      btn('Save', function () {
        var d = { page: PAGE, key: img.getAttribute('data-lof-i'), old_src: srcAttr, alt: alt.value };
        if (chosen) { d.data = chosen.data; d.width = chosen.w; d.height = chosen.h; }
        post('image', d).then(function (res) {
          if (!res.ok) { toast(res.message, true); return; }
          closeModal();
          img.setAttribute('alt', res.alt);
          if (chosen) { img.setAttribute('src', res.src); img.setAttribute('width', chosen.w); img.setAttribute('height', chosen.h); }
          toast(res.message);
          refresh();
        });
      }, 'primary')
    ]);
  }

  // ---------- changes, undo, discard
  function describe(entry) {
    if (entry.kind === 'link') return entry.page + ': link “' + entry.note + '” ' + entry.old + ' → ' + entry['new'];
    if (entry.kind === 'slog') return 'Slog: ' + entry.page + (entry.old ? ' ' + entry.old : '') + ' → ' + entry['new'] + (entry.note ? ' (' + entry.note + ')' : '');
    if (entry.kind === 'image') return entry.page + ': photo ' + entry.old + ' → ' + entry['new'] + (entry.note ? ' (' + entry.note + ')' : '');
    return entry.page + ': “' + entry.old + '” → “' + entry['new'] + '”' + (entry.note ? ' (' + entry.note + ')' : '');
  }
  function summaryText(s) {
    var lines = ['Unpublished website edits (' + new Date().toLocaleString() + '):'];
    s.log.forEach(function (e) { lines.push('- ' + describe(e)); });
    if (!s.log.length) s.changed.forEach(function (f) { lines.push('- changed file: ' + f); });
    return lines.join('\n');
  }
  function showChanges() {
    refresh().then(function (s) {
      if (!s) return;
      var list = el('ul', { 'class': 'lofed-list' });
      s.log.slice().reverse().forEach(function (e) { list.appendChild(el('li', {}, [el('span', { 'class': 'lofed-time', text: e.time + ' ' }), describe(e)])); });
      var files = el('p', { 'class': 'lofed-hint', text: s.changed.length ? 'Files changed: ' + s.changed.join(', ') : 'No unpublished changes.' });
      var body = el('div', {}, [s.log.length ? list : null, files]);
      modal('Unpublished changes', body, [
        s.changed.length ? btn('Discard all…', function () {
          ask('Discard every unpublished change?', ['This returns every page and picture in the site to the last saved version. Nothing outside the site folder is touched. It cannot be undone.'], 'Discard all').then(function (go) {
            if (!go) return;
            post('discard').then(function (res) { toast(res.message, !res.ok); if (res.ok) setTimeout(function () { location.reload(); }, 600); });
          });
        }, 'danger') : null,
        s.changed.length ? btn('Copy summary for Claude', function () {
          var text = summaryText(s);
          (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(
            function () { toast('Summary copied. Paste it to Claude and ask for a review.'); },
            function () { toast('Could not copy automatically.', true); });
        }) : null,
        btn('Close', closeModal, 'primary')
      ]);
    });
  }
  function doUndo() {
    post('undo').then(function (res) { toast(res.message, !res.ok); if (res.ok) setTimeout(function () { location.reload(); }, 500); });
  }

  // ---------- publish and go live
  function checkList(results) {
    var ul = el('ul', { 'class': 'lofed-list' });
    results.forEach(function (r) { ul.appendChild(el('li', { 'class': 'lofed-' + r.level }, [(r.page ? r.page + ': ' : '') + r.msg])); });
    return ul;
  }
  function showPublish() {
    Promise.all([refresh(), get('check')]).then(function (both) {
      var s = both[0], results = both[1].results;
      var errors = results.filter(function (r) { return r.level === 'error'; });
      if (errors.length) {
        modal('Not ready to publish', el('div', {}, [
          el('p', { text: 'These problems must be fixed first. Nothing was published.' }), checkList(errors)
        ]), [
          btn('Copy for Claude', function () {
            var t = 'Website pre-publish checks failed:\n' + errors.map(function (r) { return '- ' + (r.page ? r.page + ': ' : '') + r.msg; }).join('\n');
            if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Copied.'); });
          }),
          btn('Close', closeModal, 'primary')
        ]);
        return;
      }
      if (!s.changed.length && !s.unpushed) { toast('There is nothing new to publish.'); return; }
      var def = s.log.length === 1 ? describe(s.log[0]).slice(0, 120) : 'Content edits: ' + (s.log.length || s.changed.length) + ' change' + ((s.log.length || s.changed.length) === 1 ? '' : 's');
      var note = el('textarea', { 'class': 'lofed-input', rows: '2' });
      note.value = def;
      var body = el('div', {}, [
        el('p', { text: 'All checks passed: every published address still there; studies, players, tools and études exactly as generated; matching header and footer; no broken links; picture descriptions present.' }),
        s.log.length ? el('ul', { 'class': 'lofed-list' }, s.log.map(function (e) { return el('li', { text: describe(e) }); })) : null,
        el('label', { 'class': 'lofed-field' }, ['Note for the version history ', note]),
        el('p', { 'class': 'lofed-hint', text: 'This saves a version and pushes it to the staging branch on GitHub. GitHub then runs every check. It does not change the live website.' })
      ]);
      modal('Publish to staging', body, [
        btn('Cancel', closeModal),
        btn('Publish to staging', function () {
          post('publish', { note: note.value }).then(function (res) {
            closeModal();
            if (res.ok) { toast(res.message); refresh(); }
            else modal('Publish failed', el('pre', { 'class': 'lofed-pre', text: res.message }), [btn('Close', closeModal, 'primary')]);
          });
        }, 'primary')
      ]);
    });
  }
  function showGoLive() {
    refresh().then(function (s) {
      if (!s) return;
      if (s.changed.length || s.unpushed) { toast('Publish to staging first. Go live only promotes what is already on staging.', true); return; }
      var input = el('input', { type: 'text', 'class': 'lofed-input', placeholder: 'GO LIVE' });
      var body = el('div', {}, [
        el('p', { text: 'This copies everything on staging to the live branch (main), which publishes it at atetudes.com. It works only when GitHub has checked this exact version and passed it.' }),
        el('p', { text: s.live_behind ? 'Staging is ' + s.live_behind + ' version' + (s.live_behind === 1 ? '' : 's') + ' ahead of live.' : 'Live already matches staging.' }),
        el('label', { 'class': 'lofed-field' }, ['Type GO LIVE to confirm ', input])
      ]);
      modal('Go live', body, [
        btn('Cancel', closeModal),
        btn('Go live', function () {
          post('golive', { confirm: input.value.trim() }).then(function (res) {
            if (!res.ok) { modal('Not live', el('pre', { 'class': 'lofed-pre', text: res.message }), [btn('Close', closeModal, 'primary')]); return; }
            closeModal(); toast(res.message); refresh();
          });
        }, 'danger')
      ]);
    });
  }

  // ---------- the Slog desk (2026-12-18): every post, hide/show, delete or take down, and the post writer.
  // A post's words live in its Markdown source (slog/<slug>.md); the page is written from it, so a desk post is edited
  // in the writer, never by clicking its text.
  var SOURCE = (document.querySelector('meta[name="atetudes:source"]') || {}).content || '';
  function chipState(s) {
    var k = { 'Live': 'live', 'On staging': 'staged', 'Not published': 'draft', 'Hidden': 'hidden', 'Taken down': 'gone' }[s] || 'draft';
    return el('span', { 'class': 'lofed-state lofed-state-' + k, text: s });
  }
  function showSlog() {
    get('slog').then(function (r) {
      var rows = r.posts.map(function (p) {
        var acts = [];
        if (!p.redirect) acts.push(btn('Open', function () { location.href = '/blog/' + p.slug + '/'; }));
        if (p.source && !p.redirect) acts.push(btn('Edit', function () { closeModal(); openWriter(p.slug); }));
        if (!p.redirect) acts.push(btn(p.listed ? 'Hide' : 'Show', function () {
          post('slog_visibility', { slug: p.slug, listed: !p.listed }).then(function (res) { toast(res.message, !res.ok); if (res.ok) { refresh(); showSlog(); } });
        }));
        if (!p.redirect) acts.push(p.live ? btn('Take down…', function () { takeDown(p); }, 'danger') : btn('Delete…', function () { deletePost(p); }, 'danger'));
        var where = '/blog/' + p.slug + '/' + (p.date ? ' · ' + p.date : '') + (p.redirect ? ' · leads to the Slog' : !p.listed ? ' · reachable by its address only' : '');
        return el('div', { 'class': 'lofed-post' }, [chipState(p.state), el('b', { text: p.title }), el('span', { 'class': 'lofed-hint', text: where }),
          el('div', { 'class': 'lofed-acts' }, acts)]);
      });
      var body = el('div', {}, [
        el('p', { 'class': 'lofed-hint', text: 'Every post, newest first. A hidden post keeps its address but leaves the Slog page, the feeds, search and the sitemap. Live addresses are permanent: a live post is taken down, and its address then leads to the Slog.' })
      ].concat(rows));
      var box = modal('Slog posts', body, [btn('+ New post', function () { closeModal(); openWriter(''); }, 'primary'), btn('Close', closeModal)]);
      box.classList.add('lofed-wide');
    });
  }
  function typed(title, lines, word, label) {
    return new Promise(function (resolve) {
      var input = el('input', { type: 'text', 'class': 'lofed-input', placeholder: word });
      var body = el('div', {}, lines.map(function (l) { return el('p', { text: l }); }).concat([el('label', { 'class': 'lofed-field' }, ['Type ' + word + ' to confirm ', input])]));
      modal(title, body, [btn('Cancel', function () { closeModal(); resolve(null); }),
        btn(label, function () { var v = input.value.trim(); closeModal(); resolve(v); }, 'danger')]);
    });
  }
  function deletePost(p) {
    typed('Delete “' + p.title + '”?', ['This post never went live, so its address was never published. The page, its pictures and its Markdown leave the site; a copy is kept in notes/archive/slog/ on this Mac. Undo brings it back until you publish.'], 'DELETE', 'Delete').then(function (v) {
      if (v === null) return;
      post('slog_delete', { slug: p.slug, confirm: v }).then(function (res) { toast(res.message, !res.ok); if (res.ok) { refresh(); if (location.pathname === '/blog/' + p.slug + '/') location.href = '/blog/'; else showSlog(); } });
    });
  }
  function takeDown(p) {
    typed('Take down “' + p.title + '”?', ['This post is live, and its address atetudes.com/blog/' + p.slug + '/ is permanent: people and search engines may have it.',
      'So the address stays, and leads to the Slog page instead. The post leaves the Slog, the feeds and search, and a line goes in the changelog. A copy is kept in notes/archive/slog/ on this Mac, so nothing is lost.',
      'If you only want it off the Slog page, Hide it instead.'], 'TAKE DOWN', 'Take down').then(function (v) {
      if (v === null) return;
      post('slog_takedown', { slug: p.slug, confirm: v }).then(function (res) { toast(res.message, !res.ok); if (res.ok) { refresh(); if (location.pathname === '/blog/' + p.slug + '/') location.href = '/blog/'; else showSlog(); } });
    });
  }

  // the writer: the same Markdown as an Obsidian note, through the same converter (tools/slog_post.py)
  function openWriter(slug) {
    (slug ? get('slog/source?slug=' + encodeURIComponent(slug)) : Promise.resolve({ ok: true, meta: {}, markdown: '' })).then(function (r) {
      if (!r.ok) { toast(r.message, true); return; }
      var m = r.meta || {}, files = {};
      var title = el('input', { type: 'text', 'class': 'lofed-input', value: m.title || '', placeholder: 'The post’s title' });
      var addr = el('input', { type: 'text', 'class': 'lofed-input', value: m.slug || '', placeholder: 'made from the title' });
      if (slug) addr.disabled = true;
      var date = el('input', { type: 'date', 'class': 'lofed-input', value: m.date || new Date().toISOString().slice(0, 10) });
      var desc = el('textarea', { 'class': 'lofed-input', rows: '2', placeholder: 'One or two sentences for the Slog page and the feed (left empty, the opening words are used)' });
      desc.value = m.description || '';
      var tags = el('input', { type: 'text', 'class': 'lofed-input', value: (m.tags || []).join(', '), placeholder: 'practice-journal, multetudes' });
      var text = el('textarea', { 'class': 'lofed-input lofed-md', rows: '18', spellcheck: 'true' });
      text.value = r.markdown || '';
      var report = el('div', { 'class': 'lofed-report' });
      function wrap(before, after, ph) {
        var a = text.selectionStart, b = text.selectionEnd, sel = text.value.slice(a, b) || ph;
        text.setRangeText(before + sel + after, a, b, 'end'); text.focus();
      }
      function lineStart(prefix) {
        var a = text.selectionStart, s = text.value.lastIndexOf('\n', a - 1) + 1;
        text.setRangeText(prefix, s, s, 'end'); text.focus();
      }
      function insertBlock(block) {
        var a = text.selectionStart, v = text.value;
        var pre = a && v[a - 1] !== '\n' ? '\n\n' : (a && v[a - 2] !== '\n' ? '\n' : '');
        text.setRangeText(pre + block + '\n\n', a, text.selectionEnd, 'end'); text.focus();
      }
      function addPicture() {
        var file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' });
        var alt = el('input', { type: 'text', 'class': 'lofed-input', placeholder: 'What the picture shows' });
        var row = el('div', { 'class': 'lofed-inline' }, [el('b', { text: 'Insert picture' }), file, alt,
          btn('Insert', function () {
            var f = file.files[0];
            if (!f) { toast('Choose a picture first.', true); return; }
            if (!alt.value.trim()) { toast('Describe the picture in a few words: screen readers read it aloud.', true); return; }
            var reader = new FileReader();
            reader.onload = function () {
              var name = f.name.replace(/[\[\]()|]/g, '-');
              files[name] = reader.result;
              insertBlock('![' + alt.value.trim().replace(/[\[\]]/g, '') + '](' + name + ')');
              row.remove();
            };
            reader.readAsDataURL(f);
          }, 'primary'), btn('Cancel', function () { row.remove(); })]);
        tools.after(row);
      }
      function addEtude() {
        var link = el('input', { type: 'text', 'class': 'lofed-input', placeholder: 'Paste Copy link, Copy embed code or Copy note block from Multetudes, Tetradetudes…' });
        var row = el('div', { 'class': 'lofed-inline' }, [el('b', { text: 'Insert étude' }), link,
          btn('Insert', function () {
            var v = link.value.trim(), block = null, m = v.match(/#etude=([^"'\s<>)]+)/);
            try { if (m) block = decodeURIComponent(m[1]); } catch (e) { block = null; }
            if (!block) { var f = v.match(/```etude\s*\n?([\s\S]*?)```/); block = f ? f[1] : (/^app:/m.test(v) ? v : null); }
            if (!block || !/^app:\s*[a-z0-9-]+\s*$/m.test(block)) { toast('That is not an étude from an app. In the app, use Copy link, Copy embed code or Copy note block, and paste it here.', true); return; }
            insertBlock('```etude\n' + block.trim() + '\n```');
            row.remove();
            toast('Étude inserted. Check runs the player’s own test on it.');
          }, 'primary'), btn('Cancel', function () { row.remove(); })]);
        tools.after(row);
        link.focus();
      }
      var tools = el('div', { 'class': 'lofed-tools' }, [
        btn('H2', function () { lineStart('## '); }), btn('B', function () { wrap('**', '**', 'bold'); }), btn('I', function () { wrap('*', '*', 'italic'); }),
        btn('Link', function () { wrap('[', '](https://atetudes.com/studies/)', 'words'); }), btn('• List', function () { lineStart('- '); }),
        btn('Quote', function () { lineStart('> '); }), btn('Insert picture', addPicture), btn('Insert étude', addEtude)
      ]);
      function payload() {
        return { title: title.value, slug: slug || addr.value.trim(), date: date.value, description: desc.value, from: 'sitebuilder',
          tags: tags.value.split(',').map(function (t) { return t.trim(); }).filter(Boolean), markdown: text.value, files: files };
      }
      function showReport(res) {
        report.textContent = '';
        if (!res.ok) { report.appendChild(el('p', { 'class': 'lofed-error', text: res.message })); return; }
        var rp = res.report, ul = el('ul', { 'class': 'lofed-list' });
        ul.appendChild(el('li', { text: 'Address: atetudes.com' + res.url + (res.exists ? '' : ' (fixed once it is published)') }));
        ul.appendChild(el('li', { text: rp.pictures.length + ' picture' + (rp.pictures.length === 1 ? '' : 's') + ', ' + rp.etudes.length + ' étude' + (rp.etudes.length === 1 ? '' : 's') + (rp.etudes.length ? ' (' + rp.etudes.join(', ') + ')' : '') + ', ' + rp.links + ' link' + (rp.links === 1 ? '' : 's') + ' within the site' }));
        if (res.description_made) ul.appendChild(el('li', { text: 'Description from the opening words: “' + res.description + '”' }));
        rp.problems.forEach(function (x) { ul.appendChild(el('li', { 'class': 'lofed-error', text: x })); });
        rp.notes.forEach(function (x) { ul.appendChild(el('li', { 'class': 'lofed-warnline', text: x })); });
        if (!rp.problems.length) ul.appendChild(el('li', { 'class': 'lofed-okline', text: rp.etudes.length ? 'Every étude passes the player’s own check.' : 'Ready to save.' }));
        report.appendChild(ul);
      }
      var body = el('div', { 'class': 'lofed-writer' }, [
        el('div', { 'class': 'lofed-grid' }, [
          el('label', { 'class': 'lofed-field' }, ['Title ', title]),
          el('label', { 'class': 'lofed-field' }, ['Address /blog/…/ ', addr]),
          el('label', { 'class': 'lofed-field' }, ['Date ', date]),
          el('label', { 'class': 'lofed-field' }, ['Tags ', tags])
        ]),
        el('label', { 'class': 'lofed-field' }, ['Description ', desc]),
        el('p', { 'class': 'lofed-field', text: 'The post (Markdown, as in an Obsidian note)' }),
        tools, text, report
      ]);
      var box = modal(slug ? 'Edit post' : 'New post', body, [
        btn('Cancel', closeModal),
        btn('Check', function () { post('slog_preview', payload()).then(showReport); }),
        btn('Save', function () {
          post('slog_save', payload()).then(function (res) {
            if (!res.ok) { showReport(res); return; }
            closeModal(); toast(res.message);
            setTimeout(function () { location.href = res.url; }, 400);
          });
        }, 'primary')
      ]);
      box.classList.add('lofed-wide');
      title.focus();
    });
  }
  if (SOURCE) {
    document.documentElement.classList.add('lofed-sourced');
    var slugHere = SOURCE.replace(/^slog\/|\.md$/g, '');
    bar.insertBefore(btn('Edit post', function () { openWriter(slugHere); }, 'primary'), modeBtn);
    modeBtn.hidden = true;   // nothing on a desk post is clicked to edit: its words are in the writer
  }
  bar.insertBefore(btn('Slog', showSlog), undoBtn);

  // ---------- start
  document.body.appendChild(bar);
  document.body.appendChild(toastBox);
  document.body.appendChild(chip);
  document.body.appendChild(rmChip);
  document.body.appendChild(addChip);
  document.documentElement.classList.add('lofed-active');
  setMode(mode);
  refresh();
})();
