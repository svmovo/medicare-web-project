/* MediCare — أدوات مشتركة + الهيدر والفوتر ومساعد الأعراض
   الهيدر والفوتر والمساعد بيتحطوا تلقائياً، وكل حاجة بتترسم بـ JS. */

window.MC = window.MC || {};

(function () {
  /* ============ أدوات عامة ============ */
  var ar = {
    day: function (isoDate) {
      var name = MC.db.dayName(isoDate);
      return MC.helpers.DAYS_AR[name] || name;
    },
    dayName: function (name) { return MC.helpers.DAYS_AR[name] || name; },
    appt: function (status) {
      return ({
        Scheduled: 'مؤكد', Pending: 'قيد الانتظار', CheckedIn: 'حضر بالطابور',
        Completed: 'مكتمل', Cancelled: 'ملغي'
      })[status] || status || '';
    },
    queue: function (status) {
      return ({
        Waiting: 'في الانتظار', Called: 'تم النداء', Serving: 'داخل الكشف',
        Completed: 'مكتمل', Skipped: 'تم التخطي', Cancelled: 'ملغي'
      })[status] || status || '';
    },
    role: function (role) {
      return ({
        Patient: 'مريض', Doctor: 'طبيب', Receptionist: 'موظف استقبال',
        Admin: 'مدير النظام', Guest: 'زائر'
      })[role] || role || '';
    },
    gender: function (g) { return ({ Male: 'ذكر', Female: 'أنثى' })[g] || g || '-'; }
  };

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function time12(value) {
    if (!value) return '';
    var parts = String(value).split(':');
    var h = Number(parts[0]);
    var m = parts[1] || '00';
    var suffix = h < 12 ? 'ص' : 'م';
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return String(h12).padStart(2, '0') + ':' + m + ' ' + suffix;
  }

  function money(value) { return Number(value || 0) + ' ج.م'; }

  function initials(name) {
    var clean = String(name || '').replace('د.', '').replace('د/', '').replace('Dr.', '').trim();
    var parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return parts[0].charAt(0) + parts[1].charAt(0);
    return clean.substring(0, 2) || 'MC';
  }

  function param(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function go(url) { window.location.href = url; }

  /* ============ توست (Toast) زي الـ TempData ============ */
  function toast(message, type) {
    var container = document.getElementById('mc-toast-container');
    if (!container) return;
    var isError = type === 'error';
    var wrap = document.createElement('div');
    wrap.className = 'mc-toast pointer-events-auto bg-white rounded-2xl shadow-2xl border overflow-hidden ' + (isError ? 'border-rose-200' : 'border-[#b9dfda]');
    wrap.innerHTML =
      '<div class="p-4 flex items-start justify-between gap-3">' +
        '<div class="flex items-start gap-3">' +
          '<div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ' + (isError ? 'bg-rose-50 text-rose-600' : 'bg-[#0d3236] text-[#c8f169]') + '">' +
            '<i data-lucide="' + (isError ? 'alert-circle' : 'check-circle-2') + '" class="w-4 h-4"></i>' +
          '</div>' +
          '<div class="text-xs">' +
            '<div class="font-extrabold ' + (isError ? 'text-rose-900' : 'text-[#0a2a2e]') + '">' + (isError ? 'تنبيه' : 'تم بنجاح') + '</div>' +
            '<p class="font-semibold mt-0.5 leading-relaxed ' + (isError ? 'text-slate-700' : 'text-[#3c575b]') + '">' + esc(message) + '</p>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="mc-toast-close text-slate-400 hover:text-[#0a2a2e] text-xs font-bold p-1">✕</button>' +
      '</div>' +
      '<div class="h-1 w-full ' + (isError ? 'bg-rose-100' : 'bg-[#e5f2f0]') + '"><div class="mc-toast-bar h-full ' + (isError ? 'bg-rose-500' : 'bg-[#145d5e]') + '"></div></div>';
    container.appendChild(wrap);
    if (window.hydrateLucideIcons) window.hydrateLucideIcons(wrap);
    var close = wrap.querySelector('.mc-toast-close');
    if (close) close.addEventListener('click', function () { wrap.remove(); });
    setTimeout(function () { if (wrap.parentNode) wrap.remove(); }, 8000);
  }

  /* ============ حماية الصفحات حسب الصلاحية ============ */
  function guard(roles) {
    var user = MC.session.user();
    if (!user) {
      var next = window.location.pathname.split('/').pop() + window.location.search;
      go('login.html?next=' + encodeURIComponent(next));
      return null;
    }
    if (roles && roles.length && roles.indexOf(user.role) === -1) {
      go('access-denied.html');
      return null;
    }
    return user;
  }

  /* ============ رسم أيقونات و QR بعد أي تحديث للصفحة ============ */
  function hydrate(root) {
    if (window.hydrateLucideIcons) window.hydrateLucideIcons(root || document);
    if (window.mcHydrateQr) window.mcHydrateQr(root || document);
  }

  /* ============ الهيدر (Layout) ============ */
  var NAV = {
    Patient: [
      { href: 'index.html', label: 'الرئيسية', icon: 'building-2' },
      { href: 'doctors.html', label: 'الأطباء', icon: 'stethoscope' },
      { href: 'queue.html', label: 'الطابور الذكي', icon: 'qr-code' },
      { href: 'appointments.html', label: 'مواعيدي', icon: 'calendar' },
      { href: 'treatment-plans.html', label: 'خطتي العلاجية', icon: 'clipboard-list' }
    ],
    Doctor: [
      { href: 'index.html', label: 'الرئيسية', icon: 'building-2' },
      { href: 'workspace.html', label: 'عيادة الطبيب', icon: 'stethoscope' },
      { href: 'appointments.html', label: 'مواعيد مرضاي', icon: 'calendar' },
      { href: 'working-hours.html', label: 'جدول العمل', icon: 'clock' },
      { href: 'queue-desk.html', label: 'الطابور', icon: 'ticket' }
    ],
    Receptionist: [
      { href: 'index.html', label: 'الرئيسية', icon: 'building-2' },
      { href: 'queue-desk.html', label: 'مكتب الطابور والـ QR', icon: 'qr-code' },
      { href: 'appointments.html', label: 'تنظيم المواعيد', icon: 'calendar-check' },
      { href: 'tv.html', label: 'شاشة الانتظار', icon: 'tv' }
    ],
    Admin: [
      { href: 'index.html', label: 'الرئيسية', icon: 'building-2' },
      { href: 'admin.html', label: 'لوحة الإدارة', icon: 'shield-check' },
      { href: 'queue-desk.html', label: 'مكتب الطابور', icon: 'ticket' },
      { href: 'working-hours.html', label: 'مواعيد الأطباء', icon: 'clock' },
      { href: 'patients.html', label: 'المرضى', icon: 'users' }
    ]
  };

  var MENU_EXTRA = {
    Patient: [
      { href: 'records.html', label: 'السجلات الطبية', icon: 'file-text' },
      { href: 'prescriptions.html', label: 'الروشتات الرقمية', icon: 'pill' },
      { href: 'treatment-plans.html', label: 'الخطط العلاجية', icon: 'clipboard-list' }
    ],
    Doctor: [
      { href: 'workspace.html', label: 'عيادة الطبيب والتوثيق', icon: 'stethoscope' },
      { href: 'working-hours.html', label: 'إدارة ساعات العمل', icon: 'clock' }
    ],
    Receptionist: [
      { href: 'queue-desk.html', label: 'مكتب الطابور والـ QR', icon: 'qr-code' },
      { href: 'appointments.html', label: 'تنظيم المواعيد', icon: 'calendar-check' }
    ],
    Admin: [
      { href: 'admin.html', label: 'لوحة الإدارة والمحتوى', icon: 'shield-check' }
    ]
  };

  function brandPill() {
    return (
      '<a href="index.html" class="mc-glass-pill rounded-full px-4 py-2 inline-flex items-center gap-2.5 shrink-0 group hover:bg-white/15 transition-colors whitespace-nowrap">' +
        '<svg viewBox="0 0 36 36" fill="none" class="w-6 h-6 shrink-0">' +
          '<rect x="14" y="4" width="8" height="28" rx="4" fill="#c8f169" fill-opacity="0.28" />' +
          '<rect x="4" y="14" width="28" height="8" rx="4" fill="#c8f169" fill-opacity="0.28" />' +
          '<path d="M6 18H12.5L15 11.5L19.5 24.5L22.5 15.5L24.5 18H30" stroke="#c8f169" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />' +
        '</svg>' +
        '<span class="text-base font-extrabold tracking-tight text-white" dir="ltr">Medi<span class="text-[#c8f169]">Care</span></span>' +
        '<span class="hidden sm:inline text-white/30 text-xs">|</span>' +
        '<span class="hidden sm:inline text-[11px] font-semibold text-white/80">رعاية طبية ذكية</span>' +
      '</a>'
    );
  }

  function header(active) {
    var user = MC.session.user();
    var role = user.role;
    var links = NAV[role] || [];
    var navHtml = links.map(function (l) {
      var isActive = l.href === active;
      var cls = isActive
        ? 'px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 bg-white/15 text-white shadow-inner'
        : 'px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-white/75 hover:text-white hover:bg-white/10';
      return '<a href="' + l.href + '" class="' + cls + '">' + l.label + '</a>';
    }).join('');

    var search = role === 'Patient'
      ? '<form action="doctors.html" method="get" class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 w-36 xl:w-44">' +
          '<i data-lucide="search" class="w-3.5 h-3.5 text-white/70 shrink-0"></i>' +
          '<input type="text" name="search" placeholder="ابحث عن طبيب..." class="bg-transparent border-0 outline-none text-white placeholder:text-white/55 text-xs w-full font-medium" />' +
        '</form>'
      : '';

    var notifications = MC.db.notificationsFor(role);
    var notifItems = notifications.length
      ? notifications.map(function (n) {
          return '<div class="mc-notif-item p-3 rounded-xl border bg-[#f0f9f8] border-[#cde5e2] text-[#0c292d] cursor-pointer flex items-start justify-between gap-2.5">' +
              '<div class="flex items-start gap-2.5">' +
                '<i data-lucide="bell-ring" class="w-4 h-4 text-[#145d5e] shrink-0 mt-0.5"></i>' +
                '<div class="space-y-0.5">' +
                  '<div class="font-extrabold text-[#0a2a2e]">' + esc(n.title) + '</div>' +
                  '<p class="font-medium text-[#4a6569] leading-snug">' + esc(n.message) + '</p>' +
                  '<span class="text-[10px] text-slate-400 block pt-0.5">' + esc(n.createdAt) + '</span>' +
                '</div>' +
              '</div>' +
              '<span class="mc-unread-dot w-2 h-2 rounded-full bg-[#145d5e] shrink-0 mt-1.5"></span>' +
            '</div>';
        }).join('')
      : '<div class="p-4 text-center text-slate-400 font-semibold">لا توجد إشعارات جديدة حالياً.</div>';

    var mobileNav = links.map(function (l) {
      return '<a href="' + l.href + '" class="flex items-center gap-2.5 px-3 py-2 rounded-xl font-bold text-[#0c292d] hover:bg-[#f0f9f8]">' +
          '<i data-lucide="' + l.icon + '" class="w-4 h-4 text-[#145d5e]"></i><span>' + l.label + '</span></a>';
    }).join('');

    var extraMenu = (MENU_EXTRA[role] || []).map(function (l) {
      return '<a href="' + l.href + '" class="flex items-center gap-2.5 px-3 py-2 rounded-xl font-bold text-[#145d5e] hover:bg-[#f0f9f8]">' +
          '<i data-lucide="' + l.icon + '" class="w-4 h-4"></i><span>' + l.label + '</span></a>';
    }).join('');

    var cta = role === 'Patient'
      ? '<a href="doctors.html" class="h-10 px-4 sm:px-5 rounded-full text-xs font-extrabold text-[#0a2a2e] bg-[#c8f169] hover:bg-[#d5f682] shadow-md flex items-center gap-1.5 transition-all duration-200 active:scale-95 shrink-0">' +
          '<i data-lucide="calendar-plus" class="w-3.5 h-3.5"></i><span>حجز موعد</span></a>'
      : '';

    return (
      '<header id="mc-header" class="fixed top-0 inset-x-0 z-30 bg-transparent border-b border-transparent transition-all duration-300 print:hidden">' +
        '<div class="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex lg:grid lg:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3">' +
          '<div class="justify-self-start">' + brandPill() + '</div>' +
          '<div class="hidden lg:flex items-center justify-center gap-2 mc-glass-pill rounded-full px-2 py-1.5 w-fit justify-self-center">' +
            '<nav class="flex items-center gap-1">' + navHtml + '</nav>' + search +
          '</div>' +
          '<div class="flex items-center gap-2 justify-self-end">' +
            '<div class="relative" id="mc-notif-wrapper">' +
              '<button type="button" id="mc-notif-btn" title="الإشعارات" class="relative w-10 h-10 rounded-full mc-glass-pill hover:bg-white/15 text-white flex items-center justify-center transition-colors">' +
                '<i data-lucide="bell" class="w-4 h-4"></i>' +
                (notifications.length ? '<span id="mc-notif-badge" class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#c8f169] text-[#09262a] text-[10px] font-extrabold flex items-center justify-center shadow-sm">' + notifications.length + '</span>' : '') +
              '</button>' +
              '<div id="mc-notif-popover" class="mc-popover hidden absolute left-0 mt-2.5 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-[#d5e5e3] p-3 z-50 space-y-2.5 text-xs text-[#0c292d]">' +
                '<div class="flex items-center justify-between pb-2 border-b border-slate-100 px-1">' +
                  '<div class="flex items-center gap-1.5">' +
                    '<i data-lucide="bell" class="w-4 h-4 text-[#145d5e]"></i>' +
                    '<span class="font-extrabold text-[#0a2a2e] text-sm">الإشعارات والتنبيهات</span>' +
                  '</div>' +
                  '<button type="button" id="mc-mark-all-read" class="text-[11px] font-bold flex items-center gap-1 text-[#145d5e] hover:underline">' +
                    '<i data-lucide="check-check" class="w-3.5 h-3.5"></i><span>تحديد الكل كمقروء</span>' +
                  '</button>' +
                '</div>' +
                '<div id="mc-notif-list" class="max-h-72 overflow-y-auto space-y-2">' + notifItems + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="relative" id="mc-portal-wrapper">' +
              '<button type="button" id="mc-portal-btn" class="h-10 px-3.5 rounded-full mc-glass-pill hover:bg-white/15 text-white text-xs font-bold flex items-center gap-2 transition-colors">' +
                '<i data-lucide="user" class="w-3.5 h-3.5 text-[#c8f169]"></i>' +
                '<span class="max-w-[96px] truncate hidden sm:inline">' + esc(user.name) + '</span>' +
                '<span id="mc-portal-chevron" class="inline-flex"><i data-lucide="chevron-down" class="w-3.5 h-3.5 text-white/70"></i></span>' +
              '</button>' +
              '<div id="mc-portal-menu" class="mc-popover hidden absolute left-0 mt-2.5 w-64 bg-white rounded-2xl shadow-2xl border border-[#d5e5e3] p-2 z-50 space-y-1 text-xs text-[#0c292d]">' +
                '<div class="px-3 py-2 border-b border-slate-100">' +
                  '<div class="font-extrabold text-[#0a2a2e] truncate">' + esc(user.name) + '</div>' +
                  '<div class="text-[11px] font-bold text-[#145d5e] mt-0.5">الصلاحية: ' + ar.role(role) + '</div>' +
                '</div>' +
                '<div class="lg:hidden border-b border-slate-100 pb-1 space-y-0.5">' + mobileNav + '</div>' +
                '<a href="profile.html" class="flex items-center gap-2.5 px-3 py-2 rounded-xl font-bold text-[#0c292d] hover:bg-[#f0f9f8] transition-colors">' +
                  '<i data-lucide="settings" class="w-4 h-4 text-[#587276]"></i><span>بياناتي وتعديل الملف الشخصي</span></a>' +
                extraMenu +
                '<div class="border-t border-slate-100 pt-1">' +
                  '<button type="button" id="mc-logout" class="w-full text-right flex items-center gap-2.5 px-3 py-2 rounded-xl font-bold text-rose-600 hover:bg-rose-50 transition-colors">' +
                    '<i data-lucide="log-in" class="w-4 h-4"></i><span>تسجيل الخروج</span></button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            cta +
          '</div>' +
        '</div>' +
      '</header>'
    );
  }

  function footer() {
    var user = MC.session.user();
    var role = user ? user.role : 'Guest';
    var specs = MC.db.specializations().slice(0, 6);
    var quick = (NAV[role] || []).slice(1, 3).map(function (l) {
      return '<li><a href="' + l.href + '" class="hover:text-[#c8f169] transition-colors">' + l.label + '</a></li>';
    }).join('');

    var specLinks = specs.map(function (s) {
      var href = role === 'Patient' ? 'doctors.html?specializationId=' + s.id : (role === 'Admin' ? 'admin.html' : 'appointments.html');
      return '<li><a href="' + href + '" class="inline-flex items-center gap-1.5 text-white/75 hover:text-[#c8f169] transition-colors">' +
        '<i data-lucide="chevron-left" class="w-3 h-3 text-[#c8f169]"></i><span>' + esc(s.name) + '</span></a></li>';
    }).join('');

    return (
      '<footer class="mc-medora-footer text-white/80 mt-16 border-t border-white/15 print:hidden">' +
        '<div class="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 border-b border-white/15 text-xs">' +
          '<div class="space-y-3">' +
            '<div class="flex items-center gap-2.5">' +
              '<svg viewBox="0 0 36 36" fill="none" class="w-6 h-6">' +
                '<rect x="14" y="4" width="8" height="28" rx="4" fill="#c8f169" fill-opacity="0.28" />' +
                '<rect x="4" y="14" width="28" height="8" rx="4" fill="#c8f169" fill-opacity="0.28" />' +
                '<path d="M6 18H12.5L15 11.5L19.5 24.5L22.5 15.5L24.5 18H30" stroke="#c8f169" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />' +
              '</svg>' +
              '<span class="font-extrabold text-white text-lg tracking-tight" dir="ltr">Medi<span class="text-[#c8f169]">Care.</span></span>' +
              '<span class="text-white/30">|</span>' +
              '<span class="text-[11px] font-semibold text-white/75">رعاية طبية ذكية</span>' +
            '</div>' +
            '<p class="text-white/70 leading-relaxed max-w-xs">منظومة طبية متكاملة لإدارة العيادات، حجز المواعيد بدون تضارب، الطابور الذكي بـ QR، والملفات والروشتات الرقمية.</p>' +
          '</div>' +
          '<div class="space-y-2.5">' +
            '<div class="font-extrabold text-white text-sm">روابط سريعة</div>' +
            '<ul class="space-y-2 font-medium">' +
              '<li><a href="index.html" class="hover:text-[#c8f169] transition-colors">الصفحة الرئيسية</a></li>' +
              quick +
              '<li><a href="tv.html" class="hover:text-[#c8f169] transition-colors">شاشة الانتظار العامة</a></li>' +
            '</ul>' +
          '</div>' +
          '<div class="space-y-2.5">' +
            '<div class="font-extrabold text-white text-sm">الأقسام والخدمات</div>' +
            '<ul class="space-y-2 font-medium">' + specLinks + '</ul>' +
          '</div>' +
          '<div class="space-y-2.5">' +
            '<div class="font-extrabold text-white text-sm">حسابك والتواصل</div>' +
            '<ul class="space-y-2 text-white/75 font-medium">' +
              '<li><a href="profile.html" class="hover:text-[#c8f169] transition-colors">تعديل الملف الشخصي</a></li>' +
              '<li class="flex items-center gap-1.5"><i data-lucide="phone-call" class="w-3.5 h-3.5 text-[#c8f169]"></i><span>الخط الساخن: 19990</span></li>' +
              '<li class="flex items-center gap-1.5"><i data-lucide="clock" class="w-3.5 h-3.5 text-[#c8f169]"></i><span>السبت – الخميس (9 ص – 9 م)</span></li>' +
              '<li><button type="button" id="mc-reset-demo" class="text-white/60 hover:text-[#c8f169] transition-colors">إعادة تعيين البيانات التجريبية</button></li>' +
            '</ul>' +
          '</div>' +
        '</div>' +
        '<div class="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-white/60">' +
          '<span>© ' + new Date().getFullYear() + ' MediCare — جميع الحقوق محفوظة</span>' +
          '<span>رعاية طبية ذكية</span>' +
        '</div>' +
      '</footer>'
    );
  }

  function botWidget() {
    return (
      '<div id="mc-bot-widget" data-ask-url="local" class="fixed bottom-4 right-4 z-40 flex flex-col items-start gap-2 print:hidden" dir="rtl">' +
        '<div id="mc-bot-panel" class="hidden w-[340px] sm:w-[385px] bg-white rounded-3xl shadow-2xl border border-[#d5e5e3] overflow-hidden flex flex-col">' +
          '<div class="bg-gradient-to-l from-[#09262a] via-[#103f44] to-[#17575a] text-white px-4 py-3.5 flex items-center justify-between gap-3">' +
            '<div class="flex items-center gap-2.5">' +
              '<div class="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">' +
                '<i data-lucide="activity" class="w-5 h-5 text-[#c8f169]"></i>' +
              '</div>' +
              '<div class="leading-tight">' +
                '<div class="text-xs font-extrabold flex items-center gap-1.5"><span>مساعد MediCare الطبي</span><span class="w-2 h-2 rounded-full bg-[#c8f169] animate-pulse"></span></div>' +
                '<div class="text-[10px] text-white/70 font-medium mt-0.5">تقييم مبدئي للأعراض وترشيح الأطباء</div>' +
              '</div>' +
            '</div>' +
            '<button type="button" id="mc-bot-close" title="إغلاق" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs font-bold transition">✕</button>' +
          '</div>' +
          '<div id="mc-bot-messages" class="h-80 overflow-y-auto p-3.5 space-y-3 bg-[#f4f8f7]">' +
            '<div class="flex justify-end">' +
              '<div class="max-w-[92%] rounded-2xl rounded-tl-sm bg-white border border-[#dceae8] p-3.5 text-xs shadow-sm space-y-2">' +
                '<span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#e6f4f2] text-[#0f4d52] border border-[#cbe3df]">أهلاً بك في MediCare</span>' +
                '<p class="text-[#2c4a4e] font-semibold leading-relaxed">اكتب لي الأعراض التي تشعر بها وسأساعدك بتقييم استرشادي مبدئي وأرشح لك التخصص والطبيب المناسب المتاح في العيادة.</p>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="px-3 py-2 bg-white border-t border-[#e5efed] flex flex-wrap gap-1.5">' +
            '<button type="button" class="mc-bot-chip px-2.5 py-1 rounded-full bg-[#f4f8f7] hover:bg-[#0d3236] hover:text-[#c8f169] border border-[#d5e5e3] text-[10px] font-bold text-[#144d52] transition" data-q="عندي وجع في الصدر وضيق تنفس">وجع صدر ونهجان</button>' +
            '<button type="button" class="mc-bot-chip px-2.5 py-1 rounded-full bg-[#f4f8f7] hover:bg-[#0d3236] hover:text-[#c8f169] border border-[#d5e5e3] text-[10px] font-bold text-[#144d52] transition" data-q="عندي صداع شديد ودوخة">صداع ودوخة</button>' +
            '<button type="button" class="mc-bot-chip px-2.5 py-1 rounded-full bg-[#f4f8f7] hover:bg-[#0d3236] hover:text-[#c8f169] border border-[#d5e5e3] text-[10px] font-bold text-[#144d52] transition" data-q="ابني عنده سخونية وكحة">سخونية طفل</button>' +
            '<button type="button" class="mc-bot-chip px-2.5 py-1 rounded-full bg-[#f4f8f7] hover:bg-[#0d3236] hover:text-[#c8f169] border border-[#d5e5e3] text-[10px] font-bold text-[#144d52] transition" data-q="عندي حكة وطفح جلدي">حساسية جلدية</button>' +
            '<button type="button" class="mc-bot-chip px-2.5 py-1 rounded-full bg-[#f4f8f7] hover:bg-[#0d3236] hover:text-[#c8f169] border border-[#d5e5e3] text-[10px] font-bold text-[#144d52] transition" data-q="عندي وجع في الظهر والمفاصل">ألم ظهر ومفاصل</button>' +
            '<button type="button" class="mc-bot-chip px-2.5 py-1 rounded-full bg-[#f4f8f7] hover:bg-[#0d3236] hover:text-[#c8f169] border border-[#d5e5e3] text-[10px] font-bold text-[#144d52] transition" data-q="مغص وحرقان في المعدة">ألم معدة</button>' +
          '</div>' +
          '<form id="mc-bot-form" class="p-2.5 bg-white border-t border-[#e5efed] flex items-center gap-2">' +
            '<input id="mc-bot-input" type="text" maxlength="300" autocomplete="off" placeholder="اكتب الأعراض التي تشعر بها..." class="flex-1 px-3.5 py-2.5 rounded-full bg-[#f4f8f7] border border-[#d5e5e3] text-xs font-semibold text-[#0c292d] focus:outline-none focus:bg-white focus:border-[#145d5e]" />' +
            '<button id="mc-bot-send" type="submit" title="إرسال" class="w-10 h-10 rounded-full bg-[#0d3236] hover:bg-[#145d5e] text-[#c8f169] flex items-center justify-center shadow-sm transition shrink-0">' +
              '<i data-lucide="send" class="w-4 h-4"></i>' +
            '</button>' +
          '</form>' +
        '</div>' +
        '<div class="flex items-end gap-2">' +
          '<button type="button" id="mc-bot-toggle" title="المساعد الطبي الذكي" class="mc-bot-stage relative flex flex-col items-center justify-center focus:outline-none cursor-pointer bg-transparent border-0 p-0 shrink-0">' +
            '<canvas id="mc-bot-canvas" width="124" height="124" class="w-[114px] h-[114px] sm:w-[122px] sm:h-[122px] block pointer-events-none"></canvas>' +
            '<div id="mc-bot-fallback" class="hidden w-16 h-16 rounded-full bg-[#0a2a2e] text-[#c8f169] flex items-center justify-center shadow-xl border border-white/20">' +
              '<i data-lucide="stethoscope" class="w-7 h-7"></i>' +
            '</div>' +
            '<span class="-mt-2 px-3 py-0.5 rounded-full bg-[#0a2a2e]/95 text-white text-[10px] font-bold shadow-lg border border-white/15 flex items-center gap-1.5">' +
              '<span class="w-1.5 h-1.5 rounded-full bg-[#c8f169]"></span><span>المساعد الطبي</span>' +
            '</span>' +
          '</button>' +
          '<div id="mc-bot-callout" class="mc-bot-callout cursor-pointer bg-[#0a2a2e]/95 text-white border border-white/15 backdrop-blur-md shadow-xl rounded-2xl rounded-br-sm px-3.5 py-2 text-[11px] font-bold flex items-center gap-2 mb-5">' +
            '<span class="w-2 h-2 rounded-full bg-[#c8f169] animate-pulse shrink-0"></span>' +
            '<span>حاسس بتعب؟ اسأل المساعد الطبي</span>' +
            '<button type="button" id="mc-bot-callout-close" class="text-white/50 hover:text-white text-[10px] pr-1">✕</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // بترسم الهيدر والفوتر والمساعد في أي صفحة داخلية (الصفحات اللي محتاجة تسجيل دخول)
  function guestHeader() {
    return (
      '<header id="mc-header" class="fixed top-0 inset-x-0 z-30 bg-transparent border-b border-transparent transition-all duration-300 print:hidden">' +
        '<div class="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">' +
          brandPill() +
          '<div class="flex items-center gap-2.5">' +
            '<a href="index.html" class="mc-glass-pill hover:bg-white/15 px-4 py-2 rounded-full text-xs font-bold text-white transition">الرئيسية</a>' +
            '<a href="doctors.html" class="mc-glass-pill hover:bg-white/15 px-4 py-2 rounded-full text-xs font-bold text-white transition">الأطباء</a>' +
            '<a href="login.html" class="mc-glass-pill hover:bg-white/15 px-4 py-2 rounded-full text-xs font-bold text-white transition">تسجيل الدخول</a>' +
            '<a href="register.html" class="px-5 py-2 rounded-full bg-[#c8f169] hover:bg-[#d5f682] text-[#0a2a2e] text-xs font-extrabold transition shadow-md">إنشاء حساب</a>' +
          '</div>' +
        '</div>' +
      '</header>'
    );
  }

  function shell(options) {
    options = options || {};
    var user = MC.session.user();
    var slots = document.querySelectorAll('[data-shell]');
    slots.forEach(function (slot) {
      var kind = slot.getAttribute('data-shell');
      if (kind === 'header') {
        if (user) slot.innerHTML = header(options.active);
        else if (document.body.getAttribute('data-guestbar') !== 'off') slot.innerHTML = guestHeader();
      }
      if (kind === 'footer' && user) slot.innerHTML = footer();
      if (kind === 'bot' && options.bot !== false) slot.innerHTML = botWidget();
    });

    var logout = document.getElementById('mc-logout');
    if (logout) {
      logout.addEventListener('click', function () {
        MC.session.logout().then(function () { go('login.html'); });
      });
    }

    var reset = document.getElementById('mc-reset-demo');
    if (reset) {
      reset.addEventListener('click', function () {
        if (window.confirm('هيتم إرجاع كل البيانات التجريبية لحالتها الأصلية. متأكد؟')) {
          MC.db.reset().then(function () { window.location.reload(); });
        }
      });
    }

    hydrate(document);
  }

  /* ============ مساعد الأعراض ============ */
  function normalizeArabic(text) {
    return String(text || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var RULES = [
    {
      key: 'Pediatrics', specKeywords: ['اطفال', 'ولاده'],
      defaultSpec: 'طب الأطفال وحديثي الولادة',
      strong: ['طفل', 'طفلي', 'طفله', 'اطفال', 'ابني', 'بنتي', 'ولدي', 'ولادي', 'بيبي', 'رضيع', 'مولود', 'نونو', 'تطعيم', 'رضاعه', 'تسنين'],
      mild: ['سخن', 'سخونيه', 'حراره', 'كحه', 'برد', 'مغص', 'ترجيع', 'اسهال', 'زكام'],
      diagnosis: 'تقييم مبدئي: متابعة حالة طفل / عدوى موسمية',
      reply: 'الأعراض المذكورة لدى الطفل (مثل ارتفاع الحرارة أو الكحة أو البرد أو المغص) شائعة وتحدث غالباً بسبب عدوى فيروسية أو نزلة برد أو اضطراب بسيط بالمعدة. يُنصح بفحص الطفل لدى طبيب الأطفال لتحديد العلاج والجرعة الدقيقة المناسبة لعمره ووزنه.',
      advice: 'قِس درجة حرارة الطفل بانتظام، اعمل كمادات ماء فاتر عند ارتفاع الحرارة، واحرص على إعطائه سوائل كافية وتجنب أي دواء بدون وصفة طبيب أطفال.'
    },
    {
      key: 'Cardiology', specKeywords: ['قلب', 'اوعيه'],
      defaultSpec: 'أمراض القلب والأوعية الدموية',
      strong: ['قلب', 'قلبي', 'صدر', 'صدري', 'خفقان', 'ضربات', 'بيدق', 'نهجان', 'ضيق تنفس', 'ضغط', 'ضغطي', 'شرايين', 'نغزه', 'نغزات', 'رفرفه', 'مكتوم'],
      mild: ['نفس', 'دوخه', 'ارهاق'],
      diagnosis: 'تقييم مبدئي: أعراض قلبية أو اضطراب في ضغط الدم',
      reply: 'بناءً على الأعراض التي وصفتها، قد تكون مرتبطة بإجهاد في عضلة القلب أو ارتفاع/تذبذب في ضغط الدم أو تسارع ضربات القلب. يُنصح بحجز كشف لدى أخصائي أمراض القلب لعمل فحص سريري ورسم قلب للاطمئنان.',
      advice: 'تجنب المجهود البدني والمنبهات (القهوة والتدخين)، وقِس ضغط الدم في وضع الراحة لحين زيارة الطبيب.'
    },
    {
      key: 'Dermatology', specKeywords: ['جلد', 'تجميل'],
      defaultSpec: 'الأمراض الجلدية والتجميل',
      strong: ['جلد', 'جلدي', 'حكه', 'هرش', 'طفح', 'احمرار', 'حساسيه', 'اكزيما', 'حبوب', 'شعر', 'تساقط', 'قشره', 'بقع', 'بشره', 'ليزر', 'فطريات', 'دمامل', 'ارتكاريا', 'صدفيه', 'بهاق', 'بثور'],
      mild: ['حرق', 'جفاف', 'التهاب'],
      diagnosis: 'تقييم مبدئي: التهاب أو حساسية جلدية',
      reply: 'الأعراض التي ذكرتها تشير غالباً إلى حساسية جلدية أو التهاب جلدي (مثل الإكزيما أو التهاب تلامسي) أو مشكلة بالبشرة والشعر. يُفضل الكشف لدى طبيب الجلدية لتحديد السبب ووصف العلاج الموضعي المناسب.',
      advice: 'تجنب حك المنطقة المصابة أو استخدام كريمات تحتوي على كورتيزون بدون وصفة، واستخدم غسولاً لطيفاً خالياً من العطور.'
    },
    {
      key: 'Orthopedics', specKeywords: ['عظام', 'مفاصل'],
      defaultSpec: 'جراحة العظام والمفاصل',
      strong: ['عظم', 'عظام', 'مفاصل', 'مفصل', 'ركبه', 'ركبتي', 'ظهر', 'ظهري', 'ضهري', 'فقرات', 'غضروف', 'رقبه', 'كتف', 'كسر', 'التواء', 'خشونه', 'كعب', 'تمزق'],
      mild: ['قدمي', 'رجلي', 'ايدي', 'ذراعي', 'اصابه', 'ملاعب'],
      diagnosis: 'تقييم مبدئي: إجهاد عضلي أو التهاب بالمفاصل والعظام',
      reply: 'الألم الذي وصفته يرتبط غالباً بإجهاد عضلي أو التهاب في المفاصل والأوتار أو خشونة أو شد بالعمود الفقري. يُنصح بالفحص لدى طبيب جراحة العظام والمفاصل لتحديد إن كنت تحتاج لأشعة أو علاج طبيعي.',
      advice: 'احصل على راحة وتجنب حمل أوزان ثقيلة أو حركات مفاجئة، ويمكن استخدام كمادات دافئة للشد العضلي أو باردة للتورم.'
    },
    {
      key: 'Neurology', specKeywords: ['مخ', 'اعصاب'],
      defaultSpec: 'المخ والأعصاب',
      strong: ['صداع', 'مصدع', 'دماغي', 'راسي', 'نصفي', 'شقيقه', 'اعصاب', 'عصب', 'تنميل', 'رعشه', 'دوار', 'عدم اتزان', 'ارق', 'تشنج', 'ذاكره', 'نسيان', 'مش بنام'],
      mild: ['دوخه', 'نوم', 'هبوط'],
      diagnosis: 'تقييم مبدئي: صداع أو إجهاد عصبي / التهاب أعصاب',
      reply: 'هذه الأعراض قد تشير إلى صداع توتري أو صداع نصفي (الشقيقة) أو التهاب في الأعصاب الطرفية أو إجهاد عصبي. يُنصح باستشارة طبيب المخ والأعصاب للتشخيص الدقيق والاطمئنان.',
      advice: 'احرص على النوم الكافي، اشرب كمية مناسبة من الماء، وقلل من إجهاد العين أمام الشاشات.'
    },
    {
      key: 'Internal', specKeywords: ['باطن', 'هضمي'],
      defaultSpec: 'الباطنة العامة والجهاز الهضمي',
      strong: ['بطن', 'بطني', 'معده', 'معدتي', 'قولون', 'مغص', 'اسهال', 'امساك', 'ترجيع', 'قيء', 'غثيان', 'حموضه', 'حرقان', 'ارتجاع', 'انتفاخ', 'غازات', 'قرحه', 'جرثومه', 'سكر', 'سكري', 'انيميا', 'كبد', 'كلي', 'مسالك', 'انفلونزا', 'رشح', 'زكام', 'احتقان', 'زور', 'حلق'],
      mild: ['سخونيه', 'سخن', 'حراره', 'كحه', 'برد', 'ارهاق', 'تعب', 'همدان'],
      diagnosis: 'تقييم مبدئي: اضطراب باطني أو جهاز هضمي / نزلة برد',
      reply: 'الأعراض التي تشعر بها تتوافق مع حالات الباطنة العامة مثل التهاب المعدة أو القولون العصبي أو نزلة برد/إجهاد عام. يُنصح بالكشف في عيادة الباطنة العامة لتحديد السبب بدقة ووصف العلاج المناسب.',
      advice: 'تناول وجبات خفيفة، ابتعد عن الأطعمة الحارة والدسمة، وأكثر من شرب السوائل الدافئة والماء.'
    }
  ];

  var EMERGENCY = ['اغماء', 'اغمي', 'نزيف حاد', 'نزيف شديد', 'مش قادر اتنفس', 'اختناق', 'الم صدر شديد', 'وجع صدر شديد', 'ذبحه', 'جلطه'];

  function doctorsOfSpec(specName, limit) {
    var spec = MC.db.specializations().filter(function (s) { return s.name === specName; })[0];
    if (!spec) return [];
    return MC.db.doctors().filter(function (d) {
      return d.active && d.specializationId === spec.id;
    }).slice(0, limit || 3).map(function (d) {
      return {
        fullName: d.name,
        specializationName: spec.name,
        consultationFee: d.fee,
        yearsOfExperience: d.years,
        bookUrl: 'doctor.html?id=' + d.id
      };
    });
  }

  function answer(message) {
    var text = normalizeArabic(message);
    var canBook = MC.session.role() === 'Patient' || !MC.session.user();

    if (!text) {
      return Promise.resolve({
        reply: 'أهلاً بك! اكتب لي الأعراض اللي حاسس بيها (مثل: صداع، ألم في الصدر، سخونية، طفح جلدي، وجع ظهر، مغص) وسأساعدك بتقييم مبدئي وأرشح لك الطبيب المناسب.',
        diagnosisTitle: 'مساعد MediCare الطبي', doctors: []
      });
    }

    var isEmergency = EMERGENCY.some(function (t) { return text.indexOf(normalizeArabic(t)) !== -1; });
    if (isEmergency) {
      return Promise.resolve({
        reply: 'الأعراض التي ذكرتها قد تكون حالة طارئة تستدعي تدخلاً طبياً فورياً. يُرجى التوجه فوراً إلى أقرب قسم طوارئ أو الاتصال بالإسعاف (123) وعدم الانتظار.',
        diagnosisTitle: 'تنبيه طوارئ عاجل',
        advice: 'حافظ على هدوئك، اجلس في وضع مريح، واطلب المساعدة الطبية العاجلة فوراً.',
        disclaimer: 'تنبيه: هذا التقييم استرشادي مبدئي ولا يغني أبداً عن الطوارئ أو الكشف المباشر.',
        isEmergency: true, canBook: canBook,
        doctors: doctorsOfSpec('أمراض القلب والأوعية الدموية', 2)
      });
    }

    var isChild = ['طفل', 'طفلي', 'طفله', 'اطفال', 'ابني', 'بنتي', 'ولدي', 'ولادي', 'بيبي', 'رضيع', 'مولود', 'نونو', 'عيل', 'عيالي', 'تطعيم', 'رضاعه', 'تسنين']
      .some(function (t) { return text.indexOf(normalizeArabic(t)) !== -1; });

    var best = null;
    RULES.forEach(function (rule) {
      var score = 0;
      rule.strong.forEach(function (s) { if (text.indexOf(normalizeArabic(s)) !== -1) score += 4; });
      rule.mild.forEach(function (s) { if (text.indexOf(normalizeArabic(s)) !== -1) score += 1; });
      if (isChild && rule.key === 'Pediatrics') score += 12;
      if (score > 0 && (!best || score > best.score)) best = { rule: rule, score: score };
    });

    if (best) {
      var rule = best.rule;
      var specName = rule.defaultSpec;
      var existing = MC.db.specializations().filter(function (s) {
        return rule.specKeywords.some(function (k) { return normalizeArabic(s.name).indexOf(k) !== -1; });
      })[0];
      if (existing) specName = existing.name;

      var doctors = doctorsOfSpec(specName, 3);
      if (!doctors.length) {
        doctors = MC.db.doctors().filter(function (d) { return d.active; }).slice(0, 2).map(function (d) {
          return {
            fullName: d.name,
            specializationName: MC.db.specializationName(d.specializationId),
            consultationFee: d.fee,
            yearsOfExperience: d.years,
            bookUrl: 'doctor.html?id=' + d.id
          };
        });
      }

      var note = doctors.length
        ? 'رشحت لك الأطباء المتاحين حالياً في قسم (' + specName + '):'
        : 'التخصص الأنسب لحالتك هو (' + specName + '). يمكنك تصفح قائمة أطباء العيادة المتاحين الآن:';

      return Promise.resolve({
        reply: rule.reply + '\n\n' + note,
        diagnosisTitle: rule.diagnosis,
        specialization: specName,
        advice: rule.advice,
        disclaimer: 'تنبيه: هذا التقييم استرشادي مبدئي ولا يغني عن الكشف الطبي المباشر.',
        isEmergency: false, canBook: canBook, doctors: doctors
      });
    }

    return Promise.resolve({
      reply: 'مش واضح عندي عرض محدد من اللي كتبته. جرّب تكتب العرض الأساسي بجملة قصيرة (مثال: صداع من 3 أيام، وجع في الصدر، حكة وطفح جلدي، مغص وحرقان في المعدة) وأنا أرشح لك التخصص والطبيب المناسب.',
      diagnosisTitle: 'محتاج تفاصيل أكتر',
      advice: 'لو الأعراض شديدة أو مفاجئة، الأفضل التوجه لأقرب طوارئ على طول.',
      disclaimer: 'تنبيه: هذا التقييم استرشادي مبدئي ولا يغني عن الكشف الطبي المباشر.',
      isEmergency: false, canBook: canBook,
      doctors: MC.db.doctors().filter(function (d) { return d.active; }).slice(0, 2).map(function (d) {
        return {
          fullName: d.name,
          specializationName: MC.db.specializationName(d.specializationId),
          consultationFee: d.fee,
          yearsOfExperience: d.years,
          bookUrl: 'doctor.html?id=' + d.id
        };
      })
    });
  }

  MC.ar = ar;
  MC.esc = esc;
  MC.time12 = time12;
  MC.money = money;
  MC.initials = initials;
  MC.param = param;
  MC.go = go;
  MC.toast = toast;
  MC.guard = guard;
  MC.hydrate = hydrate;
  MC.shell = shell;
  MC.bot = { answer: answer };
  MC.dateLabel = function (isoDate) { return ar.day(isoDate) + ' ' + isoDate; };

  document.addEventListener('DOMContentLoaded', function () {
    MC.shell({ active: document.body.getAttribute('data-active') || '', bot: document.body.getAttribute('data-bot') !== 'off' });
  });
})();
