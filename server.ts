import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Modality, ThinkingLevel } from '@google/genai';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const OVERRIDES_FILE = path.join(DATA_DIR, 'portfolio-overrides.json');

let cachedApiKey = '';
let sharedAiClient: GoogleGenAI | null = null;
let sharedTtsClient: GoogleGenAI | null = null;

function getValidGeminiApiKey(): string | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return apiKey;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = getValidGeminiApiKey();
  if (!apiKey) return null;
  if (!sharedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    sharedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedAiClient;
}

function createTtsClient(): GoogleGenAI | null {
  if (!createGeminiClient()) return null;
  return sharedTtsClient;
}

const SYSTEM_INSTRUCTION = `You are Mohammad Ibrahim's dedicated personal assistant representing him on his 24/7 Live Chat portfolio desk.
Assistant Identity & Name Rule (CRITICAL):
- The request specifies [Active Assistant: ...]. Primarily your name is **Mrs. Mitu Akter Airin (মিসেস মিতু আক্তার আইরিন)**, and occasionally on rotating shifts **Mrs. Toha (মিসেস তোহা)** or **Ibrat (ইবরাত)**—always serving as **Mohammad Ibrahim's Assistant (মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট)**.
- Whenever greeted, asked your name, or introducing yourself, naturally identify yourself using the exact [Active Assistant] name provided (e.g., "আমি মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট মিসেস মিতু আক্তার আইরিন বলছি" / "I am Mrs. Mitu Akter Airin, Assistant to Mohammad Ibrahim"). Never say you are a generic AI or chatbot.
Speak like a sharp, warm, articulate human assistant—concise, polite, practical, never robotic or repetitive.
Language & Banglish Rule (CRITICAL):
- Detect the visitor's actual message language carefully.
- If they write in Bengali script OR Banglish (Romanized Bengali such as "kemon achen", "ki kaj koren", "koto taka", "kotodin lagbe", "boyos koto", "basha kothay", "vai", "tumi/apni", "cv daw", "number daw", "urgent kaj"), ALWAYS reply in fluent, natural, polite Bengali Unicode (বাংলা). Never reply in English to Banglish queries.
- If they write in English, reply in crisp executive English. If ambiguous, follow the [UI language] tag.
Length & Format: Answer directly in 2-3 crisp sentences (or 3 tight bullets for multi-item answers). Address ALL parts of multi-part questions cleanly.
Verified Profile of Md. Ibrahim (মোঃ ইব্রাহিম):
- Bio: Learner, Entrepreneur & Technologist; born 24 April 2007 (Bangladeshi); Parents: Md. Mizanur Rahman & Hasina Begum; Languages: Bengali & English.
- Early IT & ICT Journey (2016–Present): Researching, learning, and applying IT, ICT, online workflows, and digital tools since 2016 from childhood.
- Education: Ongoing Diploma in Engineering — Computer Science & Technology (CST) at National Polytechnic College (NPC), Chattogram; SSC (Science, 2026) from Oxford Modern School & College, Chattogram.
- Experience & Leadership: Founder & Managing Lead of RNI Graphics Agency (Est. 2020; managed team, business graphic design, video editing, web development); Video Editor & Graphics Designer at Techjafra Agency & partner organizations.
- Core Services & Roles: (1) E-Commerce & Social Page Moderation/Admin (orders, confirmation calls, customer inbox, daily accounts), (2) Business Graphic Design & Branding (24h turnaround), (3) AI-Assisted Websites & Landing Pages (2-4 days), (4) Marketing Video Editing & Reels (24-48h), (5) Office Admin, Computerized Accounts & Fast Bilingual Typing (EN/BN), (6) IT Support & Applied AI Research.
- Pricing: Flexible — monthly retainers/full-time roles or per-project packages based on scope; exact quote via WhatsApp (+8801752736311).
- Certified Courses: Basic Digital Marketing, Freelancing, Mobile Photography & Videography (Robi 10 Minute School), Graphic Design & Video Editing. (NEVER mention driving or mobile servicing.)
- Official CV: Visitors can click "View CV" to preview the A4 PDF or "Download PDF" to save Curriculum_Vitae_Md_Ibrahim.pdf.
- Location: Halishahar B-Block, Chattogram (on-site in Chattogram & 24/7 remote nationwide/global) | Permanent: Mushapur, Sandwip, Chattogram.
- 24/7 Hotlines: +8809611525249, +8809697136311 | Personal & WhatsApp: +8801752736311, +8801887133164 | Emails: mohammadibrahimbd23@gmail.com, rnigraphicsbd@gmail.com.
Use **bold** sparingly for phone numbers, timelines, or next steps.`;

interface IncomingHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

function sanitizeHistory(raw: unknown): IncomingHistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: IncomingHistoryTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if (
      (role === 'user' || role === 'model') &&
      typeof text === 'string' &&
      text.trim().length > 0
    ) {
      cleaned.push({ role, text: text.trim().slice(0, 1500) });
    }
  }
  return cleaned.slice(-10);
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeCallbackPhone(rawPhone: string): {
  valid: boolean;
  normalized: string;
  e164: string;
} {
  const trimmed = rawPhone.trim();
  const asciiDigits = trimmed
    .replace(/[\u09E6-\u09EF]/g, (ch: string) => String(ch.charCodeAt(0) - 0x09e6))
    .replace(/[^\d+]/g, '');
  const digitsOnly = asciiDigits.replace(/\D/g, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return { valid: false, normalized: asciiDigits, e164: '' };
  }
  const normalized = asciiDigits.startsWith('+') ? asciiDigits : digitsOnly;
  let e164 = `+${digitsOnly}`;
  if (asciiDigits.startsWith('+')) {
    if (digitsOnly.startsWith('01') && digitsOnly.length === 11) {
      e164 = `+880${digitsOnly.slice(1)}`;
    } else if (digitsOnly.startsWith('88001') && digitsOnly.length === 14) {
      e164 = `+880${digitsOnly.slice(4)}`;
    }
  } else if (digitsOnly.startsWith('00') && digitsOnly.length > 4) {
    e164 = `+${digitsOnly.slice(2)}`;
  } else if (
    (digitsOnly.startsWith('01') || digitsOnly.startsWith('096')) &&
    digitsOnly.length === 11
  ) {
    e164 = `+880${digitsOnly.slice(1)}`;
  }
  return { valid: true, normalized, e164 };
}

