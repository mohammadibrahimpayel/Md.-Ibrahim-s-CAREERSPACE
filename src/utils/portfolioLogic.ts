import {
  DEFAULT_PORTFOLIO_DATA,
  type FaqCategory,
  type FaqItem,
  type GalleryCategory,
  type GalleryItem,
  type Language,
  type PortfolioData,
} from '../data/portfolioData';

export interface MeetingFormValues {
  name: string;
  organization: string;
  contact: string;
  topic: string;
  date: string;
  timeSlot: string;
  notes: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof MeetingFormValues, string>>;
}

export interface ChatActionLink {
  label: string;
  type: 'whatsapp' | 'email' | 'scroll' | 'cv' | 'view-cv' | 'tel';
  href?: string;
  targetId?: string;
}

export interface SupportReply {
  text: string;
  actions: ChatActionLink[];
}

export interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

export interface ChatInlineSegment {
  text: string;
  bold: boolean;
}

export interface ChatBlock {
  type: 'paragraph' | 'list';
  segments?: ChatInlineSegment[];
  items?: ChatInlineSegment[][];
}

export interface ChatAssistantPersona {
  id: 'airin' | 'toha' | 'ibrat';
  name: {
    en: string;
    bn: string;
  };
  title: {
    en: string;
    bn: string;
  };
}

export const LIVE_CHAT_BRAND_NAME = 'CAREERSPACE Connect';

export const CHAT_ASSISTANT_PERSONAS: ChatAssistantPersona[] = [
  {
    id: 'airin',
    name: {
      en: 'Mrs. Mitu Akter Airin',
      bn: 'মিসেস মিতু আক্তার আইরিন',
    },
    title: {
      en: 'Assistant to Mohammad Ibrahim',
      bn: 'মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট',
    },
  },
  {
    id: 'toha',
    name: {
      en: 'Mrs. Toha',
      bn: 'মিসেস তোহা',
    },
    title: {
      en: 'Assistant to Mohammad Ibrahim',
      bn: 'মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট',
    },
  },
  {
    id: 'ibrat',
    name: {
      en: 'Ibrat',
      bn: 'ইবরাত',
    },
    title: {
      en: 'Assistant to Mohammad Ibrahim',
      bn: 'মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট',
    },
  },
];

// Primary assistant Mrs. Mitu Akter Airin leads most turns, with occasional shifts by Mrs. Toha and Ibrat
const ASSISTANT_ROTATION_PATTERN = [0, 0, 1, 0, 2, 0] as const;

export function getAssistantPersonaByStep(step: number): ChatAssistantPersona {
  const safeStep = Number.isFinite(step) ? Math.abs(Math.floor(step)) : 0;
  const idx = ASSISTANT_ROTATION_PATTERN[safeStep % ASSISTANT_ROTATION_PATTERN.length];
  return CHAT_ASSISTANT_PERSONAS[idx] ?? CHAT_ASSISTANT_PERSONAS[0];
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function preparePhoneSpeechText(text: string, lang: Language): string {
  let cleaned = stripMarkdownForSpeech(text)
    // Remove common UI emojis so TTS doesn't pronounce symbol names
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (lang === 'bn') {
    cleaned = cleaned.replace(/২৪\/৭/g, 'চব্বিশ ঘণ্টা');
    // Convert em-dashes and slashes into natural spoken pauses
    cleaned = cleaned.replace(/\s*—\s*/g, ', ').replace(/\s*\/\s*/g, ' বা ');
  } else {
    cleaned = cleaned.replace(/24\/7/g, '24 7');
    cleaned = cleaned.replace(/\s*—\s*/g, ', ');
  }

  // Format phone numbers with natural spoken spacing (e.g., +8801752736311 -> 01752 736 311)
  cleaned = cleaned.replace(/\+?880(1\d{3})(\d{3})(\d{3})/g, '0$1 $2 $3');
  cleaned = cleaned.replace(/\+?880(96\d{2})(\d{3})(\d{3})/g, '0$1 $2 $3');
  cleaned = cleaned.replace(/\b(01\d{3})(\d{3})(\d{3})\b/g, '$1 $2 $3');
  cleaned = cleaned.replace(/\b(096\d{2})(\d{3})(\d{3})\b/g, '$1 $2 $3');

  return cleaned.replace(/\s{2,}/g, ' ').trim();
}

export function buildVoiceCallGreeting(
  lang: Language,
  assistantName: string
): string {
  const safeName =
    assistantName.trim() || CHAT_ASSISTANT_PERSONAS[0].name[lang];
  return lang === 'bn'
    ? `হ্যালো? আসসালামু আলাইকুম! জি, আমি ${safeName} বলছি—মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট। ২৪/৭ যেকোনো প্রয়োজনেই কল করতে পারেন—হ্যাঁ বলুন, আজ আপনাকে কীভাবে সাহায্য করতে পারি?`
    : `Hello? Hi there, this is ${safeName}, Assistant to Mohammad Ibrahim. We're here 24/7 whenever you need us—go ahead, how can I help you today?`;
}

export function buildCallLanguageSwitchedMessage(
  lang: Language,
  assistantName: string
): string {
  const safeName =
    assistantName.trim() || CHAT_ASSISTANT_PERSONAS[0].name[lang];
  return lang === 'bn'
    ? `জি, অবশ্যই—এখন থেকে বাংলায় কথা বলছি। আমি ${safeName}, হ্যাঁ বলুন কীভাবে সাহায্য করতে পারি?`
    : `Of course, let's switch to English. I'm ${safeName}—go ahead, how can I help?`;
}

/**
 * Normalizes NFC/NFD Bangla dotted characters (য় -> য+়, ড় -> ড+়, ঢ় -> ঢ+়)
 * and strips zero-width joiners so Bangla keyboards (Avro, Ridmik, Gboard, macOS)
 * always match keyword patterns consistently.
 */
export function normalizeBanglaUnicode(text: string): string {
  return text
    .replace(/\u09DF/g, '\u09AF\u09BC')
    .replace(/\u09DC/g, '\u09A1\u09BC')
    .replace(/\u09DD/g, '\u09A2\u09BC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');
}

export function formatCallDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface CallbackPhoneValidation {
  valid: boolean;
  normalized: string;
  e164: string;
  error?: string;
}

export function normalizeToE164Phone(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return '';

  const asciiDigitsConverted = trimmed.replace(/[\u09E6-\u09EF]/g, (ch) =>
    String(ch.charCodeAt(0) - 0x09e6)
  );
  const hasLeadingPlus = asciiDigitsConverted.startsWith('+');
  const digitsOnly = asciiDigitsConverted.replace(/\D/g, '');
  if (!digitsOnly) return '';

  // Fix common BD "+017..." or "+880017..." typos cleanly
  if (hasLeadingPlus) {
    if (digitsOnly.startsWith('01') && digitsOnly.length === 11) {
      return `+880${digitsOnly.slice(1)}`;
    }
    if (digitsOnly.startsWith('88001') && digitsOnly.length === 14) {
      return `+880${digitsOnly.slice(4)}`;
    }
    return `+${digitsOnly}`;
  }

  if (digitsOnly.startsWith('00') && digitsOnly.length > 4) {
    return `+${digitsOnly.slice(2)}`;
  }

  // Standard Bangladesh 11-digit mobile (01XXXXXXXXX) or IP hotline (096XXXXXXXX)
  if (
    (digitsOnly.startsWith('01') || digitsOnly.startsWith('096')) &&
    digitsOnly.length === 11
  ) {
    return `+880${digitsOnly.slice(1)}`;
  }

  if (digitsOnly.startsWith('880') && digitsOnly.length === 13) {
    return `+${digitsOnly}`;
  }

  return `+${digitsOnly}`;
}

export function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function validateCallbackPhone(
  rawPhone: string,
  lang: Language
): CallbackPhoneValidation {
  const trimmed = rawPhone.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      e164: '',
      error:
        lang === 'bn'
          ? 'অনুগ্রহ করে আপনার মোবাইল বা হোয়াটসঅ্যাপ নাম্বার লিখুন।'
          : 'Please enter your mobile or phone number.',
    };
  }

  // Convert Bengali digits (০-৯) to ASCII digits cleanly
  const asciiDigitsConverted = trimmed.replace(/[\u09E6-\u09EF]/g, (ch) =>
    String(ch.charCodeAt(0) - 0x09e6)
  );
  const cleaned = asciiDigitsConverted.replace(/[^\d+]/g, '');
  const digitsOnly = cleaned.replace(/\D/g, '');

  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return {
      valid: false,
      normalized: cleaned,
      e164: '',
      error:
        lang === 'bn'
          ? 'সঠিক মোবাইল নাম্বার দিন (কমপক্ষে ৭ থেকে ১৫ ডিজিট, যেমনঃ 017XXXXXXXX)।'
          : 'Please enter a valid 7 to 15 digit phone number (e.g. +88017XXXXXXXX).',
    };
  }

  return {
    valid: true,
    normalized: cleaned.startsWith('+') ? cleaned : digitsOnly,
    e164: normalizeToE164Phone(cleaned),
  };
}

export const CUSTOMER_CARE_TOPICS: Array<{
  id: string;
  label: { en: string; bn: string };
}> = [
  {
    id: 'general',
    label: {
      en: '24/7 Customer Care & Consultation',
      bn: '২৪/৭ কাস্টমার কেয়ার ও সাধারণ সহায়তা',
    },
  },
  {
    id: 'ecommerce',
    label: {
      en: 'Order & E-Commerce Page Support',
      bn: 'অর্ডার, ই-কমার্স ও পেজ সাপোর্ট',
    },
  },
  {
    id: 'web-design',
    label: {
      en: 'Website, Graphic Design & Video Quote',
      bn: 'ওয়েবসাইট, গ্রাফিক ডিজাইন ও ভিডিও',
    },
  },
  {
    id: 'career-cv',
    label: {
      en: 'Hiring, Office Admin & CV Inquiry',
      bn: 'চাকরি, অফিস অ্যাডমিন ও সিভি তথ্য',
    },
  },
  {
    id: 'urgent',
    label: {
      en: 'Urgent Project / Direct Hotline',
      bn: 'জরুরি প্রজেক্ট ও সরাসরি হটলাইন',
    },
  },
];

