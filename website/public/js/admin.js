/* GULLY POP admin dashboard. No frameworks. All user content is rendered with textContent. */
(function () {
  'use strict';

  var TOKEN_KEY = 'gp_admin_token';
  var STATUSES = [
    'pending_payment', 'payment_failed', 'confirmed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded',
  ];
  var STATUS_LABEL = {
    pending_payment: 'Pending payment',
    payment_failed: 'Payment failed',
    confirmed: 'Confirmed',
    paid: 'Paid',
    packed: 'Packed',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
  };

  var state = {
    token: null,
    tab: 'orders',
    orders: [],
    stats: null,
    status: '',
    q: '',
    currentId: null,
  };

  /* ---------- helpers ---------- */

  function $(id) {
    return document.getElementById(id);
  }

  // el('div', { class: 'x', text: 'hi', onclick: fn }, child, 'text') -- strings become text nodes.
  function el(tag, props) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) append(node, arguments[i]);
    return node;
  }

  function append(node, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(function (c) {
        append(node, c);
      });
      return;
    }
    node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function money(n) {
    var v = Number(n) || 0;
    return '₹' + v.toLocaleString('en-IN');
  }

  var dateFmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  var shortDateFmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
  function fmtDate(iso, short) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    return (short ? shortDateFmt : dateFmt).format(new Date(t));
  }

  function statusChip(status) {
    var s = STATUSES.indexOf(status) >= 0 ? status : 'unknown';
    return el('span', { class: 'chip chip--' + s, text: STATUS_LABEL[status] || String(status || 'unknown') });
  }

  function itemsSummary(order) {
    return (order.lines || [])
      .map(function (l) {
        return l.qty + '× ' + l.name + (l.label ? ' (' + l.label + ')' : '');
      })
      .join(', ');
  }

  function paymentSummary(order) {
    var p = order.payment || {};
    if (order.paymentMethod === 'cod') return p.paidAt ? 'COD · collected' : 'COD';
    var provider = p.provider === 'demo' ? 'Demo' : p.provider === 'razorpay' ? 'Razorpay' : 'Online';
    return provider + ' · ' + (p.status || 'pending');
  }

  var toastTimer = null;
  function toast(msg, isError) {
    var t = $('toast');
    t.textContent = msg;
    t.className = 'toast' + (isError ? ' is-error' : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.hidden = true;
    }, 3500);
  }

  function readToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch (e) {
      return null;
    }
  }
  function saveToken(t) {
    try {
      if (t) sessionStorage.setItem(TOKEN_KEY, t);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      /* storage blocked: token lives in memory only */
    }
  }

  /* ---------- API ---------- */

  function AuthError(message) {
    this.message = message;
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = { Authorization: 'Bearer ' + state.token };
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch(path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
    }).then(function (res) {
      if (res.status === 401 || res.status === 503) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            var msg = data.message || (res.status === 401 ? 'Wrong token.' : 'Admin is disabled on the server.');
            showLock(msg);
            throw new AuthError(msg);
          });
      }
      if (!res.ok) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            var err = new Error(data.message || 'Request failed (' + res.status + ')');
            err.data = data;
            throw err;
          });
      }
      return opts.raw ? res : res.json();
    });
  }

  function reportError(err) {
    if (err instanceof AuthError) return;
    toast(err && err.message ? err.message : 'Something went wrong', true);
  }

  /* ---------- lock screen ---------- */

  function showLock(message) {
    state.token = null;
    saveToken(null);
    closeDrawer();
    $('app').hidden = true;
    $('top-actions').hidden = true;
    $('lock-screen').hidden = false;
    var msg = $('lock-msg');
    msg.textContent = message || '';
    msg.className = 'form-msg' + (message ? ' is-error' : '');
    $('token-input').value = '';
    $('token-input').focus();
  }

  function unlock(token) {
    state.token = token;
    var btn = $('unlock-btn');
    btn.disabled = true;
    return api('/api/admin/stats')
      .then(function (stats) {
        saveToken(token);
        $('lock-screen').hidden = true;
        $('app').hidden = false;
        $('top-actions').hidden = false;
        renderStats(stats);
        return loadTab();
      })
      .catch(function (err) {
        if (!(err instanceof AuthError)) {
          showLock(err.message || 'Could not reach the server.');
        }
      })
      .then(function () {
        btn.disabled = false;
      });
  }

  /* ---------- stats ---------- */

  function statTile(label, value, sub) {
    return el(
      'div',
      { class: 'stat' },
      el('div', { class: 'stat-label', text: label }),
      el('div', { class: 'stat-value', text: value }),
      sub ? el('div', { class: 'stat-sub', text: sub }) : null,
    );
  }

  function renderStats(stats) {
    state.stats = stats;
    var box = $('stats');
    clear(box);
    var today = stats.today || {};
    append(box, [
      statTile('Orders', String(stats.orders || 0)),
      statTile('Paid revenue', money(stats.revenuePaid)),
      statTile('Today', String(today.orders || 0) + ' orders', money(today.value || 0) + ' placed · ' + money(today.revenuePaid || 0) + ' paid'),
      statTile('Subscribers', String(stats.subscribers || 0)),
      statTile('Messages', String(stats.messages || 0)),
    ]);
    var chips = $('status-chips');
    clear(chips);
    var by = stats.byStatus || {};
    append(
      chips,
      el(
        'button',
        { type: 'button', class: 'chip-btn' + (state.status === '' ? ' is-active' : ''), onclick: function () { setStatusFilter(''); } },
        'All ',
        el('b', { text: String(stats.orders || 0) }),
      ),
    );
    STATUSES.forEach(function (s) {
      if (!by[s]) return;
      append(
        chips,
        el(
          'button',
          {
            type: 'button',
            class: 'chip-btn' + (state.status === s ? ' is-active' : ''),
            onclick: function () {
              setStatusFilter(s);
            },
          },
          statusChip(s),
          el('b', { text: String(by[s]) }),
        ),
      );
    });
  }

  function refreshStats() {
    return api('/api/admin/stats').then(renderStats).catch(reportError);
  }

  function setStatusFilter(s) {
    state.status = s;
    $('status-filter').value = s;
    if (state.stats) renderStats(state.stats);
    if (state.tab !== 'orders') switchTab('orders');
    else loadOrders();
  }

  /* ---------- orders ---------- */

  function orderQuery() {
    var params = new URLSearchParams();
    if (state.status) params.set('status', state.status);
    if (state.q) params.set('q', state.q);
    var s = params.toString();
    return s ? '?' + s : '';
  }

  function loadOrders() {
    return api('/api/admin/orders' + orderQuery())
      .then(function (data) {
        state.orders = data.orders || [];
        renderOrders();
      })
      .catch(reportError);
  }

  function td(label, content, cls) {
    return el('td', { 'data-label': label, class: cls || null }, content);
  }

  function renderOrders() {
    var body = $('orders-body');
    clear(body);
    $('orders-empty').hidden = state.orders.length > 0;
    state.orders.forEach(function (o) {
      var c = o.customer || {};
      var tr = el(
        'tr',
        {
          tabindex: '0',
          class: o.id === state.currentId ? 'is-selected' : null,
          onclick: function () {
            openOrder(o.id);
          },
          onkeydown: function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openOrder(o.id);
            }
          },
        },
        td('Order', o.id, 'cell-id'),
        td('Date', fmtDate(o.createdAt, true), 'cell-small'),
        td('Customer', c.name || '', 'cell-strong'),
        td('Phone', c.phone || ''),
        td('Items', itemsSummary(o), 'cell-items'),
        td('Total', money(o.totals && o.totals.total), 'num cell-strong'),
        td('Payment', paymentSummary(o), 'cell-small'),
        td('Status', statusChip(o.status)),
      );
      body.appendChild(tr);
    });
  }

  function exportCsv() {
    var btn = $('csv-btn');
    btn.disabled = true;
    api('/api/admin/orders.csv' + orderQuery(), { raw: true })
      .then(function (res) {
        var cd = res.headers.get('Content-Disposition') || '';
        var m = /filename="([^"]+)"/.exec(cd);
        var name = m ? m[1] : 'gully-pop-orders.csv';
        return res.blob().then(function (blob) {
          var url = URL.createObjectURL(blob);
          var a = el('a', { href: url, download: name });
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () {
            URL.revokeObjectURL(url);
          }, 2000);
        });
      })
      .catch(reportError)
      .then(function () {
        btn.disabled = false;
      });
  }

  /* ---------- order detail drawer ---------- */

  function openOrder(id) {
    state.currentId = id;
    renderOrders();
    var cached = state.orders.filter(function (o) {
      return o.id === id;
    })[0];
    if (cached) renderDrawer(cached);
    showDrawer();
    api('/api/admin/orders/' + encodeURIComponent(id))
      .then(function (order) {
        // don't wipe an update the admin has already started typing
        if (state.currentId === id && !state.formTouched) renderDrawer(order);
      })
      .catch(reportError);
  }

  function showDrawer() {
    $('drawer').hidden = false;
    $('backdrop').hidden = false;
    document.body.classList.add('drawer-open');
    $('drawer-close').focus();
  }

  function closeDrawer() {
    var wasOpen = !$('drawer').hidden;
    $('drawer').hidden = true;
    $('backdrop').hidden = true;
    document.body.classList.remove('drawer-open');
    if (wasOpen && state.currentId) {
      state.currentId = null;
      renderOrders();
    }
  }

  function section(title) {
    var s = el('div', { class: 'section' }, el('h3', { class: 'section-title', text: title }));
    for (var i = 1; i < arguments.length; i++) append(s, arguments[i]);
    return s;
  }

  function kv(pairs) {
    var dl = el('dl', { class: 'kv' });
    pairs.forEach(function (p) {
      if (!p) return;
      append(dl, [el('dt', { class: p[2] || null, text: p[0] }), el('dd', { class: p[2] || null }, p[1])]);
    });
    return dl;
  }

  function renderDrawer(o) {
    state.formTouched = false;
    $('drawer-title').textContent = o.id;
    var body = $('drawer-body');
    clear(body);
    var c = o.customer || {};
    var a = o.address || {};
    var t = o.totals || {};
    var p = o.payment || {};

    append(
      body,
      el(
        'div',
        { class: 'section' },
        el('p', null, statusChip(o.status)),
        el('p', { class: 'cell-small', text: 'Placed ' + fmtDate(o.createdAt) }),
      ),
    );

    var phone = String(c.phone || '').replace(/\D/g, '');
    var links = el('div', { class: 'contact-links' });
    if (phone) {
      append(links, el('a', { href: 'tel:+91' + phone, text: 'Call' }));
      append(links, el('a', { href: 'https://wa.me/91' + phone, target: '_blank', rel: 'noopener noreferrer', text: 'WhatsApp' }));
    }
    if (c.email && /^[^\s@]+@[^\s@]+$/.test(c.email)) append(links, el('a', { href: 'mailto:' + c.email, text: 'Email' }));
    append(body, section('Customer', el('p', { class: 'cell-strong', text: c.name || '' }), el('p', { text: c.phone || '' }), el('p', { text: c.email || '' }), links));

    append(
      body,
      section(
        'Ship to',
        el('p', { text: a.line1 || '' }),
        a.line2 ? el('p', { text: a.line2 }) : null,
        a.landmark ? el('p', { text: 'Landmark: ' + a.landmark }) : null,
        el('p', { text: [a.city, a.state].filter(Boolean).join(', ') + (a.pincode ? ' ' + a.pincode : '') }),
      ),
    );

    var lines = el('table', { class: 'lines' });
    var tbody = el('tbody');
    (o.lines || []).forEach(function (l) {
      append(
        tbody,
        el(
          'tr',
          null,
          el('td', null, el('div', { class: 'cell-strong', text: l.name }), el('div', { class: 'cell-small', text: l.label || '' })),
          el('td', { class: 'num', text: '×' + l.qty }),
          el('td', { class: 'num', text: money(l.lineTotal) }),
        ),
      );
    });
    lines.appendChild(tbody);
    append(body, section('Items', lines));

    append(
      body,
      section(
        'Totals',
        kv([
          ['Subtotal', money(t.subtotal)],
          t.discount ? ['Discount' + (o.coupon && o.coupon.code ? ' (' + o.coupon.code + ')' : ''), '−' + money(t.discount)] : null,
          ['Shipping', t.shipping ? money(t.shipping) : 'Free'],
          t.codFee ? ['COD fee', money(t.codFee)] : null,
          ['Total', money(t.total), 'total-row'],
        ]),
      ),
    );

    append(
      body,
      section(
        'Payment',
        kv([
          ['Method', o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online'],
          ['Provider', p.provider || ''],
          ['Status', p.status || ''],
          p.paidAt ? ['Paid at', fmtDate(p.paidAt)] : null,
          p.razorpayOrderId ? ['Razorpay order', p.razorpayOrderId] : null,
          p.razorpayPaymentId ? ['Razorpay payment', p.razorpayPaymentId] : null,
        ]),
      ),
    );

    if (o.notes) append(body, section('Customer notes', el('p', { class: 'message-body', text: o.notes })));
    if (o.courier || o.trackingId) {
      append(body, section('Shipping', kv([o.courier ? ['Courier', o.courier] : null, o.trackingId ? ['Tracking ID', o.trackingId] : null])));
    }

    var tl = el('ul', { class: 'timeline' });
    (o.timeline || [])
      .slice()
      .reverse()
      .forEach(function (e) {
        append(
          tl,
          el(
            'li',
            null,
            statusChip(e.status),
            e.internal ? el('span', { class: 'chip chip--internal', text: 'internal' }) : null,
            el('span', { class: 'when', text: fmtDate(e.at) }),
            e.note ? el('span', { class: 'note', text: e.note }) : null,
          ),
        );
      });
    append(body, section('Timeline', tl));

    append(body, updateForm(o));
  }

  function updateForm(o) {
    var select = el('select', { class: 'input', id: 'upd-status' });
    STATUSES.forEach(function (s) {
      var opt = el('option', { value: s, text: STATUS_LABEL[s] });
      if (s === o.status) opt.selected = true;
      select.appendChild(opt);
    });
    var courier = el('input', { class: 'input', id: 'upd-courier', maxlength: '80', placeholder: 'e.g. Delhivery' });
    courier.value = o.courier || '';
    var tracking = el('input', { class: 'input', id: 'upd-tracking', maxlength: '100', placeholder: 'AWB / tracking number' });
    tracking.value = o.trackingId || '';
    var note = el('textarea', { class: 'input', id: 'upd-note', maxlength: '1000', placeholder: 'Optional note' });
    var visible = el('input', { type: 'checkbox', id: 'upd-public' });
    var msg = el('p', { class: 'form-msg', role: 'alert' });
    var save = el('button', { class: 'btn', type: 'submit', text: 'Save update' });

    var form = el(
      'form',
      { class: 'section', novalidate: true },
      el('h3', { class: 'section-title', text: 'Update order' }),
      el('label', { class: 'label', for: 'upd-status', text: 'Status' }),
      select,
      el(
        'div',
        { class: 'row-2' },
        el('div', null, el('label', { class: 'label', for: 'upd-courier', text: 'Courier' }), courier),
        el('div', null, el('label', { class: 'label', for: 'upd-tracking', text: 'Tracking ID' }), tracking),
      ),
      el('label', { class: 'label', for: 'upd-note', text: 'Note' }),
      note,
      el('label', { class: 'check', for: 'upd-public' }, visible, 'Show this note to the customer (order tracking page)'),
      msg,
      save,
    );

    form.addEventListener('input', function () {
      state.formTouched = true;
    });
    form.addEventListener('change', function () {
      state.formTouched = true;
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {};
      if (select.value !== o.status) payload.status = select.value;
      if (courier.value.trim() !== (o.courier || '')) payload.courier = courier.value.trim();
      if (tracking.value.trim() !== (o.trackingId || '')) payload.trackingId = tracking.value.trim();
      if (note.value.trim()) {
        payload.note = note.value.trim();
        payload.internal = !visible.checked;
      }
      if (!Object.keys(payload).length) {
        msg.textContent = 'Nothing changed.';
        msg.className = 'form-msg is-error';
        return;
      }
      if (payload.status === 'cancelled' || payload.status === 'refunded') {
        if (!window.confirm('Mark ' + o.id + ' as ' + STATUS_LABEL[payload.status] + '?')) return;
      }
      save.disabled = true;
      msg.textContent = 'Saving…';
      msg.className = 'form-msg';
      api('/api/admin/orders/' + encodeURIComponent(o.id), { method: 'PATCH', body: payload })
        .then(function (updated) {
          state.orders = state.orders.map(function (x) {
            return x.id === updated.id ? updated : x;
          });
          renderOrders();
          if (state.currentId === updated.id) renderDrawer(updated);
          toast('Saved ' + updated.id);
          refreshStats();
        })
        .catch(function (err) {
          if (err instanceof AuthError) return;
          save.disabled = false;
          var fields = err.data && err.data.fields ? Object.keys(err.data.fields).map(function (k) { return err.data.fields[k]; }) : [];
          msg.textContent = fields.length ? fields.join(' ') : err.message;
          msg.className = 'form-msg is-error';
        });
    });
    return form;
  }

  /* ---------- subscribers & messages ---------- */

  var subscribers = [];
  function loadSubscribers() {
    return api('/api/admin/subscribers')
      .then(function (data) {
        subscribers = data.subscribers || [];
        var body = $('subs-body');
        clear(body);
        $('subs-empty').hidden = subscribers.length > 0;
        $('subs-count').textContent = subscribers.length + (subscribers.length === 1 ? ' subscriber' : ' subscribers');
        subscribers.forEach(function (s) {
          append(body, el('tr', null, td('Email', s.email || '', 'cell-strong'), td('Signed up', fmtDate(s.at), 'cell-small'), td('Source', s.source || '', 'cell-small')));
        });
      })
      .catch(reportError);
  }

  function copyEmails() {
    var text = subscribers
      .map(function (s) {
        return s.email;
      })
      .join('\n');
    if (!text) return toast('No emails to copy', true);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          toast('Copied ' + subscribers.length + ' emails');
        },
        function () {
          toast('Copy failed. Your browser blocked clipboard access.', true);
        },
      );
    } else toast('Clipboard not available in this browser', true);
  }

  var TOPIC_LABEL = { order: 'Order', wholesale: 'Wholesale', collab: 'Collab', other: 'Other' };

  function loadMessages() {
    return api('/api/admin/messages')
      .then(function (data) {
        var list = $('messages-list');
        clear(list);
        var messages = data.messages || [];
        $('messages-empty').hidden = messages.length > 0;
        messages.forEach(function (m) {
          var meta = el('div', { class: 'message-meta' });
          if (m.email && /^[^\s@]+@[^\s@]+$/.test(m.email)) append(meta, el('a', { href: 'mailto:' + m.email, text: m.email }));
          else if (m.email) append(meta, el('span', { text: m.email }));
          if (m.phone) append(meta, el('span', { text: m.phone }));
          append(meta, el('span', { text: fmtDate(m.at) }));
          append(
            list,
            el(
              'article',
              { class: 'message' },
              el(
                'div',
                { class: 'message-head' },
                el('span', { class: 'chip chip--confirmed', text: TOPIC_LABEL[m.topic] || String(m.topic || 'other') }),
                el('span', { class: 'message-name', text: m.name || '' }),
              ),
              meta,
              el('p', { class: 'message-body', text: m.message || '' }),
            ),
          );
        });
      })
      .catch(reportError);
  }

  /* ---------- tabs ---------- */

  function switchTab(tab) {
    state.tab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var active = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    ['orders', 'subscribers', 'messages'].forEach(function (t) {
      $('panel-' + t).hidden = t !== tab;
    });
    return loadTab();
  }

  function loadTab() {
    if (state.tab === 'subscribers') return loadSubscribers();
    if (state.tab === 'messages') return loadMessages();
    return loadOrders();
  }

  /* ---------- wiring ---------- */

  function init() {
    var statusFilter = $('status-filter');
    STATUSES.forEach(function (s) {
      statusFilter.appendChild(el('option', { value: s, text: STATUS_LABEL[s] }));
    });

    $('lock-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var token = $('token-input').value.trim();
      if (token) unlock(token);
    });
    $('lock-btn').addEventListener('click', function () {
      showLock('');
    });
    $('refresh-btn').addEventListener('click', function () {
      refreshStats();
      loadTab();
    });
    $('filter-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.q = $('search-input').value.trim();
      loadOrders();
    });
    statusFilter.addEventListener('change', function () {
      setStatusFilter(statusFilter.value);
    });
    $('csv-btn').addEventListener('click', exportCsv);
    $('copy-emails-btn').addEventListener('click', copyEmails);
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.addEventListener('click', function () {
        switchTab(b.getAttribute('data-tab'));
      });
    });
    $('drawer-close').addEventListener('click', closeDrawer);
    $('backdrop').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('drawer').hidden) closeDrawer();
    });

    var saved = readToken();
    if (saved) unlock(saved);
    else showLock('');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