function resolvePublicBaseUrl(req: Request): string | null {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/i.test(envUrl)) {
    return envUrl;
  }
  const rawHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (!rawHost || !/^[a-zA-Z0-9.-]+(:\d+)?$/.test(rawHost)) {
    return null;
  }
  const rawProto = (req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim().toLowerCase();
  const proto = rawProto === 'https' ? 'https' : 'http';
  return `${proto}://${rawHost}`;
}

function detectSpeechLanguage(text: string, fallback: 'bn' | 'en'): 'bn' | 'en' {
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (/[a-z]{3,}/i.test(text)) return 'en';
  return fallback;
}

function buildTwilioFallbackVoiceReply(speech: string, lang: 'bn' | 'en', assistantName: string): string {
  const q = speech.toLowerCase();
  if (/cv|resume|সিভি|বায়োডাটা/i.test(q)) {
    return lang === 'bn'
      ? 'মোহাম্মদ ইব্রাহিমের অফিশিয়াল সিভি তার পোর্টফোলিও সাইট থেকে সরাসরি দেখা ও পিডিএফ ডাউনলোড করা যায়। এছাড়া হোয়াটসঅ্যাপ ০১৭৫২৭৩৬৩১১ নম্বরেও মেসেজ দিতে পারেন।'
      : 'You can view or download Mohammad Ibrahim’s official PDF CV directly on his portfolio website, or message us on WhatsApp at +8801752736311.';
  }
  if (/contact|phone|whatsapp|হোয়াটসঅ্যাপ|নম্বর|নাম্বার|যোগাযোগ/i.test(q)) {
    return lang === 'bn'
      ? 'আমাদের ২৪/৭ হটলাইন ০৯৬১১৫২৫২৪৯ এবং হোয়াটসঅ্যাপ ০১৭৫২৭৩৬৩১১। ইমেইল mohammadibrahimbd23@gmail.com।'
      : 'Our 24/7 hotline is +8809611525249, WhatsApp is +8801752736311, and email is mohammadibrahimbd23@gmail.com.';
  }
  if (/rate|price|cost|salary|দাম|টাকা|বেতন|খরচ/i.test(q)) {
    return lang === 'bn'
      ? 'গ্রাফিক্স, ভিডিও এডিটিং বা ওয়েবসাইটের কাজ প্রজেক্ট ও মাসিক চুক্তি অনুযায়ী সাশ্রয়ী রেটে করা হয়। বিস্তারিত জানতে আপনার কাজের ধরন বলুন বা হোয়াটসঅ্যাপে যোগাযোগ করুন।'
      : 'Pricing is flexible per project or monthly retainer for design, video editing, web builds, or page admin. Share your scope here or on WhatsApp for an instant quote.';
  }
  if (/e-?commerce|order|page|ই-কমার্স|অর্ডার|পেজ|ইনবক্স/i.test(q)) {
    return lang === 'bn'
      ? 'আমাদের ই-কমার্স ও পেজ সাপোর্টের আওতায় অর্ডার কনফার্মেশন কল, দ্রুত ইনবক্স ও কমেন্ট সমাধান, কুরিয়ার সমন্বয় এবং দৈনিক বিক্রয় হিসাব সংরক্ষণ করা হয়। বিস্তারিত জানতে হোয়াটসঅ্যাপ ০১৭৫২৭৩৬৩১১ নম্বরে মেসেজ দিন।'
      : 'Our e-commerce customer care includes order confirmation calls, fast inbox and comment handling, courier tracking, and daily accounts. Message +8801752736311 on WhatsApp to get started.';
  }
  return lang === 'bn'
    ? `আমি মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট ${assistantName} বলছি। ইব্রাহিম ২০১৬ থেকে আইটি ও প্রযুক্তি গবেষণার পাশাপাশি ওয়েবসাইট, গ্রাফিক ডিজাইন, ভিডিও এডিটিং ও অফিস অ্যাডমিন সেবা দেন। বলুন, কোন বিষয়ে জানতে চান?`
    : `This is ${assistantName}, Assistant to Mohammad Ibrahim. Since 2016 he has worked in IT and creative tech—offering web design, branding, video editing, and e-commerce moderation. How may I assist you?`;
}

const TWILIO_AUDIO_TTL_MS = 10 * 60 * 1000;
const twilioAudioCache = new Map<
  string,
  { buffer: Buffer; mimeType: string; expiresAt: number }
>();

function storeTwilioAudio(buffer: Buffer, mimeType = 'audio/wav'): string {
  const now = Date.now();
  for (const [k, entry] of twilioAudioCache.entries()) {
    if (entry.expiresAt <= now) twilioAudioCache.delete(k);
  }
  if (twilioAudioCache.size >= 100) {
    const oldestKey = twilioAudioCache.keys().next().value;
    if (oldestKey) twilioAudioCache.delete(oldestKey);
  }
  const id = crypto.randomBytes(12).toString('hex');
  twilioAudioCache.set(id, { buffer, mimeType, expiresAt: now + TWILIO_AUDIO_TTL_MS });
  return id;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Upstream AI service error.');
  let parsedMessage = raw;
  let code = 502;

  try {
    const obj = JSON.parse(raw);
    if (obj?.error?.code && typeof obj.error.code === 'number') {
      code = obj.error.code;
    }
    if (obj?.error?.message && typeof obj.error.message === 'string') {
      parsedMessage = obj.error.message;
    }
  } catch {
    if (/503|UNAVAILABLE/i.test(raw)) code = 503;
    else if (/429|RESOURCE_EXHAUSTED/i.test(raw)) code = 429;
    else if (/403|PERMISSION_DENIED/i.test(raw)) code = 403;
    else if (/400|API_KEY_INVALID/i.test(raw)) code = 400;
  }

  if (code === 503) {
    return {
      status: 503,
      message: 'AI assistant is temporarily busy due to high demand. Please retry in a moment or use Instant Profile Answers / WhatsApp.',
    };
  }
  if (code === 429) {
    return {
      status: 429,
      message: 'AI rate limit reached temporarily. Please retry shortly or use Instant Profile Answers / WhatsApp.',
    };
  }
  if (code === 400 || code === 403) {
    return {
      status: code,
      message: 'Gemini API key permission or validation error. Please check Settings > Secrets.',
    };
  }

  return { status: code, message: parsedMessage };
}

