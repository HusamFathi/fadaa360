// Quick answers for the landing-page chat. They are used when the AI assistant (Edge Function chat-support)
// cannot answer: no API key yet, the daily limit is reached, the service is busy, or there is no connection.
// So the chat always gives an answer. Only facts that are true today go in here: how the app works, and what
// tanmia360.org says about the organization (contact details, programs, numbers, partners).
//
// The answer is in the language the visitor writes in (Arabic letters -> Arabic, Latin letters -> English).
// If the message gives no clue, the language of the page is used.

export type FaqLang = 'ar' | 'en'

type Topic = {
  id: string
  // Words and phrases that point to this topic, in both languages. "=word" must match a whole word.
  words: string[]
  answer: Record<FaqLang, string>
  // The answer already invites the visitor to create an account, so it gets no closing invitation
  noCta?: boolean
}

// Contact details as printed on tanmia360.org. In Arabic text the phone number and the email are isolated
// so that the + sign and the dots stay where they belong.
// (non-breaking spaces keep the number on one line)
const PHONE = '+218\u00A091\u00A0866\u00A06360'
const EMAIL = 'info@tanmia360.org'
const isolate = (text: string) => `\u2066${text}\u2069`

// Said at the end of an answer to motivate the visitor to create an account and start booking
const CTA: Record<FaqLang, string> = {
  en: 'Ready to start? Create your free account with “Book a space now” and start booking.',
  ar: 'جاهز للبدء؟ أنشئ حسابك المجاني عبر «احجز مساحتك الآن» وابدأ الحجز.',
}

const OTHER_HELP = {
  en: `Please contact the team at 360 Space: ${PHONE} or ${EMAIL}.`,
  ar: `تواصل مع فريق 360 Space: ${isolate(PHONE)} أو ${isolate(EMAIL)}.`,
}