export function buildAiCallbackGreeting(
  lang: Language,
  assistantName: string,
  phoneNumber: string,
  callerName?: string,
  topic?: string,
  appNumber?: string
): string {
  const safeName =
    assistantName.trim() || CHAT_ASSISTANT_PERSONAS[0].name[lang];
  const safePhone = phoneNumber.trim();
  const safeAppNumber = appNumber?.trim() || '+8809611525249';
  const safeCaller = callerName?.trim();
  const safeTopic = topic?.trim();

  if (lang === 'bn') {
    const callerIntro = safeCaller ? ` ${safeCaller}` : '';
    const topicPhrase = safeTopic ? ` (“${safeTopic}” নিয়ে)` : '';
    return `হ্যালো? আসসালামু আলাইকুম${callerIntro}! জি, আমি ${safeName} বলছি—মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট। অ্যাপস-এর নাম্বার ${safeAppNumber} থেকে আপনার দেওয়া ${safePhone} নাম্বারে ২৪/৭ এআই কাস্টমার কেয়ার কল ব্যাক করলাম${topicPhrase}। হ্যাঁ বলুন, কীভাবে সাহায্য করতে পারি?`;
  }

  const callerIntroEn = safeCaller ? ` ${safeCaller}` : '';
  const topicPhraseEn = safeTopic ? ` about "${safeTopic}"` : '';
  return `Hello${callerIntroEn}? Hi, this is ${safeName}, Assistant to Mohammad Ibrahim, calling your number ${safePhone} back from our app's 24/7 number ${safeAppNumber} with 24/7 AI Customer Care${topicPhraseEn}. Go ahead, how can I help you?`;
}

export function mapTwilioDigitToQuery(
  digits: string,
  lang: Language
): string | null {
  const clean = digits.trim();
  if (!clean) return null;
  if (clean === '1') {
    return lang === 'bn'
      ? 'ওয়েবসাইট, গ্রাফিক ডিজাইন ও ভিডিও এডিটিং সার্ভিস ও রেট বলুন'
      : 'Tell me about website, graphic design, video editing services and pricing';
  }
  if (clean === '2') {
    return lang === 'bn'
      ? 'মোহাম্মদ ইব্রাহিমের সিভি ও ২০১৬ থেকে আইটি অভিজ্ঞতা সম্পর্কে বলুন'
      : 'Tell me about Mohammad Ibrahim CV and IT experience since 2016';
  }
  if (clean === '3') {
    return lang === 'bn'
      ? 'ই-কমার্স অর্ডার ও সোশ্যাল পেজ মডারেশন সাপোর্ট সম্পর্কে বলুন'
      : 'Tell me about e-commerce order handling and social page support';
  }
  if (clean === '4' || clean === '0') {
    return lang === 'bn'
      ? 'হোয়াটসঅ্যাপ ও সরাসরি যোগাযোগের নাম্বার দিন'
      : 'Share direct WhatsApp and hotline contact numbers';
  }
  return null;
}

export function filterGalleryItems(
  items: GalleryItem[],
  category: GalleryCategory
): GalleryItem[] {
  if (category === 'all') {
    return items;
  }
  return items.filter((item) => item.category === category);
}