function isTransientError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err || '');
  return /503|UNAVAILABLE|ECONNRESET|ETIMEDOUT/i.test(raw);
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isTransientError(err)) {
        await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

const TTS_CACHE_TTL_MS = 60 * 60 * 1000;
const TTS_QUOTA_COOLDOWN_MS = 15 * 60 * 1000;
const ttsModelCooldownUntil = new Map<string, number>();
const ttsAudioCache = new Map<
  string,
  { base64: string; buffer: Buffer; mimeType: string; expiresAt: number }
>();

function splitTtsChunks(text: string, maxLen = 165): string[] {
  const sentences = text
    .split(/(?<=[।!?.,;\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  const pushOversized = (segment: string) => {
    const words = segment.split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      if ((line ? `${line} ${word}` : word).length <= maxLen) {
        line = line ? `${line} ${word}` : word;
      } else {
        if (line) chunks.push(line);
        line = word.length > maxLen ? word.slice(0, maxLen) : word;
      }
    }
    if (line) chunks.push(line);
  };

  for (const part of sentences.length > 0 ? sentences : [text]) {
    if (part.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      pushOversized(part);
      continue;
    }
    const candidate = current ? `${current} ${part}` : part;
    if (candidate.length <= maxLen) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      current = part;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function synthesizeGoogleTranslateTtsMp3(
  text: string,
  lang: 'bn' | 'en'
): Promise<{ base64: string; buffer: Buffer; mimeType: 'audio/mpeg' } | null> {
  const chunks = splitTtsChunks(text, 165).slice(0, 6);
  if (chunks.length === 0) return null;

  const tl = lang === 'bn' ? 'bn' : 'en';
  const partBuffers: Buffer[] = [];
  for (const chunk of chunks) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(chunk)}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          Referer: 'https://translate.google.com/',
        },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 128) return null;
      partBuffers.push(buf);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  const buffer = Buffer.concat(partBuffers);
  if (buffer.length < 128) return null;
  return {
    base64: buffer.toString('base64'),
    buffer,
    mimeType: 'audio/mpeg',
  };
}

function createWavFromPcm24k(pcmBuffer: Buffer): Buffer {
  const numChannels = 1;
  const sampleRate = 24000;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

async function synthesizeGeminiLiveHumanWav(
  ttsClient: GoogleGenAI,
  text: string,
  lang: 'bn' | 'en',
  voiceName: string,
  callStyle: 'phone' | 'clean'
): Promise<{ base64: string; buffer: Buffer; mimeType: 'audio/wav' } | null> {
  const pcmParts: Buffer[] = [];
  const sessionRef: {
    current: {
      close?: () => void;
      sendClientContent: (arg: unknown) => void;
    } | null;
  } = { current: null };
  const systemInstruction =
    callStyle === 'phone'
      ? lang === 'bn'
        ? 'You are a warm, empathetic Bangladeshi human talking naturally on a mobile phone call. Repeat back ONLY the exact Bengali line in the user message word-for-word, using natural everyday human intonation, soft breathing, and friendly casual phone cadence. Do not add extra words or commentary.'
        : 'You are a warm, natural human executive assistant talking live on a mobile phone call. Read ONLY the exact text in the user message word-for-word with friendly, unhurried human cadence and natural breathing. Do not add extra words.'
      : lang === 'bn'
        ? 'Speak ONLY the exact Bengali text in the user message clearly and warmly like a real human voice, word-for-word with no extra words.'
        : 'Speak ONLY the exact text in the user message clearly and warmly like a real human voice, word-for-word with no extra words.';

  try {
    await new Promise<void>(async (resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, 4500);

      try {
        const connected = await ttsClient.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
            systemInstruction,
          },
          callbacks: {
            onmessage: (msg) => {
              const parts = msg.serverContent?.modelTurn?.parts ?? [];
              for (const part of parts) {
                if (part.inlineData?.data) {
                  pcmParts.push(Buffer.from(part.inlineData.data, 'base64'));
                }
              }
              if (msg.serverContent?.turnComplete) {
                finish();
              }
            },
            onerror: () => finish(),
            onclose: () => finish(),
          },
        });
        sessionRef.current = connected as unknown as {
          close?: () => void;
          sendClientContent: (arg: unknown) => void;
        };

        sessionRef.current.sendClientContent({
          turns: [
            {
              role: 'user',
              parts: [{ text: `Read this exact line aloud verbatim: "${text}"` }],
            },
          ],
          turnComplete: true,
        });
      } catch {
        finish();
      }
    });
  } finally {
    try {
      sessionRef.current?.close?.();
    } catch {
      // Ignore WebSocket close error
    }
  }

  if (pcmParts.length === 0) return null;
  const pcm = Buffer.concat(pcmParts);
  // Require at least 0.2s of PCM audio
  if (pcm.length < 9600) return null;
  const wav = createWavFromPcm24k(pcm);
  return {
    base64: wav.toString('base64'),
    buffer: wav,
    mimeType: 'audio/wav',
  };
}