// Order matters only when two topics score the same: the first one wins
const TOPICS: Topic[] = [
  {
    id: 'checkin_problem',
    words: [
      "check in doesn t work", 'not working', 'doesn t work', 'does not work', 'cannot check in', 'can t check in',
      'too far', 'location permission', 'turn on location', 'gps', 'code expired', 'expired code', 'wrong session',
      'not registered', 'error', 'problem',
      'لا يعمل', 'ما يعمل', 'ما يشتغل', 'لا ينجح', 'مشكله', 'خطا', 'لا استطيع', 'بعيد', 'تفعيل الموقع',
      'الموقع مفعل', 'انتهت صلاحيه', 'منتهي', 'ما اقدر',
    ],
    answer: {
      en: 'If check-in does not work: turn on your phone’s location and allow it for the browser; make sure you are inside 360 Space (within 50 metres); scan the code from the screen itself, because it changes every 30 seconds and a photo will not work; and check that you are registered and approved for this session. Still stuck? ' + OTHER_HELP.en,
      ar: 'إذا لم ينجح تسجيل الحضور: فعّل موقع هاتفك واسمح به للمتصفح؛ تأكد أنك داخل 360 Space (في حدود 50 مترًا)؛ امسح الرمز من الشاشة نفسها لأنه يتغير كل 30 ثانية ولا تنفع صورته؛ وتأكد أنك مسجّل ومقبول في هذه الجلسة. وإن استمرت المشكلة: ' + OTHER_HELP.ar,
    },
  },
  {
    id: 'checkin',
    words: [
      'check in', 'checkin', 'attendance', 'scan', 'qr', 'door code', 'attend',
      'تسجيل الحضور', 'سجل حضور', 'سجل حضوري', 'الحضور', 'حضور', 'مسح', 'امسح', 'رمز', 'كيو ار', 'سكان', 'باركود',
    ],
    answer: {
      en: 'On the day of the session, open the app, press Scan and scan the QR code on the screen at the door of the room. You must be registered and approved for that session, and be at 360 Space with your phone’s location turned on. Check-in opens 30 minutes before the session starts and closes when it ends.',
      ar: 'في يوم الجلسة افتح التطبيق واضغط «مسح» ثم صوّر رمز QR المعروض على الشاشة عند باب القاعة. يجب أن تكون مسجّلًا ومقبولًا في هذه الجلسة، وأن تكون داخل 360 Space وموقع هاتفك مفعّل. يفتح تسجيل الحضور قبل بداية الجلسة بـ 30 دقيقة ويُغلق عند انتهائها.',
    },
  },
  {
    id: 'approval',
    words: [
      'approval', 'approved', 'pending', 'accepted', 'rejected', 'waiting', 'status', 'registration is pending', 'still pending', 'when will i be approved', 'waiting for approval',
      'موافقه', 'مقبول', 'قيد المراجعه', 'معلق', 'مرفوض', 'حاله التسجيل', 'حالة',
    ],
    answer: {
      en: 'Some sessions need approval from the team. Your registration stays “Pending” until it is approved, and you can see its status on your Home page. Only approved people can check in.',
      ar: 'بعض الجلسات تحتاج موافقة الفريق. يبقى تسجيلك «قيد المراجعة» حتى تتم الموافقة، وتجد حالته في صفحتك «الرئيسية». لا يستطيع تسجيل الحضور إلا من تمت الموافقة عليه.',
    },
  },
  {
    id: 'sessions',
    words: [
      'session', 'sessions', 'workshop', 'workshops', 'training', '=course', '=courses',
      'registration', 'register for', 'my registrations', 'upcoming',
      'جلسه', 'جلسات', 'ورشه', 'ورش', 'تدريب', 'دوره', 'دورات', 'التسجيل في', 'تسجيلاتي', 'القادمه',
    ],
    answer: {
      en: 'After you sign in, your Home page shows the upcoming sessions at 360 Space (some need approval) and your registrations with their status. How a person joins a particular session is arranged with the team, so please ask the team at 360 Space.',
      ar: 'بعد تسجيل الدخول تعرض صفحتك «الرئيسية» الجلسات القادمة في 360 Space (بعضها تحتاج موافقة) وتسجيلاتك مع حالتها. طريقة الانضمام إلى جلسة معيّنة يرتّبها الفريق، لذا اسأل فريق 360 Space.',
    },
  },
  {
    id: 'book',
    noCta: true,
    words: [
      'book a', 'book', 'booking', 'reserve', 'reservation', '=rent', '=rental', '=hire', 'organization', 'organisation',
      'احجز', 'حجز', 'حجوزات', 'استاجر', 'استئجار', 'ايجار', 'تاجير', 'منظمه', 'مؤسسه', 'مؤسساتي',
    ],
    answer: {
      en: 'Start with “Book a space now” to create your free account. Organizations that want to rent rooms then add their organization in the app (Profile, My organizations, Add organization), and the 360 team verifies it before rooms can be booked. The app has no online booking form for visitors yet, so for booking details please ask the team at 360 Space.',
      ar: 'ابدأ بزر «احجز مساحتك الآن» لإنشاء حسابك المجاني. ثم تضيف المنظمات التي ترغب في استئجار قاعات مؤسستها من التطبيق (ملفي، مؤسساتي، إضافة مؤسسة)، ويتحقق فريق 360 منها قبل أن يصبح حجز القاعات ممكنًا. لا يوجد في التطبيق نموذج حجز للزوار بعد، لذا اسأل فريق 360 Space عن تفاصيل الحجز.',
    },
  },
  {
    id: 'signup',
    noCta: true,
    words: [
      'sign up', 'signup', 'create account', 'create an account', 'new account', 'open an account', 'register', 'join', 'account', 'google',
      'انشاء حساب', 'إنشاء حساب', 'حساب جديد', 'افتح حساب', 'فتح حساب', 'سجل حساب', 'اشتراك', 'اشترك', 'انضم', 'حساب',
    ],
    answer: {
      en: 'Press “Book a space now” at the top of the page to create your free account with your email or Google. Open the confirmation link we email you, then add your name and Libyan mobile number (09XXXXXXXX). That is all you need.',
      ar: 'اضغط «احجز مساحتك الآن» أعلى الصفحة لإنشاء حسابك المجاني بالبريد الإلكتروني أو بحساب Google. افتح رابط التأكيد الذي نرسله إلى بريدك، ثم أضف اسمك ورقم هاتفك الليبي (09XXXXXXXX). هذا كل ما تحتاجه.',
    },
  },
  {
    id: 'signin',
    noCta: true,
    words: [
      'sign in', 'signin', 'log in', 'login', 'password', 'forgot', 'reset',
      'تسجيل الدخول', 'سجل دخول', 'دخول', 'رمز المرور', 'كلمه المرور', 'كلمه السر', 'نسيت', 'اعاده تعيين',
    ],
    answer: {
      en: 'Press “Sign in” at the top of the page and enter your email and password. If you forgot your password, use “Forgot your password?” on the sign-in page and we will email you a reset link.',
      ar: 'اضغط «تسجيل الدخول» أعلى الصفحة وأدخل بريدك وكلمة المرور. إذا نسيت كلمة المرور فاضغط «نسيت كلمة المرور؟» في صفحة الدخول لتصلك رسالة بإعادة التعيين على بريدك.',
    },
  },
  {
    id: 'where',
    words: [
      'where is', 'where are', 'where can', 'where exactly', 'exact location', 'address', 'directions', '=map', 'how to get', 'how do i get', 'located', 'find you', 'benghazi', 'rahba',
      '=اين', '=وين', 'عنوان', 'موقعكم', 'مكانكم', 'موقع المكان', 'خريطه', 'كيف اوصل', 'الرحبه', 'بنغازي',
    ],
    answer: {
      en: '360 Space is in Al-Rahba (Bin Ali Land), next to the 3rd Ring Road and next to Berenice University, in Benghazi. For directions, call the team on ' + PHONE + '.',
      ar: 'يقع 360 Space في الرحبة (أرض بن علي)، بجوار الطريق الدائري الثالث وبجوار جامعة برنيق، في بنغازي. للاتجاهات اتصل بالفريق على ' + isolate(PHONE) + '.',
    },
  },
  {
    id: 'spaces',
    words: [
      '=room', '=rooms', '=hall', 'meeting room', 'meeting rooms', 'capacity', 'seats', 'desk', 'available spaces',
      'قاعه', 'قاعات', 'غرفه', 'غرف', 'مساحات', 'سعه', 'مقاعد',
    ],
    answer: {
      en: '360 Space has training rooms and meeting rooms. Organizations can rent them after the 360 team verifies their organization. For the rooms that are available and their times, please ask the team at 360 Space.',
      ar: 'في 360 Space قاعات تدريب وغرف اجتماعات. يمكن للمنظمات استئجارها بعد أن يتحقق فريق 360 من مؤسستها. لمعرفة القاعات المتاحة ومواعيدها اسأل فريق 360 Space.',
    },
  },
  {
    id: 'hours',
    words: [
      'opening hours', 'working hours', 'open hours', 'what time', 'when do you open', 'when does it open', 'closing time', 'hours', 'opens', 'closes',
      'ساعات', 'دوام', 'مواعيد', 'يفتح', 'تفتحون', 'اوقات', 'متى تفتح', 'متى يفتح', 'تغلق', 'يغلق',
    ],
    answer: {
      en: 'I do not have the opening hours here. ' + OTHER_HELP.en,
      ar: 'لا أملك ساعات الدوام هنا. ' + OTHER_HELP.ar,
    },
  },
  {
    id: 'price',
    words: [
      'price', 'prices', '=cost', '=fee', '=fees', 'how much', '=free', '=pay', 'payment', '=charge',
      'سعر', 'اسعار', 'تكلفه', 'رسوم', 'مجاني', '=كم', 'دفع', 'ثمن',
    ],
    answer: {
      en: 'I do not have prices here. ' + OTHER_HELP.en,
      ar: 'لا أملك الأسعار هنا. ' + OTHER_HELP.ar,
    },
  },
  {
    id: 'contact',
    words: [
      'contact', 'phone number', 'phone', 'whatsapp', 'email address', 'your email', '=email', 'call you', '=call', 'reach you', 'support', 'reception', 'human', 'talk to', 'speak to', 'staff', 'facebook', 'instagram', 'twitter', 'linkedin', 'social media', 'website',
      'فيسبوك', 'انستقرام', 'لينكدان', 'تويتر', 'موقعكم الالكتروني', 'تواصل', 'رقم', 'هاتف', 'واتساب', 'اتصال', 'اتصل', 'ايميل', 'استقبال', 'دعم', 'موظف', 'شخص حقيقي',
    ],
    answer: {
      en: 'You can reach Tanmia 360 on ' + PHONE + ' or at ' + EMAIL + ', on Facebook (Tanmia360), Instagram (tanmia360) and LinkedIn, or visit the team at 360 Space in Al-Rahba, Benghazi.',
      ar: 'يمكنك التواصل مع تنمية 360 على ' + isolate(PHONE) + ' أو عبر البريد ' + isolate(EMAIL) + '، أو على فيسبوك (Tanmia360) وإنستغرام (tanmia360) ولينكدإن، أو زيارة الفريق في 360 Space في الرحبة، بنغازي.',
    },
  },
  {
    id: 'language',
    words: ['language', 'arabic', 'english', 'translate', 'لغه', 'عربي', 'العربيه', 'انجليزي', 'الانجليزيه', 'ترجم'],
    answer: {
      en: 'Use the button at the top of the page to switch between Arabic and English.',
      ar: 'استخدم الزر أعلى الصفحة للتبديل بين العربية والإنجليزية.',
    },
  },
  {
    id: 'about',
    words: [
      'who are you', 'what do you do', 'what is tanmia', 'tanmia', 'non profit', 'nonprofit', 'founded', '=about you', '=about us',
      'من انتم', 'من انت', 'ماذا تفعلون', 'تنميه', 'منظمه غير ربحيه', 'تاسست', 'عنكم',
    ],
    answer: {
      en: 'Tanmia 360 is a Libyan non-governmental organization based in Benghazi. It was founded in 2018 and is led by a group of young professionals under the oversight of a Board of Trustees. It runs youth-led programs, trainings and events for the development of the community. 360 Space, in Al-Rahba, is its home.',
      ar: 'تنمية 360 منظمة ليبية غير حكومية مقرها بنغازي، تأسست عام 2018 ويقودها مجموعة من الشباب المهنيين تحت إشراف مجلس أمناء. تنفّذ برامج وتدريبات وفعاليات يقودها الشباب لتنمية المجتمع. ومقرها 360 Space في الرحبة.',
    },
  },
  {
    id: 'mission',
    words: [
      'mission', 'vision', 'values', 'goal', 'goals', 'what does 360 mean', 'meaning of 360', 'principles',
      'رؤيه', 'رؤيتكم', 'رؤيتنا', 'رسالتكم', 'رساله', 'قيم', 'اهداف', 'هدفكم', 'ماذا يعني 360', 'مبادئ',
    ],
    answer: {
      en: 'Vision: comprehensive development in the community (this is what “360” stands for). Mission: to support it with sustainable, youth-led programs that address the community’s real needs. Values: integrity, credibility, partnership, transparency, professionalism and objectivity.',
      ar: 'الرؤية: تحقيق تنمية شاملة في المجتمع (وهذا هو معنى «360»). الرسالة: دعم هذه التنمية ببرامج مستدامة يقودها الشباب وتلبّي احتياجات المجتمع فعليًا. القيم: النزاهة والمصداقية والشراكة والشفافية والمهنية والموضوعية.',
    },
  },
  {
    id: 'programs',
    words: [
      '=program', '=programs', '=event', '=events', 'initiative', 'initiatives', 'projects', 'urban forum', 'edrak', 'riada', 'jadwa', 'hanging garden', 'very verified', 'what do you offer', 'what do you do', 'entrepreneur', 'entrepreneurship',
      'برنامج', 'برامج', 'فعاليه', 'فعاليات', 'مبادره', 'مبادرات', 'مشاريع', 'المنتدى الحضري', 'ادراك', 'ريادة', 'جدوى', 'الحديقه المعلقه', 'ماذا تقدمون',
    ],
    answer: {
      en: 'Tanmia 360 programs include Edrak 360 Youth (Tripoli), Riada 360 Jadwa (feasibility studies), the Tanmia Urban Forum: The Road to Benghazi 2033, the Hanging Garden and Libya Very Verified. Past events include the Libyan Entrepreneurs vs. Covid-19 Conference (2020), Chevening Scholarship Awareness (2022) and the Tanmia Urban Forum (2023). It also trained young entrepreneurs in Benghazi in design thinking, strategic planning and business development, in an IOM project funded by the EU. For what is on now, ask the team at 360 Space.',
      ar: 'من برامج تنمية 360: إدراك 360 للشباب (طرابلس)، ريادة 360 جدوى (دراسات الجدوى)، المنتدى الحضري «الطريق إلى بنغازي 2033»، الحديقة المعلّقة، وبرنامج ليبيا فيري فايد. ومن فعالياتها السابقة: مؤتمر رواد الأعمال الليبيين في مواجهة كوفيد-19 (2020)، والتوعية بمنحة تشيفنينغ (2022)، والمنتدى الحضري (2023). كما درّبت رواد أعمال شبابًا في بنغازي على التفكير التصميمي والتخطيط الاستراتيجي وتطوير الأعمال ضمن مشروع للمنظمة الدولية للهجرة بتمويل من الاتحاد الأوروبي. وللاطلاع على ما هو متاح الآن اسأل فريق 360 Space.',
    },
  },
  {
    id: 'impact',
    words: [
      'how many', 'numbers', 'statistics', 'impact', 'beneficiaries', 'achievements', 'track record', 'training hours',
      'كم عدد', 'ارقام', 'احصائيات', 'تاثير', 'مستفيد', 'مستفيدين', 'انجازات', 'ساعات تدريب',
    ],
    answer: {
      en: 'Tanmia 360 reports more than 6,000 training hours, more than 1,700 projects and programs, more than 2,000 direct and 1,000 indirect beneficiaries, and more than 3,500 people registered in its programs.',
      ar: 'تذكر تنمية 360 أنها نفّذت أكثر من 6000 ساعة تدريب وأكثر من 1700 مشروع وبرنامج، واستفاد منها أكثر من 2000 مستفيد مباشر و1000 مستفيد غير مباشر، وسجّل في برامجها أكثر من 3500 شخص.',
    },
  },
  {
    id: 'partners',
    words: [
      'partner', 'partners', 'partnership', 'donor', 'donors', 'funded', 'funding', 'sponsor', 'sponsors', 'european union', 'undp', 'iom', 'usaid', 'world bank', 'british council', 'municipality',
      'شريك', 'شركاء', 'شركاؤكم', 'ممول', 'تمويل', 'راعي', 'الاتحاد الاوروبي', 'البنك الدولي', 'المجلس الثقافي البريطاني', 'بلديه',
    ],
    answer: {
      en: 'Tanmia 360 works with partners such as the European Union, IOM, UNDP, the World Bank, USAID, the British Council, the Municipality of Benghazi and Chevening Alumni Libya. If you would like to work with us, write to ' + EMAIL + '.',
      ar: 'تعمل تنمية 360 مع شركاء منهم الاتحاد الأوروبي والمنظمة الدولية للهجرة وبرنامج الأمم المتحدة الإنمائي والبنك الدولي والوكالة الأمريكية للتنمية الدولية والمجلس الثقافي البريطاني وبلدية بنغازي وخريجو تشيفنينغ ليبيا. وإن رغبت في التعاون معنا فراسلنا على ' + isolate(EMAIL) + '.',
    },
  },
  {
    id: 'volunteer',
    words: [
      'volunteer', 'volunteering', 'intern', 'internship', 'join the team', 'job', 'jobs', 'career', 'careers', 'work with you', 'work with us', 'be part of',
      'تطوع', 'متطوع', 'وظيفه', 'وظائف', 'عمل معكم', 'الانضمام الى الفريق', 'انضم الى الفريق', 'تدريب تعاوني',
    ],
    answer: {
      en: 'You can be part of the Tanmia 360 community by taking part in its programs and activities, or by joining as an intern or a volunteer. To ask about it, write to ' + EMAIL + ' or message Tanmia 360 on social media.',
      ar: 'يمكنك أن تكون جزءًا من مجتمع تنمية 360 بالمشاركة في برامجها وأنشطتها أو بالانضمام كمتدرّب أو متطوع. وللاستفسار راسل ' + isolate(EMAIL) + ' أو تواصل مع تنمية 360 على مواقع التواصل.',
    },
  },
  {
    id: 'thanks',
    words: ['thank', 'thanks', 'شكرا', 'شكراً', 'يعطيك العافيه', 'جزاك الله', 'تسلم'],
    answer: {
      en: 'You are welcome! Ask me anything else about 360 Space.',
      ar: 'عفوًا! اسأل عن أي شيء آخر يخص 360 Space.',
    },
  },
  {
    id: 'greeting',
    words: [
      '=hello', '=hi', '=hey', 'good morning', 'good evening', 'مرحبا', 'اهلا', 'السلام عليكم', 'سلام', 'صباح الخير', 'مساء الخير',
    ],
    answer: {
      en: 'Hello! I can answer questions about 360 Space: creating an account, sessions, check-in and where to find us. What would you like to know?',
      ar: 'مرحبًا! يمكنني الإجابة عن أسئلتك حول 360 Space: إنشاء الحساب، الجلسات، تسجيل الحضور، والموقع. بماذا أساعدك؟',
    },
  },
]

