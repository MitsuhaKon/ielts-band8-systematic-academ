'use strict';

/**
 * IELTS 8.0 Systematic Local Learning Platform — Core HTTP & REST API Server
 * Pure Node.js v20 built-in modules (http, fs, path, url). Zero npm dependencies.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const httpPolicy = require('./http_policy');
const checkpoints = require('./checkpoints');
const { updateBenchmarks } = require('./benchmarks');
const sessions = require('./browser_session');
const { normalizeLearning, recordPractice } = require('./learning');
const { httpError } = httpPolicy;
const scrypt = require('node:util').promisify(crypto.scrypt);
const fsrs = require('./fsrs');
const { analyzeWriting } = require('./writing_analyzer');

const PORT = Number(process.env.PORT) || 3080;
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const USERS_DIR = path.join(DATA_DIR, 'users');
const GUESTS_DIR = path.join(USERS_DIR, 'guests');
const ACCOUNTS_REGISTRY_PATH = path.join(USERS_DIR, '_accounts.json');

const DEFAULT_SCORE_BLUEPRINT = {
  overall: 8.0,
  listening: 8.5,
  reading: 8.5,
  writing: 7.5,
  speaking: 7.5,
  rationale: '雅思总分7.75即进位为8.0！中国考生最稳健的8分路径是：听力与阅读输入项冲8.5-9.0，写作与口语输出项稳7.0冲7.5。'
};

const CANONICAL_BOOK_META = {
  stage0_highschool: { title: '高中核心唤醒词库', stage: 0, targetBand: '4.0 → 5.0', category: 'foundation' },
  stage1_cet4: { title: '四级桥梁核心词库', stage: 1, targetBand: '5.0 → 5.5', category: 'bridge' },
  stage1_cet6_highfreq: { title: '六级高频进阶词库', stage: 1, targetBand: '5.5 → 6.0', category: 'bridge' },
  stage1_phrases: { title: '四六级及核心短语词组库', stage: 1, targetBand: '5.0 → 6.5', category: 'phrases' },
  stage2_ielts_bible: { title: '雅思词汇真经核心库', stage: 2, targetBand: '6.0 → 7.0', category: 'core_ielts' },
  stage2_listening_807: { title: '王陆807雅思听力核心词', stage: 2, targetBand: '6.0 → 7.5', category: 'listening' },
  stage2_listening_scenes: { title: '雅思听力十大高频场景词', stage: 2, targetBand: '6.0 → 7.5', category: 'listening' },
  stage2_oral_900: { title: '雅思口语高频900句与表达', stage: 2, targetBand: '6.0 → 7.5', category: 'speaking' },
  stage3_reading_538: { title: '刘洪波雅思阅读538考点词', stage: 3, targetBand: '6.5 → 8.0', category: 'reading' },
  stage3_wanglu_corpus: { title: '雅思王听力语料库核心拼写词库', stage: 3, targetBand: '7.0 → 8.5', category: 'listening' },
  stage3_awl_academic: { title: 'AWL 学术英语 570 核心词族', stage: 3, targetBand: '7.0 → 8.0', category: 'academic' },
  stage4_ielts_real_high: { title: '雅思真题高频核心词', stage: 4, targetBand: '7.5 → 8.5', category: 'advanced' },
  stage4_ielts_7000_adv: { title: '冲击8.0分 雅思7000全覆盖高阶词库', stage: 4, targetBand: '7.5 → 8.5+', category: 'advanced' }
};

const LAB_FILE_MAP = {
  'practice-sets': {
    file: 'data/practice_sets.json',
    fallback: () => ({ sets: [] })
  },
  diagnostic: {
    file: 'data/labs/diagnostic_test.json',
    fallback: () => ({ title: '雅思起点摸底诊断测试', questions: [], bandMapping: [] })
  },
  'sentence-surgery': {
    file: 'data/labs/sentence_surgery.json',
    fallback: () => ({ sentences: [] })
  },
  reading: {
    file: 'data/labs/reading_mocks.json',
    fallback: () => ({ passages: [] })
  },
  listening: {
    file: 'data/labs/listening_mocks.json',
    fallback: () => ({ units: [] })
  },
  writing: {
    file: 'data/labs/writing_studio.json',
    fallback: () => ({ task1Prompts: [], task2Prompts: [], chinglishUpgrades: [] })
  },
  speaking: {
    file: 'data/labs/speaking_bank.json',
    fallback: () => ({ storyAnchors: [], topicSets: [], samples: [] })
  }
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8'
};

const IRREGULAR_LEMMAS = {
  went: 'go', gone: 'go', goes: 'go',
  took: 'take', taken: 'take',
  wrote: 'write', written: 'write',
  drove: 'drive', driven: 'drive',
  spoke: 'speak', spoken: 'speak',
  broke: 'break', broken: 'break',
  chose: 'choose', chosen: 'choose',
  rose: 'rise', risen: 'rise',
  fell: 'fall', fallen: 'fall',
  grew: 'grow', grown: 'grow',
  knew: 'know', known: 'know',
  showed: 'show', shown: 'show',
  thought: 'think',
  brought: 'bring',
  bought: 'buy',
  sought: 'seek',
  taught: 'teach',
  caught: 'catch',
  fought: 'fight',
  led: 'lead',
  held: 'hold',
  kept: 'keep',
  left: 'leave',
  lost: 'lose',
  meant: 'mean',
  met: 'meet',
  paid: 'pay',
  said: 'say',
  sent: 'send',
  spent: 'spend',
  stood: 'stand',
  understood: 'understand',
  told: 'tell',
  won: 'win',
  began: 'begin', begun: 'begin',
  ran: 'run',
  came: 'come',
  became: 'become',
  gave: 'give', given: 'give',
  saw: 'see', seen: 'see',
  made: 'make',
  built: 'build',
  dealt: 'deal',
  felt: 'feel',
  found: 'find',
  heard: 'hear',
  laid: 'lay',
  lain: 'lie',
  children: 'child',
  men: 'man',
  women: 'woman',
  teeth: 'tooth',
  feet: 'foot',
  mice: 'mouse',
  phenomena: 'phenomenon',
  criteria: 'criterion',
  analyses: 'analysis',
  hypotheses: 'hypothesis',
  crises: 'crisis',
  theses: 'thesis',
  indices: 'index',
  appendices: 'appendix',
  stimuli: 'stimulus',
  curricula: 'curriculum',
  media: 'medium',
  strata: 'stratum',
  bacteria: 'bacterium'
};

// ============================================================================
// 1. Dynamic File-Mtime JSON Cache & Graceful Missing-File Loader
// ============================================================================

const jsonCache = new Map();

function resolveProjectPath(relOrAbsPath) {
  return path.isAbsolute(relOrAbsPath) ? relOrAbsPath : path.join(ROOT_DIR, relOrAbsPath);
}

function getFallback(fallbackFactory) {
  return typeof fallbackFactory === 'function' ? fallbackFactory() : fallbackFactory;
}

/**
 * Reads & caches JSON by { mtimeMs, size, data }.
 * Never permanently caches missing/corrupt state so newly written files appear immediately.
 */
function loadJsonDynamic(relOrAbsPath, fallbackFactory = null) {
  const filePath = resolveProjectPath(relOrAbsPath);
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (_) {
    return getFallback(fallbackFactory);
  }

  if (!stat.isFile() || stat.size === 0) {
    const prev = jsonCache.get(filePath);
    return prev ? prev.data : getFallback(fallbackFactory);
  }

  const cached = jsonCache.get(filePath);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    return cached.data;
  }

  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const clean = raw.charCodeAt(0) === 0xFEFF ? raw.slice(1) : raw;
    if (!clean.trim()) {
      return cached ? cached.data : getFallback(fallbackFactory);
    }
    const parsed = JSON.parse(clean);
    jsonCache.set(filePath, {
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      data: parsed
    });
    return parsed;
  } catch (_) {
    // Concurrent writer may be mid-flush; preserve last valid cache if available without locking broken mtime
    return cached ? cached.data : getFallback(fallbackFactory);
  }
}

function statSignature(relOrAbsPath) {
  const filePath = resolveProjectPath(relOrAbsPath);
  try {
    const st = fs.statSync(filePath);
    return `${st.mtimeMs}:${st.size}`;
  } catch (_) {
    return 'missing';
  }
}

// ============================================================================
// 2. Vocabulary Catalog, Synonym Index & Fast In-Memory WordIndex
// ============================================================================

function getCatalogBooks() {
  const catalogData = loadJsonDynamic('data/vocab_catalog.json', null);
  if (catalogData && Array.isArray(catalogData.books) && catalogData.books.length > 0) {
    return catalogData.books.map(b => ({
      ...b,
      file: b.file || `data/vocab/${b.id}.json`
    }));
  }

  // Graceful fallback if vocab_catalog.json isn't written yet: discover any existing data/vocab/*.json
  const vocabDir = path.join(DATA_DIR, 'vocab');
  let files = [];
  try {
    files = fs.readdirSync(vocabDir).filter(f => f.endsWith('.json')).sort();
  } catch (_) {
    return [];
  }

  return files.map(fileName => {
    const id = path.basename(fileName, '.json');
    const meta = CANONICAL_BOOK_META[id] || {
      title: id,
      stage: 0,
      targetBand: '4.0 → 8.0',
      category: 'general'
    };
    return {
      id,
      title: meta.title,
      stage: meta.stage,
      targetBand: meta.targetBand,
      category: meta.category,
      sourceRepo: 'GitHub Open-Source Vocabulary',
      description: meta.title,
      wordCount: 0,
      file: `data/vocab/${fileName}`
    };
  });
}

function loadBookEntries(book) {
  const fileRel = (book && book.file) ? book.file : `data/vocab/${book.id}.json`;
  const raw = loadJsonDynamic(fileRel, () => []);
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.words)) return raw.words;
  if (raw && Array.isArray(raw.items)) return raw.items;
  return [];
}

