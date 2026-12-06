import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PORTFOLIO_DATA } from '../data/portfolioData';
import {
  buildChatHistoryPayload,
  buildChatTranscriptSummary,
  buildEmailMailtoUrl,
  buildMeetingSummaryText,
  buildAiCallbackGreeting,
  buildCallLanguageSwitchedMessage,
  buildPrintableCvHtml,
  buildVoiceCallGreeting,
  buildWhatsAppUrl,
  CHAT_ASSISTANT_PERSONAS,
  computeInitials,
  CUSTOMER_CARE_TOPICS,
  detectConversationLanguage,
  escapeXml,
  extractSupportActions,
  filterFaqItems,
  filterGalleryItems,
  formatCallDuration,
  generateHumanVoiceCallReply,
  generateInstantSupportReply,
  getAssistantPersonaByStep,
  getContactEmails,
  isValidPdfBytes,
  LIVE_CHAT_BRAND_NAME,
  mapTwilioDigitToQuery,
  mergePortfolioDataWithDefaults,
  normalizeBanglaUnicode,
  normalizeExternalUrl,
  normalizeToE164Phone,
  parseChatBlocks,
  parseJsonResponseSafe,
  preparePhoneSpeechText,
  stripMarkdownForSpeech,
  validateCallbackPhone,
  validateMeetingForm,
  validateReviewForm,
  verifyOwnerPasscode,
} from './portfolioLogic';

test('filterGalleryItems returns all items when category is all and filters by category', () => {
  const all = filterGalleryItems(DEFAULT_PORTFOLIO_DATA.gallery, 'all');
  assert.equal(all.length, DEFAULT_PORTFOLIO_DATA.gallery.length);

  const setupOnly = filterGalleryItems(DEFAULT_PORTFOLIO_DATA.gallery, 'setup');
  assert.ok(setupOnly.length >= 1);
  assert.ok(setupOnly.every((item) => item.category === 'setup'));
});