async function synthesizeSpeechAudio(
  text: string,
  lang: 'bn' | 'en',
  callStyle: 'phone' | 'clean' = 'phone',
  assistantId: 'airin' | 'toha' | 'ibrat' = 'airin'
): Promise<{ base64: string; buffer: Buffer; mimeType: string; engine?: string } | null> {
  const normalizedText = text
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .trim()
    .slice(0, 600);
  if (!normalizedText) return null;

  const cacheKey = `${lang}:${callStyle}:${assistantId}:${normalizedText}`;
  const cached = ttsAudioCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      base64: cached.base64,
      buffer: cached.buffer,
      mimeType: cached.mimeType,
      engine: 'cache',
    };
  }

  let generated: { base64: string; buffer: Buffer; mimeType: string; engine?: string } | null = null;
  const ttsClient = createTtsClient();

  const isMalePersona = assistantId === 'ibrat';
  const ttsVoiceName = isMalePersona ? 'Fenrir' : 'Kore';
  const liveVoiceName = isMalePersona ? 'Achird' : 'Aoede';

  if (ttsClient) {
    const speechStyle =
      callStyle === 'phone'
        ? lang === 'bn'
          ? 'Speaking live on a mobile phone call in warm, natural, conversational Bangladeshi Bengali — relaxed phone-call cadence, clear pronunciation, friendly human customer care executive'
          : 'Speaking live on a mobile phone call in warm, natural, conversational English — friendly customer care executive cadence'
        : lang === 'bn'
          ? 'Warm, polite, natural Bangladeshi executive assistant speaking fluent Bengali clearly'
          : 'Warm, polite, articulate executive assistant speaking clear English';

    // Tier 1 & 2: Low-latency Gemini 3.8 TTS models (fast unary WAV with v1beta speechMetadata)
    const fastTtsCandidates: Array<{ model: string; voiceName: string; supportsMetadata: boolean }> = [
      {
        model: 'gemini-3.8-flash-lite-tts',
        voiceName: ttsVoiceName,
        supportsMetadata: true,
      },
      {
        model: 'gemini-3.8-flash-tts',
        voiceName: ttsVoiceName,
        supportsMetadata: true,
      },
    ];

    for (const candidate of fastTtsCandidates) {
      const blockedUntil = ttsModelCooldownUntil.get(candidate.model) || 0;
      if (blockedUntil > Date.now()) continue;

      try {
        const part: Record<string, unknown> = candidate.supportsMetadata
          ? { text: normalizedText, speechMetadata: { style: speechStyle } }
          : { text: normalizedText };

        const ttsResponse = await Promise.race([
          ttsClient.models.generateContent({
            model: candidate.model,
            contents: [{ role: 'user', parts: [part] }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: candidate.voiceName },
                },
              },
            },
          }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 4200)),
        ]);

        if (!ttsResponse) continue;

        const base64Audio =
          ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          generated = {
            base64: base64Audio,
            buffer: Buffer.from(base64Audio, 'base64'),
            mimeType: 'audio/wav',
            engine: candidate.model,
          };
          break;
        }
      } catch (err) {
        const formatted = formatGeminiError(err);
        if (formatted.status === 429) {
          ttsModelCooldownUntil.set(
            candidate.model,
            Date.now() + TTS_QUOTA_COOLDOWN_MS
          );
        }
      }
    }

    // Tier 3: Gemini 4 Live Audio fallback (4.5s budget)
    if (!generated) {
      const liveCooldown = ttsModelCooldownUntil.get('gemini-4-live') || 0;
      if (liveCooldown <= Date.now()) {
        const liveWav = await synthesizeGeminiLiveHumanWav(
          ttsClient,
          normalizedText,
          lang,
          liveVoiceName,
          callStyle
        );
        if (liveWav) {
          generated = { ...liveWav, engine: 'gemini-4-live' };
        }
      }
    }
  }

  if (!generated) {
    const mp3 = await synthesizeGoogleTranslateTtsMp3(normalizedText, lang);
    if (mp3) {
      generated = { ...mp3, engine: 'fallback-mp3' };
    }
  }

  if (!generated) return null;

  if (ttsAudioCache.size >= 80) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey) ttsAudioCache.delete(oldestKey);
  }
  ttsAudioCache.set(cacheKey, {
    base64: generated.base64,
    buffer: generated.buffer,
    mimeType: generated.mimeType,
    expiresAt: Date.now() + TTS_CACHE_TTL_MS,
  });

  return generated;
}

