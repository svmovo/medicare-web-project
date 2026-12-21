// MediCare UI Interactivity (Custom RTL Dropdowns, Notifications Pop-up, User Menu, 8s Toast, Number Limits, Scroll Reveal)
(function () {
  function closeAllCustomSelects(exceptWrap) {
    document.querySelectorAll('.mc-select-wrap.mc-select-open').forEach(function (w) {
      if (exceptWrap && w === exceptWrap) return;
      w.classList.remove('mc-select-open');
      const menu = w.querySelector('.mc-select-menu');
      const trigger = w.querySelector('.mc-select-trigger');
      if (menu) {
        menu.classList.add('hidden');
        menu.classList.remove('mc-popover-open', 'mc-select-menu-up');
      }
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    });
  }

  function closeHeaderPopovers() {
    const notifPop = document.getElementById('mc-notif-popover');
    const portalMenu = document.getElementById('mc-portal-menu');
    const portalChevron = document.getElementById('mc-portal-chevron');
    if (notifPop) { notifPop.classList.add('hidden'); notifPop.classList.remove('mc-popover-open'); }
    if (portalMenu) { portalMenu.classList.add('hidden'); portalMenu.classList.remove('mc-popover-open'); }
    if (portalChevron) portalChevron.classList.remove('rotate-180', 'mc-chevron-up');
  }

  // Upgrade every native <select> into a unified modern RTL dropdown with upward-rotating arrow
  function initCustomDropdowns() {
    const chevronSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4"><path d="m6 9 6 6 6-6"/></svg>';
    const checkSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5"><path d="M20 6 9 17l-5-5"/></svg>';

    const nativeValDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

    document.querySelectorAll('select:not([data-mc-native])').forEach(function (sel) {
      if (sel.dataset.mcEnhanced === '1') return;
      sel.dataset.mcEnhanced = '1';

      const isFullWidth = sel.classList.contains('w-full');
      const isLargePad = sel.classList.contains('p-3');

      const wrap = document.createElement('div');
      wrap.className = 'mc-select-wrap ' + (isFullWidth ? 'w-full' : 'inline-block min-w-[200px]');
      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);
      sel.classList.add('mc-select-native');
      sel.setAttribute('tabindex', '-1');
      sel.setAttribute('aria-hidden', 'true');

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'mc-select-trigger' + (isLargePad ? ' py-3 px-3.5' : '');
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');

      const labelSpan = document.createElement('span');
      labelSpan.className = 'mc-select-label';

      const arrowSpan = document.createElement('span');
      arrowSpan.className = 'mc-select-arrow';
      arrowSpan.innerHTML = chevronSvg;

      trigger.appendChild(labelSpan);
      trigger.appendChild(arrowSpan);
      wrap.appendChild(trigger);

      const menu = document.createElement('div');
      menu.className = 'mc-select-menu hidden';
      menu.setAttribute('role', 'listbox');
      wrap.appendChild(menu);

      function renderOptions() {
        menu.innerHTML = '';
        const selectedIdx = sel.selectedIndex >= 0 ? sel.selectedIndex : 0;
        const selectedOpt = sel.options[selectedIdx];
        labelSpan.textContent = selectedOpt ? selectedOpt.textContent.trim() : 'اختر...';

        Array.from(sel.options).forEach(function (opt, idx) {
          const item = document.createElement('button');
          item.type = 'button';
          item.setAttribute('role', 'option');
          const isSel = idx === selectedIdx;
          item.className = 'mc-select-option' + (isSel ? ' is-selected' : '');
          item.setAttribute('aria-selected', isSel ? 'true' : 'false');
          item.innerHTML =
            '<span class="truncate">' +
            opt.textContent.trim().replace(/</g, '&lt;').replace(/>/g, '&gt;') +
            '</span><span class="mc-select-check">' +
            checkSvg +
            '</span>';

          item.addEventListener('click', function (e) {
            e.stopPropagation();
            const changed = sel.selectedIndex !== idx;
            sel.selectedIndex = idx;
            renderOptions();
            closeAllCustomSelects();
            if (changed) {
              sel.dispatchEvent(new Event('change', { bubbles: true }));
            }
          });

          menu.appendChild(item);
        });
      }

      // Sync UI automatically if any JS sets select.value = '...' programmatically
      if (nativeValDesc && nativeValDesc.set && nativeValDesc.get) {
        Object.defineProperty(sel, 'value', {
          configurable: true,
          get: function () {
            return nativeValDesc.get.call(sel);
          },
          set: function (v) {
            nativeValDesc.set.call(sel, v);
            renderOptions();
          }
        });
      }

      sel.addEventListener('change', renderOptions);

      trigger.addEventListener('click', function (e) {
        e.stopPropagation();
        const willOpen = !wrap.classList.contains('mc-select-open');
        closeHeaderPopovers();
        closeAllCustomSelects(wrap);

        if (willOpen) {
          renderOptions();
          const rect = trigger.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          if (spaceBelow < 220 && rect.top > spaceBelow) {
            menu.classList.add('mc-select-menu-up');
          } else {
            menu.classList.remove('mc-select-menu-up');
          }
          wrap.classList.add('mc-select-open');
          menu.classList.remove('hidden');
          menu.classList.add('mc-popover-open');
          trigger.setAttribute('aria-expanded', 'true');
        } else {
          closeAllCustomSelects();
        }
      });

      renderOptions();
    });

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.mc-select-wrap')) {
        closeAllCustomSelects();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeAllCustomSelects();
        closeHeaderPopovers();
      }
    });
  }

  // Upgrade every <input type="date"> into a unified Arabic Calendar Dropdown with upward-rotating arrow
  function initCustomDatePickers() {
    const monthsAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const daysShortAr = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
    const daysFullAr = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const chevronSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4"><path d="m6 9 6 6 6-6"/></svg>';
    const calSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5 text-teal-600 shrink-0"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>';

    function pad2(n) { return n < 10 ? '0' + n : String(n); }
    function parseIso(str) {
      if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
      const parts = str.split('-').map(Number);
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    function toIso(d) {
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }

    document.querySelectorAll('input[type="date"]:not([data-mc-native])').forEach(function (inp) {
      if (inp.dataset.mcEnhanced === '1') return;
      inp.dataset.mcEnhanced = '1';

      const isLargePad = inp.classList.contains('p-3');
      const wrap = document.createElement('div');
      wrap.className = 'mc-select-wrap w-full';
      inp.parentNode.insertBefore(wrap, inp);
      wrap.appendChild(inp);
      inp.classList.add('mc-select-native');
      inp.setAttribute('tabindex', '-1');
      inp.setAttribute('aria-hidden', 'true');

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'mc-select-trigger' + (isLargePad ? ' py-3 px-3.5' : '');
      trigger.setAttribute('aria-expanded', 'false');

      const leftGroup = document.createElement('span');
      leftGroup.className = 'flex items-center gap-2 min-w-0';
      const labelSpan = document.createElement('span');
      labelSpan.className = 'mc-select-label';
      leftGroup.innerHTML = calSvg;
      leftGroup.appendChild(labelSpan);

      const arrowSpan = document.createElement('span');
      arrowSpan.className = 'mc-select-arrow';
      arrowSpan.innerHTML = chevronSvg;

      trigger.appendChild(leftGroup);
      trigger.appendChild(arrowSpan);
      wrap.appendChild(trigger);

      const menu = document.createElement('div');
      menu.className = 'mc-select-menu mc-date-menu hidden';
      wrap.appendChild(menu);

      const minDate = parseIso(inp.getAttribute('min'));
      const maxDate = parseIso(inp.getAttribute('max'));
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let viewDate = parseIso(inp.value) || (maxDate && maxDate < today ? new Date(maxDate) : new Date(today));
      viewDate.setDate(1);

      function updateLabel() {
        const cur = parseIso(inp.value);
        if (cur) {
          labelSpan.textContent = daysFullAr[cur.getDay()] + ' ' + toIso(cur);
        } else {
          labelSpan.textContent = 'اختر التاريخ...';
        }
      }

      function renderCalendar() {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        const selected = parseIso(inp.value);

        const minY = minDate ? minDate.getFullYear() : 1930;
        const maxY = maxDate ? maxDate.getFullYear() : today.getFullYear() + 5;

        let yearOpts = '';
        for (let y = maxY; y >= minY; y--) {
          yearOpts += '<option value="' + y + '"' + (y === year ? ' selected' : '') + '>' + y + '</option>';
        }

        menu.innerHTML =
          '<div class="mc-date-header">' +
            '<button type="button" class="mc-date-nav-btn" data-dir="-1" title="الشهر السابق">&#8250;</button>' +
            '<div class="flex items-center gap-1.5">' +
              '<span class="text-xs font-extrabold text-slate-900">' + monthsAr[month] + '</span>' +
              '<select data-mc-native="1" class="mc-date-year-select">' + yearOpts + '</select>' +
            '</div>' +
            '<button type="button" class="mc-date-nav-btn" data-dir="1" title="الشهر التالي">&#8249;</button>' +
          '</div>' +
          '<div class="mc-date-weekdays">' + daysShortAr.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
          '<div class="mc-date-grid"></div>';

        const grid = menu.querySelector('.mc-date-grid');
        const firstDayOfWeek = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        for (let i = 0; i < firstDayOfWeek; i++) {
          grid.appendChild(document.createElement('span'));
        }

        for (let day = 1; day <= daysInMonth; day++) {
          const d = new Date(year, month, day);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = day;
          btn.className = 'mc-date-day';

          const isDisabled = (minDate && d < minDate) || (maxDate && d > maxDate);
          if (isDisabled) btn.disabled = true;
          if (toIso(d) === toIso(today)) btn.classList.add('is-today');
          if (selected && toIso(d) === toIso(selected)) btn.classList.add('is-selected');

          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            inp.value = toIso(d);
            updateLabel();
            closeAllCustomSelects();
            inp.dispatchEvent(new Event('change', { bubbles: true }));
          });
          grid.appendChild(btn);
        }

        menu.querySelectorAll('.mc-date-nav-btn').forEach(function (navBtn) {
          navBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            const dir = Number(navBtn.getAttribute('data-dir'));
            viewDate = new Date(year, month + dir, 1);
            renderCalendar();
          });
        });

        const yearSel = menu.querySelector('.mc-date-year-select');
        yearSel.addEventListener('click', function (e) { e.stopPropagation(); });
        yearSel.addEventListener('change', function (e) {
          e.stopPropagation();
          viewDate = new Date(Number(yearSel.value), month, 1);
          renderCalendar();
        });
      }

      trigger.addEventListener('click', function (e) {
        e.stopPropagation();
        const willOpen = !wrap.classList.contains('mc-select-open');
        closeHeaderPopovers();
        closeAllCustomSelects(wrap);

        if (willOpen) {
          const cur = parseIso(inp.value);
          if (cur) viewDate = new Date(cur.getFullYear(), cur.getMonth(), 1);
          renderCalendar();
          const rect = trigger.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          if (spaceBelow < 290 && rect.top > spaceBelow) {
            menu.classList.add('mc-select-menu-up');
          } else {
            menu.classList.remove('mc-select-menu-up');
          }
          wrap.classList.add('mc-select-open');
          menu.classList.remove('hidden');
          menu.classList.add('mc-popover-open');
          trigger.setAttribute('aria-expanded', 'true');
        } else {
          closeAllCustomSelects();
        }
      });

      updateLabel();
    });
  }

  function initPopovers() {
    const notifBtn = document.getElementById('mc-notif-btn');
    const notifPop = document.getElementById('mc-notif-popover');
    const portalBtn = document.getElementById('mc-portal-btn');
    const portalMenu = document.getElementById('mc-portal-menu');
    const portalChevron = document.getElementById('mc-portal-chevron');
    const markAllBtn = document.getElementById('mc-mark-all-read');
    const badgeEl = document.getElementById('mc-notif-badge');

    if (notifBtn && notifPop) {
      notifBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const isHidden = notifPop.classList.contains('hidden');
        closeAllCustomSelects();
        closeHeaderPopovers();
        if (isHidden) {
          notifPop.classList.remove('hidden');
          notifPop.classList.add('mc-popover-open');
        }
      });
    }

    if (portalBtn && portalMenu) {
      portalBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const isHidden = portalMenu.classList.contains('hidden');
        closeAllCustomSelects();
        closeHeaderPopovers();
        if (isHidden) {
          portalMenu.classList.remove('hidden');
          portalMenu.classList.add('mc-popover-open');
          if (portalChevron) portalChevron.classList.add('rotate-180', 'mc-chevron-up');
        }
      });
    }

    if (markAllBtn) {
      markAllBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        document.querySelectorAll('.mc-notif-item').forEach(function (item) {
          item.classList.remove('bg-teal-50/60', 'border-teal-200', 'text-slate-900');
          item.classList.add('bg-slate-50/70', 'border-slate-100', 'text-slate-600');
          const dot = item.querySelector('.mc-unread-dot');
          if (dot) dot.remove();
        });
        if (badgeEl) badgeEl.classList.add('hidden');
      });
    }

    document.querySelectorAll('.mc-notif-item').forEach(function (item) {
      item.addEventListener('click', function () {
        item.classList.remove('bg-teal-50/60', 'border-teal-200', 'text-slate-900');
        item.classList.add('bg-slate-50/70', 'border-slate-100', 'text-slate-600');
        const dot = item.querySelector('.mc-unread-dot');
        if (dot) dot.remove();
        const remaining = document.querySelectorAll('.mc-unread-dot').length;
        if (badgeEl) {
          if (remaining > 0) badgeEl.textContent = remaining;
          else badgeEl.classList.add('hidden');
        }
      });
    });

    document.addEventListener('click', function (e) {
      const notifWrap = document.getElementById('mc-notif-wrapper');
      const portalWrap = document.getElementById('mc-portal-wrapper');
      if (!(notifWrap && notifWrap.contains(e.target)) && !(portalWrap && portalWrap.contains(e.target))) {
        closeHeaderPopovers();
      }
    });
  }

  // 8-Second Floating Toast Auto-Dismiss
  function initToasts() {
    document.querySelectorAll('.mc-toast').forEach(function (toast) {
      const timer = setTimeout(function () {
        toast.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(28px)';
        setTimeout(function () { toast.remove(); }, 360);
      }, 8000);

      const closeBtn = toast.querySelector('.mc-toast-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', function () {
          clearTimeout(timer);
          toast.remove();
        });
      }
    });
  }

  // Enforce Numeric Limitations on All Number Inputs
  function initNumericLimits() {
    document.querySelectorAll('input[type="number"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        const val = parseFloat(inp.value);
        if (isNaN(val)) return;
        const max = inp.getAttribute('max') !== null ? parseFloat(inp.getAttribute('max')) : null;
        const min = inp.getAttribute('min') !== null ? parseFloat(inp.getAttribute('min')) : null;
        if (max !== null && val > max) inp.value = max;
        if (min !== null && val < min) inp.value = min;
      });
    });
  }

  function initScrollReveal() {
    const els = document.querySelectorAll('.mc-reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('mc-reveal-visible'); });
      return;
    }
    const obs = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('mc-reveal-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach(function (el) { obs.observe(el); });
  }

  function initScrollHeader() {
    const header = document.getElementById('mc-header');
    if (!header) return;
    function sync() {
      if ((window.scrollY || 0) > 24) header.classList.add('mc-header-scrolled');
      else header.classList.remove('mc-header-scrolled');
    }
    window.addEventListener('scroll', sync, { passive: true });
    sync();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initScrollHeader();
    initCustomDropdowns();
    initCustomDatePickers();
    initPopovers();
    initToasts();
    initNumericLimits();
    initScrollReveal();
  });
})();