test('validateMeetingForm rejects empty required fields and accepts valid input', () => {
  const invalid = validateMeetingForm(
    {
      name: '',
      organization: '',
      contact: '',
      topic: 'Job Interview',
      date: '',
      timeSlot: '',
      notes: '',
    },
    'en'
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.contact);
  assert.ok(invalid.errors.date);
  assert.ok(invalid.errors.timeSlot);

  const valid = validateMeetingForm(
    {
      name: 'Tariqul Islam',
      organization: 'Apex Commerce',
      contact: '+8801700000000',
      topic: 'E-Commerce & Page Moderation',
      date: '2026-12-01',
      timeSlot: '11:00 AM BST',
      notes: 'Looking for a page admin.',
    },
    'en'
  );
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('buildWhatsAppUrl and buildEmailMailtoUrl format destinations accurately', () => {
  const summary = buildMeetingSummaryText(
    {
      name: 'Tariqul Islam',
      organization: 'Apex Commerce',
      contact: '+8801700000000',
      topic: 'Graphic Design',
      date: '2026-12-01',
      timeSlot: '03:00 PM BST',
      notes: 'Brand campaign',
    },
    'en'
  );
  const waUrl = buildWhatsAppUrl('+8801752736311', summary);
  assert.ok(waUrl.startsWith('https://wa.me/8801752736311?text='));
  assert.ok(waUrl.includes(encodeURIComponent('Tariqul Islam')));

  const mailUrl = buildEmailMailtoUrl(
    'mohammadibrahimbd23@gmail.com',
    'Meeting Request',
    summary
  );
  assert.ok(mailUrl.startsWith('mailto:mohammadibrahimbd23@gmail.com?subject='));
});

test('courses strictly exclude driving and mobile servicing per user constraint', () => {
  const courseTitles = DEFAULT_PORTFOLIO_DATA.courses
    .map((c) => `${c.title.en} ${c.title.bn}`.toLowerCase())
    .join(' ');
  assert.equal(courseTitles.includes('driving'), false);
  assert.equal(courseTitles.includes('servicing'), false);
  assert.equal(courseTitles.includes('ড্রাইভিং'), false);
  assert.ok(courseTitles.includes('digital marketing'));
  assert.ok(courseTitles.includes('freelancing'));
  assert.ok(courseTitles.includes('photography'));
});

test('generateInstantSupportReply returns accurate bilingual answers with actions', () => {
  const hireReply = generateInstantSupportReply(
    'We want to hire Ibrahim for an office admin role',
    'en',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(hireReply.text.includes('National Polytechnic College'));
  assert.ok(hireReply.actions.some((a) => a.type === 'cv'));

  const bnContactReply = generateInstantSupportReply(
    'হোয়াটসঅ্যাপ ও যোগাযোগ নম্বর দিন',
    'bn',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(bnContactReply.text.includes('+8809611525249'));
  assert.ok(bnContactReply.actions.some((a) => a.type === 'whatsapp'));
});

test('verifyOwnerPasscode validates owner studio access', () => {
  assert.equal(verifyOwnerPasscode('ibrahim2007'), true);
  assert.equal(verifyOwnerPasscode('wrongpass'), false);
});

test('normalizeExternalUrl ensures valid https protocol for social links', () => {
  assert.equal(
    normalizeExternalUrl('www.linkedin.com/in/mohammad-ibrahim-payel'),
    'https://www.linkedin.com/in/mohammad-ibrahim-payel'
  );
  assert.equal(
    normalizeExternalUrl('https://www.linkedin.com/in/mohammad-ibrahim-payel'),
    'https://www.linkedin.com/in/mohammad-ibrahim-payel'
  );
  assert.equal(
    normalizeExternalUrl('http://www.facebook.com/mohammadibrahimpayel1'),
    'http://www.facebook.com/mohammadibrahimpayel1'
  );
});

test('isValidPdfBytes detects %PDF magic header and rejects HTML/corrupt payloads', () => {
  assert.equal(isValidPdfBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])), true);
  assert.equal(isValidPdfBytes(new TextEncoder().encode('<!doctype html>')), false);
  assert.equal(isValidPdfBytes(new Uint8Array([])), false);
});

test('buildChatHistoryPayload excludes welcome/errors and maps roles cleanly', () => {
  const history = buildChatHistoryPayload([
    { id: 'welcome', sender: 'desk', text: 'Welcome!' },
    { id: 'u1', sender: 'user', text: 'Tell me about RNI Graphics' },
    { id: 'd1', sender: 'desk', text: 'Ibrahim founded RNI Graphics.' },
    { id: 'err1', sender: 'desk', text: 'Network error', isError: true },
  ]);
  assert.deepEqual(history, [
    { role: 'user', text: 'Tell me about RNI Graphics' },
    { role: 'model', text: 'Ibrahim founded RNI Graphics.' },
  ]);
});

test('extractSupportActions derives CV, WhatsApp, and Schedule actions from chat content', () => {
  const actions = extractSupportActions(
    'Tell me about him',
    'You can download his CV or schedule an interview on WhatsApp +8801752736311.',
    'en',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(actions.some((a) => a.type === 'whatsapp'));
  assert.ok(actions.some((a) => a.type === 'cv' || a.type === 'scroll'));
  assert.ok(actions.length <= 3);
});

test('parseChatBlocks parses bold text and bullet lists safely', () => {
  const blocks = parseChatBlocks(
    'Hello **Md. Ibrahim**\n- Graphic Design\n- **Video** Editing'
  );
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].type, 'paragraph');
  assert.equal(blocks[0].segments?.[1].text, 'Md. Ibrahim');
  assert.equal(blocks[0].segments?.[1].bold, true);
  assert.equal(blocks[1].type, 'list');
  assert.equal(blocks[1].items?.length, 2);
  assert.equal(blocks[1].items?.[1][0].bold, true);
});

test('filterFaqItems filters by category and returns all on all', () => {
  const allFaqs = filterFaqItems(DEFAULT_PORTFOLIO_DATA.faqs, 'all');
  assert.equal(allFaqs.length, DEFAULT_PORTFOLIO_DATA.faqs.length);

  const itFaqs = filterFaqItems(DEFAULT_PORTFOLIO_DATA.faqs, 'it-web');
  assert.ok(itFaqs.length >= 1);
  assert.ok(itFaqs.every((f) => f.category === 'it-web'));
});