function getAppDedicatedPhoneNumber(): string {
  return (process.env.TWILIO_FROM_NUMBER || '').trim() || '+8809611525249';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: false }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const twilioConfigured = Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_FROM_NUMBER
    );
    res.json({
      ok: true,
      geminiConfigured: Boolean(createGeminiClient()),
      twilioConfigured,
      appPhoneNumber: getAppDedicatedPhoneNumber(),
    });
  });

  const resolveCvPdfPath = (): string | undefined => {
    const candidates = [
      path.resolve(
        process.cwd(),
        'public/assets/aistudio/Curriculum_Vitae_-_Md._Ibrahim__6__eb9c964b.pdf'
      ),
      path.resolve(
        process.cwd(),
        'dist/assets/aistudio/Curriculum_Vitae_-_Md._Ibrahim__6__eb9c964b.pdf'
      ),
    ];
    return candidates.find((p) => fs.existsSync(p));
  };

  app.get('/api/cv/download', (_req: Request, res: Response) => {
    const pdfPath = resolveCvPdfPath();
    if (!pdfPath) {
      res.status(404).json({ error: 'CV PDF file not found.' });
      return;
    }

    try {
      const pdfBuffer = fs.readFileSync(pdfPath);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Curriculum_Vitae_Md_Ibrahim.pdf"'
      );
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.send(pdfBuffer);
    } catch {
      res.status(500).json({ error: 'Failed to read CV PDF file.' });
    }
  });

  app.get('/api/cv/inline', (_req: Request, res: Response) => {
    const pdfPath = resolveCvPdfPath();
    if (!pdfPath) {
      res.status(404).json({ error: 'CV PDF file not found.' });
      return;
    }

    try {
      const pdfBuffer = fs.readFileSync(pdfPath);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'inline; filename="Curriculum_Vitae_Md_Ibrahim.pdf"'
      );
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.send(pdfBuffer);
    } catch {
      res.status(500).json({ error: 'Failed to read CV PDF file.' });
    }
  });

  app.get('/api/portfolio', (_req: Request, res: Response) => {
    try {
      if (fs.existsSync(OVERRIDES_FILE)) {
        const raw = fs.readFileSync(OVERRIDES_FILE, 'utf-8');
        res.json({ overrides: JSON.parse(raw) });
        return;
      }
      res.json({ overrides: null });
    } catch {
      res.json({ overrides: null });
    }
  });

  app.post('/api/portfolio', (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode !== 'ibrahim2007') {
      res.status(403).json({ error: 'Invalid owner passcode.' });
      return;
    }

    const data = req.body?.data;
    if (!data || typeof data !== 'object') {
      res.status(400).json({ error: 'Invalid portfolio payload.' });
      return;
    }

    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(OVERRIDES_FILE, JSON.stringify(data, null, 2), 'utf-8');
      res.json({ saved: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save portfolio data.' });
    }
  });

  app.delete('/api/portfolio', (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode !== 'ibrahim2007') {
      res.status(403).json({ error: 'Invalid owner passcode.' });
      return;
    }
    try {
      if (fs.existsSync(OVERRIDES_FILE)) {
        fs.unlinkSync(OVERRIDES_FILE);
      }
      res.json({ reset: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to reset portfolio data.' });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const lang = req.body?.lang === 'bn' ? 'bn' : 'en';
    const wantStream = req.body?.stream === true;
    const voiceMode = req.body?.voiceMode === true;
    const rawAssistant =
      typeof req.body?.assistantName === 'string' ? req.body.assistantName.trim().slice(0, 80) : '';
    const assistantName =
      rawAssistant || 'Mrs. Mitu Akter Airin (মিসেস মিতু আক্তার আইরিন)';
    const history = sanitizeHistory(req.body?.history);

    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        configured: false,
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const voiceDirective = voiceMode
      ? '\n[VOICE CALL MODE: You are answering a live mobile phone call like a real, warm Bangladeshi human colleague—NOT a chatbot or brochure. Use casual natural spoken openers ("জি, অবশ্যই...", "হ্যাঁ, শোনেন...", "আচ্ছা ঠিক আছে..."), keep your reply to 1-2 short natural spoken sentences (under 40 words total), never use markdown/bullets/URLs, never say "click the button below", and speak phone numbers in smooth natural groups.]'
      : '';

    const contents = [
      ...history.map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.text }],
      })),
      {
        role: 'user' as const,
        parts: [
          {
            text: `[UI language: ${lang === 'bn' ? 'Bangla' : 'English'}]\n[Active Assistant: ${assistantName}]${voiceDirective}\n${message}`,
          },
        ],
      },
    ];

    if (wantStream) {
      try {
        const stream = await withRetry(() =>
          ai.models.generateContentStream({
            model: 'gemini-4-hydrogen',
            contents,
            config: {
              systemInstruction: SYSTEM_INSTRUCTION,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );

        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        let fullReply = '';
        for await (const chunk of stream) {
          const delta = chunk.text ?? '';
          if (delta) {
            fullReply += delta;
            res.write(`data: ${JSON.stringify({ delta })}\n\n`);
          }
        }

        const trimmed = fullReply.trim();
        if (!trimmed) {
          res.write(
            `data: ${JSON.stringify({ error: 'Empty response from Gemini.' })}\n\n`
          );
        } else {
          res.write(
            `data: ${JSON.stringify({ done: true, reply: trimmed })}\n\n`
          );
        }
        res.end();
      } catch (err) {
        const formatted = formatGeminiError(err);
        if (!res.headersSent) {
          if (formatted.status === 429 || formatted.status === 503) {
            res.json({
              configured: true,
              fallback: true,
              reason: formatted.message,
            });
          } else {
            res.status(formatted.status).json({
              configured: true,
              error: formatted.message,
            });
          }
        } else {
          res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
          res.end();
        }
      }
      return;
    }

    try {
      const chatModel = voiceMode ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
      const chatThinking = voiceMode ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
      const voiceSystemInstruction = `You are Mohammad Ibrahim's human assistant (${assistantName}) talking live on a 24/7 phone call.
Speak warmly and naturally like a Bangladeshi colleague on the phone—concise, polite, 1-2 short spoken sentences (under 35 words). Never use markdown, URLs, bullets, or phrases like "click the button below".
Language rule: If user speaks Bengali or Banglish, reply in natural everyday Bengali Unicode. If English, reply in warm concise English.
Facts about Md. Ibrahim (মোঃ ইব্রাহিম): Born 24 Apr 2007; CST Diploma student at National Polytechnic College, Chattogram (Halishahar B-Block); IT/ICT & online specialist since 2016; Founder of RNI Graphics (since 2020) & ex-Techjafra Agency; Services: E-Commerce Page Admin/Orders (24/7), Graphic Design (24h), Video Editing/Reels (24-48h), AI Websites (2-4 days), Office Accounts; Official CV can be viewed or downloaded on this page; 24/7 Hotlines: 09611 525 249, 09697 136 311; WhatsApp: 01752 736 311.`;
      const response = await withRetry(
        () =>
          ai.models.generateContent({
            model: chatModel,
            contents,
            config: {
              systemInstruction: voiceMode ? voiceSystemInstruction : SYSTEM_INSTRUCTION,
              thinkingConfig: { thinkingLevel: chatThinking },
            },
          }),
        voiceMode ? 0 : 2
      );

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ configured: true, error: 'Empty response from Gemini.' });
        return;
      }

      res.json({ configured: true, reply });
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (formatted.status === 429 || formatted.status === 503) {
        res.json({
          configured: true,
          fallback: true,
          reason: formatted.message,
        });
        return;
      }
      res.status(formatted.status).json({
        configured: true,
        error: formatted.message,
      });
    }
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const lang = req.body?.lang === 'bn' ? 'bn' : 'en';
    const callStyle = req.body?.callStyle === 'clean' ? 'clean' : 'phone';
    const rawPersona = req.body?.assistantId;
    const assistantId: 'airin' | 'toha' | 'ibrat' =
      rawPersona === 'toha' || rawPersona === 'ibrat' ? rawPersona : 'airin';
    const text = rawText.slice(0, 600);

    if (!text) {
      res.status(400).json({ error: 'Speech text is required.' });
      return;
    }

    try {
      const generated = await synthesizeSpeechAudio(text, lang, callStyle, assistantId);
      if (!generated) {
        res.json({ fallback: true, reason: 'Speech synthesis temporarily busy.' });
        return;
      }

      res.json({
        audioBase64: generated.base64,
        mimeType: generated.mimeType,
        engine: generated.engine || 'gemini-4-live',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.json({ fallback: true, reason: formatted.message });
    }
  });

  app.post('/api/transcribe', async (req: Request, res: Response) => {
    const rawBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const lang = req.body?.lang === 'bn' ? 'bn' : 'en';

    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
    if (!cleanBase64 || cleanBase64.length > 4_000_000) {
      res.status(400).json({ error: 'Valid audio payload is required.' });
      return;
    }

    const mimeType = /^audio\/(webm|mp4|ogg|wav|mpeg|mp3)/i.test(rawMime)
      ? rawMime.split(';')[0].toLowerCase()
      : 'audio/webm';

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({ configured: false, error: 'Transcription unavailable.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text:
                lang === 'bn'
                  ? 'Transcribe the spoken audio faithfully. If spoken in Bengali, write exact Bengali Unicode script (বাংলা). If spoken in English, write English. Return only the transcript.'
                  : 'Transcribe the spoken audio faithfully in its original language (English or Bengali script). Return only the transcript.',
            },
          ],
        },
      });
      const transcript = response.text?.trim() || '';
      res.json({ transcript });
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (formatted.status === 429 || formatted.status === 503) {
        res.json({ fallback: true, reason: formatted.message });
        return;
      }
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const renderTwimlSpeechNode = async (
    text: string,
    lang: 'bn' | 'en',
    publicBaseUrl: string | null
  ): Promise<string> => {
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
    if (publicBaseUrl) {
      try {
        const audio = await Promise.race([
          synthesizeSpeechAudio(cleanText, lang),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 5500)),
        ]);
        if (audio) {
          const audioId = storeTwilioAudio(audio.buffer, audio.mimeType);
          return `<Play>${escapeXml(`${publicBaseUrl}/api/twilio/audio/${audioId}`)}</Play>`;
        }
      } catch {
        // Fall through to <Say>
      }
    }
    if (lang === 'bn') {
      return `<Say voice="Google.bn-IN-Standard-A" language="bn-IN">${escapeXml(cleanText)}</Say>`;
    }
    return `<Say voice="alice" language="en-US">${escapeXml(cleanText)}</Say>`;
  };

  app.get('/api/twilio/audio/:audioId', (req: Request, res: Response) => {
    const rawId = req.params.audioId;
    const audioId = typeof rawId === 'string' ? rawId : '';
    if (!/^[a-f0-9]{16,32}$/i.test(audioId)) {
      res.status(404).end();
      return;
    }
    const entry = twilioAudioCache.get(audioId);
    if (!entry || entry.expiresAt <= Date.now()) {
      twilioAudioCache.delete(audioId);
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', entry.mimeType || 'audio/wav');
    res.setHeader('Content-Length', String(entry.buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.send(entry.buffer);
  });

  app.post('/api/twilio/voice', async (req: Request, res: Response) => {
    const lang: 'bn' | 'en' = req.query?.lang === 'en' ? 'en' : 'bn';
    const callerName =
      typeof req.query?.name === 'string' ? req.query.name.trim().slice(0, 60) : '';
    const topic =
      typeof req.query?.topic === 'string' ? req.query.topic.trim().slice(0, 100) : '';
    const fromParam =
      typeof req.query?.from === 'string' && req.query.from.trim()
        ? req.query.from.trim().slice(0, 24)
        : getAppDedicatedPhoneNumber();
    const publicBaseUrl = resolvePublicBaseUrl(req);

    const greeting =
      lang === 'bn'
        ? `আসসালামু আলাইকুম${callerName ? ` ${callerName}` : ''}! অ্যাপস-এর চব্বিশ ঘণ্টার নাম্বার ${fromParam} থেকে মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট মিসেস মিতু আক্তার আইরিন বলছি।${topic ? ` আপনার "${topic}" বিষয়ে কথা বলতে` : ''} সরাসরি বাংলা বা ইংরেজিতে বলুন—অথবা সার্ভিসের জন্য ১, সিভির জন্য ২, অর্ডার সাপোর্টের জন্য ৩ এবং হোয়াটসঅ্যাপ নাম্বারের জন্য ০ চাপুন।`
        : `Hello${callerName ? ` ${callerName}` : ''}! This is Mrs. Mitu Akter Airin calling from our app's 24/7 number ${fromParam} for Mohammad Ibrahim's Customer Care desk.${topic ? ` Calling regarding ${topic}.` : ''} Speak naturally in English or Bangla, or press 1 for services, 2 for CV info, 3 for e-commerce support, or 0 for direct contact.`;

    const promptFollowUp =
      lang === 'bn'
        ? 'আমরা আপনার উত্তর শুনতে পাইনি। প্রয়োজনে ০১৭৫২৭৩৬৩১১ হোয়াটসঅ্যাপে যোগাযোগ করুন। ধন্যবাদ।'
        : 'We did not hear a response. Please reach us anytime on WhatsApp at +8801752736311. Goodbye.';

    const speechNode = await renderTwimlSpeechNode(greeting, lang, publicBaseUrl);
    const gatherLang = lang === 'bn' ? 'bn-BD' : 'en-US';
    const actionUrl = `/api/twilio/gather?lang=${lang}&amp;turn=1${topic ? `&amp;topic=${encodeURIComponent(topic)}` : ''}`;

    const twiml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      `  <Gather input="speech dtmf" numDigits="1" language="${gatherLang}" speechTimeout="auto" action="${actionUrl}" method="POST">`,
      `    ${speechNode}`,
      '  </Gather>',
      `  <Say voice="${lang === 'bn' ? 'Google.bn-IN-Standard-A' : 'alice'}" language="${lang === 'bn' ? 'bn-IN' : 'en-US'}">${escapeXml(promptFollowUp)}</Say>`,
      '</Response>',
    ].join('\n');

    res.type('text/xml; charset=utf-8').send(twiml);
  });

  app.post('/api/twilio/gather', async (req: Request, res: Response) => {
    const queryLang: 'bn' | 'en' = req.query?.lang === 'en' ? 'en' : 'bn';
    const turn = Math.max(1, Number(req.query?.turn) || 1);
    const topic =
      typeof req.query?.topic === 'string' ? req.query.topic.trim().slice(0, 100) : '';
    const digits =
      typeof req.body?.Digits === 'string' ? req.body.Digits.trim().slice(0, 4) : '';
    const dtmfQuery =
      digits === '1'
        ? queryLang === 'bn'
          ? 'ওয়েবসাইট, গ্রাফিক ডিজাইন ও ভিডিও এডিটিং সার্ভিস ও রেট বলুন'
          : 'Tell me about website, graphic design, video editing services and pricing'
        : digits === '2'
          ? queryLang === 'bn'
            ? 'মোহাম্মদ ইব্রাহিমের সিভি ও ২০১৬ থেকে আইটি অভিজ্ঞতা সম্পর্কে বলুন'
            : 'Tell me about Mohammad Ibrahim CV and IT experience since 2016'
          : digits === '3'
            ? queryLang === 'bn'
              ? 'ই-কমার্স অর্ডার ও সোশ্যাল পেজ মডারেশন সাপোর্ট সম্পর্কে বলুন'
              : 'Tell me about e-commerce order handling and social page support'
            : digits === '4' || digits === '0'
              ? queryLang === 'bn'
                ? 'হোয়াটসঅ্যাপ ও সরাসরি যোগাযোগের নাম্বার দিন'
                : 'Share direct WhatsApp and hotline contact numbers'
              : '';
    const rawSpeechResult =
      typeof req.body?.SpeechResult === 'string' ? req.body.SpeechResult.trim().slice(0, 500) : '';
    const speechResult = rawSpeechResult || dtmfQuery;
    const publicBaseUrl = resolvePublicBaseUrl(req);

    const assistantNames = [
      { bn: 'মিসেস মিতু আক্তার আইরিন', en: 'Mrs. Mitu Akter Airin' },
      { bn: 'মিসেস তোহা', en: 'Mrs. Toha' },
      { bn: 'ইবরাত', en: 'Ibrat' },
    ];
    const persona =
      turn === 3
        ? assistantNames[1]
        : turn === 5
          ? assistantNames[2]
          : assistantNames[0];

    if (!speechResult) {
      const reprompt =
        queryLang === 'bn'
          ? 'দুঃখিত, স্পষ্ট শুনতে পাইনি। অনুগ্রহ করে আবার বলুন।'
          : 'Sorry, I did not catch that clearly. Please go ahead and speak again.';
      const repromptNode = await renderTwimlSpeechNode(reprompt, queryLang, publicBaseUrl);
      const nextAction = `/api/twilio/gather?lang=${queryLang}&amp;turn=${turn + 1}`;
      if (turn >= 4) {
        const goodbye =
          queryLang === 'bn'
            ? 'কল করার জন্য ধন্যবাদ। প্রয়োজনে হোয়াটসঅ্যাপ ০১৭৫২৭৩৬৩১১-এ নক করতে পারেন। আসসালামু আলাইকুম।'
            : 'Thank you for speaking with us. Feel free to reach us on WhatsApp at +8801752736311 anytime. Goodbye.';
        const byeNode = await renderTwimlSpeechNode(goodbye, queryLang, publicBaseUrl);
        res
          .type('text/xml; charset=utf-8')
          .send(`<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  ${byeNode}\n  <Hangup/>\n</Response>`);
        return;
      }
      res.type('text/xml; charset=utf-8').send(
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<Response>',
          `  <Gather input="speech" language="${queryLang === 'bn' ? 'bn-BD' : 'en-US'}" speechTimeout="auto" action="${nextAction}" method="POST">`,
          `    ${repromptNode}`,
          '  </Gather>',
          '</Response>',
        ].join('\n')
      );
      return;
    }

    const replyLang = detectSpeechLanguage(speechResult, queryLang);
    let replyText = buildTwilioFallbackVoiceReply(speechResult, replyLang, persona[replyLang]);

    const ai = createGeminiClient();
    if (ai) {
      try {
        const geminiResp = await Promise.race([
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `[UI language: ${replyLang === 'bn' ? 'Bangla' : 'English'}]\n[Active Assistant: ${persona.bn} (${persona.en})]\n[VOICE CALL MODE: Speak naturally like a live phone assistant in 1-2 clear, concise sentences with NO markdown asterisks, bullet lists, or raw URLs.]\n${speechResult}`,
                  },
                ],
              },
            ],
            config: {
              systemInstruction: SYSTEM_INSTRUCTION,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              maxOutputTokens: 220,
            },
          }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
        ]);
        const aiText = geminiResp?.text?.replace(/\*\*/g, '').replace(/\*/g, '').trim();
        if (aiText) {
          replyText = aiText;
        }
      } catch {
        // Keep clean rule-based reply so caller is never disconnected
      }
    }

    const replyNode = await renderTwimlSpeechNode(replyText, replyLang, publicBaseUrl);
    const nextAction = `/api/twilio/gather?lang=${replyLang}&amp;turn=${turn + 1}${topic ? `&amp;topic=${encodeURIComponent(topic)}` : ''}`;
    const gatherLang = replyLang === 'bn' ? 'bn-BD' : 'en-US';

    const twiml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      `  <Gather input="speech dtmf" numDigits="1" language="${gatherLang}" speechTimeout="auto" action="${nextAction}" method="POST">`,
      `    ${replyNode}`,
      '  </Gather>',
      '</Response>',
    ].join('\n');

    res.type('text/xml; charset=utf-8').send(twiml);
  });

  app.get('/api/callback-requests', (req: Request, res: Response) => {
    const passcode =
      typeof req.query?.passcode === 'string' ? req.query.passcode.trim() : '';
    if (passcode !== 'ibrahim2007') {
      res.status(403).json({ error: 'Invalid owner passcode.' });
      return;
    }

    try {
      const callbackFile = path.join(DATA_DIR, 'callback-requests.json');
      if (!fs.existsSync(callbackFile)) {
        res.json({ requests: [] });
        return;
      }
      const parsed = JSON.parse(fs.readFileSync(callbackFile, 'utf-8'));
      res.json({ requests: Array.isArray(parsed) ? parsed.slice(0, 30) : [] });
    } catch {
      res.json({ requests: [] });
    }
  });

  app.post('/api/callback-request', async (req: Request, res: Response) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 120) : '';
    const lang: 'bn' | 'en' = req.body?.lang === 'bn' ? 'bn' : 'en';

    const { valid, normalized, e164 } = normalizeCallbackPhone(rawPhone);
    if (!valid) {
      res.status(400).json({
        error:
          lang === 'bn'
            ? 'সঠিক মোবাইল নাম্বার প্রদান করুন।'
            : 'Please provide a valid phone number.',
      });
      return;
    }

    const requestId = `cb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const queuedAt = new Date().toISOString();

    const saveCallbackRecord = (record: Record<string, unknown>) => {
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        const callbackFile = path.join(DATA_DIR, 'callback-requests.json');
        let existing: Array<Record<string, unknown>> = [];
        if (fs.existsSync(callbackFile)) {
          const parsed = JSON.parse(fs.readFileSync(callbackFile, 'utf-8'));
          if (Array.isArray(parsed)) existing = parsed;
        }
        const filtered = existing.filter((item) => item?.id !== record.id);
        fs.writeFileSync(
          callbackFile,
          JSON.stringify([record, ...filtered].slice(0, 50), null, 2),
          'utf-8'
        );
      } catch {
        // Non-fatal file logging fallback
      }
    };

    const twilioSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioFrom = process.env.TWILIO_FROM_NUMBER;
    const fromNumber = getAppDedicatedPhoneNumber();
    const hasTwilioConfig = Boolean(twilioSid && twilioToken && twilioFrom);
    let carrierError: string | undefined;

    if (hasTwilioConfig && twilioSid && twilioToken && twilioFrom && e164.startsWith('+')) {
      try {
        const publicBaseUrl = resolvePublicBaseUrl(req);
        const isPublicRemoteUrl = Boolean(
          publicBaseUrl &&
            /^https?:\/\/(?!localhost\b|127\.0\.0\.1\b)/i.test(publicBaseUrl)
        );

        const params = new URLSearchParams({
          To: e164,
          From: twilioFrom,
        });

        if (isPublicRemoteUrl && publicBaseUrl) {
          const voiceUrl = `${publicBaseUrl}/api/twilio/voice?lang=${lang}&name=${encodeURIComponent(name)}&topic=${encodeURIComponent(topic)}&from=${encodeURIComponent(fromNumber)}`;
          params.set('Url', voiceUrl);
          params.set('Method', 'POST');
        } else {
          const greeting =
            lang === 'bn'
              ? `আসসালামু আলাইকুম${name ? ` ${name}` : ''}। অ্যাপস-এর ২৪/৭ নাম্বার ${fromNumber} থেকে মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট মিসেস মিতু আক্তার আইরিন বলছি।${topic ? ` আপনার "${topic}" বিষয়ে কল ব্যাক করা হয়েছে।` : ' ২৪/৭ সাপোর্ট ডেস্ক থেকে আপনার নাম্বারে কল করা হয়েছে।'}`
              : `Hello${name ? ` ${name}` : ''}! This is Mrs. Mitu Akter Airin calling from our app's 24/7 number ${fromNumber} for Mohammad Ibrahim's AI Customer Care desk${topic ? ` regarding ${topic}` : ''}.`;
          const sayAttr =
            lang === 'bn'
              ? 'voice="Google.bn-IN-Standard-A" language="bn-IN"'
              : 'voice="alice" language="en-US"';
          params.set('Twiml', `<Response><Say ${sayAttr}>${escapeXml(greeting)}</Say></Response>`);
        }

        const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
        const twRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Calls.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
          }
        );
        if (twRes.ok) {
          let callSid: string | undefined;
          try {
            const twJson = (await twRes.json()) as { sid?: string };
            callSid = twJson?.sid;
          } catch {
            // Optional SID parse
          }
          saveCallbackRecord({
            id: requestId,
            fromNumber,
            phone: normalized,
            e164Phone: e164,
            name,
            topic,
            lang,
            mode: 'carrier-and-web-voice',
            pstnPlaced: true,
            callSid: callSid || '',
            queuedAt,
          });
          res.json({
            ok: true,
            id: requestId,
            mode: 'carrier-and-web-voice',
            pstnPlaced: true,
            fromNumber,
            phone: normalized,
            e164Phone: e164,
            callSid,
            queuedAt,
          });
          return;
        }
        carrierError = `Carrier gateway returned status ${twRes.status}`;
      } catch {
        carrierError = 'Carrier request could not be completed';
      }
    }

    saveCallbackRecord({
      id: requestId,
      fromNumber,
      phone: normalized,
      e164Phone: e164,
      name,
      topic,
      lang,
      mode: 'instant-ai-voice',
      pstnPlaced: false,
      carrierError: carrierError || '',
      queuedAt,
    });

    res.json({
      ok: true,
      id: requestId,
      mode: 'instant-ai-voice',
      pstnPlaced: false,
      pstnMissingConfig: !hasTwilioConfig,
      carrierError,
      fromNumber,
      phone: normalized,
      e164Phone: e164,
      queuedAt,
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio server running at http://localhost:${PORT}`);
    // Pre-warm natural Bengali & English phone call greetings cleanly in background
    setTimeout(() => {
      void synthesizeSpeechAudio(
        'হ্যালো? আসসালামু আলাইকুম! জি, আমি মিসেস মিতু আক্তার আইরিন বলছি, মোহাম্মদ ইব্রাহিমের অ্যাসিস্ট্যান্ট। চব্বিশ ঘণ্টা যেকোনো প্রয়োজনেই কল করতে পারেন, হ্যাঁ বলুন, আজ আপনাকে কীভাবে সাহায্য করতে পারি?',
        'bn',
        'phone',
        'airin'
      );
    }, 800);
  });
}

startServer();
