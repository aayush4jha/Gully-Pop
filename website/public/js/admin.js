/* GULLY POP admin dashboard. No frameworks. All user content is rendered with textContent (never innerHTML). */
(function () {
  'use strict';

  var STATUSES = ['pending_payment', 'payment_failed', 'confirmed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'];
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
  var DEFAULT_RULES = ['At least 12 characters (a few random words work well)', 'Not your email name', 'Not a common password or the store name'];

  var state = { me: null, rules: DEFAULT_RULES, tab: 'orders', orders: [], stats: null, status: '', q: '', currentId: null, idleTimer: null };

  /* ---------------- helpers ---------------- */

  function $(id) {
    return document.getElementById(id);
  }

  // el('div', { class: 'x', text: 'hi', onclick: fn }, child, 'text'). Strings become text nodes.
  function el(tag, props) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'value') node.value = String(v);
        else if (k === 'checked') node.checked = Boolean(v);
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
    return '₹' + (Number(n) || 0).toLocaleString('en-IN');
  }

  var dateFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  var shortDateFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  function fmtDate(iso, short) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    return (short ? shortDateFmt : dateFmt).format(new Date(t));
  }

  function statusChip(status) {
    var s = STATUSES.indexOf(status) >= 0 ? status : 'unknown';
    return el('span', { class: 'chip chip--' + s, text: STATUS_LABEL[status] || String(status || 'unknown') });
  }

  function chip(text, kind) {
    return el('span', { class: 'chip chip--' + (kind || 'off'), text: text });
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

  function shortAgent(ua) {
    ua = String(ua || '');
    var b = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    var os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
    if (/HeadlessChrome/.test(ua)) b = 'Headless Chrome';
    return os ? b + ' on ' + os : b;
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

  function intOrNull(v) {
    var s = String(v).trim();
    if (s === '') return null;
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  /* ---- forms ---- */

  function inputField(label, name, value, attrs) {
    attrs = attrs || {};
    var id = 'f-' + Math.random().toString(36).slice(2, 9);
    var input;
    if (attrs.type === 'textarea') {
      input = el('textarea', { class: 'input', id: id, name: name, maxlength: attrs.maxlength || null, rows: attrs.rows || 2 });
      input.value = value == null ? '' : String(value);
    } else if (attrs.type === 'select') {
      input = el('select', { class: 'input', id: id, name: name });
      attrs.options.forEach(function (o) {
        var opt = el('option', { value: o[0], text: o[1] });
        if (String(o[0]) === String(value)) opt.selected = true;
        input.appendChild(opt);
      });
    } else {
      input = el('input', {
        class: 'input' + (attrs.num ? ' input--num' : ''),
        id: id,
        name: name,
        type: attrs.type || 'text',
        inputmode: attrs.num ? 'numeric' : null,
        min: attrs.min,
        step: attrs.num ? '1' : null,
        maxlength: attrs.maxlength || null,
        placeholder: attrs.placeholder || null,
        autocomplete: attrs.autocomplete || 'off',
        disabled: attrs.disabled || null,
        required: attrs.required || null,
      });
      input.value = value == null ? '' : String(value);
    }
    return el(
      'div',
      { class: 'field' },
      el('label', { class: 'label', for: id, text: label }),
      input,
      attrs.hint ? el('p', { class: 'hint', text: attrs.hint }) : null,
      el('p', { class: 'err', 'data-err': attrs.errKey || name }),
    );
  }

  function checkField(label, name, checked, attrs) {
    attrs = attrs || {};
    var input = el('input', { type: 'checkbox', name: name, checked: checked, disabled: attrs.disabled || null });
    return el(
      'div',
      { class: 'field' },
      el('label', { class: 'check' }, input, label),
      attrs.hint ? el('p', { class: 'hint', text: attrs.hint }) : null,
      el('p', { class: 'err', 'data-err': attrs.errKey || name }),
    );
  }

  function formMsg() {
    return el('p', { class: 'form-msg', role: 'alert' });
  }

  function clearErrors(form) {
    Array.prototype.forEach.call(form.querySelectorAll('.err'), function (e) {
      e.textContent = '';
    });
    Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid]'), function (e) {
      e.removeAttribute('aria-invalid');
    });
    var m = form.querySelector('.form-msg');
    if (m) {
      m.textContent = '';
      m.className = 'form-msg';
    }
  }

  function setMsg(form, text, ok) {
    var m = form.querySelector('.form-msg');
    if (!m) return toast(text, !ok);
    m.textContent = text;
    m.className = 'form-msg ' + (ok ? 'is-ok' : 'is-error');
  }

  /** Shows field errors from a 400 { fields } response; anything without a slot goes to the form message. */
  function showErrors(form, err) {
    if (err instanceof AuthError) return;
    var fields = err && err.data && err.data.fields;
    var loose = [];
    if (fields && Object.keys(fields).length) {
      Object.keys(fields).forEach(function (key) {
        var slot = null;
        Array.prototype.forEach.call(form.querySelectorAll('[data-err]'), function (e) {
          if (e.getAttribute('data-err') === key) slot = e;
        });
        if (slot) {
          slot.textContent = fields[key];
          var input = slot.parentNode && slot.parentNode.querySelector('.input');
          if (input) input.setAttribute('aria-invalid', 'true');
        } else loose.push(fields[key]);
      });
      setMsg(form, loose.length ? loose.join(' ') : 'Please fix the highlighted fields.', false);
    } else {
      setMsg(form, (err && err.message) || 'Something went wrong.', false);
    }
  }

  function busy(form, on) {
    Array.prototype.forEach.call(form.querySelectorAll('button[type=submit]'), function (b) {
      b.disabled = on;
    });
  }

  /* ---------------- API ---------------- */

  function AuthError(message) {
    this.message = message;
  }
  AuthError.prototype = Object.create(Error.prototype);

  function api(path, opts) {
    opts = opts || {};
    var method = opts.method || 'GET';
    var headers = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && state.me) headers['X-CSRF-Token'] = state.me.csrfToken;
    return fetch(path, {
      method: method,
      headers: headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin',
      cache: 'no-store',
    }).then(function (res) {
      if (res.status === 401 && !opts.allow401) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            signedOut(data.message || 'Your session ended. Please sign in again.');
            throw new AuthError(data.message || 'Signed out');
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
            err.status = res.status;
            throw err;
          });
      }
      if (state.me) bumpIdle();
      return opts.raw ? res : res.json();
    });
  }

  function reportError(err) {
    if (err instanceof AuthError) return;
    toast(err && err.message ? err.message : 'Something went wrong', true);
  }

  // When the server-side idle timeout should have passed, check: if the session is gone, show sign-in.
  function bumpIdle() {
    clearTimeout(state.idleTimer);
    var minutes = (state.me && state.me.idleMinutes) || 120;
    state.idleTimer = setTimeout(function () {
      if (state.me) api('/api/admin/me').catch(function () {});
    }, minutes * 60000 + 5000);
  }

  /* ---------------- screens ---------------- */

  function showScreen(name) {
    ['loading', 'setup', 'login', 'app'].forEach(function (s) {
      $('screen-' + s).hidden = s !== name;
    });
    $('top-actions').hidden = name !== 'app';
  }

  function renderRules(list) {
    clear(list);
    state.rules.forEach(function (r) {
      list.appendChild(el('li', { text: r }));
    });
  }

  function showSetup() {
    showScreen('setup');
    renderRules($('setup-rules'));
    $('setup-code').focus();
  }

  function showLogin(notice) {
    showScreen('login');
    var n = $('login-notice');
    n.textContent = notice || '';
    n.hidden = !notice;
    $('login-password').value = '';
    clearErrors($('login-form'));
    $('login-email').focus();
  }

  function signedOut(message) {
    state.me = null;
    clearTimeout(state.idleTimer);
    closeDrawer();
    showLogin(message);
  }

  function enterApp(me) {
    state.me = me;
    clear($('who'));
    append($('who'), [me.name, el('b', { text: me.role.toUpperCase() })]);
    Array.prototype.forEach.call(document.querySelectorAll('.tab[data-owner]'), function (t) {
      t.hidden = me.role !== 'owner';
    });
    showScreen('app');
    bumpIdle();
    refreshStats();
    switchTab('orders');
  }

  function boot() {
    api('/api/admin/setup', { allow401: true })
      .then(function (s) {
        if (s.rules && s.rules.length) state.rules = s.rules;
        if (s.needed) return showSetup();
        return api('/api/admin/me', { allow401: true }).then(enterApp, function () {
          showLogin('');
        });
      })
      .catch(function () {
        showLogin('Could not reach the server. Reload to try again.');
      });
  }

  /* ---------------- stats ---------------- */

  function statTile(label, value, sub) {
    return el('div', { class: 'stat' }, el('div', { class: 'stat-label', text: label }), el('div', { class: 'stat-value', text: value }), sub ? el('div', { class: 'stat-sub', text: sub }) : null);
  }

  function renderStats(stats) {
    state.stats = stats;
    var box = $('stats');
    clear(box);
    var today = stats.today || {};
    append(box, [
      statTile('Orders', String(stats.orders || 0)),
      statTile('Paid revenue', money(stats.revenuePaid)),
      statTile('Today', String(today.orders || 0) + (today.orders === 1 ? ' order' : ' orders'), money(today.value || 0) + ' placed · ' + money(today.revenuePaid || 0) + ' paid'),
      statTile('Subscribers', String(stats.subscribers || 0)),
      statTile('Messages', String(stats.messages || 0)),
    ]);
    var chips = $('status-chips');
    clear(chips);
    var by = stats.byStatus || {};
    chips.appendChild(
      el('button', { type: 'button', class: 'chip-btn' + (state.status === '' ? ' is-active' : ''), onclick: function () { setStatusFilter(''); } }, 'All ', el('b', { text: String(stats.orders || 0) })),
    );
    STATUSES.forEach(function (s) {
      if (!by[s]) return;
      chips.appendChild(
        el('button', { type: 'button', class: 'chip-btn' + (state.status === s ? ' is-active' : ''), onclick: function () { setStatusFilter(s); } }, statusChip(s), el('b', { text: String(by[s]) })),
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

  /* ---------------- orders ---------------- */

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
        $('orders-count').textContent = data.total > state.orders.length ? 'Showing the newest ' + state.orders.length + ' of ' + data.total + ' orders.' : '';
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
      body.appendChild(
        el(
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
        ),
      );
    });
  }

  function exportCsv() {
    var btn = $('csv-btn');
    btn.disabled = true;
    api('/api/admin/orders.csv' + orderQuery(), { raw: true })
      .then(function (res) {
        var m = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '');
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

  /* ---- order drawer ---- */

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
        // Refresh with the latest copy, unless the admin has already started editing the update form.
        var form = $('drawer-body').querySelector('form');
        if (state.currentId === id && !(form && form.getAttribute('data-dirty'))) renderDrawer(order);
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
    $('drawer-title').textContent = o.id;
    var body = $('drawer-body');
    clear(body);
    var c = o.customer || {};
    var a = o.address || {};
    var t = o.totals || {};
    var p = o.payment || {};

    body.appendChild(el('div', { class: 'section' }, el('p', null, statusChip(o.status)), el('p', { class: 'cell-small', text: 'Placed ' + fmtDate(o.createdAt) })));

    var phone = String(c.phone || '').replace(/\D/g, '');
    var links = el('div', { class: 'contact-links' });
    if (phone) {
      links.appendChild(el('a', { href: 'tel:+91' + phone, text: 'Call' }));
      links.appendChild(el('a', { href: 'https://wa.me/91' + phone, target: '_blank', rel: 'noopener noreferrer', text: 'WhatsApp' }));
    }
    if (c.email && /^[^\s@]+@[^\s@]+$/.test(c.email)) links.appendChild(el('a', { href: 'mailto:' + c.email, text: 'Email' }));
    body.appendChild(section('Customer', el('p', { class: 'cell-strong', text: c.name || '' }), el('p', { text: c.phone || '' }), el('p', { text: c.email || '' }), links));

    body.appendChild(
      section(
        'Ship to',
        el('p', { text: a.line1 || '' }),
        a.line2 ? el('p', { text: a.line2 }) : null,
        a.landmark ? el('p', { text: 'Landmark: ' + a.landmark }) : null,
        el('p', { text: [a.city, a.state].filter(Boolean).join(', ') + (a.pincode ? ' ' + a.pincode : '') }),
      ),
    );

    var tbody = el('tbody');
    (o.lines || []).forEach(function (l) {
      tbody.appendChild(
        el(
          'tr',
          null,
          el('td', null, el('div', { class: 'cell-strong', text: l.name }), el('div', { class: 'cell-small', text: l.label || '' })),
          el('td', { class: 'num', text: '×' + l.qty }),
          el('td', { class: 'num', text: money(l.lineTotal) }),
        ),
      );
    });
    body.appendChild(section('Items', el('table', { class: 'lines' }, tbody)));

    body.appendChild(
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

    body.appendChild(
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

    if (o.notes) body.appendChild(section('Customer notes', el('p', { class: 'message-body', text: o.notes })));
    if (o.courier || o.trackingId) {
      body.appendChild(section('Shipping', kv([o.courier ? ['Courier', o.courier] : null, o.trackingId ? ['Tracking ID', o.trackingId] : null])));
    }

    var tl = el('ul', { class: 'timeline' });
    (o.timeline || [])
      .slice()
      .reverse()
      .forEach(function (e) {
        tl.appendChild(
          el(
            'li',
            null,
            statusChip(e.status),
            e.internal ? el('span', { class: 'chip chip--internal', text: 'internal' }) : null,
            el('span', { class: 'when', text: fmtDate(e.at) + (e.by ? ' · ' + e.by : '') }),
            e.note ? el('span', { class: 'note', text: e.note }) : null,
          ),
        );
      });
    body.appendChild(section('Timeline', tl));
    body.appendChild(orderUpdateForm(o));
  }

  function orderUpdateForm(o) {
    var form = el('form', { class: 'section', novalidate: true });
    var statusF = inputField('Status', 'status', o.status, {
      type: 'select',
      options: STATUSES.map(function (s) {
        return [s, STATUS_LABEL[s]];
      }),
    });
    var courierF = inputField('Courier', 'courier', o.courier || '', { maxlength: 80, placeholder: 'e.g. Delhivery' });
    var trackingF = inputField('Tracking ID', 'trackingId', o.trackingId || '', { maxlength: 100, placeholder: 'AWB / tracking number' });
    var noteF = inputField('Note', 'note', '', { type: 'textarea', maxlength: 1000 });
    var publicF = checkField('Show this note to the customer (order tracking page)', 'public', false);
    append(form, [el('h3', { class: 'section-title', text: 'Update order' }), statusF, el('div', { class: 'row-2' }, courierF, trackingF), noteF, publicF, el('button', { class: 'btn', type: 'submit', text: 'Save update' }), formMsg()]);
    var markDirty = function () {
      form.setAttribute('data-dirty', '1');
    };
    form.addEventListener('input', markDirty);
    form.addEventListener('change', markDirty);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      var v = function (n) {
        return form.elements[n].value.trim();
      };
      var payload = {};
      if (form.elements.status.value !== o.status) payload.status = form.elements.status.value;
      if (v('courier') !== (o.courier || '')) payload.courier = v('courier');
      if (v('trackingId') !== (o.trackingId || '')) payload.trackingId = v('trackingId');
      if (v('note')) {
        payload.note = v('note');
        payload.internal = !form.elements['public'].checked;
      }
      if (!Object.keys(payload).length) return setMsg(form, 'Nothing changed.', false);
      if ((payload.status === 'cancelled' || payload.status === 'refunded') && !window.confirm('Mark ' + o.id + ' as ' + STATUS_LABEL[payload.status] + '?')) return;
      busy(form, true);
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
          busy(form, false);
          showErrors(form, err);
        });
    });
    return form;
  }

  /* ---------------- products ---------------- */

  function slugify(label, used) {
    var base =
      String(label || 'pack')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24) || 'pack';
    var id = base;
    for (var i = 2; used.indexOf(id) >= 0; i++) id = base + '-' + i;
    return id;
  }

  function variantRow(v, tbody) {
    var cell = function (label, name, value, attrs) {
      attrs = attrs || {};
      var input = el('input', { class: 'input', name: name, type: attrs.num ? 'number' : 'text', min: attrs.num ? '1' : null, step: attrs.num ? '1' : null, inputmode: attrs.num ? 'numeric' : null, maxlength: attrs.maxlength || null, 'aria-label': label });
      input.value = value == null ? '' : String(value);
      return el('td', { 'data-label': label }, input, el('p', { class: 'err', 'data-field': name }));
    };
    var tr = el(
      'tr',
      { 'data-id': (v && v.id) || '' },
      cell('Label', 'label', v && v.label, { maxlength: 40 }),
      cell('Weight', 'weight', v && v.weight, { maxlength: 40 }),
      cell('Packs', 'packs', v ? v.packs : 1, { num: true }),
      cell('Price ₹', 'price', v && v.price, { num: true }),
      cell('MRP ₹', 'mrp', v && v.mrp, { num: true }),
    );
    tr.appendChild(
      el(
        'td',
        { class: 'cell-btn' },
        el('button', {
          type: 'button',
          class: 'linkbtn linkbtn--danger',
          text: 'Remove',
          onclick: function () {
            if (tbody.children.length <= 1) return toast('A product needs at least one pack size.', true);
            tr.remove();
          },
        }),
      ),
    );
    return tr;
  }

  function productEditor(p) {
    var form = el('form', { class: 'editor' + (p.active ? '' : ' editor--muted'), novalidate: true });
    var tbody = el('tbody');
    (p.variants || []).forEach(function (v) {
      tbody.appendChild(variantRow(v, tbody));
    });
    append(form, [
      el(
        'div',
        { class: 'editor-head' },
        el('h3', { class: 'editor-title', text: p.name }),
        el('span', { class: 'pill', text: p.type || 'product' }),
        p.active ? null : chip('Hidden', 'off'),
        p.inStock === false ? chip('Out of stock', 'warn') : null,
      ),
      el('div', { class: 'grid-2' }, inputField('Name', 'name', p.name, { maxlength: 80 }), inputField('Badge', 'badge', p.badge || '', { maxlength: 20, hint: 'Short sticker text, e.g. SPICY' })),
      inputField('Short description', 'short', p.short || '', { type: 'textarea', maxlength: 200 }),
      el(
        'details',
        { class: 'more' },
        el('summary', { text: 'More details: tagline, description, ingredients, allergens, shelf life' }),
        el('div', { class: 'grid-2' }, inputField('Tagline', 'tagline', p.tagline || '', { maxlength: 80 }), inputField('Shelf life', 'shelfLife', p.shelfLife || '', { maxlength: 200 })),
        inputField('Description', 'description', p.description || '', { type: 'textarea', maxlength: 2000, rows: 4 }),
        el('div', { class: 'grid-2' }, inputField('Ingredients', 'ingredients', p.ingredients || '', { type: 'textarea', maxlength: 1000, rows: 3 }), inputField('Allergens', 'allergens', p.allergens || '', { type: 'textarea', maxlength: 500, rows: 3 })),
        inputField('Highlights (one per line)', 'notes', (p.notes || []).join('\n'), { type: 'textarea', rows: 3, hint: 'Up to 8 short lines, shown as bullet points' }),
      ),
      el(
        'div',
        { class: 'checks' },
        checkField('In stock', 'inStock', p.inStock !== false),
        checkField('Visible in the shop', 'active', p.active, { hint: p.hasOrders ? 'Has orders, so it can be hidden but not deleted.' : null }),
      ),
      el('h3', { class: 'sub', text: 'Pack sizes and prices' }),
      el(
        'table',
        { class: 'variants' },
        el('thead', null, el('tr', null, el('th', { text: 'Label' }), el('th', { text: 'Weight' }), el('th', { text: 'Packs' }), el('th', { text: 'Price ₹' }), el('th', { text: 'MRP ₹' }), el('th'))),
        tbody,
      ),
      el('p', { class: 'err', 'data-err': 'variants' }),
      el('button', {
        type: 'button',
        class: 'btn btn--small btn--ghost',
        text: '+ Add pack size',
        onclick: function () {
          if (tbody.children.length >= 10) return toast('Up to 10 pack sizes per product.', true);
          tbody.appendChild(variantRow(null, tbody));
        },
      }),
      el(
        'div',
        { class: 'actions' },
        el('button', { class: 'btn', type: 'submit', text: 'Save ' + p.name }),
        p.hasOrders
          ? null
          : el('button', {
              type: 'button',
              class: 'btn btn--small btn--danger',
              text: 'Delete product',
              onclick: function () {
                if (!window.confirm('Delete ' + p.name + ' permanently? (Hiding it is reversible.)')) return;
                api('/api/admin/products/' + encodeURIComponent(p.id), { method: 'DELETE' })
                  .then(function () {
                    toast('Deleted ' + p.name);
                    loadProducts();
                  })
                  .catch(reportError);
              },
            }),
      ),
      formMsg(),
    ]);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      var used = [];
      Array.prototype.forEach.call(tbody.children, function (tr) {
        if (tr.getAttribute('data-id')) used.push(tr.getAttribute('data-id'));
      });
      var variants = Array.prototype.map.call(tbody.children, function (tr, i) {
        var val = function (n) {
          return tr.querySelector('[name="' + n + '"]').value;
        };
        Array.prototype.forEach.call(tr.querySelectorAll('.err'), function (errEl) {
          errEl.setAttribute('data-err', 'variants.' + i + '.' + errEl.getAttribute('data-field'));
        });
        var id = tr.getAttribute('data-id');
        if (!id) {
          id = slugify(val('label'), used);
          used.push(id);
        }
        return { id: id, label: val('label').trim(), weight: val('weight').trim(), packs: intOrNull(val('packs')), price: intOrNull(val('price')), mrp: intOrNull(val('mrp')) };
      });
      var body = {
        name: form.elements.name.value.trim(),
        badge: form.elements.badge.value.trim(),
        short: form.elements.short.value.trim(),
        tagline: form.elements.tagline.value.trim(),
        description: form.elements.description.value.trim(),
        ingredients: form.elements.ingredients.value.trim(),
        allergens: form.elements.allergens.value.trim(),
        shelfLife: form.elements.shelfLife.value.trim(),
        notes: form.elements.notes.value.split('\n').map(function (n) { return n.trim(); }).filter(Boolean),
        inStock: form.elements.inStock.checked,
        active: form.elements.active.checked,
        variants: variants,
      };
      busy(form, true);
      api('/api/admin/products/' + encodeURIComponent(p.id), { method: 'PATCH', body: body })
        .then(function (updated) {
          toast('Saved ' + updated.name + '. The shop shows the new details now.');
          form.replaceWith(productEditor(updated));
        })
        .catch(function (err) {
          busy(form, false);
          showErrors(form, err);
        });
    });
    return form;
  }

  function buildBoxEditor(bb, products, flavourIds) {
    bb = bb || { sizes: [], eligible: [] };
    var form = el('form', { class: 'editor', novalidate: true });
    var tbody = el('tbody');
    var sizeRow = function (s) {
      var size = el('input', { class: 'input', name: 'size', type: 'number', min: '1', step: '1', 'aria-label': 'Packs in the box' });
      size.value = s ? s.size : '';
      var price = el('input', { class: 'input', name: 'pricePerPack', type: 'number', min: '1', step: '1', 'aria-label': 'Price per pack' });
      price.value = s ? s.pricePerPack : '';
      var tr = el(
        'tr',
        null,
        el('td', { 'data-label': 'Packs in the box' }, size, el('p', { class: 'err', 'data-field': 'size' })),
        el('td', { 'data-label': 'Price per pack ₹' }, price, el('p', { class: 'err', 'data-field': 'pricePerPack' })),
        el(
          'td',
          { class: 'cell-btn' },
          el('button', {
            type: 'button',
            class: 'linkbtn linkbtn--danger',
            text: 'Remove',
            onclick: function () {
              if (tbody.children.length <= 1) return toast('Keep at least one box size.', true);
              tr.remove();
            },
          }),
        ),
      );
      return tr;
    };
    (bb.sizes || []).forEach(function (s) {
      tbody.appendChild(sizeRow(s));
    });
    var names = {};
    products.forEach(function (p) {
      names[p.id] = p.name;
    });
    var checks = el('div', { class: 'checks' });
    flavourIds.forEach(function (id) {
      checks.appendChild(el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'eligible', value: id, checked: (bb.eligible || []).indexOf(id) >= 0 }), names[id] || id));
    });
    append(form, [
      el('div', { class: 'editor-head' }, el('h3', { class: 'editor-title', text: bb.name || 'Build Your Box' }), el('span', { class: 'pill', text: 'build-box' })),
      el('p', { class: 'muted small', text: 'Box price = packs × price per pack.' }),
      el('table', { class: 'variants' }, el('thead', null, el('tr', null, el('th', { text: 'Packs in the box' }), el('th', { text: 'Price per pack ₹' }), el('th'))), tbody),
      el('p', { class: 'err', 'data-err': 'sizes' }),
      el('button', {
        type: 'button',
        class: 'btn btn--small btn--ghost',
        text: '+ Add box size',
        onclick: function () {
          tbody.appendChild(sizeRow(null));
        },
      }),
      el('h3', { class: 'sub', text: 'Flavours customers can pick' }),
      checks,
      el('p', { class: 'err', 'data-err': 'eligible' }),
      el('div', { class: 'actions' }, el('button', { class: 'btn', type: 'submit', text: 'Save Build Your Box' })),
      formMsg(),
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      var sizes = Array.prototype.map.call(tbody.children, function (tr, i) {
        Array.prototype.forEach.call(tr.querySelectorAll('.err'), function (errEl) {
          errEl.setAttribute('data-err', 'sizes.' + i + '.' + errEl.getAttribute('data-field'));
        });
        return { size: intOrNull(tr.querySelector('[name=size]').value), pricePerPack: intOrNull(tr.querySelector('[name=pricePerPack]').value) };
      });
      var eligible = Array.prototype.filter
        .call(form.querySelectorAll('[name=eligible]'), function (c) {
          return c.checked;
        })
        .map(function (c) {
          return c.value;
        });
      busy(form, true);
      api('/api/admin/build-box', { method: 'PUT', body: { sizes: sizes, eligible: eligible } })
        .then(function (saved) {
          toast('Saved Build Your Box.');
          form.replaceWith(buildBoxEditor(saved, products, flavourIds));
        })
        .catch(function (err) {
          busy(form, false);
          showErrors(form, err);
        });
    });
    return form;
  }

  function loadProducts() {
    var panel = $('panel-products');
    return api('/api/admin/products')
      .then(function (data) {
        clear(panel);
        var stack = el('div', { class: 'stack' });
        data.products.forEach(function (p) {
          stack.appendChild(productEditor(p));
        });
        stack.appendChild(buildBoxEditor(data.buildBox, data.products, data.flavourIds || []));
        append(panel, [el('div', { class: 'toolbar' }, el('h2', { text: 'Products' }), el('span', { class: 'muted small', text: 'Saved changes go live on the shop and at checkout straight away.' })), stack]);
      })
      .catch(reportError);
  }

  /* ---------------- coupons ---------------- */

  function couponStatus(c) {
    if (!c.active) return chip('Off', 'off');
    if (c.expiresAt && Date.parse(c.expiresAt) < Date.now()) return chip('Expired', 'off');
    if (c.maxUses && c.usedCount >= c.maxUses) return chip('Used up', 'warn');
    return chip('Active', 'on');
  }

  function couponForm(c, slot) {
    var isNew = !c;
    c = c || { type: 'percent', minSubtotal: 0, active: true };
    var form = el('form', { class: 'editor', novalidate: true });
    append(form, [
      el('div', { class: 'editor-head' }, el('h3', { class: 'editor-title', text: isNew ? 'New coupon' : 'Edit ' + c.code })),
      el(
        'div',
        { class: 'grid-3' },
        isNew ? inputField('Code', 'code', '', { maxlength: 30, placeholder: 'e.g. LAUNCH20', hint: 'Customers type this. Not case-sensitive.' }) : null,
        inputField('Type', 'type', c.type, { type: 'select', options: [['percent', 'Percent off'], ['flat', 'Flat ₹ off']] }),
        inputField('Value', 'value', c.value, { type: 'number', num: true, min: '1', hint: 'Percent (1–100) or rupees' }),
        inputField('Minimum order ₹', 'minSubtotal', c.minSubtotal || 0, { type: 'number', num: true, min: '0' }),
        inputField('Max discount ₹', 'maxDiscount', c.maxDiscount == null ? '' : c.maxDiscount, { type: 'number', num: true, min: '1', hint: 'Optional cap for percent codes' }),
        inputField('Max uses', 'maxUses', c.maxUses == null ? '' : c.maxUses, { type: 'number', num: true, min: '1', hint: 'Optional. Used so far: ' + (c.usedCount || 0) }),
        inputField('Expires on', 'expiresOn', c.expiresAt ? String(c.expiresAt).slice(0, 10) : '', { type: 'date', hint: 'Optional. Valid through the end of that day (India time).' }),
      ),
      inputField('Label shown at checkout', 'label', c.label || '', { maxlength: 80, hint: 'Leave empty to generate one' }),
      checkField('Active', 'active', c.active !== false),
      el(
        'div',
        { class: 'actions' },
        el('button', { class: 'btn', type: 'submit', text: isNew ? 'Create coupon' : 'Save coupon' }),
        el('button', {
          type: 'button',
          class: 'btn btn--small btn--ghost',
          text: 'Cancel',
          onclick: function () {
            clear(slot);
          },
        }),
      ),
      formMsg(),
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      var f = form.elements;
      var body = {
        type: f.type.value,
        value: intOrNull(f.value.value),
        minSubtotal: intOrNull(f.minSubtotal.value) || 0,
        maxDiscount: intOrNull(f.maxDiscount.value),
        maxUses: intOrNull(f.maxUses.value),
        expiresOn: f.expiresOn.value || null,
        label: f.label.value.trim(),
        active: f.active.checked,
      };
      if (isNew) body.code = f.code.value.trim().toUpperCase();
      busy(form, true);
      api(isNew ? '/api/admin/coupons' : '/api/admin/coupons/' + encodeURIComponent(c.code), { method: isNew ? 'POST' : 'PATCH', body: body })
        .then(function (saved) {
          toast((isNew ? 'Created ' : 'Saved ') + saved.code);
          loadCoupons();
        })
        .catch(function (err) {
          busy(form, false);
          showErrors(form, err);
        });
    });
    return form;
  }

  function loadCoupons() {
    var panel = $('panel-coupons');
    return api('/api/admin/coupons')
      .then(function (data) {
        clear(panel);
        var slot = el('div');
        var openForm = function (c) {
          clear(slot);
          slot.appendChild(couponForm(c, slot));
          slot.scrollIntoView({ block: 'nearest' });
        };
        var body = el('tbody');
        data.coupons.forEach(function (c) {
          body.appendChild(
            el(
              'tr',
              null,
              td('Code', c.code, 'cell-id'),
              td('Discount', (c.type === 'percent' ? c.value + '%' : money(c.value)) + (c.maxDiscount ? ' (max ' + money(c.maxDiscount) + ')' : '')),
              td('Min order', c.minSubtotal ? money(c.minSubtotal) : '—'),
              td('Used', String(c.usedCount) + (c.maxUses ? ' / ' + c.maxUses : '')),
              td('Expires', c.expiresAt ? String(c.expiresAt).slice(0, 10) : 'Never', 'cell-small'),
              td('Status', couponStatus(c)),
              td('', el('button', { type: 'button', class: 'linkbtn', text: 'Edit', onclick: function () { openForm(c); } })),
            ),
          );
        });
        append(panel, [
          el(
            'div',
            { class: 'toolbar' },
            el('h2', { text: 'Coupons' }),
            el('button', {
              type: 'button',
              class: 'btn btn--small btn--yellow',
              text: '+ New coupon',
              onclick: function () {
                openForm(null);
              },
            }),
          ),
          slot,
          el(
            'div',
            { class: 'table-wrap' },
            el('table', { class: 'table' }, el('thead', null, el('tr', null, ['Code', 'Discount', 'Min order', 'Used', 'Expires', 'Status', ''].map(function (h) { return el('th', { text: h }); }))), body),
            data.coupons.length ? null : el('p', { class: 'empty', text: 'No coupons yet.' }),
          ),
        ]);
      })
      .catch(reportError);
  }

  /* ---------------- settings ---------------- */

  var SETTINGS = [
    ['Shipping', [['freeShippingThreshold', 'Free shipping from ₹', 'int', { hint: 'Order value after discounts' }], ['shippingFee', 'Shipping fee below that ₹', 'int']]],
    ['Cash on delivery', [['cod.enabled', 'Offer cash on delivery', 'bool'], ['cod.fee', 'COD fee ₹', 'int'], ['cod.maxOrderTotal', 'COD available up to ₹', 'int', { hint: 'Includes the COD fee' }]]],
    ['Delivery promise', [['dispatchDays', 'Dispatch time', 'text', { maxlength: 60, hint: 'Shown on the site, e.g. 1–2 business days' }], ['deliveryDays', 'Delivery time', 'text', { maxlength: 60 }]]],
    ['Contact details', [['contact.email', 'Email', 'text', { maxlength: 254 }], ['contact.phone', 'Phone', 'text', { maxlength: 30 }], ['contact.whatsapp', 'WhatsApp', 'text', { maxlength: 30 }], ['contact.instagram', 'Instagram handle', 'text', { maxlength: 60 }], ['contact.address', 'Address', 'textarea', { maxlength: 300 }]]],
    ['Legal details', [['legal.companyName', 'Company legal name', 'text', { maxlength: 120 }], ['legal.fssai', 'FSSAI licence number', 'text', { maxlength: 20, hint: '14 digits' }], ['legal.gstin', 'GSTIN', 'text', { maxlength: 20, hint: '15 characters, e.g. 10ABCDE1234F1Z5' }], ['legal.address', 'Registered address', 'textarea', { maxlength: 300 }]]],
    ['Store', [['maxQtyPerLine', 'Most of one item per order', 'int'], ['blockedPincodePrefixes', 'Pincode prefixes you don’t deliver to', 'list', { hint: 'Comma separated, e.g. 744, 682559' }], ['demo', 'Demo mode (preview banner and simulated payments)', 'bool', { devOnly: true }]]],
  ];

  function getPath(obj, p) {
    return p.split('.').reduce(function (o, k) {
      return o == null ? undefined : o[k];
    }, obj);
  }

  function loadSettings() {
    var panel = $('panel-settings');
    return api('/api/admin/settings')
      .then(function (data) {
        clear(panel);
        var s = data.settings || {};
        var form = el('form', { class: 'stack', novalidate: true });
        SETTINGS.forEach(function (group) {
          var box = el('fieldset', { class: 'editor' }, el('legend', { class: 'sr-only', text: group[0] }), el('h3', { class: 'fieldset-title', text: group[0] }));
          var grid = el('div', { class: 'grid-2' });
          group[1].forEach(function (f) {
            var key = f[0];
            var kind = f[2];
            var opts = f[3] || {};
            var value = getPath(s, key);
            if (kind === 'bool') {
              var disabled = opts.devOnly && data.production;
              grid.appendChild(checkField(f[1], key, disabled ? false : value === true, { disabled: disabled, errKey: key, hint: disabled ? 'Always off in production (NODE_ENV=production).' : opts.hint }));
            } else if (kind === 'int') {
              grid.appendChild(inputField(f[1], key, value == null ? '' : value, { type: 'number', num: true, min: '0', hint: opts.hint, errKey: key }));
            } else if (kind === 'list') {
              grid.appendChild(inputField(f[1], key, (value || []).join(', '), { hint: opts.hint, errKey: key }));
            } else {
              grid.appendChild(inputField(f[1], key, value == null ? '' : value, { type: kind === 'textarea' ? 'textarea' : 'text', maxlength: opts.maxlength, hint: opts.hint, errKey: key }));
            }
          });
          box.appendChild(grid);
          form.appendChild(box);
        });
        append(form, el('div', { class: 'editor' }, el('div', { class: 'actions' }, el('button', { class: 'btn', type: 'submit', text: 'Save settings' })), formMsg()));
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          clearErrors(form);
          var patch = {};
          SETTINGS.forEach(function (group) {
            group[1].forEach(function (f) {
              var key = f[0];
              var kind = f[2];
              var input = form.elements[key];
              if (!input || input.disabled) return;
              var orig = getPath(s, key);
              var next;
              if (kind === 'bool') next = input.checked;
              else if (kind === 'int') next = intOrNull(input.value);
              else if (kind === 'list') next = input.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
              else next = input.value.trim();
              var same = kind === 'list' ? JSON.stringify(next) === JSON.stringify(orig || []) : kind === 'bool' ? next === (orig === true) : String(next == null ? '' : next) === String(orig == null ? '' : orig);
              if (same) return;
              var parts = key.split('.');
              if (parts.length === 2) {
                patch[parts[0]] = patch[parts[0]] || {};
                patch[parts[0]][parts[1]] = next;
              } else patch[key] = next;
            });
          });
          if (!Object.keys(patch).length) return setMsg(form, 'Nothing changed.', false);
          busy(form, true);
          api('/api/admin/settings', { method: 'PATCH', body: patch })
            .then(function () {
              toast('Settings saved. The shop uses them now.');
              loadSettings();
            })
            .catch(function (err) {
              busy(form, false);
              showErrors(form, err);
            });
        });
        append(panel, [el('div', { class: 'toolbar' }, el('h2', { text: 'Settings' }), el('span', { class: 'muted small', text: data.production ? 'Production mode' : 'Development mode' })), form]);
      })
      .catch(reportError);
  }

  /* ---------------- subscribers & messages ---------------- */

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
          body.appendChild(el('tr', null, td('Email', s.email || '', 'cell-strong cell-wrap'), td('Signed up', fmtDate(s.at), 'cell-small'), td('Source', s.source || '', 'cell-small')));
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
          if (m.email && /^[^\s@]+@[^\s@]+$/.test(m.email)) meta.appendChild(el('a', { href: 'mailto:' + m.email, text: m.email }));
          else if (m.email) meta.appendChild(el('span', { text: m.email }));
          if (m.phone) meta.appendChild(el('span', { text: m.phone }));
          meta.appendChild(el('span', { text: fmtDate(m.at) }));
          list.appendChild(
            el(
              'article',
              { class: 'message' },
              el('div', { class: 'message-head' }, el('span', { class: 'chip chip--confirmed', text: TOPIC_LABEL[m.topic] || String(m.topic || 'other') }), el('span', { class: 'message-name', text: m.name || '' })),
              meta,
              el('p', { class: 'message-body', text: m.message || '' }),
            ),
          );
        });
      })
      .catch(reportError);
  }

  /* ---------------- account ---------------- */

  function rulesList() {
    return el(
      'ul',
      { class: 'rules' },
      state.rules.map(function (r) {
        return el('li', { text: r });
      }),
    );
  }

  function loadAccount() {
    var panel = $('panel-account');
    clear(panel);
    var me = state.me;

    var profile = el('form', { class: 'editor', novalidate: true });
    append(profile, [
      el('h3', { class: 'fieldset-title', text: 'Your profile' }),
      el('div', { class: 'grid-2' }, inputField('Display name', 'name', me.name, { maxlength: 60, autocomplete: 'name' }), inputField('Email (used to sign in)', 'email', me.email, { type: 'email', autocomplete: 'username' })),
      inputField('Current password', 'currentPassword', '', { type: 'password', autocomplete: 'current-password', hint: 'Needed to save changes to your profile' }),
      el('div', { class: 'actions' }, el('button', { class: 'btn', type: 'submit', text: 'Save profile' })),
      formMsg(),
    ]);
    profile.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(profile);
      var f = profile.elements;
      var body = { currentPassword: f.currentPassword.value };
      if (f.name.value.trim() !== me.name) body.name = f.name.value.trim();
      if (f.email.value.trim().toLowerCase() !== me.email) body.email = f.email.value.trim();
      if (!body.name && !body.email) return setMsg(profile, 'Nothing changed.', false);
      busy(profile, true);
      api('/api/admin/account', { method: 'PATCH', body: body })
        .then(function (updated) {
          state.me = updated;
          clear($('who'));
          append($('who'), [updated.name, el('b', { text: updated.role.toUpperCase() })]);
          toast('Profile saved');
          loadAccount();
        })
        .catch(function (err) {
          busy(profile, false);
          showErrors(profile, err);
        });
    });

    var pw = el('form', { class: 'editor', novalidate: true });
    append(pw, [
      el('h3', { class: 'fieldset-title', text: 'Change password' }),
      inputField('Current password', 'currentPassword', '', { type: 'password', autocomplete: 'current-password' }),
      el('div', { class: 'grid-2' }, inputField('New password', 'newPassword', '', { type: 'password', autocomplete: 'new-password' }), inputField('Repeat new password', 'confirmPassword', '', { type: 'password', autocomplete: 'new-password' })),
      rulesList(),
      el('p', { class: 'muted small', text: 'Changing your password signs out every other device.' }),
      el('div', { class: 'actions' }, el('button', { class: 'btn', type: 'submit', text: 'Change password' })),
      formMsg(),
    ]);
    pw.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(pw);
      var f = pw.elements;
      if (f.newPassword.value !== f.confirmPassword.value) {
        pw.querySelector('[data-err="confirmPassword"]').textContent = 'The passwords don’t match';
        return setMsg(pw, 'Please fix the highlighted fields.', false);
      }
      busy(pw, true);
      api('/api/admin/account/password', { method: 'POST', body: { currentPassword: f.currentPassword.value, newPassword: f.newPassword.value, confirmPassword: f.confirmPassword.value } })
        .then(function (r) {
          toast('Password changed. ' + r.otherSessionsSignedOut + ' other session(s) signed out.');
          loadAccount();
        })
        .catch(function (err) {
          busy(pw, false);
          showErrors(pw, err);
        });
    });

    var sessionsBox = el('div', { class: 'editor' }, el('h3', { class: 'fieldset-title', text: 'Signed-in devices' }), el('p', { class: 'muted small', text: 'Loading…' }));
    append(panel, el('div', { class: 'stack' }, profile, pw, sessionsBox));

    return api('/api/admin/sessions')
      .then(function (data) {
        clear(sessionsBox);
        var body = el('tbody');
        data.sessions.forEach(function (s) {
          body.appendChild(
            el(
              'tr',
              null,
              td('Device', shortAgent(s.userAgent), 'cell-strong'),
              td('IP', s.ip || '', 'cell-small'),
              td('Last active', fmtDate(s.lastSeenAt), 'cell-small'),
              td('Signed in', fmtDate(s.createdAt), 'cell-small'),
              td(
                '',
                s.current
                  ? chip('This device', 'on')
                  : el('button', {
                      type: 'button',
                      class: 'linkbtn linkbtn--danger',
                      text: 'Sign out',
                      onclick: function () {
                        api('/api/admin/sessions/' + encodeURIComponent(s.id), { method: 'DELETE' })
                          .then(function () {
                            toast('Signed out that device');
                            loadAccount();
                          })
                          .catch(reportError);
                      },
                    }),
              ),
            ),
          );
        });
        append(sessionsBox, [
          el('div', { class: 'toolbar' }, el('h3', { class: 'fieldset-title', text: 'Signed-in devices' })),
          el('div', { class: 'table-wrap' }, el('table', { class: 'table' }, el('thead', null, el('tr', null, ['Device', 'IP', 'Last active', 'Signed in', ''].map(function (h) { return el('th', { text: h }); }))), body)),
          el(
            'div',
            { class: 'actions' },
            el('button', {
              type: 'button',
              class: 'btn btn--small btn--ghost',
              text: 'Sign out everywhere else',
              disabled: data.sessions.length <= 1 || null,
              onclick: function () {
                api('/api/admin/sessions/revoke-others', { method: 'POST', body: {} })
                  .then(function (r) {
                    toast('Signed out ' + r.signedOut + ' other session(s)');
                    loadAccount();
                  })
                  .catch(reportError);
              },
            }),
          ),
        ]);
      })
      .catch(reportError);
  }

  /* ---------------- admins (owner) ---------------- */

  function loadAdmins() {
    var panel = $('panel-admins');
    return api('/api/admin/admins')
      .then(function (data) {
        clear(panel);
        var body = el('tbody');
        data.admins.forEach(function (a) {
          var self = a.id === data.you;
          var role = self
            ? chip(a.role === 'owner' ? 'Owner' : 'Staff', a.role === 'owner' ? 'owner' : 'off')
            : (function () {
                var sel = el('select', { class: 'input', 'aria-label': 'Role for ' + a.email });
                [['owner', 'Owner'], ['staff', 'Staff']].forEach(function (o) {
                  var opt = el('option', { value: o[0], text: o[1] });
                  if (o[0] === a.role) opt.selected = true;
                  sel.appendChild(opt);
                });
                sel.addEventListener('change', function () {
                  if (!window.confirm('Change ' + a.email + ' to ' + sel.value + '? They will be signed out.')) {
                    sel.value = a.role;
                    return;
                  }
                  api('/api/admin/admins/' + a.id, { method: 'PATCH', body: { role: sel.value } }).then(loadAdmins, function (err) {
                    reportError(err);
                    loadAdmins();
                  });
                });
                return sel;
              })();
          var status = a.lockedUntil
            ? el(
                'span',
                null,
                chip('Locked', 'warn'),
                ' ',
                el('button', {
                  type: 'button',
                  class: 'linkbtn',
                  text: 'Unlock',
                  onclick: function () {
                    api('/api/admin/admins/' + a.id, { method: 'PATCH', body: { unlock: true } }).then(loadAdmins, reportError);
                  },
                }),
              )
            : chip('OK', 'on');
          body.appendChild(
            el(
              'tr',
              null,
              td('Name', a.name + (self ? ' (you)' : ''), 'cell-strong'),
              td('Email', a.email, 'cell-wrap'),
              td('Role', role),
              td('Status', status),
              td('Last sign-in', a.lastLoginAt ? fmtDate(a.lastLoginAt) : 'Never', 'cell-small'),
              td(
                '',
                self
                  ? null
                  : el('button', {
                      type: 'button',
                      class: 'linkbtn linkbtn--danger',
                      text: 'Remove',
                      onclick: function () {
                        if (!window.confirm('Remove ' + a.email + '? They will lose access immediately.')) return;
                        api('/api/admin/admins/' + a.id, { method: 'DELETE' }).then(loadAdmins, reportError);
                      },
                    }),
              ),
            ),
          );
        });

        var add = el('form', { class: 'editor', novalidate: true });
        append(add, [
          el('h3', { class: 'fieldset-title', text: 'Add an admin' }),
          el('p', { class: 'muted small', text: 'Staff can manage orders and read subscribers and messages. Owners can also change products, prices, coupons, settings and admins.' }),
          el(
            'div',
            { class: 'grid-2' },
            inputField('Name', 'name', '', { maxlength: 60 }),
            inputField('Email', 'email', '', { type: 'email' }),
            inputField('Role', 'role', 'staff', { type: 'select', options: [['staff', 'Staff'], ['owner', 'Owner']] }),
            inputField('Temporary password', 'password', '', { type: 'password', autocomplete: 'new-password', hint: 'Share it with them privately. They can change it under Account.' }),
          ),
          rulesList(),
          el('div', { class: 'actions' }, el('button', { class: 'btn', type: 'submit', text: 'Add admin' })),
          formMsg(),
        ]);
        add.addEventListener('submit', function (e) {
          e.preventDefault();
          clearErrors(add);
          var f = add.elements;
          busy(add, true);
          api('/api/admin/admins', { method: 'POST', body: { name: f.name.value.trim(), email: f.email.value.trim(), role: f.role.value, password: f.password.value } })
            .then(function (a) {
              toast('Added ' + a.email);
              loadAdmins();
            })
            .catch(function (err) {
              busy(add, false);
              showErrors(add, err);
            });
        });

        append(panel, [
          el('div', { class: 'toolbar' }, el('h2', { text: 'Admins' })),
          el('div', { class: 'stack' }, el('div', { class: 'table-wrap' }, el('table', { class: 'table' }, el('thead', null, el('tr', null, ['Name', 'Email', 'Role', 'Status', 'Last sign-in', ''].map(function (h) { return el('th', { text: h }); }))), body)), add),
        ]);
      })
      .catch(reportError);
  }

  /* ---------------- audit log (owner) ---------------- */

  function detailText(d) {
    if (!d || typeof d !== 'object') return '';
    return Object.keys(d)
      .map(function (k) {
        var v = d[k];
        if (Array.isArray(v) && v.length === 2 && typeof v[0] !== 'object') v = String(v[0]) + ' → ' + String(v[1]);
        else if (v && typeof v === 'object') v = JSON.stringify(v);
        return k + ': ' + v;
      })
      .join('; ');
  }

  function loadAudit(before) {
    var panel = $('panel-audit');
    return api('/api/admin/audit?limit=100' + (before ? '&before=' + before : ''))
      .then(function (data) {
        var body;
        if (!before) {
          clear(panel);
          body = el('tbody', { id: 'audit-body' });
          append(panel, [
            el('div', { class: 'toolbar' }, el('h2', { text: 'Audit log' }), el('span', { class: 'muted small', text: 'Every sign-in and change made in the admin.' })),
            el('div', { class: 'table-wrap' }, el('table', { class: 'table' }, el('thead', null, el('tr', null, ['Time', 'Admin', 'Action', 'Target', 'IP', 'Details'].map(function (h) { return el('th', { text: h }); }))), body)),
            el('div', { class: 'actions', id: 'audit-more' }),
          ]);
        } else body = $('audit-body');
        data.entries.forEach(function (e) {
          body.appendChild(
            el('tr', null, td('Time', fmtDate(e.at), 'cell-small'), td('Admin', e.admin || '—', 'cell-wrap'), td('Action', e.action, 'cell-id'), td('Target', e.target || '', 'cell-wrap'), td('IP', e.ip || '', 'cell-small'), td('Details', detailText(e.detail), 'cell-small cell-wrap')),
          );
        });
        var more = $('audit-more');
        clear(more);
        if (data.nextBefore) {
          more.appendChild(el('button', { type: 'button', class: 'btn btn--small btn--ghost', text: 'Load older entries', onclick: function () { loadAudit(data.nextBefore); } }));
        }
      })
      .catch(reportError);
  }

  /* ---------------- tabs ---------------- */

  var LOADERS = {
    orders: loadOrders,
    products: loadProducts,
    coupons: loadCoupons,
    settings: loadSettings,
    subscribers: loadSubscribers,
    messages: loadMessages,
    account: loadAccount,
    admins: loadAdmins,
    audit: function () {
      return loadAudit(null);
    },
  };

  function switchTab(tab) {
    state.tab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var active = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    Object.keys(LOADERS).forEach(function (t) {
      $('panel-' + t).hidden = t !== tab;
    });
    return LOADERS[tab]();
  }

  /* ---------------- wiring ---------------- */

  function formBody(form) {
    var out = {};
    Array.prototype.forEach.call(form.elements, function (i) {
      if (i.name) out[i.name] = i.value;
    });
    return out;
  }

  function init() {
    var statusFilter = $('status-filter');
    STATUSES.forEach(function (s) {
      statusFilter.appendChild(el('option', { value: s, text: STATUS_LABEL[s] }));
    });

    $('setup-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target;
      clearErrors(form);
      var body = formBody(form);
      if (body.password !== body.confirmPassword) {
        form.querySelector('[data-err="confirmPassword"]').textContent = 'The passwords don’t match';
        return setMsg(form, 'Please fix the highlighted fields.', false);
      }
      busy(form, true);
      api('/api/admin/setup', { method: 'POST', body: body, allow401: true })
        .then(function (me) {
          form.reset();
          toast('Welcome, ' + me.name + '. Your owner account is ready.');
          enterApp(me);
        })
        .catch(function (err) {
          showErrors(form, err);
          if (err.status === 409) setTimeout(function () { showLogin('An admin account already exists. Please sign in.'); }, 1500);
        })
        .then(function () {
          busy(form, false);
        });
    });

    $('login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target;
      clearErrors(form);
      busy(form, true);
      api('/api/admin/login', { method: 'POST', body: { email: form.elements.email.value.trim(), password: form.elements.password.value }, allow401: true })
        .then(function (me) {
          form.elements.password.value = '';
          $('login-notice').hidden = true;
          enterApp(me);
        })
        .catch(function (err) {
          form.elements.password.value = '';
          setMsg(form, err.message || 'Sign-in failed.', false);
        })
        .then(function () {
          busy(form, false);
        });
    });

    $('logout-btn').addEventListener('click', function () {
      api('/api/admin/logout', { method: 'POST', body: {} })
        .catch(function () {})
        .then(function () {
          signedOut('You have signed out.');
        });
    });
    $('refresh-btn').addEventListener('click', function () {
      refreshStats();
      LOADERS[state.tab]();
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
    boot();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