function loadSynonymsGroups() {
  const raw = loadJsonDynamic('data/synonyms_master.json', () => ({ groups: [] }));
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.groups)) return raw.groups;
  return [];
}

const vocabIndexCache = {
  signature: '',
  wordIndex: new Map(),
  synonymIndex: new Map(),
  allUniqueItems: [],
  totalEntriesAcrossBooks: 0,
  totalBooksLoaded: 0
};

function computeVocabSignature() {
  const parts = [
    `cat=${statSignature('data/vocab_catalog.json')}`,
    `syn=${statSignature('data/synonyms_master.json')}`
  ];
  const vocabDir = path.join(DATA_DIR, 'vocab');
  try {
    const files = fs.readdirSync(vocabDir).filter(f => f.endsWith('.json')).sort();
    for (const f of files) {
      parts.push(`${f}=${statSignature(path.join(vocabDir, f))}`);
    }
  } catch (_) {
    parts.push('vocabDir=missing');
  }
  return parts.join('|');
}

function normalizeTransArray(trans) {
  if (Array.isArray(trans)) {
    return trans.map(t => String(t || '').trim()).filter(Boolean);
  }
  if (typeof trans === 'string' && trans.trim()) {
    return [trans.trim()];
  }
  return [];
}

function ensureVocabIndex() {
  const currentSig = computeVocabSignature();
  if (currentSig === vocabIndexCache.signature) {
    return vocabIndexCache;
  }

  const synonymGroups = loadSynonymsGroups();
  const synonymIndex = new Map();

  for (const grp of synonymGroups) {
    if (!grp || typeof grp !== 'object') continue;
    const terms = [
      grp.basicWord,
      ...(Array.isArray(grp.band6) ? grp.band6 : []),
      ...(Array.isArray(grp.band75) ? grp.band75 : []),
      ...(Array.isArray(grp.band85) ? grp.band85 : [])
    ];
    for (const term of terms) {
      if (typeof term === 'string') {
        const cleanTerm = term.trim().toLowerCase();
        if (cleanTerm && !synonymIndex.has(cleanTerm)) {
          synonymIndex.set(cleanTerm, grp);
        }
      }
    }
  }

  const books = getCatalogBooks();
  const wordIndex = new Map();
  let totalEntriesAcrossBooks = 0;

  for (const book of books) {
    const entries = loadBookEntries(book);
    totalEntriesAcrossBooks += entries.length;

    for (const entry of entries) {
      if (!entry || typeof entry.word !== 'string') continue;
      const wordTrimmed = entry.word.trim();
      if (!wordTrimmed) continue;
      const key = wordTrimmed.toLowerCase();

      let agg = wordIndex.get(key);
      if (!agg) {
        agg = {
          id: entry.id || `${book.id}_${key}`,
          word: wordTrimmed,
          ukphone: '',
          usphone: '',
          pos: '',
          trans: [],
          phrases: [],
          sentences: [],
          tags: [],
          books: [],
          primaryBookId: book.id,
          synonymGroup: synonymIndex.get(key) || null
        };
        wordIndex.set(key, agg);
      }

      if (!agg.ukphone && entry.ukphone) agg.ukphone = String(entry.ukphone).trim();
      if (!agg.usphone && entry.usphone) agg.usphone = String(entry.usphone).trim();
      if (!agg.pos && entry.pos) agg.pos = String(entry.pos).trim();

      for (const tr of normalizeTransArray(entry.trans)) {
        if (!agg.trans.includes(tr) && agg.trans.length < 8) {
          agg.trans.push(tr);
        }
      }

      if (Array.isArray(entry.phrases)) {
        for (const ph of entry.phrases) {
          if (ph && ph.en && agg.phrases.length < 10) {
            const enStr = String(ph.en).trim();
            if (enStr && !agg.phrases.some(p => p.en.toLowerCase() === enStr.toLowerCase())) {
              agg.phrases.push({ en: enStr, zh: String(ph.zh || '').trim() });
            }
          }
        }
      }

      if (Array.isArray(entry.sentences)) {
        for (const sn of entry.sentences) {
          if (sn && sn.en && agg.sentences.length < 8) {
            const enStr = String(sn.en).trim();
            if (enStr && !agg.sentences.some(s => s.en.toLowerCase() === enStr.toLowerCase())) {
              agg.sentences.push({ en: enStr, zh: String(sn.zh || '').trim() });
            }
          }
        }
      }

      if (Array.isArray(entry.tags)) {
        for (const tg of entry.tags) {
          const tagStr = String(tg || '').trim();
          if (tagStr && !agg.tags.includes(tagStr) && agg.tags.length < 10) {
            agg.tags.push(tagStr);
          }
        }
      }

      if (!agg.books.some(b => b.bookId === book.id)) {
        agg.books.push({
          id: book.id,
          bookId: book.id,
          title: book.title || book.id,
          stage: book.stage ?? null
        });
      }
    }
  }

  vocabIndexCache.signature = currentSig;
  vocabIndexCache.wordIndex = wordIndex;
  vocabIndexCache.synonymIndex = synonymIndex;
  vocabIndexCache.allUniqueItems = Array.from(wordIndex.values());
  vocabIndexCache.totalEntriesAcrossBooks = totalEntriesAcrossBooks;
  vocabIndexCache.totalBooksLoaded = books.length;

  return vocabIndexCache;
}

/**
 * Generates morphological stem candidates in descending priority for fast English dictionary lookup.
 */
function generateStemCandidates(cleanLower) {
  const seen = new Set();
  const list = [];

  function push(cand) {
    if (cand && cand.length >= 2 && !seen.has(cand)) {
      seen.add(cand);
      list.push(cand);
    }
  }

  push(cleanLower);

  if (IRREGULAR_LEMMAS[cleanLower]) {
    push(IRREGULAR_LEMMAS[cleanLower]);
  }

  // -ies -> -y (discrepancies -> discrepancy)
  if (cleanLower.endsWith('ies') && cleanLower.length > 4) {
    push(cleanLower.slice(0, -3) + 'y');
  }
  // -ied -> -y (intensified -> intensify)
  if (cleanLower.endsWith('ied') && cleanLower.length > 4) {
    push(cleanLower.slice(0, -3) + 'y');
    push(cleanLower.slice(0, -1));
  }
  // -ves -> -f / -fe (leaves -> leaf, lives -> life)
  if (cleanLower.endsWith('ves') && cleanLower.length > 4) {
    push(cleanLower.slice(0, -3) + 'f');
    push(cleanLower.slice(0, -3) + 'fe');
  }
  // -es -> '' / 'e' (boxes -> box, exacerbates -> exacerbate)
  if (cleanLower.endsWith('es') && cleanLower.length > 3) {
    push(cleanLower.slice(0, -1));
    push(cleanLower.slice(0, -2));
  }
  // -s -> '' (paradigms -> paradigm)
  if (cleanLower.endsWith('s') && !cleanLower.endsWith('ss') && cleanLower.length > 3) {
    push(cleanLower.slice(0, -1));
  }
  // -ing -> '' / 'e' / undouble consonant / -ying -> -ie
  if (cleanLower.endsWith('ing') && cleanLower.length > 4) {
    if (cleanLower.endsWith('ying') && cleanLower.length > 4) {
      push(cleanLower.slice(0, -4) + 'ie');
    }
    const stem = cleanLower.slice(0, -3);
    push(stem);
    push(stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      push(stem.slice(0, -1));
    }
  }
  // -ed -> '' / 'e' / undouble consonant
  if (cleanLower.endsWith('ed') && cleanLower.length > 3) {
    const stem = cleanLower.slice(0, -2);
    push(stem + 'e');
    push(stem);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      push(stem.slice(0, -1));
    }
  }
  // -ily -> -y / -bly -> -ble / -ally -> -al / -ly -> '' / 'e'
  if (cleanLower.endsWith('ily') && cleanLower.length > 4) {
    push(cleanLower.slice(0, -3) + 'y');
  }
  if (cleanLower.endsWith('bly') && cleanLower.length > 4) {
    push(cleanLower.slice(0, -3) + 'ble');
  }
  if (cleanLower.endsWith('ally') && cleanLower.length > 5) {
    push(cleanLower.slice(0, -2));
    push(cleanLower.slice(0, -4));
  }
  if (cleanLower.endsWith('ly') && cleanLower.length > 3) {
    push(cleanLower.slice(0, -2));
    push(cleanLower.slice(0, -2) + 'e');
  }
  // -ier / -iest -> -y
  if (cleanLower.endsWith('ier') && cleanLower.length > 4) {
    push(cleanLower.slice(0, -3) + 'y');
  }
  if (cleanLower.endsWith('iest') && cleanLower.length > 5) {
    push(cleanLower.slice(0, -4) + 'y');
  }
  // -er / -est -> '' / 'e' / undouble consonant
  if (cleanLower.endsWith('er') && cleanLower.length > 3) {
    const stem = cleanLower.slice(0, -2);
    push(stem);
    push(stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      push(stem.slice(0, -1));
    }
  }
  if (cleanLower.endsWith('est') && cleanLower.length > 4) {
    const stem = cleanLower.slice(0, -3);
    push(stem);
    push(stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      push(stem.slice(0, -1));
    }
  }

  return list;
}

// ============================================================================
// 3. Multi-User Isolated Persistent State & Lightweight Passcode Auth
// ============================================================================

const userStateCache = new Map();
let accountsRegistryMemory = null;
const pendingLogins = new Set();

// Bound the cache by size as well as profile count. Large histories remain on disk.
const cacheLimit = 12 * 1024 * 1024;
let cacheWeight = 0;
function evictState(file) {
  const previous = userStateCache.get(file);
  if (previous) cacheWeight -= previous.bytes;
  userStateCache.delete(file);
}
function rememberState(file, state, bytes) {
  evictState(file);
  if (bytes > cacheLimit) return;
  userStateCache.set(file, { state, bytes });
  cacheWeight += bytes;
  while (userStateCache.size > 48 || cacheWeight > cacheLimit) evictState(userStateCache.keys().next().value);
}