export function validateMeetingForm(
  values: MeetingFormValues,
  lang: Language
): ValidationResult {
  const errors: Partial<Record<keyof MeetingFormValues, string>> = {};

  if (!values.name.trim()) {
    errors.name =
      lang === 'bn'
        ? 'আপনার পূর্ণ নাম লিখুন।'
        : 'Please enter your full name.';
  }

  if (!values.contact.trim()) {
    errors.contact =
      lang === 'bn'
        ? 'ফোন নম্বর বা ইমেইল ঠিকানা লিখুন।'
        : 'Please provide a phone number or email address.';
  }

  if (!values.date.trim()) {
    errors.date =
      lang === 'bn'
        ? 'মিটিংয়ের তারিখ নির্বাচন করুন।'
        : 'Please select a preferred meeting date.';
  }

  if (!values.timeSlot.trim()) {
    errors.timeSlot =
      lang === 'bn'
        ? 'একটি সময় নির্বাচন করুন।'
        : 'Please choose a time slot.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildMeetingSummaryText(
  values: MeetingFormValues,
  lang: Language
): string {
  if (lang === 'bn') {
    return [
      `নতুন মিটিং / সাক্ষাৎকারের অনুরোধ — মোঃ ইব্রাহিম`,
      `নাম: ${values.name.trim()}`,
      values.organization.trim()
        ? `প্রতিষ্ঠান: ${values.organization.trim()}`
        : null,
      `যোগাযোগ: ${values.contact.trim()}`,
      `বিষয়: ${values.topic}`,
      `তারিখ: ${values.date}`,
      `সময়: ${values.timeSlot}`,
      values.notes.trim() ? `বিস্তারিত: ${values.notes.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `New Meeting / Consultation Request — Md. Ibrahim`,
    `Name: ${values.name.trim()}`,
    values.organization.trim()
      ? `Organization: ${values.organization.trim()}`
      : null,
    `Contact: ${values.contact.trim()}`,
    `Topic: ${values.topic}`,
    `Preferred Date: ${values.date}`,
    `Time Slot: ${values.timeSlot}`,
    values.notes.trim() ? `Notes: ${values.notes.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildEmailMailtoUrl(
  email: string,
  subject: string,
  body: string
): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function getContactEmails(contact: PortfolioData['contact']): string[] {
  const candidates = [
    contact.email,
    ...(Array.isArray(contact.emails) ? contact.emails : []),
  ]
    .map((e) => (typeof e === 'string' ? e.trim() : ''))
    .filter(Boolean);
  return Array.from(new Set(candidates));
}

export function normalizeExternalUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '#';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

export function detectConversationLanguage(
  query: string,
  fallbackLang: Language
): Language {
  const trimmed = normalizeBanglaUnicode(query).trim();
  if (!trimmed) return fallbackLang;

  // Bengali Unicode block
  if (/[\u0980-\u09FF]/.test(trimmed)) {
    return 'bn';
  }

  const lower = trimmed.toLowerCase();
  const banglishPattern =
    /\b(kemon|acchen|achen|assalamu|salam|amar|amake|amader|apnar|apni|tumi|tomar|tomader|kothay|kothai|thikana|basha|basa|boyos|porashona|koto|kotodin|taka|lagbe|lagbo|chai|chao|parben|paren|korben|koren|koro|korbo|banate|banaben|banano|diben|daw|dao|ache|achen|thaken|thako|jogajog|chobi|dhonnobad|bhalo|valo|sundor|ki\s+kor\w*|ki\s+kaj|kaj\s+kor\w*|bolun|bolen|janaben|dekhte|dekhao|dakhao|shomporke|somporke|kivabe|keno|kokhon|bhai|vaia|vai|ekta|ektu|hobe|hobey|naki|jonno)\b/i;
  if (banglishPattern.test(lower)) {
    return 'bn';
  }

  // English letters without Banglish markers
  if (/[a-z]{3,}/i.test(trimmed)) {
    return 'en';
  }

  return fallbackLang;
}

export async function parseJsonResponseSafe<T = unknown>(
  res: Response
): Promise<T | null> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function generateInstantSupportReply(
  query: string,
  lang: Language,
  data: PortfolioData,
  assistantName?: string
): SupportReply {
  const normalizedQuery = normalizeBanglaUnicode(query);
  const replyLang = detectConversationLanguage(normalizedQuery, lang);
  const resolvedAssistant =
    assistantName?.trim() || CHAT_ASSISTANT_PERSONAS[0].name[replyLang];
  const q = normalizedQuery.toLowerCase();
  const waHref = buildWhatsAppUrl(
    data.contact.whatsappPrimary,
    replyLang === 'bn'
      ? `আসসালামু আলাইকুম ইব্রাহিম, আপনার ওয়েবসাইট থেকে যোগাযোগ করছি: ${query}`
      : `Hello Md. Ibrahim, reaching out via your portfolio: ${query}`
  );

  const isThanks =
    /^(thanks|thank you|thx|ok|okay|great|awesome|perfect|ধন্যবাদ|শুভকামনা|ঠিক আছে|দারুণ|চমৎকার|ভালো থাকবেন)\b/i.test(
      q.trim()
    );
  const isIdentityQuestion =
    /(who\s*(are\s*you|am\s*i\s*(talking|chatting))|your\s*name|what('s|\s+is)\s+your\s+name|are\s+you\s+(a\s+)?(bot|robot|ai|human)|tomar\s*nam|apnar\s*nam|tumi\s*ke|apni\s*ke|ke\s*bolchen|nam\s*ki|নাম\s*ক[িী]|আপনার\s*পরিচয়|আপনি\s*কে|তুমি\s*কে|কে\s*বলছেন|রোবট)/i.test(
      q
    );
  const isHowAreYou =
    /(how are you|how's it going|what's up|কেমন আছেন|কি অবস্থা|কী অবস্থা|কেমন আছ|kemon achen|kemon acchen|kemon acho)/i.test(
      q
    );
  const isGreeting =
    /^(hi|hello|hey|salam|assalam|assalamu|good\s*(morning|afternoon|evening)|হ্যালো|হাই|সালাম|আসসালামু|ওহে)\b/i.test(
      q.trim()
    );
  const isUrgent =
    /urgent|emergency|asap|right\s*now|immediately|জরুরি|জরুরী|অর্জেন্ট|এখনই|তাড়াতাড়ি/.test(
      q
    );
  const isBioLocation =
    /age|born|birth|birthday|father|mother|parent|family|language|sandwip|halishahar|where\s*(are\s*you|do\s*you\s*live|is\s*he\s*from)|boyos|basha|basa|thikana|বয়স|জন্ম|পিতা|মাতা|বাবা|মা|ভাষা|সন্দ্বীপ|হালিশহর|বাসা|কোথায়\s*থাকেন|বাড়ি\s*কোথায়/.test(
      q
    );
  const isPricing =
    /price|pricing|rate|cost|salary|fee|budget|charge|package|quote|koto|taka|দাম|টাকা|বেতন|খরচ|চার্জ|বাজেট|রেট|ফি|কত\s*লাগবে/.test(
      q
    );
  const isTurnaround =
    /fast|delivery|turnaround|how\s*long|kotodin|koto\s*din|remote|onsite|on-site|availability|hours|সময়|কতদিন|ডেলিভারি|রিমোট|চট্টগ্রাম|অ্যাভেইলেবল|kothay/.test(
      q
    );
  const isShowreel =
    /video|reel|showreel|gallery|photo|portfolio|behance|linkedin|sample|chobi|ভিডিও|গ্যালারি|ছবি|পোর্টফোলিও/.test(
      q
    );
  const isSchedule =
    /meet|schedule|book|appointment|slot|মিটিং|সিডিউল|সাক্ষাৎ|সাক্ষাৎকার/.test(q);
  const isCvOnly =
    /^(?:.*\b)?(cv|resume|curriculum|biodata|সিভি|বায়োডাটা|জীবনবৃত্তান্ত|রিজিউম|রেজুমে)(?:\b.*)?$/i.test(q) &&
    !/office|accounts|moderator|salary|বেতন|hire|চাকরি/.test(q);
  const isExperience2016 =
    /2016|ict|research|story|journey|background|about\s*(him|ibrahim|you)|who\s*is\s*(he|him|ibrahim|mohammad)|experience|২০১৬|আইটি|তথ্য ও যোগাযোগ|তথ্যপ্রযুক্তি|গবেষণা|অভিজ্ঞতা|অনলাইন|সম্পর্কে|শম্পর্কে|পরিচয়|পরিচিতি|shomporke|somporke|rni\s*graphics/.test(
      q
    );
  const isHire =
    /hire|job|interview|cv|resume|role|admin|moderator|office|accounts|typing|excel|অফিস|চাকরি|চাকুরী|সিভি|নিয়োগ|মডারেটর|হিসাব|টাইপিং/.test(
      q
    );
  const isServices =
    /service|design|graphic|website|web|ai|marketing|brand|rni|techjafra|banate|banaben|ki\s*kaj|kaj\s*kor|সার্ভিস|ডিজাইন|ওয়েবসাইট|মার্কেটিং|এজেন্সি|ক[িী]\s*(ক[িী]\s*)?কাজ|কাজ\s*করেন|পোস্টার|ব্যানার|লোগো|এডিটিং|এডিট|ফ্রিল্যান্সিং|ব্যবসা|সেবা/.test(
      q
    );
  const isEcommerceSupport =
    /e-?commerce|order|page\s*(support|admin|moderation)|inbox|courier|customer\s*care|ই-?কমার্স|অর্ডার|পেইজ|পেজ|ইনবক্স|কুরিয়ার|মডারেশন|কাস্টমার\s*কেয়ার/.test(
      q
    );
  const isEducation =
    /study|education|college|npc|ssc|course|certificate|robi|school|porashona|পড়াশোনা|পড়ালেখা|শিক্ষা|কোর্স|সার্টিফিকেট|রবি|কলেজ|ডিপ্লোমা|স্কুল/.test(
      q
    );
  const isContact =
    /contact|phone|call|callback|number|whatsapp|email|address|24\/7|hotline|jogajog|যোগাযোগ|নম্বর|নাম্বার|ফোন|ঠিকানা|হোয়াটসঅ্যাপ|ইমেইল|জিমেইল|কলব্যাক|কল\s*বেক|কল\s*(করুন|দিন|দাও)|কথা\s*বলতে/.test(
      q
    );

  const warmPrefix = isHowAreYou
    ? replyLang === 'bn'
      ? 'আলহামদুলিল্লাহ, খুব ভালো আছি! জিজ্ঞাসা করার জন্য ধন্যবাদ। '
      : 'Doing great, thank you for asking! '
    : isGreeting &&
        (isUrgent ||
          isBioLocation ||
          isExperience2016 ||
          isCvOnly ||
          isPricing ||
          isTurnaround ||
          isShowreel ||
          isSchedule ||
          isHire ||
          isServices ||
          isEcommerceSupport ||
          isEducation ||
          isContact)
      ? replyLang === 'bn'
        ? 'ওয়ালাইকুমুস সালাম! '
        : 'Hello and welcome! '
      : '';

  const hasSubstantiveTopic =
    isUrgent ||
    isBioLocation ||
    isCvOnly ||
    isExperience2016 ||
    isSchedule ||
    isPricing ||
    isTurnaround ||
    isShowreel ||
    isHire ||
    isServices ||
    isEcommerceSupport ||
    isEducation ||
    isContact;

  if (isIdentityQuestion && !hasSubstantiveTopic) {
    return {
      text:
        replyLang === 'bn'
          ? `আমি মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট **${resolvedAssistant}** বলছি। ইব্রাহিমের কাজের সময়সূচি, ২০১৬ থেকে তার আইটি ও প্রযুক্তি অভিজ্ঞতা, প্রজেক্ট বা সিভি সংক্রান্ত যেকোনো বিষয়ে আমি আপনাকে সরাসরি সাহায্য করতে পারি।`
          : `I am **${resolvedAssistant}**, Assistant to Mohammad Ibrahim. I'm right here to assist you with his availability, IT & ICT background since 2016, creative/web projects, or sharing his official CV.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
        {
          label: replyLang === 'bn' ? 'সরাসরি হোয়াটসঅ্যাপ' : 'WhatsApp Now',
          type: 'whatsapp',
          href: waHref,
        },
      ],
    };
  }

  if (isHowAreYou && !hasSubstantiveTopic) {
    return {
      text:
        replyLang === 'bn'
          ? `আলহামদুলিল্লাহ, খুব ভালো আছি! আমি মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট **${resolvedAssistant}** বলছি। আপনি কেমন আছেন? চাকরি, ২০১৬ থেকে ইব্রাহিমের আইটি-প্রযুক্তি অভিজ্ঞতা, ডিজাইন-ভিডিও-ওয়েব প্রজেক্ট কিংবা সিভি দেখার বিষয়ে কীভাবে সাহায্য করতে পারি?`
          : `Doing great, thank you for asking! I am **${resolvedAssistant}**, Assistant to Mohammad Ibrahim. How can I help you today—would you like to review his CV, explore his IT & ICT journey since 2016, or plan a creative/web project?`,
      actions: [
        {
          label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
        {
          label: replyLang === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF',
          type: 'cv',
          href: data.profile.cvPdfUrl,
        },
        {
          label: replyLang === 'bn' ? 'সরাসরি হোয়াটসঅ্যাপ' : 'WhatsApp Now',
          type: 'whatsapp',
          href: waHref,
        },
      ],
    };
  }

  if (isThanks && !hasSubstantiveTopic) {
    return {
      text:
        replyLang === 'bn'
          ? `আপনাকেও অসংখ্য ধন্যবাদ! যেকোনো প্রয়োজনে কিংবা সরাসরি কথা বলতে ২৪/৭ হটলাইন (**${data.contact.serviceHotlines24x7[0]}**) বা হোয়াটসঅ্যাপে যেকোনো সময় নক করতে পারেন। আপনার দিনটি শুভ হোক।`
          : `You're very welcome! Feel free to reach out anytime—our 24/7 desk (**${data.contact.serviceHotlines24x7[0]}**) and WhatsApp are always open whenever you need assistance.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে যোগাযোগ' : 'Chat on WhatsApp',
          type: 'whatsapp',
          href: waHref,
        },
      ],
    };
  }

  // Multi-intent smart composition: if the visitor asks 2+ distinct things in one message
  // (e.g., "ki kaj koren? website banate koto taka ar kotodin lagbe?" or "age, basha & urgent contact"),
  // compose a cohesive, human-like response answering every part seamlessly.
  const intentCount = [
    isServices,
    isEcommerceSupport,
    isPricing,
    isTurnaround,
    isBioLocation,
    isExperience2016,
    isContact || isUrgent,
    isEducation,
    isHire,
  ].filter(Boolean).length;

  if (intentCount >= 2 && !isCvOnly) {
    const parts: string[] = [];
    const actions: ChatActionLink[] = [];
    const seenActions = new Set<string>();
    const addAction = (act: ChatActionLink) => {
      const key = `${act.type}:${act.targetId ?? act.label}`;
      if (!seenActions.has(key) && actions.length < 3) {
        seenActions.add(key);
        actions.push(act);
      }
    };

    if (isUrgent) {
      parts.push(
        replyLang === 'bn'
          ? `জরুরি কাজের জন্য এখনই ২৪/৭ হটলাইন (**${data.contact.serviceHotlines24x7[0]}**) বা হোয়াটসঅ্যাপ (**${data.contact.whatsappPrimary}**) চালু আছে—তাৎক্ষণিক রেসপন্স পাবেন।`
          : `For urgent support, Md. Ibrahim's 24/7 hotline (**${data.contact.serviceHotlines24x7[0]}**) and WhatsApp (**${data.contact.whatsappPrimary}**) are open right now for immediate turnaround.`
      );
      addAction({
        label: replyLang === 'bn' ? '২৪/৭ কল করুন' : 'Call 24/7 Hotline',
        type: 'tel',
        href: `tel:${data.contact.serviceHotlines24x7[0]}`,
      });
    }

    if (isBioLocation) {
      parts.push(
        replyLang === 'bn'
          ? `মোঃ ইব্রাহিমের জন্ম **২৪ এপ্রিল ২০০৭** (বাংলাদেশি, বাংলা ও ইংরেজিতে সাবলীল)। বর্তমানে **হালিশহর বি-ব্লক, চট্টগ্রামে** থাকেন (স্থায়ী ঠিকানা: মুছাপুর, সন্দ্বীপ, চট্টগ্রাম) এবং চট্টগ্রাম ও অনলাইন রিমোট—উভয়ভাবে কাজ করেন।`
          : `Md. Ibrahim was born **24 April 2007** (fluent in Bengali & English) and lives in **Halishahar B-Block, Chattogram** (permanent home: Mushapur, Sandwip), available both locally in Chattogram and 24/7 remotely.`
      );
    }

    if (isExperience2016) {
      parts.push(
        replyLang === 'bn'
          ? `**২০১৬ সাল থেকেই** তিনি আইটি ও তথ্যপ্রযুক্তি, অনলাইন কাজ এবং আধুনিক টেকনোলজি নিয়ে গবেষণা করছেন, পাশাপাশি নিজ এজেন্সি **RNI Graphics** প্রতিষ্ঠা ও টেকজাফরা এজেন্সিতে কাজ করেছেন।`
          : `**Since 2016**, he has continuously researched IT, ICT, and online workflows while founding **RNI Graphics Agency** and working with Techjafra Agency.`
      );
    }

    if (isServices) {
      parts.push(
        replyLang === 'bn'
          ? `তিনি মূলত **এআই-সমর্থিত ওয়েবসাইট ও ল্যান্ডিং পেজ**, প্রফেশনাল **গ্রাফিক ডিজাইন ও ব্র্যান্ডিং**, **মার্কেটিং ভিডিও এডিটিং/রিলস** এবং **ই-কমার্স পেজ অ্যাডমিন ও অফিস আইটি সাপোর্ট** সেবা দেন।`
          : `He delivers **AI-assisted websites & landing pages**, **business graphic design & branding**, **marketing video editing/reels**, and **e-commerce page administration & office IT support**.`
      );
    }

    if (isEcommerceSupport && !isServices) {
      parts.push(
        replyLang === 'bn'
          ? `**অর্ডার ও ই-কমার্স কাস্টমার কেয়ার:** দ্রুত অর্ডার গ্রহণ, কনফার্মেশন কল, গ্রাহকের ইনবক্স ও কমেন্ট সমাধান, কুরিয়ার সমন্বয় এবং দৈনিক বিক্রয় ও হিসাব সংরক্ষণের সম্পূর্ণ সাপোর্ট দেওয়া হয়।`
          : `**Order & E-Commerce Customer Care:** Rapid order intake, confirmation calls, inbox & comment resolution, courier coordination, and daily ledger reporting.`
      );
    }

    if (isHire && !isServices && !isEcommerceSupport) {
      parts.push(
        replyLang === 'bn'
          ? `ন্যাশনাল পলিটেকনিক কলেজে (CST) অধ্যয়নরত ইব্রাহিম অফিস অ্যাডমিন, হিসাব-নিকাশ, দ্রুত বাংলা-ইংরেজি টাইপিং ও ই-কমার্স পেজ মডারেশনের জন্য প্রস্তুত।`
          : `Studying CST at National Polytechnic College, Ibrahim is ready for E-Commerce Moderation, Office Admin & Accounts, and bilingual typing roles.`
      );
      addAction({
        label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
        type: 'view-cv',
      });
    }

    if (isEducation) {
      parts.push(
        replyLang === 'bn'
          ? `বর্তমানে ন্যাশনাল পলিটেকনিক কলেজে **কম্পিউটার সায়েন্স (CST) ডিপ্লোমা** করছেন এবং **২০২৬** সালে বিজ্ঞান বিভাগে এসএসসি উত্তীর্ণ হয়েছেন।`
          : `He is pursuing a Diploma in **Computer Science & Technology (CST)** at National Polytechnic College after completing SSC (Science, 2026).`
      );
    }

    if (isPricing) {
      parts.push(
        replyLang === 'bn'
          ? `**রেট ও বাজেট:** কাজের ধরন অনুযায়ী নমনীয় প্যাকেজ বা মাসিক ভিত্তিতে সাশ্রয়ী রেট নির্ধারণ করা হয়—সঠিক কোটেশনের জন্য হোয়াটসঅ্যাপে প্রজেক্টের ধরন জানালেই সাথে সাথেই বাজেট জানিয়ে দেওয়া হবে।`
          : `**Pricing:** Flexible per-project packages or monthly retainers tailored to your exact scope—message on WhatsApp (**${data.contact.whatsappPrimary}**) for an instant quote.`
      );
    }

    if (isTurnaround) {
      parts.push(
        replyLang === 'bn'
          ? `**ডেলিভারি সময়:** গ্রাফিক্স সাধারণত **২৪ ঘণ্টায়**, ভিডিও এডিটিং **২৪–৪৮ ঘণ্টায়** এবং পূর্ণাঙ্গ ওয়েবসাইট/ল্যান্ডিং পেজ **২–৪ দিনে** ডেলিভারি দেওয়া হয় (চট্টগ্রামে সরাসরি ও সারা দেশে ২৪/৭ রিমোট)।`
          : `**Turnaround:** Graphics within **24h**, video edits in **24–48h**, and responsive websites/landing pages in **2–4 days** (Chattogram on-site & 24/7 remote).`
      );
      addAction({
        label: replyLang === 'bn' ? '২৪/৭ কল করুন' : 'Call 24/7 Hotline',
        type: 'tel',
        href: `tel:${data.contact.serviceHotlines24x7[0]}`,
      });
    }

    if (isContact && !isUrgent) {
      const emailList = getContactEmails(data.contact).join(', ');
      parts.push(
        replyLang === 'bn'
          ? `যোগাযোগ: হটলাইন **${data.contact.serviceHotlines24x7[0]}**, হোয়াটসঅ্যাপ **${data.contact.whatsappPrimary}**, জিমেইল **${emailList}**।`
          : `Reach him directly via 24/7 hotline **${data.contact.serviceHotlines24x7[0]}**, WhatsApp **${data.contact.whatsappPrimary}**, or Gmail **${emailList}**.`
      );
      addAction({
        label: replyLang === 'bn' ? '২৪/৭ কল করুন' : 'Call 24/7 Hotline',
        type: 'tel',
        href: `tel:${data.contact.serviceHotlines24x7[0]}`,
      });
    }

    addAction({
      label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে আলোচনা' : 'Chat on WhatsApp',
      type: 'whatsapp',
      href: waHref,
    });
    addAction({
      label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
      type: 'view-cv',
    });
    addAction({
      label: replyLang === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF',
      type: 'cv',
      href: data.profile.cvPdfUrl,
    });

    return {
      text: `${warmPrefix}${parts.join('\n')}`,
      actions,
    };
  }

  if (isUrgent) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}অবশ্যই! জরুরি প্রজেক্ট বা তাৎক্ষণিক সাপোর্টের জন্য আমাদের **২৪/৭ সার্ভিস হটলাইন (${data.contact.serviceHotlines24x7[0]})** অথবা **হোয়াটসঅ্যাপ (${data.contact.whatsappPrimary})** এখনই খোলা আছে—সরাসরি কল বা মেসেজ করলে সাথে সাথেই কাজ শুরু করা যাবে।`
          : `${warmPrefix}Certainly! For urgent work or immediate coordination, call our **24/7 Service Hotline (${data.contact.serviceHotlines24x7[0]})** or message **WhatsApp (${data.contact.whatsappPrimary})** right now for immediate attention.`,
      actions: [
        {
          label: replyLang === 'bn' ? '২৪/৭ কল করুন' : 'Call 24/7 Hotline',
          type: 'tel',
          href: `tel:${data.contact.serviceHotlines24x7[0]}`,
        },
        {
          label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে মেসেজ' : 'WhatsApp Now',
          type: 'whatsapp',
          href: waHref,
        },
      ],
    };
  }

  if (isBioLocation) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}**মোঃ ইব্রাহিম** (জন্ম: **২৪ এপ্রিল ২০০৭**) বর্তমানে **হালিশহর বি-ব্লক, চট্টগ্রামে** অবস্থান করছেন (স্থায়ী ঠিকানা: মুছাপুর, সন্দ্বীপ, চট্টগ্রাম)। তিনি বাংলা ও ইংরেজি উভয় ভাষায় সাবলীল এবং চট্টগ্রামে সরাসরি ও সারা দেশে ২৪/৭ রিমোট সাপোর্টে কাজ করেন।`
          : `${warmPrefix}**Md. Ibrahim** (born **24 April 2007**, Bangladeshi) is based in **Halishahar B-Block, Chattogram** (permanent address: Mushapur, Sandwip, Chattogram). Fluent in Bengali & English, he is available for Chattogram on-site roles and 24/7 remote execution.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
        {
          label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে যোগাযোগ' : 'Chat on WhatsApp',
          type: 'whatsapp',
          href: waHref,
        },
      ],
    };
  }

  if (isCvOnly) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}অবশ্যই! নিচের **"সিভি দেখুন"** বাটনে ক্লিক করে আপনি এখনই মোঃ ইব্রাহিমের সম্পূর্ণ A4 অফিশিয়াল সিভি প্রিভিউ করতে পারেন, অথবা **"PDF ডাউনলোড"** বাটনে ক্লিক করে সরাসরি অফিশিয়াল PDF ফাইলটি ডাউনলোড করতে পারেন।`
          : `${warmPrefix}Certainly! Click **View Official CV** below to inspect Md. Ibrahim's complete A4 Curriculum Vitae in the interactive reader, or click **Download PDF** to save the verified file immediately.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
        {
          label: replyLang === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF',
          type: 'cv',
          href: data.profile.cvPdfUrl,
        },
      ],
    };
  }

  if (isExperience2016) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}**২০১৬ সাল থেকেই** (ছোটবেলা থেকে) মোঃ ইব্রাহিম আইটি সেক্টর, তথ্য ও যোগাযোগ প্রযুক্তি (ICT), অনলাইনে নানান কাজ এবং আধুনিক টেকনোলজি নিয়ে গভীরভাবে গবেষণা ও জ্ঞানার্জন করে আসছেন। সেই বাস্তব অভিজ্ঞতার ধারাবাহিকতায় তিনি নিজের এজেন্সি **RNI Graphics** প্রতিষ্ঠা করেছেন, টেকজাফরা এজেন্সিতে কাজ করেছেন এবং বর্তমানে ন্যাশনাল পলিটেকনিক কলেজে কম্পিউটার সায়েন্স অ্যান্ড টেকনোলজিতে (CST) ডিপ্লোমা করছেন।`
          : `${warmPrefix}**Since 2016**, from a young age, Md. Ibrahim has been deeply immersed in the IT sector, Information & Communication Technology (ICT), online workflows, and continuous technology research. Combining nearly a decade of hands-on digital exploration with founding **RNI Graphics Agency**, contributing at Techjafra Agency, and studying Computer Science & Technology at National Polytechnic College, he brings rare practical intuition alongside formal engineering discipline.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
        {
          label: replyLang === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF',
          type: 'cv',
          href: data.profile.cvPdfUrl,
        },
        {
          label: replyLang === 'bn' ? '৩০ সেকেন্ড শো-রিল' : 'Watch 30s Showreel',
          type: 'scroll',
          targetId: 'gallery',
        },
      ],
    };
  }

  if (isSchedule) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}আপনি যেকোনো দিন সরাসরি মিটিং সিডিউল করতে পারেন। আপনার সুবিধামতো তারিখ ও সময় বেছে নিন—সাবমিট করলে সরাসরি হোয়াটসঅ্যাপ (**${data.contact.whatsappPrimary}**) ও ইমেইলে (**${data.contact.email}**) বার্তা পৌঁছে যাবে।`
          : `${warmPrefix}You can schedule a meeting 24/7. Pick your preferred date and time in the Meeting Scheduler section, and send it directly to Md. Ibrahim's WhatsApp (**${data.contact.whatsappPrimary}**) or Email (**${data.contact.email}**).`,
      actions: [
        {
          label: replyLang === 'bn' ? 'মিটিং সিডিউল খুলুন' : 'Open Scheduler',
          type: 'scroll',
          targetId: 'schedule',
        },
        {
          label: replyLang === 'bn' ? 'সরাসরি হোয়াটসঅ্যাপ' : 'WhatsApp Now',
          type: 'whatsapp',
          href: waHref,
        },
      ],
    };
  }

  if (isPricing) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}কাজের ধরন, মাসিক ই-কমার্স মডারেশন অথবা প্রজেক্টের পরিধি (গ্রাফিক্স, ভিডিও এডিটিং, ওয়েবসাইট) অনুযায়ী সাশ্রয়ী ও নমনীয় বাজেট নির্ধারণ করা হয়।\n- ফুল-টাইম বা পার্ট-টাইম অফিস, আইটি সাপোর্ট ও পেজ অ্যাডমিন\n- প্যাকেজ বা প্রজেক্টভিত্তিক ডিজাইন, ভিডিও এডিটিং ও ওয়েবসাইট\nদ্রুত কোটেশন বা বেতন-ভাতা আলোচনার জন্য সরাসরি হোয়াটসঅ্যাপে বার্তা দিন।`
          : `${warmPrefix}Rates and compensation are flexible based on engagement scope:\n- Monthly retainer or full/part-time role (E-Commerce Admin, Office & IT Support)\n- Per-project or campaign bundles (Graphic Design, Video Edits, AI Web Builds)\nMessage on WhatsApp (**${data.contact.whatsappPrimary}**) with your scope for an immediate quote.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে বাজেট আলোচনা' : 'Discuss Quote on WhatsApp',
          type: 'whatsapp',
          href: waHref,
        },
        {
          label: replyLang === 'bn' ? 'মিটিং সিডিউল' : 'Book Consultation',
          type: 'scroll',
          targetId: 'schedule',
        },
      ],
    };
  }

  if (isTurnaround) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}ডেলিভারি সময় ও কাজের অবস্থান:\n- **সোশ্যাল পোস্ট ও গ্রাফিক্স:** সাধারণত ২৪ ঘণ্টার মধ্যে\n- **ভিডিও এডিটিং ও রিলস:** ২৪–৪৮ ঘণ্টা\n- **ল্যান্ডিং পেজ ও ওয়েবসাইট:** ২–৪ দিন\nহালিশহর বি-ব্লক, চট্টগ্রামে সরাসরি অফিস এবং সারা দেশে **২৪/৭ রিমোট সাপোর্ট**—উভয় ক্ষেত্রেই প্রস্তুত।`
          : `${warmPrefix}Typical delivery & availability:\n- **Social Graphics & Captions:** Within 24 hours\n- **Marketing Video Edits & Reels:** 24–48 hours\n- **Responsive Web & Landing Pages:** 2–4 days\nBased in Halishahar B-Block, Chattogram — available for local on-site roles and **24/7 remote execution**.`,
      actions: [
        {
          label: replyLang === 'bn' ? '২৪/৭ কল করুন' : 'Call 24/7 Hotline',
          type: 'tel',
          href: `tel:${data.contact.serviceHotlines24x7[0]}`,
        },
        {
          label: replyLang === 'bn' ? 'মিটিং সিডিউল' : 'Schedule Meeting',
          type: 'scroll',
          targetId: 'schedule',
        },
      ],
    };
  }

  if (isShowreel) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}গ্যালারি সেকশনে মোঃ ইব্রাহিমের ৩০ সেকেন্ডের এক্সিকিউটিভ প্রোফাইল ভিডিও শো-রিল, RNI Graphics সম্মাননা ও স্টুডিও কাজের ছবিগুলো দেখতে পারেন। পাশাপাশি **Behance** ও **LinkedIn**-এও কাজের স্যাম্পল রয়েছে।`
          : `${warmPrefix}Watch Md. Ibrahim's 30-second Executive Profile Showreel and behind-the-scenes studio & RNI Graphics agency photography right in the Gallery section, or explore additional work on Behance and LinkedIn.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'ভিডিও শো-রিল দেখুন' : 'Watch Showreel',
          type: 'scroll',
          targetId: 'gallery',
        },
        {
          label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে যোগাযোগ' : 'Message on WhatsApp',
          type: 'whatsapp',
          href: waHref,
        },
      ],
    };
  }

  if (isEcommerceSupport) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}ই-কমার্স ও পেজ সাপোর্টের আওতায় দ্রুত অর্ডার গ্রহণ, কনফার্মেশন কল, গ্রাহকের ইনবক্স ও কমেন্ট সমাধান, কুরিয়ার সমন্বয় এবং দৈনিক বিক্রয় ও হিসাব সংরক্ষণের সম্পূর্ণ সাপোর্ট দেওয়া হয়। সরাসরি সেবা নিতে চাইলে হোয়াটসঅ্যাপে বার্তা দিন বা ২৪/৭ কল করুন।`
          : `${warmPrefix}Our E-Commerce & Customer Care support includes rapid order intake, confirmation calls, inbox & comment resolution, courier coordination, and daily ledger reporting. Reach out on WhatsApp or call our 24/7 hotline anytime to get started.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে আলোচনা' : 'Discuss on WhatsApp',
          type: 'whatsapp',
          href: waHref,
        },
        {
          label: replyLang === 'bn' ? '২৪/৭ কল করুন' : 'Call 24/7 Hotline',
          type: 'tel',
          href: `tel:${data.contact.serviceHotlines24x7[0]}`,
        },
        {
          label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
      ],
    };
  }

  if (isHire) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}২০১৬ সাল থেকে আইটি-অভিজ্ঞতাসম্পন্ন মোঃ ইব্রাহিম (ন্যাশনাল পলিটেকনিক কলেজ, CST) ই-কমার্স পেজ অ্যাডমিন, অর্ডার কনফার্মেশন, অফিস হিসাব-নিকাশ, সোশ্যাল মিডিয়া মার্কেটিং, গ্রাফিক ডিজাইন, ভিডিও এডিটিং এবং এআই-সমর্থিত ওয়েব ডেভেলপমেন্টে কাজ করতে সম্পূর্ণ প্রস্তুত। নিচের বাটন থেকে তার অফিশিয়াল পিডিএফ সিভি দেখতে বা ডাউনলোড করতে পারেন।`
          : `${warmPrefix}Backed by hands-on IT & ICT experience since 2016 alongside his Diploma in CST at National Polytechnic College and founding RNI Graphics, Md. Ibrahim is ready for E-Commerce & Page Moderation, Office Administration & Accounts, Digital Design, Video Editing, and AI Web Prototyping. Preview or download his official PDF CV below.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
        {
          label: replyLang === 'bn' ? 'PDF ডাউনলোড' : 'Download Official CV',
          type: 'cv',
          href: data.profile.cvPdfUrl,
        },
        {
          label: replyLang === 'bn' ? 'সাক্ষাৎকার সিডিউল' : 'Book Interview',
          type: 'scroll',
          targetId: 'schedule',
        },
      ],
    };
  }

  if (isServices) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}RNI Graphics-এর প্রতিষ্ঠাতা, টেকজাফরা এজেন্সির অভিজ্ঞতা এবং ২০১৬ থেকে আইটি-টেকনোলজি গবেষণার ভিত্তিতে ইব্রাহিম যেসব সেবা দেন:\n- সোশ্যাল মিডিয়া পোস্ট ডিজাইন ও ক্যাপশন ব্র্যান্ডিং\n- প্রোমোশনাল ভিডিও এডিটিং ও রিলস\n- এআই-সমর্থিত ওয়েবসাইট ও ল্যান্ডিং পেজ\n- পূর্ণাঙ্গ ই-কমার্স পেজ ম্যানেজমেন্ট ও হিসাব-নিকাশ`
          : `${warmPrefix}Drawing from continuous IT & tech research since 2016, founding RNI Graphics, and working at Techjafra Agency, Ibrahim delivers:\n- Social media graphic design & branding captions\n- Promotional video editing & reels\n- AI-assisted website design & development\n- Full-cycle e-commerce page administration & IT support`,
      actions: [
        {
          label: replyLang === 'bn' ? 'সার্ভিসগুলো দেখুন' : 'View Capabilities',
          type: 'scroll',
          targetId: 'services',
        },
        {
          label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে প্রজেক্ট আলোচনা' : 'Discuss on WhatsApp',
          type: 'whatsapp',
          href: waHref,
        },
      ],
    };
  }

  if (isEducation) {
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}শিক্ষাগত যোগ্যতা: বর্তমানে ন্যাশনাল পলিটেকনিক কলেজে কম্পিউটার সায়েন্স অ্যান্ড টেকনোলজি (CST)-এ ডিপ্লোমা চলমান এবং ২০২৬ সালে অক্সফোর্ড মডার্ন স্কুল অ্যান্ড কলেজ (চট্টগ্রাম) থেকে বিজ্ঞান বিভাগে এসএসসি উত্তীর্ণ। সম্পন্ন কোর্স: বেসিক ডিজিটাল মার্কেটিং, ফ্রিল্যান্সিং এবং রবি ১০ মিনিট স্কুলের মোবাইল ফটোগ্রাফি ও ভিডিওগ্রাফি কোর্স।`
          : `${warmPrefix}Education: Ongoing Diploma in Engineering (Computer Science & Technology) at National Polytechnic College, Chattogram; SSC (Science, 2026) from Oxford Modern School & College. Certified training: Basic Digital Marketing, Freelancing, and Robi 10 Minute School Mobile Photography & Videography.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'অফিশিয়াল সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
        {
          label: replyLang === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF',
          type: 'cv',
          href: data.profile.cvPdfUrl,
        },
      ],
    };
  }

  if (isContact) {
    const emailList = getContactEmails(data.contact).join(', ');
    return {
      text:
        replyLang === 'bn'
          ? `${warmPrefix}২৪/৭ সার্ভিস হটলাইন: **${data.contact.serviceHotlines24x7.join(', ')}**। ব্যক্তিগত ও হোয়াটসঅ্যাপ নম্বর: **${data.contact.personalNumbers.join(', ')}**। জিমেইল: **${emailList}**। বর্তমান ঠিকানা: ${data.profile.presentAddress.bn}।`
          : `${warmPrefix}24/7 Service Hotlines: **${data.contact.serviceHotlines24x7.join(', ')}**. Personal & WhatsApp: **${data.contact.personalNumbers.join(', ')}**. Gmail: **${emailList}**. Present location: ${data.profile.presentAddress.en}.`,
      actions: [
        {
          label: replyLang === 'bn' ? '২৪/৭ কল করুন' : 'Call 24/7 Hotline',
          type: 'tel',
          href: `tel:${data.contact.serviceHotlines24x7[0]}`,
        },
        {
          label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে মেসেজ' : 'Message on WhatsApp',
          type: 'whatsapp',
          href: waHref,
        },
        {
          label: replyLang === 'bn' ? 'ইমেইল পাঠান' : 'Send Email',
          type: 'email',
          href: buildEmailMailtoUrl(
            data.contact.email,
            'Inquiry from Portfolio Website',
            query
          ),
        },
      ],
    };
  }

  if (isGreeting) {
    return {
      text:
        replyLang === 'bn'
          ? `ওয়ালাইকুমুস সালাম! আমি মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট **${resolvedAssistant}** বলছি। আপনি চাকরি, ডিজাইন-ভিডিও বা ওয়েবসাইট প্রজেক্ট, ২০১৬ থেকে তার আইটি অভিজ্ঞতা কিংবা সিভি দেখার বিষয়ে—যেকোনো প্রশ্ন করতে পারেন, আমি সাথে সাথেই সাহায্য করছি।`
          : `Hello and welcome! I am **${resolvedAssistant}**, Assistant to Mohammad Ibrahim. Whether you are hiring for an IT/E-Commerce role, inquiring about design/video/web projects, or want to preview or download his official CV, let me know how I can help.`,
      actions: [
        {
          label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
          type: 'view-cv',
        },
        {
          label: replyLang === 'bn' ? 'PDF ডাউনলোড' : 'Download Official CV',
          type: 'cv',
          href: data.profile.cvPdfUrl,
        },
        {
          label: replyLang === 'bn' ? 'মিটিং সিডিউল' : 'Book Meeting',
          type: 'scroll',
          targetId: 'schedule',
        },
      ],
    };
  }

  return {
    text:
      replyLang === 'bn'
        ? `অবশ্যই সাহায্য করছি! আমি মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট **${resolvedAssistant}**। আপনি ইব্রাহিমের ২০১৬ থেকে আইটি-টেকনোলজি অভিজ্ঞতা, চাকরি বা সাক্ষাৎকার, প্রজেক্ট রেট, RNI Graphics ও ডিজিটাল সার্ভিস, অথবা সিভি দেখার বিষয়ে জানতে পারেন—কিংবা সরাসরি ২৪/৭ হটলাইন (**${data.contact.serviceHotlines24x7[0]}**) ও হোয়াটসঅ্যাপে যোগাযোগ করতে পারেন।`
        : `I'd be happy to help with that! I'm **${resolvedAssistant}**, Assistant to Mohammad Ibrahim. You can ask about his IT & ICT journey since 2016, hiring availability, graphic/video/web services, rates, or view his CV right here—or reach him anytime on WhatsApp or **${data.contact.serviceHotlines24x7[0]}**.`,
    actions: [
      {
        label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
        type: 'view-cv',
      },
      {
        label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে চ্যাট' : 'Chat on WhatsApp',
        type: 'whatsapp',
        href: waHref,
      },
      {
        label: replyLang === 'bn' ? 'মিটিং সিডিউল' : 'Schedule Meeting',
        type: 'scroll',
        targetId: 'schedule',
      },
    ],
  };
}

