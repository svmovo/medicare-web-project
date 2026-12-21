/* MediCare — طبقة البيانات في المتصفح (Client Data Layer)
   النسخة دي بقت عميل حقيقي على السيرفر:
   - القراءة من لقطة البيانات اللي السيرفر بيحقنها في الصفحة (window.__BOOTSTRAP__)
   - أي تعديل (حجز، حضور، روشتة، إدارة) بيتنفذ بـ fetch على REST API
   - مفيش أي بيانات بتتحفظ في المتصفح ولا localStorage

   أسماء الدوال زي ما هي عشان الصفحات تفضل شغالة بنفس الشكل. */

window.MC = window.MC || {};

(function () {
  var EMPTY = {
    specializations: [], doctors: [], patients: [], users: [],
    appointments: [], tickets: [], records: [], prescriptions: [], plans: [],
    content: { notifications: [], partners: [], faqs: [], testimonials: [] }
  };

  var boot = window.__BOOTSTRAP__ || null;
  var data = boot && boot.data ? boot.data : JSON.parse(JSON.stringify(EMPTY));
  var countsData = (boot && boot.counts) || { doctors: 0, patients: 0, appointments: 0, queue: 0 };
  var currentUser = boot ? boot.session : null;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function isoToday() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function nowTime() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  var DAYS_AR = {
    Saturday: 'السبت', Sunday: 'الأحد', Monday: 'الاثنين', Tuesday: 'الثلاثاء',
    Wednesday: 'الأربعاء', Thursday: 'الخميس', Friday: 'الجمعة'
  };
  var DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* ---------- الاتصال بالسيرفر ---------- */

  function api(method, url, body) {
    var options = { method: method, credentials: 'same-origin', headers: {} };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    return fetch(url, options)
      .then(function (response) {
        return response.json()
          .catch(function () { return {}; })
          .then(function (payload) {
            // أي رد ناجح بيجيب معاه لقطة محدثة، فبنحدّث الكاش المحلي بيها
            if (payload && payload.data) data = payload.data;
            if (payload && Object.prototype.hasOwnProperty.call(payload, 'session')) {
              currentUser = payload.session;
            }
            if (!response.ok || !payload || payload.ok !== true) {
              return { ok: false, error: (payload && payload.error) || ('خطأ من السيرفر (' + response.status + ')') };
            }
            return payload;
          });
      })
      .catch(function () {
        return { ok: false, error: 'تعذر الاتصال بالسيرفر. اتأكد إن السيرفر شغال (npm start).' };
      });
  }

  var db = {
    data: data,

    load: function () { return data; },
    save: function () { /* البيانات بقت على السيرفر */ },
    counts: function () { return countsData; },

    /* ---------- استعلامات أساسية ---------- */
    specializations: function () { return data.specializations; },
    doctors: function () { return data.doctors; },
    patients: function () { return data.patients; },
    users: function () { return data.users; },
    appointments: function () { return data.appointments; },
    tickets: function () { return data.tickets; },
    records: function () { return data.records; },
    prescriptions: function () { return data.prescriptions; },
    plans: function () { return data.plans; },
    content: function () { return data.content; },

    specialization: function (id) {
      return data.specializations.filter(function (s) { return s.id === Number(id); })[0] || null;
    },
    specializationName: function (id) {
      var s = this.specialization(id);
      return s ? s.name : '';
    },
    doctor: function (id) {
      return data.doctors.filter(function (d) { return d.id === Number(id); })[0] || null;
    },
    doctorName: function (id) {
      var d = this.doctor(id);
      return d ? d.name : '';
    },
    patient: function (id) {
      return data.patients.filter(function (p) { return p.id === Number(id); })[0] || null;
    },
    patientName: function (id) {
      var p = this.patient(id);
      return p ? p.name : '';
    },
    appointment: function (id) {
      return data.appointments.filter(function (a) { return a.id === Number(id); })[0] || null;
    },
    ticket: function (id) {
      return data.tickets.filter(function (t) { return t.id === Number(id); })[0] || null;
    },
    record: function (id) {
      return data.records.filter(function (r) { return r.id === Number(id); })[0] || null;
    },

    dayName: function (isoDate) {
      var parts = String(isoDate).split('-');
      var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return DAYS_EN[d.getDay()];
    },

    /* ---------- المواعيد ---------- */
    appointmentsFor: function (user) {
      var list = data.appointments.slice();
      if (!user) return [];
      if (user.role === 'Doctor') {
        list = list.filter(function (a) { return a.doctorId === user.doctorId; });
      } else if (user.role === 'Patient') {
        list = list.filter(function (a) { return a.patientId === user.patientId; });
      }
      return list.sort(function (a, b) {
        if (a.date === b.date) return a.start < b.start ? 1 : -1;
        return a.date < b.date ? 1 : -1;
      });
    },

    appointmentsOfPatient: function (patientId) {
      return data.appointments.filter(function (a) { return a.patientId === Number(patientId); });
    },

    appointmentsOfDoctor: function (doctorId) {
      return data.appointments.filter(function (a) { return a.doctorId === Number(doctorId); });
    },

    todayAppointments: function (doctorId) {
      var today = isoToday();
      return data.appointments.filter(function (a) {
        return a.date === today && (!doctorId || a.doctorId === Number(doctorId));
      });
    },

    bookedSlots: function (doctorId, date) {
      return data.appointments
        .filter(function (a) {
          return a.doctorId === Number(doctorId) && a.date === date && a.status !== 'Cancelled';
        })
        .map(function (a) { return a.start; });
    },

    /** حجز موعد: التحقق كله في السيرفر (مواعيد العمل، الشبكة، منع الحجز المزدوج، الماضي) */
    book: function (opts) {
      return api('POST', '/api/appointments', {
        doctorId: Number(opts.doctorId),
        date: opts.date,
        start: opts.start,
        end: opts.end
      });
    },

    cancel: function (id) {
      return api('POST', '/api/appointments/' + Number(id) + '/cancel');
    },

    /* ---------- الطابور الذكي ---------- */
    todayTickets: function () {
      var today = isoToday();
      return data.tickets
        .filter(function (t) {
          var apt = db.appointment(t.appointmentId);
          return (apt && apt.date === today) || t.date === today;
        })
        .sort(function (a, b) { return a.code < b.code ? -1 : 1; });
    },

    ticketOfPatient: function (patientId) {
      var list = this.todayTickets().filter(function (t) {
        return t.patientId === Number(patientId) && t.status !== 'Completed' && t.status !== 'Skipped';
      });
      return list[list.length - 1] || null;
    },

    ticketOfAppointment: function (appointmentId) {
      return data.tickets.filter(function (t) { return t.appointmentId === Number(appointmentId); })[0] || null;
    },

    servingTicket: function () {
      return this.todayTickets().filter(function (t) { return t.status === 'Serving'; })[0] || null;
    },

    calledTicket: function () {
      var called = this.todayTickets().filter(function (t) { return t.status === 'Called'; });
      return called[called.length - 1] || null;
    },

    waitingTickets: function () {
      return this.todayTickets().filter(function (t) { return t.status === 'Waiting'; });
    },

    estimatedWait: function (ticket) {
      if (!ticket) return 0;
      if (ticket.status === 'Serving') return 0;
      var list = this.todayTickets();
      var ahead = list.filter(function (t) {
        return (t.status === 'Waiting' || t.status === 'Called' || t.status === 'Serving') && t.code < ticket.code;
      }).length;
      return Math.max(0, ahead * 30);
    },

    checkIn: function (appointmentId) {
      return api('POST', '/api/appointments/' + Number(appointmentId) + '/check-in');
    },

    updateTicketStatus: function (ticketId, status) {
      return api('PATCH', '/api/tickets/' + Number(ticketId), { status: status });
    },

    callNext: function () {
      return api('POST', '/api/queue/call-next');
    },

    /* ---------- السجل الطبي والروشتة والخطة ---------- */
    saveClinical: function (form) {
      return api('POST', '/api/records', {
        appointmentId: Number(form.appointmentId),
        bloodType: form.bloodType || '',
        allergies: form.allergies || '',
        chronic: form.chronic || '',
        symptoms: form.symptoms || '',
        diagnosis: form.diagnosis || '',
        notes: form.notes || '',
        meds: form.meds || [],
        prescriptionNotes: form.prescriptionNotes || '',
        planDescription: form.planDescription || '',
        planStart: form.planStart || '',
        planEnd: form.planEnd || ''
      });
    },

    completePlan: function (id) {
      return api('POST', '/api/treatment-plans/' + Number(id) + '/complete');
    },

    /* ---------- المرضى والملف الشخصي ---------- */
    updatePatientProfile: function (userId, form) {
      return api('PATCH', '/api/profile', {
        fullName: form.fullName || '',
        phone: form.phone || '',
        dob: form.dob || '',
        gender: form.gender || '',
        address: form.address || '',
        emergency: form.emergency || ''
      });
    },

    addPatient: function (form) {
      return api('POST', '/api/auth/register', {
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        phone: form.phone,
        dob: form.dob,
        gender: form.gender,
        address: form.address,
        emergency: form.emergency
      });
    },

    /* ---------- لوحة الإدارة ---------- */
    addDoctor: function (form) {
      return api('POST', '/api/admin/doctors', {
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        phone: form.phone,
        specializationId: form.specializationId,
        fee: form.fee,
        years: form.years
      });
    },

    toggleDoctor: function (id) {
      return api('PATCH', '/api/admin/doctors/' + Number(id) + '/active');
    },

    addSpecialization: function (form) {
      return api('POST', '/api/specializations', { name: form.name, description: form.description });
    },

    deleteSpecialization: function (id) {
      return api('DELETE', '/api/specializations/' + Number(id));
    },

    addReceptionist: function (form) {
      return api('POST', '/api/admin/receptionists', {
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        phone: form.phone
      });
    },

    sendNotification: function (form) {
      return api('POST', '/api/admin/notifications', {
        title: form.title,
        message: form.message,
        targetRole: form.targetRole
      });
    },

    deleteNotification: function (id) {
      return api('DELETE', '/api/admin/notifications/' + encodeURIComponent(id));
    },

    notificationsFor: function (role) {
      var list = data.content.notifications || [];
      if (role === 'Admin') return list.slice(0, 15);
      return list.filter(function (n) { return n.target === 'All' || n.target === role; }).slice(0, 10);
    },

    savePartner: function (form) {
      return api('POST', '/api/admin/partners', {
        id: form.id || '', name: form.name, tag: form.tag, icon: form.icon
      });
    },

    deletePartner: function (id) {
      return api('DELETE', '/api/admin/partners/' + encodeURIComponent(id));
    },

    saveFaq: function (form) {
      return api('POST', '/api/admin/faqs', {
        id: form.id || '', question: form.question, answer: form.answer
      });
    },

    deleteFaq: function (id) {
      return api('DELETE', '/api/admin/faqs/' + encodeURIComponent(id));
    },

    saveTestimonial: function (form) {
      return api('POST', '/api/admin/testimonials', {
        id: form.id || '', name: form.name, role: form.role,
        tag: form.tag, rating: form.rating, quote: form.quote
      });
    },

    deleteTestimonial: function (id) {
      return api('DELETE', '/api/admin/testimonials/' + encodeURIComponent(id));
    },

    /* ---------- ساعات العمل ---------- */
    addWorkingHour: function (doctorId, form) {
      return api('POST', '/api/doctors/' + Number(doctorId) + '/hours', {
        day: form.day,
        start: form.start,
        end: form.end,
        slot: form.slot
      });
    },

    deleteWorkingHour: function (doctorId, index) {
      var doctor = this.doctor(doctorId);
      var hour = doctor && doctor.hours ? doctor.hours[Number(index)] : null;
      if (!hour || !hour.id) return Promise.resolve({ ok: false, error: 'ميعاد العمل غير موجود.' });
      return api('DELETE', '/api/hours/' + hour.id);
    },

    /** إعادة البيانات التجريبية (بيتم إعادة زرع قاعدة البيانات في السيرفر) */
    reset: function () {
      return api('POST', '/api/demo/reset');
    }
  };

  /* ---------- الجلسة (مين مسجل الدخول) ---------- */
  var session = {
    login: function (email, password) {
      return api('POST', '/api/auth/login', { email: email, password: password })
        .then(function (result) {
          if (result.ok && result.session) currentUser = result.session;
          return result;
        });
    },

    logout: function () {
      return api('POST', '/api/auth/logout').then(function (result) {
        currentUser = null;
        return result;
      });
    },

    user: function () { return currentUser; },

    role: function () { return currentUser ? currentUser.role : 'Guest'; }
  };

  MC.db = db;
  MC.session = session;
  MC.helpers = { isoToday: isoToday, nowTime: nowTime, DAYS_AR: DAYS_AR };
  MC.api = api;
  MC.clone = clone;
})();