function atomicWriteJson(targetPath, dataObj) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const serialized = JSON.stringify(dataObj);
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Math.random().toString(36).slice(2, 7)}`;
  try {
    fs.writeFileSync(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, targetPath);
    return Buffer.byteLength(serialized);
  } finally {
    fs.rmSync(tmpPath, { force: true });
  }
}

function getAccountsRegistry() {
  if (!accountsRegistryMemory) {
    const loaded = fs.existsSync(ACCOUNTS_REGISTRY_PATH)
      ? JSON.parse(fs.readFileSync(ACCOUNTS_REGISTRY_PATH, 'utf8').replace(/^\uFEFF/, ''))
      : { users: {}, sessions: {} };
    if (!loaded.users || typeof loaded.users !== 'object') throw new Error('Invalid profile registry');
    accountsRegistryMemory = {
      users: Object.assign(Object.create(null), loaded.users),
      sessions: Object.assign(Object.create(null), loaded.sessions)
    };
  }
  return accountsRegistryMemory;
}

function saveAccountsRegistry() {
  if (!accountsRegistryMemory) return;
  atomicWriteJson(ACCOUNTS_REGISTRY_PATH, accountsRegistryMemory);
}

function userKeyToStatePath(userKey) {
  const hash = crypto.createHash('sha256').update(String(userKey)).digest('hex').slice(0, 20);
  return path.join(USERS_DIR, `u_${hash}.json`);
}

function resolveRequestUser(req) {
  const token = sessions.readSession(req);
  if (token) {
    const reg = getAccountsRegistry();
    const sess = sessions.getSession(reg, token);
    if (sess && reg.users[sess.userKey]) {
      const acc = reg.users[sess.userKey];
      return {
        authenticated: true,
        token,
        user: {
          userKey: acc.userKey,
          displayName: acc.displayName
        },
        storagePath: userKeyToStatePath(acc.userKey)
      };
    }
  }

  const guestId = String(req.headers['x-ielts-guest-id'] || '').trim().toLowerCase();
  if (/^guest_[a-f0-9]{12,48}$/.test(guestId)) {
    return {
      authenticated: false,
      isGuest: true,
      guestId,
      user: null,
      storagePath: path.join(GUESTS_DIR, `${guestId}.json`)
    };
  }

  return {
    authenticated: false,
    isGuest: false,
    user: null,
    storagePath: null
  };
}

function formatLocalDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createDefaultDailyTasks() {
  return [
    { id: 'task_vocab', title: 'FSRS 间隔重复记忆 30 个核心词并跟读双音标', module: 'vocab', done: false },
    { id: 'task_lesson', title: '精学 1 节六阶系统重塑课程并完成随堂测验', module: 'curriculum', done: false },
    { id: 'task_dictation', title: '王陆听力语料库 1.25x 变速听写 15 词', module: 'vocab', done: false },
    { id: 'task_practice', title: '完成 3 句长难句主干拆解或 1 篇真题精读/精听', module: 'sentence-surgery', done: false }
  ];
}

function createDefaultUserState() {
  const today = formatLocalDate();
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    selectedPlanId: 'plan_9m_steady',
    diagnosticResult: null,
    diagnosticDraft: null,
    checkpoints: {},
    benchmarks: [],
    completedLessons: [],
    lessonQuizScores: {},
    vocabProgress: {},
    starredWords: [],
    mistakeWords: [],
    wordBookHints: {},
    dailyTasksByDate: {
      [today]: createDefaultDailyTasks()
    },
    studyDays: [],
    practiceHistory: [],
    learning: normalizeLearning(),
    essayDrafts: {}
  };
}

function normalizeUserState(raw) {
  const base = createDefaultUserState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: 1,
    createdAt: raw.createdAt || base.createdAt,
    updatedAt: raw.updatedAt || base.updatedAt,
    selectedPlanId: typeof raw.selectedPlanId === 'string' ? raw.selectedPlanId : base.selectedPlanId,
    diagnosticResult: raw.diagnosticResult || null,
    diagnosticDraft: raw.diagnosticDraft || null,
    checkpoints: raw.checkpoints || {},
    benchmarks: Array.isArray(raw.benchmarks) ? raw.benchmarks : [],
    completedLessons: Array.isArray(raw.completedLessons) ? Array.from(new Set(raw.completedLessons)) : [],
    lessonQuizScores: (raw.lessonQuizScores && typeof raw.lessonQuizScores === 'object') ? raw.lessonQuizScores : {},
    vocabProgress: (raw.vocabProgress && typeof raw.vocabProgress === 'object') ? raw.vocabProgress : {},
    starredWords: Array.isArray(raw.starredWords)
      ? Array.from(new Set(raw.starredWords.map(w => String(w || '').trim().toLowerCase()).filter(Boolean)))
      : [],
    mistakeWords: Array.isArray(raw.mistakeWords)
      ? Array.from(new Set(raw.mistakeWords.map(w => String(w || '').trim().toLowerCase()).filter(Boolean)))
      : [],
    wordBookHints: (raw.wordBookHints && typeof raw.wordBookHints === 'object') ? raw.wordBookHints : {},
    dailyTasksByDate: (raw.dailyTasksByDate && typeof raw.dailyTasksByDate === 'object') ? raw.dailyTasksByDate : {},
    studyDays: Array.isArray(raw.studyDays)
      ? Array.from(new Set(raw.studyDays.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))).sort()
      : [],
    learning: normalizeLearning(raw.learning),
    practiceHistory: Array.isArray(raw.practiceHistory) ? raw.practiceHistory : [],
    essayDrafts: (raw.essayDrafts && typeof raw.essayDrafts === 'object') ? raw.essayDrafts : {}
  };
}

function attachStoragePath(stateObj, targetPath) {
  Object.defineProperty(stateObj, '__storagePath', {
    value: targetPath,
    enumerable: false,
    writable: true,
    configurable: true
  });
  return stateObj;
}

function saveUserState(state, explicitPath) {
  const targetPath = explicitPath || (state && state.__storagePath);
  if (!targetPath) throw httpError(401, '档案无效，请刷新。');
  state.updatedAt = new Date().toISOString();
  attachStoragePath(state, targetPath);
  try {
    const bytes = atomicWriteJson(targetPath, state);
    rememberState(targetPath, state, bytes);
  } catch (err) {
    evictState(targetPath);
    throw err;
  }
}

function getUserState(storagePath) {
  // No device/account header means a public, transient view with no private history.
  if (!storagePath) return createDefaultUserState();
  let state = userStateCache.get(storagePath)?.state;
  if (!state) {
    const raw = fs.existsSync(storagePath)
      ? JSON.parse(fs.readFileSync(storagePath, 'utf8').replace(/^\uFEFF/, ''))
      : null;
    state = attachStoragePath(normalizeUserState(raw), storagePath);
    rememberState(storagePath, state, Buffer.byteLength(JSON.stringify(state)));
  }
  const today = formatLocalDate();
  if (!Array.isArray(state.dailyTasksByDate[today]) || !state.dailyTasksByDate[today].length) {
    state.dailyTasksByDate[today] = createDefaultDailyTasks();
  }
  return state;
}

function hasAnyStudyActivity(state) {
  if (!state || typeof state !== 'object') return false;
  return (
    (Array.isArray(state.completedLessons) && state.completedLessons.length > 0) ||
    (state.vocabProgress && Object.keys(state.vocabProgress).length > 0) ||
    (Array.isArray(state.starredWords) && state.starredWords.length > 0) ||
    (Array.isArray(state.mistakeWords) && state.mistakeWords.length > 0) ||
    Boolean(state.diagnosticResult || state.diagnosticDraft) ||
    (state.learning.events.length > 0 || state.benchmarks.length > 0) ||
    (Array.isArray(state.practiceHistory) && state.practiceHistory.length > 0) ||
    (state.essayDrafts && Object.keys(state.essayDrafts).length > 0)
  );
}

function markStudiedToday(state) {
  const today = formatLocalDate();
  if (!state.studyDays.includes(today)) {
    state.studyDays.push(today);
    state.studyDays.sort();
  }
}

function parseLocalDateToDayNumber(yyyyMmDd) {
  const parts = String(yyyyMmDd).split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return null;
  // Use UTC noon to avoid DST boundary off-by-one
  return Math.round(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0) / 86400000);
}

function computeStreakDays(studyDays) {
  if (!Array.isArray(studyDays) || studyDays.length === 0) return 0;
  const dayNums = Array.from(
    new Set(studyDays.map(parseLocalDateToDayNumber).filter(n => n !== null))
  ).sort((a, b) => b - a);

  if (dayNums.length === 0) return 0;
  const todayNum = parseLocalDateToDayNumber(formatLocalDate());

  // Active streak holds if user studied today OR studied yesterday
  if (dayNums[0] !== todayNum && dayNums[0] !== todayNum - 1) {
    return 0;
  }

  let streak = 1;
  for (let i = 1; i < dayNums.length; i++) {
    if (dayNums[i] === dayNums[i - 1] - 1) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

// ============================================================================
// 4. Curriculum & Book Helpers
// ============================================================================

function loadRoadmap() {
  return loadJsonDynamic('data/curriculum/roadmap.json', () => ({
    title: '从高中基础重塑到雅思 8.0 六阶通关体系',
    scoreBlueprint: DEFAULT_SCORE_BLUEPRINT,
    stages: [],
    studyPlans: []
  }));
}

function resolveStageFilePath(stageId, roadmap) {
  const numId = Number(String(stageId).replace(/^stage/i, ''));
  if (!Number.isInteger(numId) || numId < 0 || numId > 10) return null;

  if (roadmap && Array.isArray(roadmap.stages)) {
    const matched = roadmap.stages.find(s => Number(s.stageId) === numId);
    if (matched && matched.file) {
      const candidate = matched.file.includes('/') || matched.file.includes('\\')
        ? matched.file
        : `data/curriculum/${matched.file}`;
      if (fs.existsSync(resolveProjectPath(candidate))) {
        return candidate;
      }
    }
  }

  const currDir = path.join(DATA_DIR, 'curriculum');
  try {
    const pattern = new RegExp(`^stage${numId}_.*\\.json$`, 'i');
    const found = fs.readdirSync(currDir).find(f => pattern.test(f));
    if (found) return `data/curriculum/${found}`;
  } catch (_) {
    // directory may not exist yet
  }
  return null;
}

function loadAllStagesWithSummaries(state) {
  const roadmap = loadRoadmap();
  const completedSet = new Set(state.completedLessons);

  let stageMetas = Array.isArray(roadmap.stages) && roadmap.stages.length > 0
    ? roadmap.stages
    : [];

  if (stageMetas.length === 0) {
    // Discover any stage files on disk if roadmap.json isn't present yet
    const currDir = path.join(DATA_DIR, 'curriculum');
    try {
      const files = fs.readdirSync(currDir).filter(f => /^stage\d+_.*\.json$/i.test(f)).sort();
      stageMetas = files.map(f => {
        const m = f.match(/^stage(\d+)_/i);
        const sid = m ? Number(m[1]) : 0;
        return {
          stageId: sid,
          code: `STAGE ${sid}`,
          file: f,
          title: `Stage ${sid}`,
          subtitle: '',
          targetBand: '',
          recommendedWeeks: 4,
          dailyMinutes: 90,
          milestones: [],
          recommendedBooks: []
        };
      });
    } catch (_) {
      stageMetas = [];
    }
  }

  const stageTrees = [];
  let totalModules = 0;
  let totalLessons = 0;

  for (const meta of stageMetas) {
    const stageFile = resolveStageFilePath(meta.stageId, roadmap);
    const stageData = stageFile
      ? loadJsonDynamic(stageFile, () => ({ stageId: meta.stageId, title: meta.title, overview: '', modules: [] }))
      : { stageId: meta.stageId, title: meta.title, overview: '', modules: [] };

    const rawModules = Array.isArray(stageData.modules) ? stageData.modules : [];
    totalModules += rawModules.length;

    const summarizedModules = rawModules.map(mod => {
      const rawLessons = Array.isArray(mod.lessons) ? mod.lessons : [];
      totalLessons += rawLessons.length;
      return {
        moduleId: mod.moduleId,
        title: mod.title,
        lessons: rawLessons.map(les => ({
          lessonId: les.lessonId,
          title: les.title,
          durationMinutes: les.durationMinutes || 30,
          skill: les.skill || 'general',
          summary: les.summary || les.plainExplanation || '',
          completed: completedSet.has(les.lessonId),
          quizScore: state.lessonQuizScores[les.lessonId] ?? null
        }))
      };
    });

    stageTrees.push({
      stageId: meta.stageId,
      code: meta.code || `STAGE ${meta.stageId}`,
      title: stageData.title || meta.title || `Stage ${meta.stageId}`,
      subtitle: meta.subtitle || '',
      targetBand: meta.targetBand || '',
      recommendedWeeks: meta.recommendedWeeks || 4,
      dailyMinutes: meta.dailyMinutes || 90,
      overview: stageData.overview || '',
      milestones: meta.milestones || [],
      recommendedBooks: meta.recommendedBooks || [],
      modules: summarizedModules
    });
  }

  return { roadmap, stageTrees, totalModules, totalLessons };
}

function getWordRecord(state, wordLower) {
  const existing = state.vocabProgress[wordLower];
  return existing ? fsrs.normalizeRecord(existing) : fsrs.createDefaultRecord();
}

function resolveVirtualOrRealBook(bookId, state) {
  const vIndex = ensureVocabIndex();
  const starredSet = new Set(state.starredWords);
  const mistakeSet = new Set(state.mistakeWords);

  if (bookId === '_notebook') {
    const items = state.starredWords.map((wLower, idx) => {
      const agg = vIndex.wordIndex.get(wLower);
      if (agg) return agg;
      return {
        id: `_notebook_${idx + 1}`,
        word: wLower,
        ukphone: '',
        usphone: '',
        pos: '',
        trans: [],
        phrases: [],
        sentences: [],
        tags: ['生词本'],
        primaryBookId: state.wordBookHints[wLower] || '_notebook'
      };
    });
    return {
      book: {
        id: '_notebook',
        title: '我的生词本 (Starred Notebook)',
        stage: null,
        targetBand: '重点攻坚',
        category: 'virtual',
        description: '跨课程、阅读、词库收藏的重点词汇与高分表达',
        wordCount: items.length
      },
      items
    };
  }

  if (bookId === '_mistakes') {
    const items = state.mistakeWords.map((wLower, idx) => {
      const agg = vIndex.wordIndex.get(wLower);
      if (agg) return agg;
      return {
        id: `_mistakes_${idx + 1}`,
        word: wLower,
        ukphone: '',
        usphone: '',
        pos: '',
        trans: [],
        phrases: [],
        sentences: [],
        tags: ['错词本'],
        primaryBookId: state.wordBookHints[wLower] || '_mistakes'
      };
    });
    return {
      book: {
        id: '_mistakes',
        title: '高频错词本 (Mistake Vault)',
        stage: null,
        targetBand: '薄弱清零',
        category: 'virtual',
        description: 'FSRS 复习反馈为 Again / Hard 自动收录的高危遗忘词',
        wordCount: items.length
      },
      items
    };
  }

  if (bookId === '_all') {
    return {
      book: {
        id: '_all',
        title: '全库去重总词典 (All Open-Source Books)',
        stage: null,
        targetBand: '4.0 → 8.5+',
        category: 'virtual',
        description: '跨 13 本 GitHub 开源分级词库聚合去重总表',
        wordCount: vIndex.allUniqueItems.length
      },
      items: vIndex.allUniqueItems
    };
  }

  const catalogBooks = getCatalogBooks();
  let book = catalogBooks.find(b => b.id === bookId);
  if (!book && CANONICAL_BOOK_META[bookId]) {
    const meta = CANONICAL_BOOK_META[bookId];
    book = {
      id: bookId,
      title: meta.title,
      stage: meta.stage,
      targetBand: meta.targetBand,
      category: meta.category,
      description: meta.title,
      wordCount: 0,
      file: `data/vocab/${bookId}.json`
    };
  }

  if (!book) {
    return { book: null, items: [], starredSet, mistakeSet };
  }

  const items = loadBookEntries(book);
  return {
    book: {
      ...book,
      wordCount: items.length || book.wordCount || 0
    },
    items
  };
}

function enrichVocabItem(item, fallbackBookId, state, starredSet, mistakeSet) {
  const wordStr = String(item.word || '').trim();
  const wordLower = wordStr.toLowerCase();
  const record = getWordRecord(state, wordLower);
  return {
    ...item,
    trans: normalizeTransArray(item.trans),
    phrases: Array.isArray(item.phrases) ? item.phrases : [],
    sentences: Array.isArray(item.sentences) ? item.sentences : [],
    tags: Array.isArray(item.tags) ? item.tags : [],
    bookId: item.primaryBookId || state.wordBookHints[wordLower] || fallbackBookId,
    fsrs: record,
    isStarred: starredSet.has(wordLower),
    isMistake: mistakeSet.has(wordLower),
    intervalPreview: fsrs.previewIntervals(record)
  };
}

// ============================================================================
// 5. HTTP Utilities
// ============================================================================

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

// ============================================================================
// 6. REST API Route Handlers
// ============================================================================

async function handleApiRequest(req, res, parsedUrl) {
  const method = req.method.toUpperCase();
  const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
  const query = parsedUrl.searchParams;

  httpPolicy.checkRequest(req);
  httpPolicy.checkRate(req, pathname);
  if (method === 'OPTIONS') {
    res.writeHead(204, { Allow: 'GET, POST, OPTIONS' });
    res.end();
    return;
  }

  const requestBody = method === 'POST' ? await httpPolicy.readJsonBody(req,
    pathname === '/api/auth/login' ? 1024 : pathname === '/api/user/progress' ? 256 * 1024 : undefined) : null;
  const reqUser = resolveRequestUser(req);

  // 0. Multi-User Auth Endpoints (/api/auth/me, /api/auth/login, /api/auth/logout)
  if (method === 'GET' && pathname === '/api/auth/me') {
    if (reqUser.authenticated && req.headers['x-ielts-token'] && req.headers['x-ielts-migrate'] === '1') {
      sessions.setBrowserSession(req, res, reqUser.token);
    } else if (!reqUser.authenticated && req.headers.cookie) {
      sessions.setBrowserSession(req, res);
    }
    sendJson(res, 200, {
      ok: true,
      authenticated: reqUser.authenticated,
      isGuest: Boolean(reqUser.isGuest),
      user: reqUser.user || null
    });
    return;
  }

  const expected = req.headers['x-ielts-profile'];
  if (expected && expected !== (reqUser.authenticated ? 'u:' + encodeURIComponent(reqUser.user.userKey) : 'guest')) {
    throw httpError(409, '学习档案已切换或会话已到期。请保留当前草稿，刷新后再继续。');
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = requestBody;
    const displayName = String(body.nickname || '').trim().replace(/\s+/g, ' ');
    const passcode = String(body.passcode || '').trim();

    if (!displayName || displayName.length < 1 || displayName.length > 24) {
      sendJson(res, 400, { ok: false, error: '请输入 1～24 位学习昵称（支持中文、英文或数字）。' });
      return;
    }
    if (!/^[A-Za-z0-9\u4e00-\u9fa5_\-\s·]+$/.test(displayName)) {
      sendJson(res, 400, { ok: false, error: '昵称仅支持中文、英文字母、数字、下划线或连字符。' });
      return;
    }
    if (typeof body.passcode !== 'string' || !passcode || passcode.length < 4 || passcode.length > 32) {
      sendJson(res, 400, { ok: false, error: '请设置 4～32 位简易口令，用于保护和跨设备同步您的专属学习进度。' });
      return;
    }

    const userKey = displayName.toLowerCase();
    const reg = getAccountsRegistry();
    if (pendingLogins.size >= 2 || pendingLogins.has(userKey)) {
      throw httpError(429, '正在处理登录请求，请稍后再试。');
    }
    pendingLogins.add(userKey);
    try {
      const existingAcc = reg.users[userKey];
      let isNewAccount = false;

      if (!existingAcc) {
        if (passcode.length < 8) throw httpError(400, '新账号请使用 8～32 位口令。');
        isNewAccount = true;
        const salt = crypto.randomBytes(16).toString('hex');
        const passHash = (await scrypt(passcode, salt, 32)).toString('hex');
        const nowIso = new Date().toISOString();
        reg.users[userKey] = {
          userKey,
          displayName,
          salt,
          passHash,
          createdAt: nowIso,
          lastLoginAt: nowIso
        };

        // Migrate current guest browser activity into the brand-new account seamlessly!
        const newAccountPath = userKeyToStatePath(userKey);
        if (reqUser.isGuest && fs.existsSync(reqUser.storagePath) && !fs.existsSync(newAccountPath)) {
          const guestState = getUserState(reqUser.storagePath);
          if (hasAnyStudyActivity(guestState)) {
            const cloned = normalizeUserState(JSON.parse(JSON.stringify(guestState)));
            saveUserState(cloned, newAccountPath);
          } else {
            getUserState(newAccountPath);
          }
        } else {
          getUserState(newAccountPath);
        }
      } else {
        const candidateBuf = await scrypt(passcode, existingAcc.salt, 32);
        const storedBuf = Buffer.from(existingAcc.passHash, 'hex');
        if (storedBuf.length !== candidateBuf.length || !crypto.timingSafeEqual(storedBuf, candidateBuf)) {
          sendJson(res, 401, {
            ok: false,
            error: '无法登录，请检查昵称和口令。'
          });
          return;
        }
        existingAcc.lastLoginAt = new Date().toISOString();
      }

      const browser = body.sessionMode === 'browser';
      const token = sessions.issue(reg, userKey, browser ? reqUser.token : '');
      try {
        saveAccountsRegistry();
      } catch (err) {
        accountsRegistryMemory = null;
        throw err;
      }

      const acc = reg.users[userKey];
      if (browser) sessions.setBrowserSession(req, res, token);
      sendJson(res, 200, {
        ok: true,
        isNewAccount,
        ...(!browser && { token }),
        user: {
          userKey: acc.userKey,
          displayName: acc.displayName
        }
      });
      return;
    } finally {
      pendingLogins.delete(userKey);
    }
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    if (reqUser.token) {
      const reg = getAccountsRegistry();
      sessions.forget(reg, reqUser.token);
      saveAccountsRegistry();
    }
    sessions.setBrowserSession(req, res);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.headers['x-ielts-token'] && !reqUser.authenticated) {
    throw httpError(401, '登录已过期，请刷新后重新登录。');
  }
  if (method === 'POST' && !reqUser.storagePath && pathname !== '/api/writing/analyze') {
    throw httpError(401, '请刷新页面并使用有效的学习档案。');
  }
  const state = getUserState(reqUser.storagePath);
  const today = formatLocalDate();
  const nowMs = Date.now();

  // 1. GET /api/overview
  if (method === 'GET' && pathname === '/api/overview') {
    const vIndex = ensureVocabIndex();
    const books = getCatalogBooks();
    const { roadmap, stageTrees, totalModules, totalLessons } = loadAllStagesWithSummaries(state);
    const synonymGroups = loadSynonymsGroups();
    const sourcesData = loadJsonDynamic('data/github_sources.json', () => ({
      generatedAt: null,
      totalUniqueWords: vIndex.wordIndex.size,
      totalEntriesAcrossBooks: vIndex.totalEntriesAcrossBooks,
      repositories: []
    }));

    let masteredWordsCount = 0;
    let learningWordsCount = 0;
    let dueReviewsCount = 0;

    for (const rec of Object.values(state.vocabProgress)) {
      if (!rec || typeof rec !== 'object') continue;
      if (rec.status === 'mastered') {
        masteredWordsCount += 1;
      } else if (rec.status === 'learning' || rec.status === 'review') {
        learningWordsCount += 1;
      }
      if (fsrs.isDue(rec, nowMs)) {
        dueReviewsCount += 1;
      }
    }

    const streakDays = computeStreakDays(state.studyDays);
    const todayTasks = state.dailyTasksByDate[today] || createDefaultDailyTasks();

    const stagesSummary = stageTrees.map(st => {
      let lessonCount = 0;
      let completedLessonCount = 0;
      for (const m of st.modules) {
        lessonCount += m.lessons.length;
        for (const l of m.lessons) {
          if (l.completed) completedLessonCount += 1;
        }
      }
      return {
        stageId: st.stageId,
        code: st.code,
        title: st.title,
        subtitle: st.subtitle,
        targetBand: st.targetBand,
        recommendedWeeks: st.recommendedWeeks,
        dailyMinutes: st.dailyMinutes,
        moduleCount: st.modules.length,
        lessonCount,
        completedLessonCount,
        progressPercent: lessonCount > 0 ? Math.round((completedLessonCount / lessonCount) * 100) : 0
      };
    });

    sendJson(res, 200, {
      platformTitle: roadmap.title || '从高中基础重塑到雅思 8.0 六阶通关体系',
      scoreBlueprint: roadmap.scoreBlueprint || DEFAULT_SCORE_BLUEPRINT,
      stats: {
        totalBooks: books.length,
        totalUniqueWords: vIndex.wordIndex.size || sourcesData.totalUniqueWords || 0,
        totalEntriesAcrossBooks: vIndex.totalEntriesAcrossBooks || sourcesData.totalEntriesAcrossBooks || 0,
        totalStages: stageTrees.length,
        totalModules,
        totalLessons,
        completedLessonsCount: state.completedLessons.length,
        masteredWordsCount,
        learningWordsCount,
        dueReviewsCount,
        notebookCount: state.starredWords.length,
        mistakeCount: state.mistakeWords.length,
        streakDays,
        synonymsCount: synonymGroups.length
      },
      stagesSummary,
      sourcesSummary: {
        generatedAt: sourcesData.generatedAt || null,
        totalUniqueWords: sourcesData.totalUniqueWords || vIndex.wordIndex.size,
        totalEntriesAcrossBooks: sourcesData.totalEntriesAcrossBooks || vIndex.totalEntriesAcrossBooks,
        repositoriesCount: Array.isArray(sourcesData.repositories) ? sourcesData.repositories.length : 0,
        repositories: Array.isArray(sourcesData.repositories) ? sourcesData.repositories : []
      },
      userSummary: {
        currentUser: reqUser.user || null,
        authenticated: reqUser.authenticated,
        selectedPlanId: state.selectedPlanId,
        diagnosticResult: state.diagnosticResult,
        streakDays,
        studyDaysCount: state.studyDays.length,
        today,
        todayTasks,
        todayCompletedTasksCount: todayTasks.filter(t => t.done).length,
        todayTotalTasksCount: todayTasks.length,
        recentPractices: state.practiceHistory.slice(-5).reverse()
      }
    });
    return;
  }

  // 2. GET /api/sources
  if (method === 'GET' && pathname === '/api/sources') {
    const vIndex = ensureVocabIndex();
    const sources = loadJsonDynamic('data/github_sources.json', () => ({
      generatedAt: null,
      totalUniqueWords: vIndex.wordIndex.size,
      totalEntriesAcrossBooks: vIndex.totalEntriesAcrossBooks,
      repositories: []
    }));
    sendJson(res, 200, sources);
    return;
  }

  // 3. GET /api/curriculum
  if (method === 'GET' && pathname === '/api/curriculum') {
    const { roadmap, stageTrees } = loadAllStagesWithSummaries(state);
    sendJson(res, 200, {
      roadmap,
      stageTrees,
      completedLessons: state.completedLessons,
      lessonQuizScores: state.lessonQuizScores
    });
    return;
  }

  // 4. GET /api/curriculum/stage/:stageId
  const stageMatch = pathname.match(/^\/api\/curriculum\/stage\/([^/]+)$/);
  if (method === 'GET' && stageMatch) {
    const rawStageId = decodeURIComponent(stageMatch[1]);
    const numId = Number(rawStageId.replace(/^stage/i, ''));
    if (!Number.isInteger(numId) || numId < 0 || numId > 10) {
      sendJson(res, 400, { ok: false, error: `Invalid stageId: ${rawStageId}` });
      return;
    }

    const roadmap = loadRoadmap();
    const stageFile = resolveStageFilePath(numId, roadmap);
    const stageMeta = (Array.isArray(roadmap.stages) ? roadmap.stages : []).find(s => Number(s.stageId) === numId);
    const stageData = stageFile
      ? loadJsonDynamic(stageFile, () => ({
        stageId: numId,
        title: stageMeta ? stageMeta.title : `Stage ${numId}`,
        overview: '',
        modules: []
      }))
      : {
        stageId: numId,
        title: stageMeta ? stageMeta.title : `Stage ${numId}`,
        overview: '课程数据加载中...',
        modules: []
      };

    sendJson(res, 200, {
      ...stageData,
      completedLessons: state.completedLessons,
      lessonQuizScores: state.lessonQuizScores
    });
    return;
  }

  // 5. GET /api/vocab/catalog
  if (method === 'GET' && pathname === '/api/vocab/catalog') {
    const catalogBooks = getCatalogBooks();
    const enrichedBooks = catalogBooks.map(book => {
      const entries = loadBookEntries(book);
      let newCount = 0;
      let learningCount = 0;
      let reviewCount = 0;
      let masteredCount = 0;
      let dueCount = 0;

      for (const entry of entries) {
        if (!entry || !entry.word) continue;
        const wLower = String(entry.word).trim().toLowerCase();
        const rec = state.vocabProgress[wLower];
        if (!rec || !rec.status || rec.status === 'new') {
          newCount += 1;
        } else if (rec.status === 'learning') {
          learningCount += 1;
        } else if (rec.status === 'review') {
          reviewCount += 1;
        } else if (rec.status === 'mastered') {
          masteredCount += 1;
        } else {
          newCount += 1;
        }
        if (rec && fsrs.isDue(rec, nowMs)) {
          dueCount += 1;
        }
      }

      const actualWordCount = entries.length || book.wordCount || 0;
      if (entries.length === 0 && actualWordCount > 0) {
        newCount = actualWordCount;
      }

      const progress = {
        newCount,
        learningCount,
        reviewCount,
        masteredCount,
        dueCount
      };

      return {
        ...book,
        wordCount: actualWordCount,
        ...progress,
        progress
      };
    });

    sendJson(res, 200, {
      books: enrichedBooks,
      notebookCount: state.starredWords.length,
      mistakeCount: state.mistakeWords.length
    });
    return;
  }

  // 6. GET /api/vocab/book/:bookId
  const bookMatch = pathname.match(/^\/api\/vocab\/book\/([^/]+)$/);
  if (method === 'GET' && bookMatch) {
    const bookId = decodeURIComponent(bookMatch[1]);
    const page = Math.max(1, parseInt(query.get('page') || '1', 10) || 1);
    const pageSize = Math.min(200, Math.max(1, parseInt(query.get('pageSize') || '50', 10) || 50));
    const q = String(query.get('q') || '').trim().toLowerCase();
    const filter = String(query.get('filter') || 'all').trim().toLowerCase();

    const { book, items } = resolveVirtualOrRealBook(bookId, state);
    if (!book) {
      sendJson(res, 404, { ok: false, error: `Unknown vocabulary bookId: ${bookId}` });
      return;
    }

    const starredSet = new Set(state.starredWords);
    const mistakeSet = new Set(state.mistakeWords);

    const filtered = [];
    for (const item of items) {
      if (!item || !item.word) continue;
      const wordStr = String(item.word).trim();
      const wordLower = wordStr.toLowerCase();
      const rec = state.vocabProgress[wordLower];
      const status = (rec && rec.status) ? rec.status : 'new';
      const isStarred = starredSet.has(wordLower);
      const isMistake = mistakeSet.has(wordLower);

      if (filter !== 'all') {
        if (filter === 'new' && status !== 'new') continue;
        if (filter === 'learning' && status !== 'learning') continue;
        if (filter === 'review' && status !== 'review') continue;
        if (filter === 'mastered' && status !== 'mastered') continue;
        if (filter === 'due' && !(rec && fsrs.isDue(rec, nowMs))) continue;
        if (filter === 'starred' && !isStarred) continue;
        if ((filter === 'mistakes' || filter === 'mistake') && !isMistake) continue;
      }

      if (q) {
        const transJoined = normalizeTransArray(item.trans).join(' ').toLowerCase();
        const tagsJoined = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';
        if (!wordLower.includes(q) && !transJoined.includes(q) && !tagsJoined.includes(q)) {
          continue;
        }
      }

      filtered.push(item);
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * pageSize;
    const pageItems = filtered
      .slice(startIdx, startIdx + pageSize)
      .map(item => enrichVocabItem(item, book.id, state, starredSet, mistakeSet));

    sendJson(res, 200, {
      book,
      items: pageItems,
      total,
      page: safePage,
      pageSize,
      totalPages
    });
    return;
  }

  // 7. GET /api/vocab/review-queue
  if (method === 'GET' && pathname === '/api/vocab/review-queue') {
    const catalogBooks = getCatalogBooks();
    const defaultBookId = catalogBooks.length > 0 ? catalogBooks[0].id : 'stage0_highschool';
    const requestedBookId = String(query.get('bookId') || defaultBookId).trim();
    const limit = Math.min(200, Math.max(1, parseInt(query.get('limit') || '30', 10) || 30));

    const contexts = loadJsonDynamic('data/vocab_contexts.json', () => ({}));
    let { book, items } = resolveVirtualOrRealBook(requestedBookId, state);
    if (requestedBookId === '_contexts') {
      const { wordIndex } = ensureVocabIndex();
      book = { id: '_contexts', title: '语境迁移精选' };
      items = Object.keys(contexts).map(key => wordIndex.get(key)).filter(Boolean);
    }
    if (requestedBookId === '_all') {
      // Custom notebook terms need their reviews even if absent from the books.
      const { wordIndex } = ensureVocabIndex();
      const custom = Object.entries(state.vocabProgress)
        .filter(([word, rec]) => !wordIndex.has(word) && rec?.word)
        .map(([word, rec]) => ({ word: rec.word, id: word, primaryBookId: rec.bookId }));
      if (custom.length) items = items.concat(custom);
    }
    if (!book) {
      sendJson(res, 200, {
        bookId: requestedBookId,
        bookTitle: requestedBookId,
        queue: [],
        stats: { dueTotal: 0, newIncluded: 0, learningIncluded: 0, reviewIncluded: 0 }
      });
      return;
    }

    const starredSet = new Set(state.starredWords);
    const mistakeSet = new Set(state.mistakeWords);

    const newLimit = query.has('newLimit')
      ? Math.min(100, Math.max(0, parseInt(query.get('newLimit'), 10) || 0))
      : null;
    const allowExtra = (book.id === '_mistakes' || book.id === '_notebook') &&
      query.get('drill') === '1';
    const { cards, stats } = fsrs.buildReviewQueue(items, state.vocabProgress, {
      nowMs, limit, newLimit, allowExtra
    });
    const queue = cards.map(({ item, practiceOnly = false }) => {
      const key = item.word.trim().toLowerCase();
      return {
        ...enrichVocabItem(item, book.id, state, starredSet, mistakeSet),
        contexts: Object.hasOwn(contexts, key) ? contexts[key] : [],
        practiceOnly
      };
    });

    sendJson(res, 200, { bookId: book.id, bookTitle: book.title, queue, stats });
    return;
  }

  // 8. POST /api/vocab/review
  if (method === 'POST' && pathname === '/api/vocab/review') {
    const body = requestBody;
    const rawWord = typeof body?.word === 'string' ? body.word.trim() : '';
    const bookId = typeof body?.bookId === 'string' ? body.bookId.trim() : '';
    const grade = typeof body?.grade === 'string' ? body.grade.trim().toLowerCase() : '';

    if (!rawWord || rawWord.length > 256 || rawWord === '__proto__' ||
        bookId.length > 80 || !['again', 'hard', 'good', 'easy'].includes(grade)) {
      sendJson(res, 400, { ok: false, error: '请检查复习词条和反馈等级' });
      return;
    }

    const wordLower = rawWord.toLowerCase();
    const existing = Object.hasOwn(state.vocabProgress, wordLower)
      ? state.vocabProgress[wordLower] : null;
    if (!existing && !ensureVocabIndex().wordIndex.has(wordLower) &&
        !state.starredWords.includes(wordLower) && !state.mistakeWords.includes(wordLower)) {
      sendJson(res, 400, { ok: false, error: '请先将词条加入词本' });
      return;
    }
    // A retry, network replay or stale tab must not count as a spaced recall.
    const stale = Object.hasOwn(body, 'lastReviewedAt') &&
      body.lastReviewedAt !== (existing?.lastReviewedAt || null);
    if (stale || Date.parse(existing?.nextReviewAt) > Date.now()) {
      sendJson(res, 200, {
        ok: true, applied: false, word: rawWord, record: existing,
        intervalPreview: fsrs.previewIntervals(existing),
        isStarred: state.starredWords.includes(wordLower),
        isMistake: state.mistakeWords.includes(wordLower)
      });
      return;
    }

    let reviewOut;
    try {
      reviewOut = fsrs.reviewCard(existing, grade, new Date());
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
      return;
    }

    const { record, shouldAddMistake } = reviewOut;
    const savedRecord = {
      ...record,
      word: rawWord,
      bookId: bookId || (existing && existing.bookId) || state.wordBookHints[wordLower] || null
    };
    state.vocabProgress[wordLower] = savedRecord;

    if (bookId && !bookId.startsWith('_')) {
      state.wordBookHints[wordLower] = bookId;
    }

    if (shouldAddMistake && !state.mistakeWords.includes(wordLower)) {
      state.mistakeWords.push(wordLower);
    }

    markStudiedToday(state);
    saveUserState(state);

    sendJson(res, 200, {
      ok: true,
      applied: true,
      word: rawWord,
      record: savedRecord,
      intervalPreview: fsrs.previewIntervals(savedRecord),
      isStarred: state.starredWords.includes(wordLower),
      isMistake: state.mistakeWords.includes(wordLower)
    });
    return;
  }

  // 9. POST /api/vocab/notebook
  if (method === 'POST' && pathname === '/api/vocab/notebook') {
    const body = requestBody;
    const rawWord = String(body.word || '').trim();
    if (!rawWord) {
      sendJson(res, 400, { ok: false, error: 'Missing required field: word' });
      return;
    }

    const wordLower = rawWord.toLowerCase();
    const listTypeRaw = String(body.listType || 'starred').trim().toLowerCase();
    const targetList = (listTypeRaw === 'mistake' || listTypeRaw === 'mistakes')
      ? state.mistakeWords
      : state.starredWords;
    const action = String(body.action || 'toggle').trim().toLowerCase();

    if (body.bookId && !String(body.bookId).startsWith('_')) {
      state.wordBookHints[wordLower] = String(body.bookId).trim();
    }

    const existingIdx = targetList.indexOf(wordLower);
    if (action === 'add') {
      if (existingIdx === -1) targetList.push(wordLower);
    } else if (action === 'remove') {
      if (existingIdx !== -1) targetList.splice(existingIdx, 1);
    } else {
      // toggle
      if (existingIdx === -1) {
        targetList.push(wordLower);
      } else {
        targetList.splice(existingIdx, 1);
      }
    }

    saveUserState(state);

    sendJson(res, 200, {
      ok: true,
      word: rawWord,
      isStarred: state.starredWords.includes(wordLower),
      isMistake: state.mistakeWords.includes(wordLower),
      starredCount: state.starredWords.length,
      mistakeCount: state.mistakeWords.length
    });
    return;
  }

  // 10. GET /api/vocab/lookup
  if (method === 'GET' && pathname === '/api/vocab/lookup') {
    const rawQuery = String(query.get('word') || '').trim();
    const cleanQuery = rawQuery
      .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const cleanLower = cleanQuery.toLowerCase();

    if (!cleanLower) {
      sendJson(res, 200, {
        found: false,
        query: rawQuery,
        matchedWord: null,
        ukphone: '',
        usphone: '',
        pos: '',
        trans: [],
        phrases: [],
        sentences: [],
        tags: [],
        books: [],
        synonymGroup: null,
        fsrs: fsrs.createDefaultRecord(),
        isStarred: false,
        isMistake: false
      });
      return;
    }

    const vIndex = ensureVocabIndex();
    const candidates = generateStemCandidates(cleanLower);

    let matchedEntry = null;
    for (const cand of candidates) {
      const hit = vIndex.wordIndex.get(cand);
      if (hit) {
        matchedEntry = hit;
        break;
      }
    }

    let synonymGroup = matchedEntry ? matchedEntry.synonymGroup : null;
    if (!synonymGroup) {
      for (const cand of candidates) {
        const synHit = vIndex.synonymIndex.get(cand);
        if (synHit) {
          synonymGroup = synHit;
          break;
        }
      }
    }

    if (matchedEntry) {
      const matchedLower = matchedEntry.word.toLowerCase();
      sendJson(res, 200, {
        found: true,
        query: rawQuery,
        matchedWord: matchedEntry.word,
        ukphone: matchedEntry.ukphone || '',
        usphone: matchedEntry.usphone || '',
        pos: matchedEntry.pos || '',
        trans: matchedEntry.trans || [],
        phrases: matchedEntry.phrases || [],
        sentences: matchedEntry.sentences || [],
        tags: matchedEntry.tags || [],
        books: matchedEntry.books || [],
        synonymGroup: synonymGroup || null,
        fsrs: getWordRecord(state, matchedLower),
        isStarred: state.starredWords.includes(matchedLower),
        isMistake: state.mistakeWords.includes(matchedLower)
      });
      return;
    }

    // Fallback hit if the word exists in synonyms_master.json even before all vocab books finish building
    if (synonymGroup) {
      sendJson(res, 200, {
        found: true,
        query: rawQuery,
        matchedWord: cleanQuery,
        ukphone: '',
        usphone: '',
        pos: '',
        trans: synonymGroup.meaning ? [synonymGroup.meaning] : [],
        phrases: [],
        sentences: [],
        tags: [synonymGroup.category || '同义替换核心词'],
        books: [],
        synonymGroup,
        fsrs: getWordRecord(state, cleanLower),
        isStarred: state.starredWords.includes(cleanLower),
        isMistake: state.mistakeWords.includes(cleanLower)
      });
      return;
    }

    sendJson(res, 200, {
      found: false,
      query: rawQuery,
      matchedWord: null,
      ukphone: '',
      usphone: '',
      pos: '',
      trans: [],
      phrases: [],
      sentences: [],
      tags: [],
      books: [],
      synonymGroup: null,
      fsrs: getWordRecord(state, cleanLower),
      isStarred: state.starredWords.includes(cleanLower),
      isMistake: state.mistakeWords.includes(cleanLower)
    });
    return;
  }

  // 11. GET /api/synonyms
  if (method === 'GET' && pathname === '/api/synonyms') {
    const groups = loadSynonymsGroups();
    const { contrastSets = [], wordPairs = [] } = loadJsonDynamic('data/paraphrase_drills.json', () => ({}));
    sendJson(res, 200, { groups, contrastSets, wordPairs });
    return;
  }

  // 12. GET /api/labs/:labName
  const labMatch = pathname.match(/^\/api\/labs\/([^/]+)$/);
  if (method === 'GET' && labMatch) {
    const labName = decodeURIComponent(labMatch[1]).toLowerCase();
    const spec = Object.hasOwn(LAB_FILE_MAP, labName) && LAB_FILE_MAP[labName];
    if (!spec) {
      sendJson(res, 404, { ok: false, error: `Unknown lab module: ${labName}` });
      return;
    }

    const rawData = loadJsonDynamic(spec.file, spec.fallback);
    if (labName === 'reading' && Array.isArray(rawData)) {
      sendJson(res, 200, { passages: rawData });
      return;
    }
    if (labName === 'listening' && Array.isArray(rawData)) {
      sendJson(res, 200, { units: rawData });
      return;
    }
    if (labName === 'sentence-surgery' && Array.isArray(rawData)) {
      sendJson(res, 200, { sentences: rawData });
      return;
    }
    sendJson(res, 200, rawData);
    return;
  }

  // 13. POST /api/writing/analyze
  if (method === 'POST' && pathname === '/api/writing/analyze') {
    const body = requestBody;
    const taskType = body.taskType === 'task1' ? 'task1' : 'task2';
    const promptId = body.promptId ? String(body.promptId).trim() : null;
    const text = typeof body.text === 'string' ? body.text : '';

    const writingStudio = loadJsonDynamic('data/labs/writing_studio.json', () => ({ chinglishUpgrades: [] }));
    const chinglishUpgrades = Array.isArray(writingStudio.chinglishUpgrades)
      ? writingStudio.chinglishUpgrades
      : [];

    const awlBookData = loadJsonDynamic('data/vocab/stage3_awl_academic.json', () => []);
    const awlWords = Array.isArray(awlBookData) ? awlBookData : [];

    const diagnostic = analyzeWriting({
      taskType,
      promptId,
      text,
      chinglishUpgrades,
      writingStudio,
      awlWords
    });

    const shouldSave = Boolean(reqUser.storagePath && body.preview !== true && text.trim());
    if (promptId && shouldSave) {
      const prevDraft = state.essayDrafts[promptId] || {};
      if (!Object.hasOwn(state.essayDrafts, promptId) && Object.keys(state.essayDrafts).length >= 64) {
        throw httpError(400, '草稿数已达上限，请先整理草稿。');
      }
      state.essayDrafts[promptId] = {
        firstDraft: typeof body.firstDraft === 'string' ? body.firstDraft : (prevDraft.firstDraft || ''),
        promptId,
        taskType,
        text,
        lastScores: diagnostic.scores,
        wordCount: diagnostic.metrics.wordCount,
        updatedAt: new Date().toISOString()
      };
    }

    if (shouldSave) {
      markStudiedToday(state);
      saveUserState(state);
    }

    sendJson(res, 200, diagnostic);
    return;
  }

  if (pathname === '/api/user/benchmarks' && (method === 'GET' || method === 'POST')) {
    if (method === 'POST') {
      state.benchmarks = updateBenchmarks(state.benchmarks, requestBody, today);
      saveUserState(state);
    }
    sendJson(res, 200, { records: state.benchmarks, today });
    return;
  }

  if (pathname === '/api/user/checkpoints') {
    if (method === 'GET') {
      sendJson(res, 200, checkpoints.getCheckpoint(state, query.get('id')));
      return;
    }
    if (method === 'POST') {
      const { result, changed } = checkpoints.submitCheckpoint(state, requestBody, today);
      if (changed) {
        markStudiedToday(state);
        saveUserState(state);
      }
      sendJson(res, 200, result);
      return;
    }
  }

  if (method === 'POST' && pathname === '/api/user/practice') {
    if (requestBody.skill === 'checkpoint' &&
        (!requestBody.retry || !Object.hasOwn(state.checkpoints, requestBody.unitId))) {
      throw httpError(400, '请先完成初次测试。');
    }
    if (requestBody.action === 'diagnosticDraft') {
      const answers = requestBody.answers;
      if (!answers || Array.isArray(answers) || typeof answers !== 'object' ||
          Object.entries(answers).some(([key, value]) => !/^\d{1,2}$/.test(key) || !Number.isInteger(value) || value < -1 || value > 8)) {
        throw httpError(400, '摸底题答案格式无效。');
      }
      state.diagnosticDraft = Object.keys(answers).length ? answers : null;
      saveUserState(state);
      sendJson(res, 200, { ok: true, answers: state.diagnosticDraft });
      return;
    }
    if (requestBody.action === 'minutes') {
      if (![15, 30, 60].includes(requestBody.minutes)) throw httpError(400, '请选择学习时长。');
      state.learning.minutes = requestBody.minutes;
      saveUserState(state);
    } else if (recordPractice(state.learning, requestBody, today)) {
      markStudiedToday(state);
      saveUserState(state);
    }
    sendJson(res, 200, { ok: true, today, learning: state.learning });
    return;
  }

  // 14. GET /api/user/state
  if (method === 'GET' && pathname === '/api/user/state') {
    const todayTasks = state.dailyTasksByDate[today] || createDefaultDailyTasks();
    const streakDays = computeStreakDays(state.studyDays);
    if (query.get('view') === 'app') {
      const { vocabProgress, wordBookHints, benchmarks, ...client } = state;
      sendJson(res, 200, { ok: true, userState: client, today, todayTasks, streakDays });
      return;
    }
    const { benchmarks, ...snapshot } = state;
    sendJson(res, 200, {
      ok: true,
      ...snapshot,
      userState: snapshot,
      today,
      todayTasks,
      streakDays
    });
    return;
  }

  // 15. POST /api/user/progress
  if (method === 'POST' && pathname === '/api/user/progress') {
    const body = requestBody;
    const action = String(body.action || '').trim();

    const VALID_ACTIONS = new Set([
      'completeLesson',
      'uncompleteLesson',
      'saveDiagnostic',
      'selectPlan',
      'toggleDailyTask',
      'addDailyTask',
      'savePracticeResult',
      'saveEssayDraft',
      'toggleNotebookWord'
    ]);

    if (!VALID_ACTIONS.has(action)) {
      sendJson(res, 400, { ok: false, error: `Unsupported user progress action: "${action}"` });
      return;
    }

    if (action === 'completeLesson') {
      const lessonId = String(body.lessonId || '').trim();
      if (lessonId) {
        if (!state.completedLessons.includes(lessonId)) {
          state.completedLessons.push(lessonId);
        }
        if (body.quizScore !== undefined && body.quizScore !== null) {
          state.lessonQuizScores[lessonId] = body.quizScore;
        }
        markStudiedToday(state);
      }
    } else if (action === 'uncompleteLesson') {
      const lessonId = String(body.lessonId || '').trim();
      state.completedLessons = state.completedLessons.filter(id => id !== lessonId);
    } else if (action === 'saveDiagnostic') {
      const payload = (body.result && typeof body.result === 'object') ? body.result : body;
      const { action: _ignored, ...rest } = payload;
      state.diagnosticDraft = null;
      state.diagnosticResult = {
        ...rest,
        completedAt: new Date().toISOString()
      };
      if (rest.recommendedPlanId && typeof rest.recommendedPlanId === 'string') {
        state.selectedPlanId = rest.recommendedPlanId;
      }
      markStudiedToday(state);
    } else if (action === 'selectPlan') {
      const planId = String(body.planId || '').trim();
      if (planId) {
        state.selectedPlanId = planId;
      }
    } else if (action === 'toggleDailyTask') {
      const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ? String(body.date) : today;
      if (!Array.isArray(state.dailyTasksByDate[targetDate])) {
        state.dailyTasksByDate[targetDate] = createDefaultDailyTasks();
      }
      const taskId = String(body.taskId || '').trim();
      const task = state.dailyTasksByDate[targetDate].find(t => t.id === taskId);
      if (task) {
        task.done = typeof body.done === 'boolean' ? body.done : !task.done;
        if (task.done) {
          markStudiedToday(state);
        }
      }
    } else if (action === 'addDailyTask') {
      const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ? String(body.date) : today;
      if (!Array.isArray(state.dailyTasksByDate[targetDate])) {
        state.dailyTasksByDate[targetDate] = createDefaultDailyTasks();
      }
      const title = String(body.title || '').trim();
      if (title && state.dailyTasksByDate[targetDate].length >= 30) throw httpError(400, '每日最多 30 项学习任务。');
      if (title) {
        state.dailyTasksByDate[targetDate].push({
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          module: String(body.module || 'custom').trim(),
          done: false
        });
      }
    } else if (action === 'savePracticeResult') {
      const { action: _ignored, ...practicePayload } = body;
      state.practiceHistory.push({
        id: `prac_${Date.now()}`,
        ...practicePayload,
        completedAt: new Date().toISOString()
      });
      if (state.practiceHistory.length > 250) {
        state.practiceHistory = state.practiceHistory.slice(-250);
      }
      markStudiedToday(state);
    } else if (action === 'saveEssayDraft') {
      const draftKey = String(body.promptId || 'free_practice').trim();
      const prevDraft = state.essayDrafts[draftKey] || {};
      const draftText = typeof body.text === 'string' ? body.text : (prevDraft.text || '');
      if (!Object.hasOwn(state.essayDrafts, draftKey) && Object.keys(state.essayDrafts).length >= 64) {
        throw httpError(400, '草稿数已达上限，请先整理草稿。');
      }
      state.essayDrafts[draftKey] = {
        firstDraft: typeof body.firstDraft === 'string' ? body.firstDraft : (prevDraft.firstDraft || ''),
        promptId: draftKey,
        taskType: body.taskType === 'task1' ? 'task1' : (body.taskType || prevDraft.taskType || 'task2'),
        text: draftText,
        lastScores: body.scores || body.lastScores || prevDraft.lastScores || null,
        updatedAt: new Date().toISOString()
      };
      if (draftText.trim()) {
        markStudiedToday(state);
      }
    } else if (action === 'toggleNotebookWord') {
      const wordLower = String(body.word || '').trim().toLowerCase();
      if (wordLower) {
        const listType = String(body.listType || 'starred').toLowerCase();
        const targetList = (listType === 'mistake' || listType === 'mistakes')
          ? state.mistakeWords
          : state.starredWords;
        const idx = targetList.indexOf(wordLower);
        if (body.mode === 'add') {
          if (idx === -1) targetList.push(wordLower);
        } else if (body.mode === 'remove') {
          if (idx !== -1) targetList.splice(idx, 1);
        } else if (idx === -1) {
          targetList.push(wordLower);
        } else {
          targetList.splice(idx, 1);
        }
        if (body.bookId && !String(body.bookId).startsWith('_')) {
          state.wordBookHints[wordLower] = String(body.bookId).trim();
        }
      }
    }

    saveUserState(state);
    const todayTasks = state.dailyTasksByDate[today] || createDefaultDailyTasks();
    const streakDays = computeStreakDays(state.studyDays);

    const { benchmarks, ...standard } = state;
    const { vocabProgress, wordBookHints, ...client } = standard;
    sendJson(res, 200, {
      ok: true,
      userState: query.get('view') === 'app' ? client : standard,
      todayTasks,
      streakDays
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: `API endpoint not found: ${method} ${pathname}` });
}

// ============================================================================
// 7. Static File Server (public/) with Path Traversal Protection
// ============================================================================

function handleStaticRequest(req, res, parsedUrl) {
  const method = req.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(parsedUrl.pathname);
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (decodedPath.includes('\0')) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const relativeReq = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^[/\\]+/, '');
  const safeTarget = path.resolve(PUBLIC_DIR, relativeReq);

  // Strict path traversal guard
  if (safeTarget !== PUBLIC_DIR && !safeTarget.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  let targetFile = safeTarget;
  let stat = null;
  try {
    stat = fs.statSync(targetFile);
    if (stat.isDirectory()) {
      targetFile = path.join(targetFile, 'index.html');
      stat = fs.statSync(targetFile);
    }
  } catch (_) {
    stat = null;
  }

  // SPA fallback for extensionless client routes if index.html exists
  if (!stat && !path.extname(targetFile)) {
    const indexFallback = path.join(PUBLIC_DIR, 'index.html');
    try {
      const idxStat = fs.statSync(indexFallback);
      if (idxStat.isFile()) {
        targetFile = indexFallback;
        stat = idxStat;
      }
    } catch (_) {
      stat = null;
    }
  }

  if (!stat || !stat.isFile()) {
    if (relativeReq === 'index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>IELTS 8.0 Academy</title></head><body><h1>IELTS 8.0 本地学习平台后端已就绪</h1><p>前端界面资源加载中...</p></body></html>');
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(targetFile).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  const headers = {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Cache-Control': ext === '.mp3' ? 'public, max-age=86400' : 'no-cache'
  };
  let range;
  if (ext === '.mp3') {
    headers['Accept-Ranges'] = 'bytes';
    const bytes = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (bytes && (bytes[1] || bytes[2])) {
      const start = bytes[1] ? Number(bytes[1]) : Math.max(0, stat.size - Number(bytes[2]));
      const end = bytes[1] && bytes[2] ? Math.min(Number(bytes[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + stat.size });
        res.end();
        return;
      }
      range = { start, end };
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
      headers['Content-Length'] = end - start + 1;
    }
  }
  res.writeHead(range ? 206 : 200, headers);

  if (method === 'HEAD') {
    res.end();
    return;
  }

  const stream = fs.createReadStream(targetFile, range);
  res.on('close', () => stream.destroy());
  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end();
  });
  stream.pipe(res);
}

// ============================================================================
// 8. HTTP Server Instance & Lifecycle Exports
// ============================================================================

const server = http.createServer(async (req, res) => {
  try {
    httpPolicy.setHeaders(res);
    const parsedUrl = new URL(req.url || '/', 'http://localhost');

    if (parsedUrl.pathname === '/api' || parsedUrl.pathname.startsWith('/api/')) {
      await handleApiRequest(req, res, parsedUrl);
    } else {
      handleStaticRequest(req, res, parsedUrl);
    }
  } catch (err) {
    const statusCode = err && err.statusCode ? err.statusCode : 500;
    if (!res.headersSent) {
      if (statusCode === 429) res.setHeader('Retry-After', '60');
      sendJson(res, statusCode, {
        ok: false, error: err.publicMessage || (statusCode === 500 ? '暂时无法处理请求，请稍后重试。' : '请求参数无效。')
      });
    } else {
      res.end();
    }
  }
});

server.headersTimeout = 15000;
server.requestTimeout = 30000;
server.keepAliveTimeout = 5000;
server.maxRequestsPerSocket = 200;

function startServer(port = PORT, host = process.env.HOST || '127.0.0.1') {
  return new Promise((resolve, reject) => {
    const onError = err => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      const addr = server.address();
      const actualPort = (addr && typeof addr === 'object') ? addr.port : port;
      console.log(`[IELTS 8.0 Academy] Local server running at http://localhost:${actualPort}`);
      resolve(server);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

if (require.main === module) {
  startServer(PORT).catch(err => {
    console.error('[IELTS 8.0 Academy] Failed to start server:', err.message);
    process.exitCode = 1;
  });
}

module.exports = {
  server,
  startServer
};