export function formatReplyForHumanVoice(text: string, lang: Language): string {
  let spoken = preparePhoneSpeechText(text, lang);
  if (lang === 'bn') {
    spoken = spoken
      .replace(/নিচের\s*"সিভি দেখুন"\s*বাটনে ক্লিক করে/g, 'স্ক্রিনের সিভি অপশন থেকে')
      .replace(/"PDF ডাউনলোড"\s*বাটনে ক্লিক করে/g, 'পিডিএফ হিসেবে')
      .replace(/গ্যালারি সেকশনে/g, 'পোর্টফোলিওতে');
  } else {
    spoken = spoken
      .replace(/Click\s+View Official CV\s+below/gi, 'You can view his official CV right on the screen')
      .replace(/click\s+Download PDF/gi, 'download the PDF copy');
  }
  return spoken.replace(/\s{2,}/g, ' ').trim();
}

export function generateHumanVoiceCallReply(
  query: string,
  lang: Language,
  data: PortfolioData,
  assistantName?: string
): SupportReply {
  const normalizedQuery = normalizeBanglaUnicode(query);
  const replyLang = detectConversationLanguage(normalizedQuery, lang);
  const resolvedAssistant =
    assistantName?.trim() || CHAT_ASSISTANT_PERSONAS[0].name[replyLang];
  const q = normalizedQuery.toLowerCase();
  const baseReply = generateInstantSupportReply(query, replyLang, data, resolvedAssistant);

  let naturalText = '';
  if (/e-?commerce|order|page|ই-?কমার্স|অর্ডার|পেইজ|পেজ|ইনবক্স|কুরিয়ার/i.test(q)) {
    naturalText =
      replyLang === 'bn'
        ? `জি, অবশ্যই। ই-কমার্স ও পেজ সাপোর্টের জন্য আমরা দ্রুত অর্ডার নেওয়া, কনফার্মেশন কল, ইনবক্স ও কমেন্ট সামলানো, কুরিয়ার সমন্বয়—সবকিছুই করে দিই। আপনি চাইলে হোয়াটসঅ্যাপে আপনার পেজের কাজ নিয়ে কথা বলতে পারেন।`
        : `Sure thing! For e-commerce and page management, we handle order intake, confirmation calls, quick customer inbox replies, courier coordination, and daily sales tracking. Feel free to share your page volume so we can help.`;
  } else if (/cv|resume|বায়োডাটা|সিভি/i.test(q)) {
    naturalText =
      replyLang === 'bn'
        ? `জি, একদম! আপনি স্ক্রিনে সিভি দেখুন অপশনে ট্যাপ করলেই এখনই ইব্রাহিমের পুরো সিভি দেখতে পারবেন, চাইলে পিডিএফ হিসেবেও সেভ করে নিতে পারবেন। আমি কি ওনার কাজের অভিজ্ঞতা নিয়েও একটু বলবো?`
        : `Of course! You can open Mohammad Ibrahim's complete official CV right on your screen or save it as a PDF. Would you also like a quick overview of his IT and agency experience?`;
  } else if (/2016|২০১৬|অভিজ্ঞতা|গবেষণা|আইটি/i.test(q)) {
    naturalText =
      replyLang === 'bn'
        ? `জি, শোনেন—২০১৬ সাল থেকে ছোটবেলা থেকেই ইব্রাহিম আইটি, তথ্যপ্রযুক্তি আর অনলাইন টেকনোলজি নিয়ে কাজ ও গবেষণা করছেন। এখন তিনি ন্যাশনাল পলিটেকনিক কলেজে কম্পিউটার সায়েন্স পড়ছেন, পাশাপাশি নিজের RNI Graphics এজেন্সি আর টেকজাফরা এজেন্সির সাথেও কাজ করেছেন।`
        : `So, Mohammad Ibrahim has been hands-on in IT, technology research, and digital operations since 2016. Along with studying Computer Science at National Polytechnic College, he founded RNI Graphics Agency and worked with Techjafra Agency.`;
  } else if (/rate|price|cost|salary|দাম|টাকা|বেতন|বাজেট|রেট|সময়|ডেলিভারি/i.test(q)) {
    naturalText =
      replyLang === 'bn'
        ? `আচ্ছা, রেট ও সময়ের ব্যাপারটা হলো—কাজের পরিধি বুঝে সাশ্রয়ী মাসিক বা প্রজেক্টভিত্তিক বাজেট ধরা হয়। সাধারণত গ্রাফিক্স চব্বিশ ঘণ্টায়, ভিডিও এডিটিং এক থেকে দুই দিনে আর ওয়েবসাইট দুই থেকে চার দিনে ডেলিভারি দেওয়া হয়।`
        : `Sure—pricing is flexible based on whether you need monthly ongoing support or a single project. Typically graphics are ready in 24 hours, video edits in one to two days, and websites in two to four days.`;
  } else if (/contact|phone|whatsapp|hotline|হোয়াটসঅ্যাপ|নাম্বার|যোগাযোগ|হটলাইন/i.test(q)) {
    naturalText =
      replyLang === 'bn'
        ? `জি, অবশ্যই। সরাসরি কথা বলতে বা মেসেজ দিতে আমাদের হোয়াটসঅ্যাপ নাম্বার ০১৭৫২ ৭৩৬ ৩১১, আর হটলাইন ০৯৬১১ ৫২৫ ২৪৯ চব্বিশ ঘণ্টাই খোলা আছে।`
        : `Certainly! You can call our 24/7 hotline at 09611 525 249, or message directly on WhatsApp at 01752 736 311 anytime.`;
  } else {
    naturalText = formatReplyForHumanVoice(baseReply.text, replyLang);
  }

  return {
    text: naturalText,
    actions: baseReply.actions,
  };
}