const NOT_FOUND: Record<FaqLang, string> = {
  en: 'I do not have an answer for that in my quick answers. Try asking about creating an account, signing in, sessions, check-in or where 360 Space is, or ask the reception team at 360 Space.',
  ar: 'ليس عندي جواب لهذا السؤال في الإجابات السريعة. جرّب السؤال عن إنشاء الحساب أو تسجيل الدخول أو الجلسات أو تسجيل الحضور أو موقع 360 Space، أو اسأل فريق الاستقبال في 360 Space.',
}

// Ignore diacritics and the usual spelling variants of Arabic letters, case, and punctuation
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ئ/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

type Prepared = { topic: Topic; words: { text: string; whole: boolean; weight: number }[] }

const PREPARED: Prepared[] = TOPICS.map((topic) => ({
  topic,
  words: topic.words.map((raw) => {
    const whole = raw.startsWith('=')
    const text = normalize(whole ? raw.slice(1) : raw)
    // A longer phrase says more than a short word; very short words still count a little
    return { text, whole, weight: Math.max(text.length, 4) }
  }),
}))

const MIN_SCORE = 4

// The topic that fits the text best, or null
export function matchTopic(text: string): string | null {
  const padded = ` ${normalize(text)} `
  let best: { id: string; score: number } | null = null
  for (const { topic, words } of PREPARED) {
    let score = 0
    for (const w of words) {
      if (!w.text) continue
      if (w.whole ? padded.includes(` ${w.text} `) : padded.includes(w.text)) score += w.weight
    }
    if (score >= MIN_SCORE && (!best || score > best.score)) best = { id: topic.id, score }
  }
  return best?.id ?? null
}

// Arabic letters -> Arabic, Latin letters -> English, otherwise the page language
export function languageOf(text: string, fallback: FaqLang): FaqLang {
  if (/[؀-ۿ]/.test(text)) return 'ar'
  if (/[A-Za-z]/.test(text)) return 'en'
  return fallback
}

export function quickAnswer(text: string, pageLang: FaqLang): string {
  const lang = languageOf(text, pageLang)
  const id = matchTopic(text)
  const topic = TOPICS.find((t) => t.id === id)
  const answer = topic ? topic.answer[lang] : NOT_FOUND[lang]
  return topic?.noCta ? answer : `${answer} ${CTA[lang]}`
}