test('validateReviewForm rejects short/empty input and accepts valid review', () => {
  const invalid = validateReviewForm(
    {
      authorName: '',
      organization: '',
      serviceTag: 'Design',
      rating: 5,
      quote: 'Good',
    },
    'en'
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.authorName);
  assert.ok(invalid.errors.organization);
  assert.ok(invalid.errors.quote);

  const valid = validateReviewForm(
    {
      authorName: 'Arifur Rahman',
      organization: 'Chattogram Mart',
      serviceTag: 'E-Commerce Moderation',
      rating: 5,
      quote: 'Consistent daily inbox support and clear sales reporting.',
    },
    'en'
  );
  assert.equal(valid.valid, true);
  assert.equal(computeInitials('Arifur Rahman'), 'AR');
});

test('mergePortfolioDataWithDefaults restores missing reviews/faqs from legacy overrides', () => {
  const legacyPartial = {
    profile: DEFAULT_PORTFOLIO_DATA.profile,
  };
  const merged = mergePortfolioDataWithDefaults(legacyPartial);
  assert.ok(merged.reviews.length >= 4);
  assert.ok(merged.faqs.length >= 5);
});

test('DEFAULT_PORTFOLIO_DATA.gallery contains strictly the 6 user photos and removes legacy stock items on upgrade', () => {
  const urls = DEFAULT_PORTFOLIO_DATA.gallery.map((g) => g.imageUrl);
  assert.equal(DEFAULT_PORTFOLIO_DATA.gallery.length, 6);
  assert.equal(new Set(urls).size, 6);
  assert.ok(urls.some((u) => u.includes('db350209.jpeg')));
  assert.ok(urls.some((u) => u.includes('925648e3.jpeg')));
  assert.ok(urls.some((u) => u.includes('f223d853.jpeg')));
  assert.ok(urls.some((u) => u.includes('9d7d3352.jpeg')));
  assert.ok(urls.some((u) => u.includes('3fd4dc21.jpeg')));
  assert.ok(urls.some((u) => u.includes('521926d7.jpeg')));
  assert.equal(urls.some((u) => u.includes('/src/assets/images/')), false);

  const legacyGalleryV2 = {
    galleryVersion: 2,
    gallery: [
      {
        id: 'gal-workstation',
        category: 'setup' as const,
        imageUrl: '/src/assets/images/setup_desk_workstation_1795870871685.jpg',
        title: { en: 'Old Workstation', bn: 'পুরনো' },
        subtitle: { en: 'Old', bn: 'পুরনো' },
        description: { en: 'Old desc', bn: 'পুরনো বিবরণ' },
        dateLabel: { en: '2026', bn: '২০২৬' },
        aspect: 'wide' as const,
      },
      {
        id: 'gal-custom-1',
        category: 'setup' as const,
        imageUrl: '/custom.jpg',
        title: { en: 'Custom Shot', bn: 'কাস্টম' },
        subtitle: { en: 'Custom', bn: 'কাস্টম' },
        description: { en: 'Custom desc', bn: 'কাস্টম বিবরণ' },
        dateLabel: { en: '2026', bn: '২০২৬' },
        aspect: 'standard' as const,
      },
    ],
  };

  const upgraded = mergePortfolioDataWithDefaults(legacyGalleryV2);
  assert.equal(upgraded.galleryVersion, 4);
  assert.equal(upgraded.gallery.some((g) => g.id === 'gal-workstation'), false);
  assert.ok(upgraded.gallery.some((g) => g.id === 'gal-award-ceremony'));
  assert.ok(upgraded.gallery.some((g) => g.id === 'gal-custom-1'));
  assert.ok(upgraded.videoReel?.videoUrl.endsWith('.mp4'));
  assert.equal(upgraded.videoReel?.chapters.length, 6);
});