export function verifyOwnerPasscode(input: string): boolean {
  return input.trim() === 'ibrahim2007';
}

export function isValidPdfBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 // F
  );
}

export async function downloadCvPdf(
  preferredUrl: string,
  filename = 'Curriculum_Vitae_Md_Ibrahim.pdf'
): Promise<boolean> {
  const urlsToTry = ['/api/cv/download', preferredUrl].filter(Boolean);

  for (const url of urlsToTry) {
    try {
      const res = await fetch(url, { credentials: 'same-origin' });
      if (!res.ok) continue;
      const arrayBuffer = await res.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      if (!isValidPdfBytes(bytes)) continue;

      const blob = new Blob([bytes], { type: 'application/pdf' });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      return true;
    } catch {
      // Try next candidate URL
    }
  }

  return false;
}

export function buildChatHistoryPayload(
  messages: Array<{ id: string; sender: 'user' | 'desk'; text: string; isError?: boolean }>
): ChatHistoryTurn[] {
  return messages
    .filter((m) => m.id !== 'welcome' && !m.isError && m.text.trim().length > 0)
    .slice(-10)
    .map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      text: m.text.trim(),
    }));
}

export function extractSupportActions(
  userQuery: string,
  replyText: string,
  lang: Language,
  data: PortfolioData
): ChatActionLink[] {
  const normalizedQuery = normalizeBanglaUnicode(userQuery);
  const normalizedReply = normalizeBanglaUnicode(replyText);
  const replyLang = detectConversationLanguage(normalizedQuery, lang);
  const combined = `${normalizedQuery} ${normalizedReply}`.toLowerCase();
  const baseReply = generateInstantSupportReply(normalizedQuery, replyLang, data);
  const actions: ChatActionLink[] = [];
  const seen = new Set<string>();

  const addIfMissing = (action: ChatActionLink) => {
    const key = `${action.type}:${action.targetId ?? action.label}`;
    if (!seen.has(key) && actions.length < 3) {
      seen.add(key);
      actions.push(action);
    }
  };

  if (/cv|resume|curriculum|সিভি|রিজিউম/.test(combined)) {
    const wantsDownloadFirst = /download|pdf|ডাউনলোড|পিডিএফ/.test(combined);
    if (wantsDownloadFirst) {
      addIfMissing({
        label: replyLang === 'bn' ? 'অফিসিয়াল সিভি ডাউনলোড' : 'Download Official CV',
        type: 'cv',
        href: data.profile.cvPdfUrl,
      });
    } else {
      addIfMissing({
        label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
        type: 'view-cv',
      });
    }
  }

  if (/whatsapp|হোয়াটসঅ্যাপ|8801752/.test(combined)) {
    addIfMissing({
      label: replyLang === 'bn' ? 'হোয়াটসঅ্যাপে মেসেজ' : 'Message on WhatsApp',
      type: 'whatsapp',
      href: buildWhatsAppUrl(
        data.contact.whatsappPrimary,
        replyLang === 'bn'
          ? `আসসালামু আলাইকুম ইব্রাহিম, আপনার ${LIVE_CHAT_BRAND_NAME} থেকে যোগাযোগ করছি।`
          : `Hello Md. Ibrahim, reaching out from ${LIVE_CHAT_BRAND_NAME}.`
      ),
    });
  }

  if (/meet|schedule|book|interview|মিটিং|সিডিউল|সাক্ষাৎ/.test(combined)) {
    addIfMissing({
      label: replyLang === 'bn' ? 'মিটিং সিডিউল' : 'Schedule Meeting',
      type: 'scroll',
      targetId: 'schedule',
    });
  }

  if (/video|reel|showreel|gallery|ভিডিও|গ্যালারি/.test(combined)) {
    addIfMissing({
      label: replyLang === 'bn' ? 'শো-রিল দেখুন' : 'Watch Showreel',
      type: 'scroll',
      targetId: 'gallery',
    });
  }

  if (/cv|resume|curriculum|সিভি|রিজিউম/.test(combined)) {
    addIfMissing({
      label: replyLang === 'bn' ? 'সিভি দেখুন' : 'View Official CV',
      type: 'view-cv',
    });
    addIfMissing({
      label: replyLang === 'bn' ? 'অফিসিয়াল সিভি ডাউনলোড' : 'Download Official CV',
      type: 'cv',
      href: data.profile.cvPdfUrl,
    });
  }

  for (const fallbackAct of baseReply.actions) {
    addIfMissing(fallbackAct);
  }

  return actions.slice(0, 3);
}

