/* ============================================================================
   البيانات التجريبية (نفس بيانات النسخة اللي كانت في المتصفح)
   التواريخ بتتحسب بالنسبة لليوم اللي بتتزرع فيه، عشان الديمو يفضل فيه
   مواعيد "النهاردة" في أي يوم.
   ============================================================================ */

function iso(offsetDays) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + (offsetDays || 0));
  return toISO(d);
}

function toISO(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}

/** أقرب يوم اثنين (يوم عمل للعيادة) */
function nextMonday() {
  for (let i = 1; i <= 14; i += 1) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (d.getDay() === 1) return toISO(d);
  }
  return iso(1);
}

const DEFAULT_HOURS = [
  { day: 'Saturday', start: '09:00', end: '17:00', slot: 30 },
  { day: 'Monday', start: '09:00', end: '17:00', slot: 30 },
  { day: 'Wednesday', start: '09:00', end: '17:00', slot: 30 }
];

function buildSeedData() {
  const today = iso(0);

  return {
    specializations: [
      { name: 'أمراض القلب والأوعية الدموية', description: 'تشخيص وعلاج أمراض القلب وارتفاع ضغط الدم والشرايين' },
      { name: 'طب الأطفال وحديثي الولادة', description: 'رعاية شاملة للأطفال وحديثي الولادة ومتابعة النمو والتطعيمات' },
      { name: 'الأمراض الجلدية والتجميل', description: 'علاج أمراض الجلد والحساسية والإكزيما والعلاج بالليزر' },
      { name: 'جراحة العظام والمفاصل', description: 'علاج آلام المفاصل والعمود الفقري وإصابات الملاعب' },
      { name: 'المخ والأعصاب', description: 'تشخيص وعلاج الصداع النصفي والتهاب الأعصاب واضطرابات النوم' },
      { name: 'الباطنة العامة والجهاز الهضمي', description: 'علاج الأمراض الباطنية والسكري والغدد الصماء والجهاز الهضمي' }
    ],

    doctors: [
      { name: 'د. أحمد حسن', email: 'dr.ahmed@medicare.com', password: 'Doctor@123', phone: '01011111111', specialization: 1, fee: 400, years: 12, hours: DEFAULT_HOURS },
      { name: 'د. سارة مصطفى', email: 'dr.sara@medicare.com', password: 'Doctor@123', phone: '01022222222', specialization: 2, fee: 300, years: 8, hours: DEFAULT_HOURS },
      { name: 'د. عمر خالد', email: 'dr.omar@medicare.com', password: 'Doctor@123', phone: '01033333333', specialization: 3, fee: 350, years: 10, hours: DEFAULT_HOURS }
    ],

    patients: [
      { name: 'محمد علي', email: 'patient@medicare.com', password: 'Patient@123', phone: '01044444444', dob: '1995-05-15', gender: 'Male', address: 'الإسكندرية، مصر', emergency: '01055555555' },
      { name: 'سارة إبراهيم', email: 'sara.ibrahim@medicare.com', password: 'Patient@123', phone: '01066666666', dob: '1990-02-08', gender: 'Female', address: 'دمنهور، البحيرة', emergency: '01077777777' },
      { name: 'خالد محمود', email: 'khaled@medicare.com', password: 'Patient@123', phone: '01088888888', dob: '1987-11-30', gender: 'Male', address: 'القاهرة، مصر', emergency: '01099999999' },
      { name: 'منى عبد الله', email: 'mona@medicare.com', password: 'Patient@123', phone: '01111111111', dob: '1998-07-19', gender: 'Female', address: 'الإسكندرية، مصر', emergency: '01122222222' }
    ],

    staff: [
      { name: 'مدير النظام', email: 'admin@medicare.com', password: 'Admin@123', phone: '01000000000', role: 'Admin' },
      { name: 'موظف الاستقبال', email: 'reception@medicare.com', password: 'Reception@123', phone: '01099999999', role: 'Receptionist' }
    ],

    // أرقام المرضى والأطباء هنا بتشاور على ترتيبهم في القوائم اللي فوق (1-based)
    appointments: [
      { patient: 3, doctor: 1, date: today, start: '09:00', end: '09:30', status: 'CheckedIn', queueNumber: 1 },
      { patient: 2, doctor: 1, date: today, start: '09:30', end: '10:00', status: 'CheckedIn', queueNumber: 2 },
      { patient: 4, doctor: 2, date: today, start: '10:00', end: '10:30', status: 'CheckedIn', queueNumber: 3 },
      { patient: 1, doctor: 1, date: today, start: '10:30', end: '11:00', status: 'Scheduled', queueNumber: null },
      { patient: 1, doctor: 1, date: iso(-3), start: '11:00', end: '11:30', status: 'Completed', queueNumber: null },
      { patient: 1, doctor: 2, date: nextMonday(), start: '12:00', end: '12:30', status: 'Scheduled', queueNumber: null }
    ],

    tickets: [
      { appointment: 1, code: 'Q-001', number: 1, status: 'Serving', checkInTime: '08:55', date: today },
      { appointment: 2, code: 'Q-002', number: 2, status: 'Waiting', checkInTime: '09:05', date: today },
      { appointment: 3, code: 'Q-003', number: 3, status: 'Waiting', checkInTime: '09:20', date: today }
    ],

    records: [
      {
        appointment: 5,
        recordedAt: iso(-3) + ' 11:32',
        bloodType: 'O+',
        allergies: 'البنسلين',
        chronic: 'ارتفاع ضغط الدم',
        symptoms: 'دوخة عند الوقوف، صداع متكرر في مؤخرة الرأس، وضيق نفس بسيط مع المجهود.',
        diagnosis: 'ارتفاع في ضغط الدم مع إجهاد عضلي بالرقبة',
        notes: 'مطلوب قياس الضغط مرتين يومياً لمدة أسبوع، ومراجعة بعد أسبوعين مع نتائج القياسات.'
      }
    ],

    prescriptions: [
      {
        record: 1,
        date: iso(-3),
        status: 'Active',
        notes: 'يؤخذ Concor بعد الفطار، ويُمنع تناوله عند النهوض مباشرة.',
        meds: [
          { name: 'Concor 5mg', dosage: '5mg', frequency: 'مرة صباحاً', duration: '30 يوماً' },
          { name: 'Panadol Extra', dosage: 'قرص', frequency: 'عند اللزوم', duration: '5 أيام' }
        ]
      }
    ],

    plans: [
      {
        record: 1,
        startDate: iso(-3),
        endDate: iso(11),
        description: 'متابعة ضغط الدم أسبوعياً، تقليل الملح والكافيين، مشي 20 دقيقة يومياً، وإعادة رسم القلب عند المراجعة.',
        status: 'Active'
      }
    ],

    content: {
      notifications: [
        { title: 'أهلاً بك في MediCare', message: 'يمكنك حجز مواعيدك ومتابعة دورك في الطابور الذكي بسهولة تامة.', target: 'Patient', createdAt: iso(0) + ' 08:30' },
        { title: 'تحديث جدول العيادات', message: 'يرجى مراجعة مواعيد العمل الأسبوعية وتأكيد الحضور للمرضى.', target: 'Doctor', createdAt: iso(0) + ' 09:15' },
        { title: 'تنبيه الطابور الذكي', message: 'خدمة تسجيل الوصول السريع بـ QR Code مفعلة بجميع العيادات اليوم.', target: 'All', createdAt: iso(0) + ' 09:40' }
      ],
      partners: [
        { name: 'مركز النخبة للقلب والقسطرة', tag: 'شريك طبي معتمد', icon: 'heart-pulse' },
        { name: 'عيادات دار الشفاء التخصصية', tag: 'فرع المهندسين والتجمع', icon: 'building-2' },
        { name: 'مركز الرواد لجراحة العظام والمفاصل', tag: 'تأهيل ومناظير', icon: 'bone' },
        { name: 'مختبرات ألفا كير للتحاليل الطبية', tag: 'ربط رقمي للتحاليل', icon: 'activity' },
        { name: 'مركز النور لطب الأطفال وحديثي الولادة', tag: 'رعاية متكاملة', icon: 'baby' },
        { name: 'عيادات ديرما لايف للجلدية والليزر', tag: 'تجميل وعلاج ضوئي', icon: 'sparkles' }
      ],
      faqs: [
        { question: 'كيف يمنع النظام مشكلة الحجز المزدوج لنفس الموعد؟', answer: 'يتحقق النظام تلقائياً من توفر الموعد في اللحظة نفسها قبل تأكيد الحجز، فلا يمكن لمريضين حجز نفس الوقت عند نفس الطبيب.' },
        { question: 'كيف يعمل الطابور الافتراضي بـ QR Code؟ وهل يظهر اسمي على الشاشة؟', answer: 'عند تسجيل حضورك تحصل على رقم تذكرة خاص بك (مثل Q-001). شاشة صالة الانتظار تعرض أرقام التذاكر فقط حفاظاً على خصوصيتك الكاملة.' },
        { question: 'ما الفرق بين الروشتة الطبية والخطة العلاجية داخل حسابي؟', answer: 'الروشتة تضم الأدوية والجرعات وهي جاهزة للطباعة، بينما الخطة العلاجية تشمل برنامج المتابعة ومواعيد المراجعة التي يحددها طبيبك.' },
        { question: 'هل يمكنني تعديل بياناتي الشخصية بعد إنشاء الحساب؟', answer: 'نعم، يمكنك الدخول إلى صفحة الملف الشخصي والضغط على زر تعديل البيانات لتحديث رقم الهاتف أو العنوان أو رقم الطوارئ في أي وقت.' }
      ],
      testimonials: [
        { name: 'أ. سامح عبد الفتاح', role: 'مريض بعيادة القلب والأوعية', tag: 'تجربة الطابور الذكي QR', rating: '5.0', quote: 'أول مرة أدخل عيادة وأنا عارف بالضبط قدامي كام مريض ووقت الانتظار التقريبي من موبايلي بعد مسح الـ QR Code بدون زحمة أو توتر.' },
        { name: 'م. نهى الكيلاني', role: 'والدة طفل بعيادة الأطفال', tag: 'الروشتة والخطة العلاجية', rating: '5.0', quote: 'فكرة الخطة العلاجية المكتوبة والروشتة الرقمية ممتازة جداً! بقيت عارفة مواعيد الدواء والتحاليل المطلوبة لطفلي خطوة بخطوة.' },
        { name: 'م. زياد الشامي', role: 'مريض بعيادة جراحة العظام', tag: 'سرعة الحجز والخصوصية', rating: '4.9', quote: 'حجزت موعدي في أقل من دقيقة، وشاشة صالة الانتظار كانت بتعرض رقم تذكرتي بس بدون اسمي وده قمة الاحترام لخصوصية المريض.' }
      ]
    }
  };
}

module.exports = { buildSeedData, iso, toISO, DEFAULT_HOURS };