test('buildPrintableCvHtml outputs complete bilingual printable CV with brand emblem and escapes HTML', () => {
  const htmlEn = buildPrintableCvHtml(DEFAULT_PORTFOLIO_DATA, 'en');
  assert.ok(htmlEn.includes('<!doctype html>'));
  assert.ok(htmlEn.includes('Md. Ibrahim'));
  assert.ok(htmlEn.includes('RNI Graphics Agency'));
  assert.ok(htmlEn.includes('<svg class="mark"'));

  const xssData = {
    ...DEFAULT_PORTFOLIO_DATA,
    profile: {
      ...DEFAULT_PORTFOLIO_DATA.profile,
      name: { en: '<script>alert(1)</script>', bn: 'মোঃ ইব্রাহিম' },
    },
  };
  const escaped = buildPrintableCvHtml(xssData, 'en');
  assert.equal(escaped.includes('<script>alert(1)</script>'), false);
  assert.ok(escaped.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('enhanced chat concierge handles pricing, turnaround, showreel, and builds WhatsApp summary', () => {
  const pricing = generateInstantSupportReply('What is your monthly pricing rate?', 'en', DEFAULT_PORTFOLIO_DATA);
  assert.ok(pricing.text.includes('Rates and compensation'));
  assert.ok(pricing.actions.some((a) => a.type === 'whatsapp'));

  const turnaroundBn = generateInstantSupportReply('কতদিনে ডেলিভারি ও চট্টগ্রাম অফিসে কাজ করেন?', 'bn', DEFAULT_PORTFOLIO_DATA);
  assert.ok(turnaroundBn.text.includes('২৪ ঘণ্টা'));
  assert.ok(turnaroundBn.actions.some((a) => a.type === 'tel'));

  const transcript = buildChatTranscriptSummary(
    [
      { id: 'welcome', sender: 'desk', text: 'Welcome' },
      { id: 'u1', sender: 'user', text: 'Need a landing page' },
      { id: 'u2', sender: 'user', text: 'What is the timeline?' },
    ],
    'en'
  );
  assert.ok(transcript.includes('- Need a landing page'));
  assert.ok(transcript.includes('- What is the timeline?'));
});

test('detectConversationLanguage detects Bangla Unicode, Banglish, and English regardless of UI toggle', () => {
  assert.equal(detectConversationLanguage('কেমন আছেন? সিভি দেখতে চাই', 'en'), 'bn');
  assert.equal(detectConversationLanguage('kemon achen vai, amar cv lagbe', 'en'), 'bn');
  assert.equal(detectConversationLanguage('Tell me about your IT research since 2016', 'bn'), 'en');
  assert.equal(detectConversationLanguage('2016', 'bn'), 'bn');
});

test('parseJsonResponseSafe rejects HTML <!doctype ...> payloads safely without throwing Unexpected token errors', async () => {
  const htmlResponse = new Response('<!doctype html><html><body>SPA</body></html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
  const parsedHtml = await parseJsonResponseSafe(htmlResponse);
  assert.equal(parsedHtml, null);

  const validJsonResponse = new Response(JSON.stringify({ ok: true, geminiConfigured: false }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  const parsedJson = await parseJsonResponseSafe<{ ok: boolean }>(validJsonResponse);
  assert.deepEqual(parsedJson, { ok: true, geminiConfigured: false });
});

test('generateInstantSupportReply covers 2016 IT/ICT research journey and CV view/download options in both languages', () => {
  const researchEn = generateInstantSupportReply('Tell me about his IT research since 2016', 'bn', DEFAULT_PORTFOLIO_DATA);
  assert.ok(researchEn.text.includes('2016'));
  assert.ok(researchEn.text.includes('RNI Graphics'));
  assert.ok(researchEn.actions.some((a) => a.type === 'view-cv'));

  const researchBn = generateInstantSupportReply('২০১৬ থেকে আইটি গবেষণা ও অভিজ্ঞতা সম্পর্কে বলুন', 'en', DEFAULT_PORTFOLIO_DATA);
  assert.ok(researchBn.text.includes('২০১৬'));
  assert.ok(researchBn.actions.some((a) => a.type === 'view-cv'));

  const cvBn = generateInstantSupportReply('সিভি দেখতে চাই', 'en', DEFAULT_PORTFOLIO_DATA);
  assert.ok(cvBn.actions.some((a) => a.type === 'view-cv'));
  assert.ok(cvBn.actions.some((a) => a.type === 'cv'));
});

test('detectConversationLanguage accurately detects casual Banglish questions and routes them to Bangla', () => {
  assert.equal(detectConversationLanguage('vai apni ki kaj koren?', 'en'), 'bn');
  assert.equal(detectConversationLanguage('website banate koto taka ar kotodin lagbe?', 'en'), 'bn');
  assert.equal(detectConversationLanguage('apnar boyos koto r basha kothay?', 'en'), 'bn');
  assert.equal(detectConversationLanguage('porashona kothay koren?', 'en'), 'bn');
});

test('generateInstantSupportReply handles multi-intent Banglish queries and personal/urgent inquiries naturally', () => {
  const multiBn = generateInstantSupportReply(
    'vai ki kaj koren? website banate koto taka ar kotodin lagbe?',
    'en',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(multiBn.text.includes('ওয়েবসাইট'));
  assert.ok(multiBn.text.includes('বাজেট'));
  assert.ok(multiBn.text.includes('২–৪ দিন'));
  assert.ok(multiBn.actions.some((a) => a.type === 'whatsapp'));

  const bioUrgentBn = generateInstantSupportReply(
    'apnar boyos koto r basha kothay? urgent kaj ache',
    'en',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(bioUrgentBn.text.includes('২৪ এপ্রিল ২০০৭'));
  assert.ok(bioUrgentBn.text.includes('হালিশহর'));
  assert.ok(bioUrgentBn.text.includes('+8809611525249'));
  assert.ok(bioUrgentBn.actions.some((a) => a.type === 'tel'));

  const setupCount = filterGalleryItems(DEFAULT_PORTFOLIO_DATA.gallery, 'setup').length;
  const designCount = filterGalleryItems(DEFAULT_PORTFOLIO_DATA.gallery, 'design').length;
  const mediaCount = filterGalleryItems(DEFAULT_PORTFOLIO_DATA.gallery, 'media').length;
  assert.equal(setupCount + designCount + mediaCount, DEFAULT_PORTFOLIO_DATA.gallery.length);
});

test('getContactEmails returns both verified Gmail addresses across chat, merge, and CV HTML', () => {
  const emails = getContactEmails(DEFAULT_PORTFOLIO_DATA.contact);
  assert.deepEqual(emails, [
    'mohammadibrahimbd23@gmail.com',
    'rnigraphicsbd@gmail.com',
  ]);

  const contactReply = generateInstantSupportReply(
    'ইমেইল ও যোগাযোগ নম্বর দিন',
    'bn',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(contactReply.text.includes('mohammadibrahimbd23@gmail.com'));
  assert.ok(contactReply.text.includes('rnigraphicsbd@gmail.com'));

  const cvHtml = buildPrintableCvHtml(DEFAULT_PORTFOLIO_DATA, 'en');
  assert.ok(cvHtml.includes('rnigraphicsbd@gmail.com'));
});

test('Live Chat assistant personas include Mrs. Mitu Akter Airin primarily and occasionally Mrs. Toha and Ibrat', () => {
  const bnNames = CHAT_ASSISTANT_PERSONAS.map((p) => p.name.bn);
  assert.deepEqual(bnNames, [
    'মিসেস মিতু আক্তার আইরিন',
    'মিসেস তোহা',
    'ইবরাত',
  ]);

  assert.equal(getAssistantPersonaByStep(0).name.bn, 'মিসেস মিতু আক্তার আইরিন');
  const seenIds = new Set(
    [0, 1, 2, 3, 4, 5].map((step) => getAssistantPersonaByStep(step).id)
  );
  assert.equal(seenIds.has('airin'), true);
  assert.equal(seenIds.has('toha'), true);
  assert.equal(seenIds.has('ibrat'), true);

  const idReplyBn = generateInstantSupportReply(
    'আপনার নাম কি?',
    'bn',
    DEFAULT_PORTFOLIO_DATA,
    'মিসেস মিতু আক্তার আইরিন'
  );
  assert.ok(idReplyBn.text.includes('মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট'));
  assert.ok(idReplyBn.text.includes('মিসেস মিতু আক্তার আইরিন'));

  const idReplyToha = generateInstantSupportReply(
    'Who are you?',
    'en',
    DEFAULT_PORTFOLIO_DATA,
    'Mrs. Toha'
  );
  assert.ok(idReplyToha.text.includes('Mrs. Toha'));
  assert.ok(idReplyToha.text.includes('Mohammad Ibrahim'));
});

test('24/7 voice call helpers strip markdown, format duration, and generate bilingual assistant greetings', () => {
  const cleaned = stripMarkdownForSpeech(
    'Hello **Md. Ibrahim**\n- Graphic Design\n- See https://example.com/cv.pdf\n*Fast* turnaround'
  );
  assert.equal(cleaned.includes('**'), false);
  assert.equal(cleaned.includes('https://'), false);
  assert.ok(cleaned.includes('Md. Ibrahim'));
  assert.ok(cleaned.includes('Graphic Design'));
  assert.ok(cleaned.includes('Fast turnaround'));

  const bnGreeting = buildVoiceCallGreeting('bn', 'মিসেস মিতু আক্তার আইরিন');
  assert.ok(bnGreeting.includes('মিসেস মিতু আক্তার আইরিন'));
  assert.ok(bnGreeting.includes('মোহাম্মদ ইব্রাহিমের'));
  assert.ok(bnGreeting.includes('২৪/৭'));

  const enGreeting = buildVoiceCallGreeting('en', 'Ibrat');
  assert.ok(enGreeting.includes('Ibrat'));
  assert.ok(enGreeting.includes('Mohammad Ibrahim'));
  assert.ok(enGreeting.includes('24/7'));

  assert.equal(formatCallDuration(0), '00:00');
  assert.equal(formatCallDuration(65), '01:05');
  assert.equal(formatCallDuration(-12), '00:00');
  assert.equal(formatCallDuration(Number.NaN), '00:00');
});

test('validateCallbackPhone normalizes Bengali & ASCII digits and buildAiCallbackGreeting includes number and assistant', () => {
  const emptyCheck = validateCallbackPhone('', 'bn');
  assert.equal(emptyCheck.valid, false);
  assert.ok(emptyCheck.error);

  const shortCheck = validateCallbackPhone('123', 'en');
  assert.equal(shortCheck.valid, false);

  const bnDigits = validateCallbackPhone('০১৭৫২-৭৩৬৩১১', 'bn');
  assert.equal(bnDigits.valid, true);
  assert.equal(bnDigits.normalized, '01752736311');

  const intlNum = validateCallbackPhone('+880 1752-736311', 'en');
  assert.equal(intlNum.valid, true);
  assert.equal(intlNum.normalized, '+8801752736311');

  const greetBn = buildAiCallbackGreeting(
    'bn',
    'মিসেস মিতু আক্তার আইরিন',
    '+8801752736311',
    'করিম',
    'অর্ডার, ই-কমার্স ও পেজ সাপোর্ট'
  );
  assert.ok(greetBn.includes('+8801752736311'));
  assert.ok(greetBn.includes('করিম'));
  assert.ok(greetBn.includes('মিসেস মিতু আক্তার আইরিন'));
  assert.ok(greetBn.includes('অর্ডার, ই-কমার্স ও পেজ সাপোর্ট'));
  assert.ok(greetBn.includes('এআই কাস্টমার কেয়ার'));

  const greetEn = buildAiCallbackGreeting(
    'en',
    'Mrs. Toha',
    '01752736311',
    undefined,
    '24/7 Customer Care'
  );
  assert.ok(greetEn.includes('01752736311'));
  assert.ok(greetEn.includes('Mrs. Toha'));
  assert.ok(greetEn.includes('24/7 AI Customer Care'));
  assert.ok(greetEn.includes('24/7 Customer Care'));
});

test('normalizeToE164Phone converts local BD and international numbers to E.164 and escapeXml escapes TwiML entities', () => {
  assert.equal(normalizeToE164Phone('01752736311'), '+8801752736311');
  assert.equal(normalizeToE164Phone('০১৭৫২-৭৩৬৩১১'), '+8801752736311');
  assert.equal(normalizeToE164Phone('8801887133164'), '+8801887133164');
  assert.equal(normalizeToE164Phone('+880 1887-133164'), '+8801887133164');
  assert.equal(normalizeToE164Phone('09611525249'), '+8809611525249');
  assert.equal(normalizeToE164Phone('+1 415 555 2671'), '+14155552671');

  const checkedBn = validateCallbackPhone('০১৭৫২-৭৩৬৩১১', 'bn');
  assert.equal(checkedBn.valid, true);
  assert.equal(checkedBn.normalized, '01752736311');
  assert.equal(checkedBn.e164, '+8801752736311');

  assert.equal(
    escapeXml('Hi <Airin> & "Ibrahim" \'24/7\''),
    'Hi &lt;Airin&gt; &amp; &quot;Ibrahim&quot; &apos;24/7&apos;'
  );
});

test('NFC/NFD Bangla keyboard inputs (য়/ড়/ঢ়) match Bangla services, education, contact, and language-switch prompts reliably', () => {
  assert.equal(
    normalizeBanglaUnicode('\u0993\u09DF\u09C7\u09AC\u09B8\u09BE\u0987\u099F'),
    normalizeBanglaUnicode('\u0993\u09AF\u09BC\u09C7\u09AC\u09B8\u09BE\u0987\u099F')
  );

  const nfcWebPrice = generateInstantSupportReply(
    'ওয়েবসাইট বানাতে কত টাকা লাগবে?',
    'bn',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(nfcWebPrice.text.includes('ওয়েবসাইট') || nfcWebPrice.text.includes('বাজেট'));

  const nfcEducation = generateInstantSupportReply(
    'পড়াশোনা কোথায় করেন?',
    'bn',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(nfcEducation.text.includes('ন্যাশনাল পলিটেকনিক'));

  const nfcCallback = generateInstantSupportReply(
    'হোয়াটসঅ্যাপ ও কলব্যাক নাম্বার দিন',
    'en',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(nfcCallback.text.includes('+8809611525249'));

  const switchMsg = buildCallLanguageSwitchedMessage('bn', 'মিসেস মিতু আক্তার আইরিন');
  assert.ok(switchMsg.includes('বাংলায় কথা বলছি'));
  assert.ok(switchMsg.includes('মিসেস মিতু আক্তার আইরিন'));
});

test('CUSTOMER_CARE_TOPICS and mapTwilioDigitToQuery support bilingual IVR keypad & department selection', () => {
  assert.ok(CUSTOMER_CARE_TOPICS.length >= 4);
  assert.ok(CUSTOMER_CARE_TOPICS.some((t) => t.id === 'ecommerce'));
  assert.ok(mapTwilioDigitToQuery('1', 'bn')?.includes('ওয়েবসাইট'));
  assert.ok(mapTwilioDigitToQuery('2', 'en')?.includes('CV'));
  assert.ok(mapTwilioDigitToQuery('3', 'bn')?.includes('ই-কমার্স'));
  assert.ok(mapTwilioDigitToQuery('0', 'bn')?.includes('হোয়াটসঅ্যাপ'));
  assert.equal(mapTwilioDigitToQuery('', 'en'), null);

  const ecomCare = generateInstantSupportReply(
    'অর্ডার ও পেজ সাপোর্ট',
    'bn',
    DEFAULT_PORTFOLIO_DATA
  );
  assert.ok(ecomCare.text.includes('কনফার্মেশন কল'));
  assert.ok(ecomCare.text.includes('কুরিয়ার'));
});

test('preparePhoneSpeechText formats Bangla 24/7, strips emojis, and spaces phone digits naturally for voice calls', () => {
  const bnSpeech = preparePhoneSpeechText(
    '📞 আমাদের **২৪/৭** হটলাইন +8801752736311 অথবা +8809611525249 নম্বরে কল করুন।',
    'bn'
  );
  assert.equal(bnSpeech.includes('📞'), false);
  assert.equal(bnSpeech.includes('**'), false);
  assert.ok(bnSpeech.includes('চব্বিশ ঘণ্টা'));
  assert.ok(bnSpeech.includes('01752 736 311'));
  assert.ok(bnSpeech.includes('09611 525 249'));

  const greeting = buildVoiceCallGreeting('bn', 'মিসেস মিতু আক্তার আইরিন');
  assert.ok(greeting.startsWith('হ্যালো?'));
});

test('generateHumanVoiceCallReply speaks naturally without markdown or click-button phrasing', () => {
  const cvVoice = generateHumanVoiceCallReply('সিভি দেখতে চাই', 'bn', DEFAULT_PORTFOLIO_DATA, 'মিসেস মিতু আক্তার আইরিন');
  assert.equal(cvVoice.text.includes('**'), false);
  assert.equal(cvVoice.text.includes('বাটনে ক্লিক'), false);
  assert.ok(cvVoice.text.includes('সিভি'));

  const rateVoice = generateHumanVoiceCallReply('রেট ও সময়', 'bn', DEFAULT_PORTFOLIO_DATA, 'মিসেস মিতু আক্তার আইরিন');
  assert.ok(rateVoice.text.includes('চব্বিশ ঘণ্টায়'));
  assert.ok(rateVoice.text.includes('দুই থেকে চার দিনে'));
});

test('buildAiCallbackGreeting announces dedicated app 24/7 callback number and prepares speech spacing for both numbers', () => {
  const bnCallback = buildAiCallbackGreeting(
    'bn',
    'মিসেস মিতু আক্তার আইরিন',
    '01752736311',
    'রফিক',
    'ওয়েবসাইট, গ্রাফিক ডিজাইন ও ভিডিও',
    '+8809611525249'
  );
  assert.ok(bnCallback.includes('+8809611525249'));
  assert.ok(bnCallback.includes('01752736311'));
  assert.ok(bnCallback.includes('অ্যাপস-এর নাম্বার'));

  const spokenBn = preparePhoneSpeechText(bnCallback, 'bn');
  assert.ok(spokenBn.includes('09611 525 249'));
  assert.ok(spokenBn.includes('01752 736 311'));

  const enCallback = buildAiCallbackGreeting(
    'en',
    'Mrs. Mitu Akter Airin',
    '+8801752736311',
    'Karim',
    '24/7 Customer Care',
    '+8809611525249'
  );
  assert.ok(enCallback.includes('+8809611525249'));
  assert.ok(enCallback.includes('+8801752736311'));
  assert.ok(enCallback.includes("app's 24/7 number"));
});

test("DEFAULT_PORTFOLIO_DATA.profile.brandTitle uses Md. Ibrahim's CAREERSPACE and upgrades legacy defaults", () => {
  assert.equal(DEFAULT_PORTFOLIO_DATA.profile.brandTitle.en, "Md. Ibrahim's CAREERSPACE");
  assert.equal(DEFAULT_PORTFOLIO_DATA.profile.brandTitle.bn, "Md. Ibrahim's CAREERSPACE");

  const upgradedLegacy = mergePortfolioDataWithDefaults({
    profile: {
      ...DEFAULT_PORTFOLIO_DATA.profile,
      brandTitle: { en: 'Md. Ibrahim', bn: 'মোঃ ইব্রাহিম' },
    },
  });
  assert.equal(upgradedLegacy.profile.brandTitle.en, "Md. Ibrahim's CAREERSPACE");
  assert.equal(upgradedLegacy.profile.brandTitle.bn, "Md. Ibrahim's CAREERSPACE");
});

test('LIVE_CHAT_BRAND_NAME uses CAREERSPACE Connect across chat transcripts', () => {
  assert.equal(LIVE_CHAT_BRAND_NAME, 'CAREERSPACE Connect');
  const bnSummary = buildChatTranscriptSummary([], 'bn');
  const enSummary = buildChatTranscriptSummary([], 'en');
  assert.ok(bnSummary.includes('CAREERSPACE Connect'));
  assert.ok(enSummary.includes('CAREERSPACE Connect'));
});