export function buildChatTranscriptSummary(
  messages: Array<{ id: string; sender: 'user' | 'desk'; text: string; isError?: boolean }>,
  lang: Language
): string {
  const userQueries = messages
    .filter((m) => m.sender === 'user' && !m.isError && m.text.trim().length > 0)
    .slice(-5)
    .map((m) => `- ${m.text.trim()}`);

  if (userQueries.length === 0) {
    return lang === 'bn'
      ? `আসসালামু আলাইকুম ইব্রাহিম, আপনার ${LIVE_CHAT_BRAND_NAME} থেকে যোগাযোগ করছি।`
      : `Hello Md. Ibrahim, reaching out from ${LIVE_CHAT_BRAND_NAME} on your portfolio.`;
  }

  return lang === 'bn'
    ? `আসসালামু আলাইকুম ইব্রাহিম, আপনার ${LIVE_CHAT_BRAND_NAME}-এ নিচের বিষয়ে আলোচনা করছিলাম:\n${userQueries.join('\n')}`
    : `Hello Md. Ibrahim, following up from ${LIVE_CHAT_BRAND_NAME} on your portfolio:\n${userQueries.join('\n')}`;
}

function parseInlineBold(line: string): ChatInlineSegment[] {
  const parts: ChatInlineSegment[] = [];
  const regex = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: line.slice(lastIndex, match.index), bold: false });
    }
    if (match[1]) {
      parts.push({ text: match[1], bold: true });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < line.length) {
    parts.push({ text: line.slice(lastIndex), bold: false });
  }

  return parts.length > 0 ? parts : [{ text: line, bold: false }];
}

export function parseChatBlocks(text: string): ChatBlock[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ChatBlock[] = [];
  let currentList: ChatInlineSegment[][] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: 'list', items: currentList });
      currentList = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bulletMatch) {
      currentList.push(parseInlineBold(bulletMatch[1].trim()));
    } else {
      flushList();
      blocks.push({ type: 'paragraph', segments: parseInlineBold(line) });
    }
  }

  flushList();
  return blocks;
}

export function filterFaqItems(
  items: FaqItem[],
  category: FaqCategory
): FaqItem[] {
  if (category === 'all') {
    return items;
  }
  return items.filter((item) => item.category === category);
}

export interface ReviewFormValues {
  authorName: string;
  organization: string;
  serviceTag: string;
  rating: number;
  quote: string;
}

export interface ReviewValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof ReviewFormValues, string>>;
}

export function validateReviewForm(
  values: ReviewFormValues,
  lang: Language
): ReviewValidationResult {
  const errors: Partial<Record<keyof ReviewFormValues, string>> = {};

  if (!values.authorName.trim()) {
    errors.authorName =
      lang === 'bn'
        ? 'আপনার নাম লিখুন।'
        : 'Please enter your name.';
  }

  if (!values.organization.trim()) {
    errors.organization =
      lang === 'bn'
        ? 'প্রতিষ্ঠান বা পদবি উল্লেখ করুন।'
        : 'Please specify your company or role.';
  }

  if (values.rating < 1 || values.rating > 5) {
    errors.rating =
      lang === 'bn'
        ? '১ থেকে ৫-এর মধ্যে রেটিং দিন।'
        : 'Please select a rating between 1 and 5.';
  }

  if (values.quote.trim().length < 15) {
    errors.quote =
      lang === 'bn'
        ? 'অনুগ্রহ করে কমপক্ষে ১৫ অক্ষরের একটি সংক্ষিপ্ত মতামত লিখুন।'
        : 'Please write at least 15 characters describing your experience.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'CL';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return Array.from(parts[0]).slice(0, 2).join('').toUpperCase();
  }
  const first = Array.from(parts[0])[0] ?? '';
  const last = Array.from(parts[parts.length - 1])[0] ?? '';
  return `${first}${last}`.toUpperCase();
}

const CURRENT_GALLERY_VERSION = 4;
const REMOVED_LEGACY_GALLERY_IDS = new Set([
  'gal-workstation',
  'gal-portrait',
  'gal-design',
  'gal-gear',
]);

export function mergePortfolioDataWithDefaults(
  raw: Partial<PortfolioData> | null | undefined
): PortfolioData {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_PORTFOLIO_DATA;
  }

  let mergedGallery = DEFAULT_PORTFOLIO_DATA.gallery;
  if (Array.isArray(raw.gallery) && raw.gallery.length > 0) {
    if ((raw.galleryVersion ?? 1) >= CURRENT_GALLERY_VERSION) {
      mergedGallery = raw.gallery;
    } else {
      const defaultIds = new Set(DEFAULT_PORTFOLIO_DATA.gallery.map((g) => g.id));
      const customExtras = raw.gallery.filter(
        (g) => !defaultIds.has(g.id) && !REMOVED_LEGACY_GALLERY_IDS.has(g.id)
      );
      mergedGallery = [...DEFAULT_PORTFOLIO_DATA.gallery, ...customExtras];
    }
  }

  return {
    ...DEFAULT_PORTFOLIO_DATA,
    ...raw,
    galleryVersion: CURRENT_GALLERY_VERSION,
    profile: {
      ...DEFAULT_PORTFOLIO_DATA.profile,
      ...(raw.profile ?? {}),
      brandTitle:
        !raw.profile?.brandTitle ||
        raw.profile.brandTitle.en === 'Md. Ibrahim' ||
        raw.profile.brandTitle.bn === 'মোঃ ইব্রাহিম'
          ? DEFAULT_PORTFOLIO_DATA.profile.brandTitle
          : raw.profile.brandTitle,
    },
    contact: {
      ...DEFAULT_PORTFOLIO_DATA.contact,
      ...(raw.contact ?? {}),
      emails: Array.from(
        new Set(
          [
            raw.contact?.email || DEFAULT_PORTFOLIO_DATA.contact.email,
            ...(Array.isArray(raw.contact?.emails) && raw.contact.emails.length > 0
              ? raw.contact.emails
              : DEFAULT_PORTFOLIO_DATA.contact.emails ?? []),
          ]
            .map((e) => (typeof e === 'string' ? e.trim() : ''))
            .filter(Boolean)
        )
      ),
    },
    metrics:
      Array.isArray(raw.metrics) && raw.metrics.length > 0
        ? raw.metrics
        : DEFAULT_PORTFOLIO_DATA.metrics,
    services:
      Array.isArray(raw.services) && raw.services.length > 0
        ? raw.services
        : DEFAULT_PORTFOLIO_DATA.services,
    education:
      Array.isArray(raw.education) && raw.education.length > 0
        ? raw.education
        : DEFAULT_PORTFOLIO_DATA.education,
    experience:
      Array.isArray(raw.experience) && raw.experience.length > 0
        ? raw.experience
        : DEFAULT_PORTFOLIO_DATA.experience,
    courses:
      Array.isArray(raw.courses) && raw.courses.length > 0
        ? raw.courses
        : DEFAULT_PORTFOLIO_DATA.courses,
    skills:
      Array.isArray(raw.skills) && raw.skills.length > 0
        ? raw.skills
        : DEFAULT_PORTFOLIO_DATA.skills,
    gallery: mergedGallery,
    reviews:
      Array.isArray(raw.reviews) && raw.reviews.length > 0
        ? raw.reviews
        : DEFAULT_PORTFOLIO_DATA.reviews,
    faqs:
      Array.isArray(raw.faqs) && raw.faqs.length > 0
        ? raw.faqs
        : DEFAULT_PORTFOLIO_DATA.faqs,
    videoReel: raw.videoReel ?? DEFAULT_PORTFOLIO_DATA.videoReel,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableCvHtml(
  data: PortfolioData,
  lang: Language
): string {
  const name = escapeHtml(data.profile.name[lang]);
  const roleHeadline = escapeHtml(
    lang === 'bn'
      ? 'আইটি সাপোর্ট, ডিজিটাল অপারেশন ও ই-কমার্স এক্সিকিউটিভ'
      : 'IT Support, Digital Operations & E-Commerce Executive'
  );
  const contactLine = escapeHtml(
    `${data.contact.personalNumbers.join(' · ')} · ${getContactEmails(data.contact).join(' · ')} · ${data.profile.presentAddress[lang]}`
  );
  const objective = escapeHtml(data.profile.aboutSummary[lang]);

  const experienceHtml = data.experience
    .map(
      (exp) => `
        <div class="item">
          <div class="item-head">
            <strong>${escapeHtml(exp.role[lang])}</strong>
            <span>${escapeHtml(exp.period[lang])}</span>
          </div>
          <div class="org">${escapeHtml(exp.organization[lang])}</div>
          <ul>
            ${exp.highlights[lang].map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
          </ul>
        </div>
      `
    )
    .join('');

  const educationHtml = data.education
    .map(
      (edu) => `
        <div class="item">
          <div class="item-head">
            <strong>${escapeHtml(edu.degree[lang])}</strong>
            <span>${escapeHtml(edu.period[lang])}</span>
          </div>
          <div class="org">${escapeHtml(edu.institution[lang])}</div>
          <p>${escapeHtml(edu.details[lang])}</p>
        </div>
      `
    )
    .join('');

  const coursesHtml = data.courses
    .map(
      (c) =>
        `<li><span>${escapeHtml(c.title[lang])} — ${escapeHtml(c.provider[lang])}</span><strong>${escapeHtml(c.status[lang])}</strong></li>`
    )
    .join('');

  const skillsHtml = data.skills
    .map(
      (s) =>
        `<li><span>${escapeHtml(s.name[lang])}</span><strong>${escapeHtml(s.category[lang])}</strong></li>`
    )
    .join('');

  const particulars = [
    [lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name', data.profile.name[lang]],
    [lang === 'bn' ? 'পিতা' : "Father's Name", data.profile.fatherName[lang]],
    [lang === 'bn' ? 'মাতা' : "Mother's Name", data.profile.motherName[lang]],
    [lang === 'bn' ? 'জন্মতারিখ' : 'Date of Birth', data.profile.birthDate[lang]],
    [lang === 'bn' ? 'রক্তের গ্রুপ' : 'Blood Group', data.profile.bloodGroup[lang]],
    [lang === 'bn' ? 'জাতীয়তা' : 'Nationality', data.profile.nationality[lang]],
    [lang === 'bn' ? 'ধর্ম' : 'Religion', data.profile.religion[lang]],
    [lang === 'bn' ? 'বর্তমান ঠিকানা' : 'Present Address', data.profile.presentAddress[lang]],
    [lang === 'bn' ? 'স্থায়ী ঠিকানা' : 'Permanent Address', data.profile.permanentAddress[lang]],
    [lang === 'bn' ? 'ভাষাগত দক্ষতা' : 'Languages', data.profile.languages[lang]],
  ]
    .map(
      ([k, v]) =>
        `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <title>Curriculum Vitae — ${name}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #09090b; background: #fff; font-size: 13px; line-height: 1.5; }
    .sheet { max-width: 820px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 10px; overflow: hidden; }
    .header { display: flex; align-items: center; gap: 16px; background: #09090b; color: #fafafa; padding: 22px 26px; }
    .mark { width: 44px; height: 44px; flex: 0 0 44px; }
    .header h1 { margin: 0; font-size: 22px; letter-spacing: -0.02em; }
    .header .role { margin-top: 3px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #60a5fa; font-weight: 700; }
    .header .meta { margin-top: 6px; font-size: 11.5px; color: #d4d4d8; }
    .body { padding: 22px 26px; }
    h2 { margin: 18px 0 8px; padding-bottom: 4px; border-bottom: 1.5px solid #e4e4e7; font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.08em; color: #1d4ed8; }
    h2:first-child { margin-top: 0; }
    .grid { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 24px; margin-top: 12px; }
    .item { margin-bottom: 12px; }
    .item-head { display: flex; justify-content: space-between; gap: 8px; }
    .item-head span { font-size: 11.5px; color: #52525b; }
    .org { font-size: 12px; font-weight: 600; color: #2563eb; margin: 2px 0 4px; }
    ul { margin: 4px 0 0; padding-left: 16px; }
    li { margin-bottom: 3px; color: #3f3f46; }
    .kv-list { list-style: none; padding: 0; margin: 6px 0 0; }
    .kv-list li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0; border-bottom: 1px solid #f4f4f5; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { text-align: left; padding: 4px 0; border-bottom: 1px solid #f4f4f5; vertical-align: top; }
    th { width: 42%; color: #52525b; font-weight: 600; }
    @media print { body { padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <svg class="mark" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="64" height="64" rx="14" fill="#18181b" stroke="#2563eb" stroke-width="2"/>
        <path d="M19 41V23.5L27 33.5L35 23.5V41" stroke="#fafafa" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M43 24V41" stroke="#3b82f6" stroke-width="3.8" stroke-linecap="round"/>
        <rect x="41" y="18.5" width="4" height="3.2" rx="1" fill="#60a5fa"/>
      </svg>
      <div>
        <h1>${name}</h1>
        <div class="role">${roleHeadline}</div>
        <div class="meta">${contactLine}</div>
      </div>
    </div>
    <div class="body">
      <h2>${escapeHtml(lang === 'bn' ? 'ক্যারিয়ার সারসংক্ষেপ' : 'Career Summary')}</h2>
      <p>${objective}</p>
      <div class="grid">
        <div>
          <h2>${escapeHtml(lang === 'bn' ? 'কর্মঅভিজ্ঞতা ও নেতৃত্ব' : 'Experience & Leadership')}</h2>
          ${experienceHtml}
          <h2>${escapeHtml(lang === 'bn' ? 'শিক্ষাগত যোগ্যতা' : 'Education')}</h2>
          ${educationHtml}
        </div>
        <div>
          <h2>${escapeHtml(lang === 'bn' ? 'ব্যক্তিগত তথ্যাবলি' : 'Personal Particulars')}</h2>
          <table>${particulars}</table>
          <h2>${escapeHtml(lang === 'bn' ? 'প্রশিক্ষণ ও কোর্স' : 'Certified Courses')}</h2>
          <ul class="kv-list">${coursesHtml}</ul>
          <h2>${escapeHtml(lang === 'bn' ? 'কারিগরি দক্ষতা' : 'Core Skills')}</h2>
          <ul class="kv-list">${skillsHtml}</ul>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadPrintableCvHtml(
  data: PortfolioData,
  lang: Language,
  filename = 'Curriculum_Vitae_Md_Ibrahim_Printable.html'
): boolean {
  try {
    const html = buildPrintableCvHtml(data, lang);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return true;
  } catch {
    return false;
  }
}
