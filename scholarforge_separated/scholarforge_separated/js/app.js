if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

const STORAGE_KEY = 'scholarforge_wvsu_state_v1';
let appState = {
  title: '',
  rawText: '',
  summary: [],
  concepts: [],
  flashcards: [],
  quiz: [],
  quizSubmitted: false,
  bestQuizScore: null
};

let currentCardIdx = 0;
let isCardFlipped = false;
let showUnmasteredOnly = false;
let uploadedFilesHistory = [];

const SAMPLE_MATERIALS = {
  biology: {
    title: "BIO 101 — Cellular Respiration & Organelles",
    text: `Cellular Respiration: The metabolic pathway that breaks down glucose to produce adenosine triphosphate (ATP), the primary energy currency of the cell.
Mitochondria: Double-membraned organelles known as the powerhouse of the cell because they generate most of the cell's supply of ATP through oxidative phosphorylation.
Glycolysis: The first stage of cellular respiration occurring in the cytoplasm, where one molecule of glucose is split into two molecules of pyruvate, yielding a net gain of 2 ATP and 2 NADH.
Krebs Cycle: Also called the citric acid cycle, this stage takes place in the mitochondrial matrix and completes the breakdown of pyruvate derivatives into carbon dioxide while generating NADH and FADH2.
Electron Transport Chain: A series of protein complexes embedded in the inner mitochondrial membrane that uses electrons from NADH and FADH2 to pump protons and drive ATP synthase.
Photosynthesis: The process used by plants and autotrophs to convert light energy into chemical energy stored in glucose molecules within chloroplasts.
Chloroplast: A plastid organelle containing chlorophyll where light-dependent reactions and the Calvin cycle occur.
Osmosis: The passive diffusion of water molecules across a selectively permeable membrane from an area of lower solute concentration to higher solute concentration.`
  },
  history: {
    title: "HIST 202 — Philippine Heritage & World History",
    text: `West Visayas State University: A premier public research university in Iloilo City, Philippines, rooted in excellence, integrity, and service since its founding as Iloilo Normal School in 1902.
Industrial Revolution: The transition to new manufacturing processes in Great Britain, continental Europe, and the United States between roughly 1760 and 1840, shifting economies from agrarian handicrafts to mechanized factory production.
Treaty of Versailles: The 1919 peace treaty that formally ended World War I between Germany and the Allied Powers, imposing heavy reparations and territorial losses on Germany.
League of Nations: An international organization founded in 1920 after the Paris Peace Conference to resolve international disputes peacefully.
Marshall Plan: Officially the European Recovery Program enacted in 1948, providing over 13 billion dollars in United States economic aid to rebuild Western European economies after World War II.
Cold War: A prolonged period of geopolitical tension between the United States and the Soviet Union and their respective allies from 1947 until the dissolution of the USSR in 1991.
Containment Policy: A United States foreign policy strategy formulated by George Kennan aimed at preventing the spread of communism abroad during the Cold War.`
  },
  cs: {
    title: "CS 301 — Data Structures & Algorithm Complexity",
    text: `Big O Notation: A mathematical notation used in computer science to describe the upper bound of an algorithm's time or space complexity as input size grows toward infinity.
Binary Search: An efficient divide-and-conquer search algorithm that finds the position of a target value within a sorted array in O(log n) time complexity.
Hash Table: A data structure that implements an associative array mapping keys to values using a hash function to compute an index into an array of buckets in average O(1) lookup time.
Depth-First Search: A graph and tree traversal algorithm that explores as far as possible along each branch before backtracking, typically implemented using recursion or an explicit stack.
Breadth-First Search: A graph traversal algorithm that explores all neighbor nodes at the present depth prior to moving on to nodes at the next depth level, utilizing a queue data structure.
Dynamic Programming: An algorithmic optimization technique that solves complex problems by breaking them down into overlapping subproblems and storing their solutions via memoization or tabulation.
Dijkstra's Algorithm: A greedy shortest-path algorithm that finds the minimum distance from a single source node to all other nodes in a weighted graph with non-negative edge weights.`
  }
};

document.addEventListener('DOMContentLoaded', () => {
  setupFileHandlers();
  updateWordCount();

  document.getElementById('source-text').addEventListener('input', updateWordCount);

  document.addEventListener('keydown', (e) => {
    const flashcardsVisible = !document.getElementById('panel-flashcards').classList.contains('hidden');
    const wrapperVisible = !document.getElementById('reviewer-content-wrapper').classList.contains('hidden');
    if (!wrapperVisible || !flashcardsVisible) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;

    if (e.code === 'Space') {
      e.preventDefault();
      flipCurrentCard();
    } else if (e.code === 'ArrowRight') {
      nextCard();
    } else if (e.code === 'ArrowLeft') {
      prevCard();
    }
  });

  restoreFromLocalStorage();
});

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  const colors = {
    info: 'bg-espresso-900 text-[#F5EFE2] border-gold-500/50',
    success: 'bg-emerald-950 text-emerald-200 border-emerald-500/60',
    error: 'bg-rose-950 text-rose-200 border-rose-500/60'
  };
  toast.className = `pointer-events-auto px-4 py-3 rounded-xl shadow-2xl border text-xs sm:text-sm font-medium backdrop-blur-md transition-all duration-300 translate-y-2 opacity-0 ${colors[type] || colors.info}`;
  toast.textContent = message;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.remove('translate-y-2', 'opacity-0'));
  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3400);
}

function togglePasteDrawer() {
  const box = document.getElementById('paste-editor-box');
  box.classList.toggle('hidden');
}

function triggerFormatUpload(fmt) {
  document.querySelectorAll('.fmt-pill').forEach(btn => {
    if (btn.dataset.fmt === fmt) {
      btn.className = 'fmt-pill px-3 py-1 rounded-md text-xs font-semibold tracking-wider border border-[#E8C97A] bg-gold-500/20 text-[#F5E6BE] transition';
    } else {
      btn.className = 'fmt-pill px-3 py-1 rounded-md text-xs font-semibold tracking-wider border border-gold-500/30 bg-espresso-950/60 text-[#D4C7AD] hover:border-gold-400 transition';
    }
  });
  const input = document.getElementById('file-input');
  input.click();
}

function updateWordCount() {
  const text = document.getElementById('source-text').value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  document.getElementById('word-count-badge').textContent = `${words.toLocaleString()} words`;
}

function updateFileStatusRows(fileName, detailText) {
  uploadedFilesHistory.unshift({ name: fileName, detail: detailText });
  if (uploadedFilesHistory.length > 2) uploadedFilesHistory.length = 2;

  const row1 = uploadedFilesHistory[0];
  const row2 = uploadedFilesHistory[1];

  if (row1) {
    document.getElementById('file-row-1-name').textContent = `${row1.name} (${row1.detail})`;
  }
  if (row2) {
    document.getElementById('file-row-2-name').textContent = `${row2.name} (${row2.detail})`;
  }
}

function loadSampleMaterial(key) {
  const sample = SAMPLE_MATERIALS[key];
  if (!sample) return;
  document.getElementById('reviewer-title').value = sample.title;
  document.getElementById('source-text').value = sample.text;
  updateWordCount();
  updateFileStatusRows(sample.title, 'Sample Deck');
  handleGenerateReviewer();
}

function setupFileHandlers() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('border-[#E8C97A]', 'bg-gold-500/10');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('border-[#E8C97A]', 'bg-gold-500/10');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('border-[#E8C97A]', 'bg-gold-500/10');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processUploadedFile(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
      processUploadedFile(e.target.files[0]);
    }
  });
}

async function processUploadedFile(file) {
  const titleInput = document.getElementById('reviewer-title');
  if (!titleInput.value.trim()) {
    titleInput.value = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
  }

  const ext = file.name.split('.').pop().toLowerCase();
  // Highlight matching format pill
  document.querySelectorAll('.fmt-pill').forEach(btn => {
    if (btn.dataset.fmt === ext) {
      btn.className = 'fmt-pill px-3 py-1 rounded-md text-xs font-semibold tracking-wider border border-[#E8C97A] bg-gold-500/20 text-[#F5E6BE] transition';
    } else {
      btn.className = 'fmt-pill px-3 py-1 rounded-md text-xs font-semibold tracking-wider border border-gold-500/30 bg-espresso-950/60 text-[#D4C7AD] hover:border-gold-400 transition';
    }
  });

  try {
    let extractedText = '';
    if (ext === 'pdf') {
      extractedText = await extractTextFromPDF(file);
    } else if (ext === 'json') {
      extractedText = parseJSONToStudyText(await file.text());
    } else if (ext === 'csv') {
      extractedText = parseCSVToStudyText(await file.text());
    } else {
      extractedText = await file.text();
    }

    if (!extractedText || !extractedText.trim()) {
      throw new Error('No readable text could be extracted from this file.');
    }

    document.getElementById('source-text').value = extractedText.trim();
    updateWordCount();
    updateFileStatusRows(file.name, `${Math.max(1, Math.round(file.size / 1024))} KB`);
    showToast(`Parsed "${file.name}" successfully!`, 'success');
    handleGenerateReviewer();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Failed to parse uploaded file.', 'error');
  }
}

async function extractTextFromPDF(file) {
  if (!window.pdfjsLib) {
    throw new Error('PDF.js unavailable. Please paste text or use TXT/MD/CSV/JSON.');
  }
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    fullText.push(content.items.map(item => item.str).join(' '));
  }
  return fullText.join('\n\n');
}

function parseJSONToStudyText(raw) {
  const data = JSON.parse(raw);
  const lines = [];
  function walk(node) {
    if (Array.isArray(node)) {
      node.forEach(item => walk(item));
    } else if (node && typeof node === 'object') {
      const keys = Object.keys(node);
      const termKey = keys.find(k => /^(term|question|front|concept|title|name|word)$/i.test(k));
      const defKey = keys.find(k => /^(definition|answer|back|description|explanation|meaning|value)$/i.test(k));
      if (termKey && defKey) {
        lines.push(`${node[termKey]}: ${node[defKey]}`);
      } else {
        for (const [k, v] of Object.entries(node)) {
          if (typeof v === 'string' || typeof v === 'number') {
            lines.push(`${k}: ${v}`);
          } else {
            walk(v);
          }
        }
      }
    } else if (typeof node === 'string') {
      lines.push(node);
    }
  }
  walk(data);
  return lines.join('\n');
}

function parseCSVToStudyText(raw) {
  const rows = raw.split(/\r?\n/).filter(r => r.trim().length > 0);
  const parsedLines = [];
  rows.forEach((row, idx) => {
    const cols = row.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || row.split(',');
    const cleaned = cols.map(c => c.replace(/^"|"$/g, '').trim()).filter(Boolean);
    if (idx === 0 && cleaned.length >= 2 && /^(term|question|front|concept)$/i.test(cleaned[0])) return;
    if (cleaned.length >= 2) {
      parsedLines.push(`${cleaned[0]}: ${cleaned.slice(1).join(' — ')}`);
    } else if (cleaned.length === 1) {
      parsedLines.push(cleaned[0]);
    }
  });
  return parsedLines.join('\n');
}

function handleGenerateReviewer() {
  const rawText = document.getElementById('source-text').value.trim();
  if (rawText.length < 30) {
    document.getElementById('paste-editor-box').classList.remove('hidden');
    showToast('Upload a file, choose a sample deck, or paste at least a few sentences.', 'error');
    return;
  }

  const title = document.getElementById('reviewer-title').value.trim() || 'WVSU Study Reviewer';
  const maxCards = parseInt(document.getElementById('opt-max-cards').value, 10) || 15;
  const maxQuiz = parseInt(document.getElementById('opt-max-quiz').value, 10) || 10;

  const generated = analyzeAndBuildStudyData(title, rawText, maxCards, maxQuiz);

  appState = {
    title: generated.title,
    rawText: rawText,
    summary: generated.summary,
    concepts: generated.concepts,
    flashcards: generated.flashcards,
    quiz: generated.quiz,
    quizSubmitted: false,
    bestQuizScore: null
  };

  currentCardIdx = 0;
  isCardFlipped = false;
  showUnmasteredOnly = false;

  saveToLocalStorage();
  renderReviewerWorkspace();
  showToast('Interactive reviewer generated & ready for offline download!', 'success');
}

function analyzeAndBuildStudyData(title, text, maxCards, maxQuiz) {
  const cleanLines = text
    .split(/\r?\n/)
    .map(line => line.replace(/^#+\s*/, '').replace(/^[-*•]\s+/, '').trim())
    .filter(line => line.length > 0);

  const concepts = [];
  const seenTerms = new Set();

  cleanLines.forEach((line) => {
    const match = line.match(/^([A-Za-z0-9\s()/'-]{2,65}?)\s*(?::|—|–|\s-\s)\s+(.{15,})$/);
    if (match) {
      const term = match[1].trim();
      const def = match[2].trim();
      const norm = term.toLowerCase();
      if (!seenTerms.has(norm) && term.split(' ').length <= 8) {
        seenTerms.add(norm);
        concepts.push({
          id: 'c_' + concepts.length,
          term: term,
          definition: def,
          category: 'Core Definition'
        });
      }
    }
  });

  const allSentences = text
    .replace(/\r?\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length >= 25 && s.length <= 360);

  allSentences.forEach((sentence) => {
    if (concepts.length >= Math.max(maxCards, maxQuiz) + 8) return;
    const defMatch = sentence.match(/^([A-Z][A-Za-z0-9\s'-]{2,45}?)\s+(?:is|are|refers to|means|represents|describes)\s+(.{15,})$/);
    if (defMatch) {
      const term = defMatch[1].trim();
      const norm = term.toLowerCase();
      if (!seenTerms.has(norm) && term.split(' ').length <= 6) {
        seenTerms.add(norm);
        concepts.push({
          id: 'c_' + concepts.length,
          term: term,
          definition: sentence,
          category: 'Key Concept'
        });
      }
    }
  });

  if (concepts.length < Math.min(6, maxCards)) {
    const stopWords = new Set(['the', 'and', 'that', 'have', 'for', 'not', 'with', 'you', 'this', 'but', 'his', 'from', 'they', 'say', 'her', 'she', 'will', 'one', 'all', 'would', 'there', 'their', 'what', 'out', 'about', 'who', 'get', 'which', 'when', 'make', 'can', 'like', 'time', 'just', 'know', 'take', 'into', 'year', 'your', 'some', 'could', 'them', 'see', 'other', 'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back', 'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even', 'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most', 'are', 'was', 'were', 'been', 'being', 'has', 'had', 'does', 'did']);

    allSentences.forEach((sentence) => {
      if (concepts.length >= Math.max(maxCards, maxQuiz)) return;
      const words = sentence.replace(/[^A-Za-z0-9\s-]/g, '').split(/\s+/);
      const candidate = words.find(w => w.length >= 5 && !stopWords.has(w.toLowerCase()));
      if (candidate) {
        const term = candidate.charAt(0).toUpperCase() + candidate.slice(1);
        const norm = term.toLowerCase();
        if (!seenTerms.has(norm)) {
          seenTerms.add(norm);
          concepts.push({
            id: 'c_' + concepts.length,
            term: `Concept: ${term}`,
            definition: sentence,
            category: 'Study Note'
          });
        }
      }
    });
  }

  const summary = allSentences.slice(0, Math.min(4, Math.max(2, Math.ceil(allSentences.length * 0.25))));
  if (summary.length === 0 && concepts.length > 0) {
    concepts.slice(0, 4).forEach(c => summary.push(`${c.term}: ${c.definition}`));
  }

  const flashcards = concepts.slice(0, maxCards).map((c, idx) => ({
    id: 'fc_' + idx,
    front: c.term,
    back: c.definition,
    mastered: false
  }));

  const quizPool = concepts.slice(0, Math.max(maxQuiz, 4));
  const quiz = [];

  quizPool.slice(0, maxQuiz).forEach((item, idx) => {
    const makeFIB = (idx % 3 === 2) && !item.term.startsWith('Concept:');

    if (makeFIB) {
      const cleanAnswer = item.term.replace(/^Concept:\s*/i, '').trim();
      let promptText = item.definition;
      const regex = new RegExp(`\\b${escapeRegExp(cleanAnswer)}\\b`, 'i');
      if (regex.test(promptText)) {
        promptText = promptText.replace(regex, '________');
      } else {
        promptText = `What term is defined as: "${item.definition}"`;
      }

      quiz.push({
        id: 'q_' + idx,
        type: 'fib',
        question: promptText,
        answer: cleanAnswer,
        explanation: `${cleanAnswer}: ${item.definition}`,
        userAnswer: ''
      });
    } else {
      const distractors = concepts
        .filter(other => other.id !== item.id)
        .map(other => other.definition)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);

      const fallbackDistractors = [
        "A secondary regulatory mechanism unrelated to primary energy transfer.",
        "An external environmental variable that inhibits standard system equilibrium.",
        "A structural byproduct formed exclusively under anaerobic conditions."
      ];
      while (distractors.length < 3) {
        distractors.push(fallbackDistractors[distractors.length % fallbackDistractors.length]);
      }

      const options = [item.definition, ...distractors].sort(() => Math.random() - 0.5);

      quiz.push({
        id: 'q_' + idx,
        type: 'mcq',
        question: `Which statement best describes "${item.term.replace(/^Concept:\s*/i, '')}"?`,
        options: options,
        answer: item.definition,
        explanation: `${item.term.replace(/^Concept:\s*/i, '')} — ${item.definition}`,
        userAnswer: ''
      });
    }
  });

  return { title, summary, concepts, flashcards, quiz };
}

function renderReviewerWorkspace() {
  document.getElementById('btn-download-offline').disabled = false;
  document.getElementById('btn-mini-export').disabled = false;
  document.getElementById('window-doc-title').textContent = appState.title;
  document.getElementById('banner-helper-caption').textContent =
    `Ready: "${appState.title}" (${appState.concepts.length} concepts, ${appState.flashcards.length} cards, ${appState.quiz.length} quiz items).`;

  document.getElementById('active-reviewer-meta').classList.remove('hidden');
  document.getElementById('active-reviewer-meta').classList.add('flex');
  document.getElementById('reviewer-content-wrapper').classList.remove('hidden');

  document.getElementById('badge-card-count').textContent = `(${appState.flashcards.length})`;
  document.getElementById('badge-quiz-count').textContent = `(${appState.quiz.length})`;

  updateStatsPills();
  renderNotesTab();
  renderFlashcardStage();
  renderQuizTab();
  switchTab('notes');
}

function switchTab(tabName) {
  ['notes', 'flashcards', 'quiz'].forEach(name => {
    const panel = document.getElementById(`panel-${name}`);
    const btn = document.getElementById(`tab-${name}`);
    if (name === tabName) {
      panel.classList.remove('hidden');
      btn.className = 'tab-btn px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition bg-gold-600/35 text-[#F5E6BE] border border-gold-400/50';
    } else {
      panel.classList.add('hidden');
      btn.className = 'tab-btn px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition text-[#C7B99E] hover:text-[#F5E6BE] hover:bg-gold-500/10 border border-transparent';
    }
  });
}

function updateStatsPills() {
  const masteredCount = appState.flashcards.filter(c => c.mastered).length;
  document.getElementById('stat-mastered-pill').textContent = `${masteredCount}/${appState.flashcards.length} Mastered`;
  document.getElementById('stat-quiz-pill').textContent = appState.bestQuizScore !== null ? `Best: ${appState.bestQuizScore}%` : 'Best: —';
}

function renderNotesTab() {
  const summaryEl = document.getElementById('summary-container');
  summaryEl.innerHTML = appState.summary.map(point => `
        <div class="flex items-start gap-2">
          <span class="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#E8C97A] shrink-0"></span>
          <p>${escapeHtml(point)}</p>
        </div>
      `).join('');

  filterConcepts();
}

function filterConcepts() {
  const query = (document.getElementById('notes-search').value || '').toLowerCase().trim();
  const grid = document.getElementById('concepts-grid');
  const filtered = appState.concepts.filter(c =>
    c.term.toLowerCase().includes(query) || c.definition.toLowerCase().includes(query)
  );

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center py-6 text-xs text-[#9E9076]">No concepts matched "${escapeHtml(query)}".</div>`;
    return;
  }

  grid.innerHTML = filtered.map(c => `
        <div class="rounded-xl bg-espresso-950/75 border border-gold-500/25 hover:border-[#E8C97A]/60 p-4 transition">
          <div class="text-[10px] font-semibold uppercase tracking-wider text-[#DFBE6B] mb-1">
            ${escapeHtml(c.category)}
          </div>
          <h4 class="text-sm sm:text-base font-bold text-[#FFF8E7]">${escapeHtml(c.term)}</h4>
          <p class="text-xs sm:text-sm text-[#D4C7AD] mt-1 leading-relaxed">${escapeHtml(c.definition)}</p>
        </div>
      `).join('');
}

// --- Flashcards ---
function getVisibleFlashcards() {
  if (!showUnmasteredOnly) return appState.flashcards;
  const unmastered = appState.flashcards.filter(c => !c.mastered);
  return unmastered.length > 0 ? unmastered : appState.flashcards;
}

function renderFlashcardStage() {
  const cards = getVisibleFlashcards();
  if (cards.length === 0) return;

  if (currentCardIdx >= cards.length) currentCardIdx = 0;
  if (currentCardIdx < 0) currentCardIdx = cards.length - 1;

  const card = cards[currentCardIdx];
  document.getElementById('flashcard-inner').classList.remove('rotate-y-180');
  isCardFlipped = false;

  document.getElementById('card-front-text').textContent = card.front;
  document.getElementById('card-back-text').textContent = card.back;
  document.getElementById('card-progress-text').textContent = `Card ${currentCardIdx + 1} of ${cards.length}`;

  const pill = document.getElementById('card-mastered-pill');
  const labelMastery = document.getElementById('btn-mastery-label');

  if (card.mastered) {
    pill.classList.remove('hidden');
    labelMastery.textContent = 'Mastered (Undo)';
  } else {
    pill.classList.add('hidden');
    labelMastery.textContent = 'Mark as Mastered';
  }
}

function flipCurrentCard() {
  isCardFlipped = !isCardFlipped;
  document.getElementById('flashcard-inner').classList.toggle('rotate-y-180', isCardFlipped);
}

function nextCard() {
  const cards = getVisibleFlashcards();
  currentCardIdx = (currentCardIdx + 1) % cards.length;
  renderFlashcardStage();
}

function prevCard() {
  const cards = getVisibleFlashcards();
  currentCardIdx = (currentCardIdx - 1 + cards.length) % cards.length;
  renderFlashcardStage();
}

function toggleCardMastery() {
  const cards = getVisibleFlashcards();
  const card = cards[currentCardIdx];
  if (!card) return;
  card.mastered = !card.mastered;
  saveToLocalStorage();
  updateStatsPills();
  renderFlashcardStage();
}

function filterUnmasteredCards() {
  const unmastered = appState.flashcards.filter(c => !c.mastered);
  if (!showUnmasteredOnly && unmastered.length === 0) {
    showToast('All cards are already mastered!', 'success');
    return;
  }
  showUnmasteredOnly = !showUnmasteredOnly;
  document.getElementById('btn-filter-unmastered').textContent = showUnmasteredOnly ? 'Show All' : 'Unmastered Only';
  currentCardIdx = 0;
  renderFlashcardStage();
}

function shuffleFlashcards() {
  appState.flashcards.sort(() => Math.random() - 0.5);
  currentCardIdx = 0;
  saveToLocalStorage();
  renderFlashcardStage();
  showToast('Flashcard deck shuffled.', 'info');
}

// --- Quiz ---
function renderQuizTab() {
  const container = document.getElementById('quiz-questions-container');
  const resultBanner = document.getElementById('quiz-result-banner');
  const submitBar = document.getElementById('quiz-submit-bar');

  resultBanner.classList.toggle('hidden', !appState.quizSubmitted);
  submitBar.classList.toggle('hidden', appState.quizSubmitted);

  container.innerHTML = appState.quiz.map((q, idx) => {
    const isGraded = appState.quizSubmitted;
    const isCorrect = isGraded && checkAnswerCorrect(q);

    let borderClass = 'border-gold-500/25';
    if (isGraded) {
      borderClass = isCorrect ? 'border-emerald-500/70' : 'border-rose-500/70';
    }

    let inputAreaHtml = '';
    if (q.type === 'mcq') {
      inputAreaHtml = `<div class="space-y-2 mt-3">` + q.options.map(opt => {
        const selected = q.userAnswer === opt;
        let optStyle = 'bg-espresso-900/75 border-gold-500/25 hover:border-gold-400/60 text-[#E6DEC8]';
        if (isGraded) {
          if (opt === q.answer) {
            optStyle = 'bg-emerald-950/70 border-emerald-500 text-emerald-200 font-semibold';
          } else if (selected && opt !== q.answer) {
            optStyle = 'bg-rose-950/70 border-rose-500 text-rose-200';
          }
        } else if (selected) {
          optStyle = 'bg-gold-500/20 border-[#E8C97A] text-[#FFF8E7] font-medium';
        }

        return `
              <label class="flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition ${optStyle}">
                <input type="radio" name="quiz_${q.id}" value="${escapeHtml(opt)}" ${selected ? 'checked' : ''} ${isGraded ? 'disabled' : ''} onchange="recordQuizAnswer('${q.id}', this.value)" class="mt-0.5 accent-[#E8C97A]" />
                <span class="text-xs sm:text-sm leading-snug">${escapeHtml(opt)}</span>
              </label>
            `;
      }).join('') + `</div>`;
    } else {
      inputAreaHtml = `
            <div class="mt-3">
              <input type="text" value="${escapeHtml(q.userAnswer || '')}" ${isGraded ? 'disabled' : ''} oninput="recordQuizAnswer('${q.id}', this.value)" placeholder="Type the missing key term..." class="w-full px-3.5 py-2 rounded-lg bg-espresso-900 border border-gold-500/35 text-xs sm:text-sm text-[#FFF8E7] placeholder-[#8A7D65] focus:outline-none focus:border-[#E8C97A]" />
            </div>
          `;
    }

    const feedbackHtml = isGraded ? `
          <div class="mt-3 p-3 rounded-lg text-xs leading-relaxed ${isCorrect ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-500/30' : 'bg-rose-950/60 text-rose-200 border border-rose-500/30'}">
            <div class="font-bold uppercase tracking-wider mb-0.5">${isCorrect ? '✓ Correct' : '✕ Expected: ' + escapeHtml(q.answer)}</div>
            <div>${escapeHtml(q.explanation)}</div>
          </div>
        ` : '';

    return `
          <div class="rounded-xl bg-espresso-950/80 border ${borderClass} p-4">
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#E8C97A]">
                Question ${idx + 1} of ${appState.quiz.length}
              </span>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-espresso-900 text-[#B8AA8E] border border-gold-500/20">
                ${q.type === 'mcq' ? 'Multiple Choice' : 'Fill in the Blank'}
              </span>
            </div>
            <p class="text-sm font-semibold text-[#FFF8E7] leading-snug">${escapeHtml(q.question)}</p>
            ${inputAreaHtml}
            ${feedbackHtml}
          </div>
        `;
  }).join('');
}

function recordQuizAnswer(qId, value) {
  const q = appState.quiz.find(item => item.id === qId);
  if (q) {
    q.userAnswer = value;
    saveToLocalStorage();
  }
}

function checkAnswerCorrect(q) {
  if (!q.userAnswer) return false;
  if (q.type === 'mcq') return q.userAnswer.trim() === q.answer.trim();
  const userNorm = q.userAnswer.toLowerCase().replace(/[^a-z0-9]/g, '');
  const ansNorm = q.answer.toLowerCase().replace(/[^a-z0-9]/g, '');
  return userNorm.length > 0 && (userNorm === ansNorm || (ansNorm.length > 4 && userNorm.includes(ansNorm)));
}

function gradeQuiz() {
  const unanswered = appState.quiz.filter(q => !q.userAnswer || !q.userAnswer.trim()).length;
  if (unanswered > 0) {
    showToast(`Please complete all questions (${unanswered} remaining).`, 'error');
    return;
  }

  appState.quizSubmitted = true;
  const correctCount = appState.quiz.filter(checkAnswerCorrect).length;
  const pct = Math.round((correctCount / appState.quiz.length) * 100);

  if (appState.bestQuizScore === null || pct > appState.bestQuizScore) {
    appState.bestQuizScore = pct;
  }

  document.getElementById('quiz-score-headline').textContent = `You scored ${correctCount} / ${appState.quiz.length} (${pct}%)`;
  updateStatsPills();
  saveToLocalStorage();
  renderQuizTab();
  showToast(`Quiz graded: ${pct}%`, pct >= 70 ? 'success' : 'info');
}

function resetQuiz() {
  appState.quizSubmitted = false;
  appState.quiz.forEach(q => {
    q.userAnswer = '';
    if (q.type === 'mcq' && q.options) {
      q.options.sort(() => Math.random() - 0.5);
    }
  });
  saveToLocalStorage();
  renderQuizTab();
}

function saveToLocalStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (e) {
    console.warn('LocalStorage save failed:', e);
  }
}

function restoreFromLocalStorage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved);
    if (parsed && parsed.concepts && parsed.concepts.length > 0) {
      appState = parsed;
      document.getElementById('reviewer-title').value = appState.title || '';
      document.getElementById('source-text').value = appState.rawText || '';
      updateWordCount();
      updateFileStatusRows(appState.title, 'Restored Session');
      renderReviewerWorkspace();
    }
  } catch (e) {
    console.warn('LocalStorage restore failed:', e);
  }
}

function downloadOfflineReviewer() {
  if (!appState.concepts || appState.concepts.length === 0) {
    showToast('Generate a study reviewer first before downloading.', 'error');
    return;
  }

  const safeJsonPayload = JSON.stringify({
    title: appState.title,
    summary: appState.summary,
    concepts: appState.concepts,
    flashcards: appState.flashcards.map(c => ({ ...c, mastered: false })),
    quiz: appState.quiz.map(q => ({ ...q, userAnswer: '' }))
  }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

  const offlineHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(appState.title)} — Offline Study Reviewer</title>
<style>
  :root {
    --bg: #120e0a;
    --surface: #1b150f;
    --surface-alt: #261e15;
    --text: #f5efe2;
    --text-muted: #c7b99e;
    --border: rgba(212, 175, 95, 0.32);
    --gold: #e8c97a;
    --bronze: #5c4928;
    --success: #10b981;
    --success-soft: rgba(6, 78, 59, 0.55);
    --danger: #f43f5e;
    --danger-soft: rgba(136, 19, 55, 0.55);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Georgia, serif;
    background: radial-gradient(circle at top, #241c13 0%, #100c08 100%);
    color: var(--text);
    line-height: 1.55;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }
  header {
    background: rgba(20, 15, 10, 0.92);
    border-bottom: 1px solid var(--border);
    padding: 1.1rem 1.5rem;
    position: sticky;
    top: 0;
    z-index: 20;
  }
  .header-inner {
    max-width: 1024px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  .badge {
    display: inline-block;
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    padding: 0.2rem 0.65rem;
    border-radius: 999px;
    background: rgba(232, 201, 122, 0.14);
    border: 1px solid var(--border);
    color: var(--gold);
  }
  h1 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 1.35rem;
    font-weight: 700;
    color: var(--gold);
    margin-top: 0.25rem;
  }
  button {
    font-family: inherit;
    cursor: pointer;
    border: 1px solid var(--border);
    background: var(--surface-alt);
    color: var(--text);
    padding: 0.55rem 1rem;
    border-radius: 0.75rem;
    font-size: 0.875rem;
    font-weight: 600;
    transition: all 0.15s;
  }
  button:hover { border-color: var(--gold); }
  button.primary {
    background: linear-gradient(180deg, #5c4928, #42331a);
    color: #fff8e7;
    border-color: var(--gold);
  }
  button.success {
    background: #047857;
    color: #fff;
    border-color: #34d399;
  }
  main {
    flex: 1;
    max-width: 1024px;
    width: 100%;
    margin: 0 auto;
    padding: 1.5rem;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 1.5rem;
    border-bottom: 1px solid var(--border);
    padding-bottom: 0.75rem;
  }
  .tab.active {
    background: rgba(232, 201, 122, 0.22);
    color: var(--gold);
    border-color: var(--gold);
  }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 1rem;
    padding: 1.25rem 1.5rem;
    box-shadow: 0 12px 30px rgba(0,0,0,0.45);
    margin-bottom: 1rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 1rem;
  }
  .hidden { display: none !important; }
  .fc-stage {
    perspective: 1000px;
    height: 310px;
    max-width: 680px;
    margin: 1rem auto;
    cursor: pointer;
  }
  .fc-inner {
    position: relative;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
    transition: transform 0.55s cubic-bezier(0.23, 1, 0.32, 1);
  }
  .fc-inner.flipped { transform: rotateY(180deg); }
  .fc-face {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    background: linear-gradient(145deg, #261e14, #17120c);
    border: 2px solid var(--border);
    border-radius: 1.25rem;
    padding: 2rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: center;
  }
  .fc-back {
    transform: rotateY(180deg);
    border-color: var(--gold);
    background: linear-gradient(145deg, #332717, #1c150d);
  }
  .fc-nav {
    max-width: 680px;
    margin: 1rem auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .opt-label {
    display: flex;
    align-items: flex-start;
    gap: 0.65rem;
    padding: 0.75rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    margin-top: 0.5rem;
    cursor: pointer;
    background: var(--bg);
  }
  .opt-correct { background: var(--success-soft) !important; border-color: var(--success) !important; font-weight: 600; }
  .opt-wrong { background: var(--danger-soft) !important; border-color: var(--danger) !important; }
  input[type="text"] {
    width: 100%;
    padding: 0.65rem 0.9rem;
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    font-size: 0.95rem;
    margin-top: 0.5rem;
  }
  .feedback {
    margin-top: 0.75rem;
    padding: 0.75rem 1rem;
    border-radius: 0.75rem;
    font-size: 0.85rem;
  }
  footer {
    text-align: center;
    padding: 1.25rem;
    font-size: 0.75rem;
    color: var(--text-muted);
    border-top: 1px solid var(--border);
  }
</style>
</head>
<body>
  <header>
    <div class="header-inner">
      <div>
        <span class="badge">SCHOLARFORGE &bull; WVSU Offline Reviewer</span>
        <h1 id="doc-title"></h1>
      </div>
      <div>
        <span id="mastery-badge" style="font-size:0.85rem;font-weight:700;color:var(--gold);"></span>
      </div>
    </div>
  </header>

  <main>
    <div class="tabs">
      <button class="tab active" id="btn-tab-notes" onclick="showTab('notes')">Key Concepts &amp; Notes</button>
      <button class="tab" id="btn-tab-cards" onclick="showTab('cards')">Interactive Flashcards</button>
      <button class="tab" id="btn-tab-quiz" onclick="showTab('quiz')">Practice Quiz</button>
    </div>

    <section id="view-notes">
      <div class="card">
        <h2 style="font-size:1rem;color:var(--gold);margin-bottom:0.75rem;">Executive Summary</h2>
        <ul id="summary-list" style="padding-left:1.25rem;color:var(--text-muted);"></ul>
      </div>
      <div style="margin: 1rem 0;">
        <input type="text" id="search-box" oninput="renderConcepts()" placeholder="Filter key concepts..." />
      </div>
      <div class="grid" id="concepts-list"></div>
    </section>

    <section id="view-cards" class="hidden">
      <div style="max-width:680px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;">
        <span id="fc-counter" style="font-weight:700;font-size:0.9rem;color:var(--gold);"></span>
        <button onclick="shuffleCards()">Shuffle Deck</button>
      </div>
      <div class="fc-stage" onclick="flipCard()">
        <div class="fc-inner" id="fc-inner">
          <div class="fc-face">
            <span style="font-size:0.75rem;font-weight:700;color:var(--gold);text-transform:uppercase;">Prompt / Term (Click to Flip)</span>
            <div id="fc-front" style="font-size:1.35rem;font-weight:800;margin:auto 0;"></div>
            <span style="font-size:0.75rem;color:var(--text-muted);">Front</span>
          </div>
          <div class="fc-face fc-back">
            <span style="font-size:0.75rem;font-weight:700;color:var(--success);text-transform:uppercase;">Explanation / Definition</span>
            <div id="fc-back" style="font-size:1.05rem;font-weight:500;margin:auto 0;"></div>
            <span style="font-size:0.75rem;color:var(--text-muted);">Back</span>
          </div>
        </div>
      </div>
      <div class="fc-nav">
        <button onclick="moveCard(-1)">&larr; Previous</button>
        <button class="success" id="fc-master-btn" onclick="toggleMaster()">Mark Mastered</button>
        <button onclick="moveCard(1)">Next &rarr;</button>
      </div>
    </section>

    <section id="view-quiz" class="hidden">
      <div id="quiz-banner" class="card hidden" style="background:linear-gradient(180deg,#5c4928,#42331a);border-color:var(--gold);">
        <h2 id="quiz-score-text" style="font-size:1.35rem;color:#fff8e7;"></h2>
        <button style="margin-top:0.75rem;background:var(--gold);color:#120e0a;" onclick="retakeQuiz()">Retake Quiz</button>
      </div>
      <div id="quiz-list"></div>
      <div id="quiz-footer" class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
        <span style="font-size:0.875rem;color:var(--text-muted);">Answer all items and grade offline.</span>
        <button class="primary" onclick="submitQuiz()">Submit &amp; Grade Quiz</button>
      </div>
    </section>
  </main>

  <footer>Generated by ScholarForge &bull; West Visayas State University Offline Study Package</footer>

  <script>
    const STUDY_DATA = ${safeJsonPayload};
    let cardIndex = 0;
    let quizGraded = false;

    function esc(s) {
      return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function init() {
      document.getElementById('doc-title').textContent = STUDY_DATA.title;
      document.getElementById('summary-list').innerHTML = STUDY_DATA.summary.map(s => '<li style="margin-bottom:0.4rem;">' + esc(s) + '</li>').join('');
      updateMastery();
      renderConcepts();
      renderCard();
      renderQuiz();
    }

    function showTab(name) {
      ['notes','cards','quiz'].forEach(t => {
        document.getElementById('view-' + t).classList.toggle('hidden', t !== name);
        document.getElementById('btn-tab-' + t).classList.toggle('active', t === name);
      });
    }

    function updateMastery() {
      const m = STUDY_DATA.flashcards.filter(c => c.mastered).length;
      document.getElementById('mastery-badge').textContent = 'Mastered: ' + m + '/' + STUDY_DATA.flashcards.length;
    }

    function renderConcepts() {
      const q = (document.getElementById('search-box').value || '').toLowerCase();
      const items = STUDY_DATA.concepts.filter(c => c.term.toLowerCase().includes(q) || c.definition.toLowerCase().includes(q));
      document.getElementById('concepts-list').innerHTML = items.map(c =>
        '<div class="card"><div class="badge" style="margin-bottom:0.4rem;">' + esc(c.category) + '</div>' +
        '<h3 style="font-size:1rem;font-weight:700;color:#fff8e7;">' + esc(c.term) + '</h3>' +
        '<p style="font-size:0.9rem;color:var(--text-muted);margin-top:0.35rem;">' + esc(c.definition) + '</p></div>'
      ).join('');
    }

    function renderCard() {
      const cards = STUDY_DATA.flashcards;
      if (!cards.length) return;
      cardIndex = (cardIndex + cards.length) % cards.length;
      const c = cards[cardIndex];
      document.getElementById('fc-inner').classList.remove('flipped');
      document.getElementById('fc-front').textContent = c.front;
      document.getElementById('fc-back').textContent = c.back;
      document.getElementById('fc-counter').textContent = 'Card ' + (cardIndex + 1) + ' of ' + cards.length + (c.mastered ? ' (Mastered)' : '');
      document.getElementById('fc-master-btn').textContent = c.mastered ? 'Unmark Mastered' : 'Mark Mastered';
    }

    function flipCard() { document.getElementById('fc-inner').classList.toggle('flipped'); }
    function moveCard(dir) { cardIndex += dir; renderCard(); }
    function toggleMaster() {
      STUDY_DATA.flashcards[cardIndex].mastered = !STUDY_DATA.flashcards[cardIndex].mastered;
      updateMastery();
      renderCard();
    }
    function shuffleCards() {
      STUDY_DATA.flashcards.sort(() => Math.random() - 0.5);
      cardIndex = 0;
      renderCard();
    }

    function renderQuiz() {
      document.getElementById('quiz-banner').classList.toggle('hidden', !quizGraded);
      document.getElementById('quiz-footer').classList.toggle('hidden', quizGraded);
      document.getElementById('quiz-list').innerHTML = STUDY_DATA.quiz.map((q, i) => {
        const correct = quizGraded && isCorrect(q);
        let body = '';
        if (q.type === 'mcq') {
          body = q.options.map(opt => {
            const checked = q.userAnswer === opt;
            let cls = 'opt-label';
            if (quizGraded) {
              if (opt === q.answer) cls += ' opt-correct';
              else if (checked) cls += ' opt-wrong';
            }
            return '<label class="' + cls + '"><input type="radio" name="q_' + q.id + '" ' + (checked ? 'checked' : '') + (quizGraded ? ' disabled' : '') + ' onchange="setAns(\\'' + q.id + '\\', this.value)" value="' + esc(opt) + '"><span>' + esc(opt) + '</span></label>';
          }).join('');
        } else {
          body = '<input type="text" value="' + esc(q.userAnswer || '') + '" ' + (quizGraded ? 'disabled' : '') + ' oninput="setAns(\\'' + q.id + '\\', this.value)" placeholder="Type your answer..." />';
        }
        const fb = quizGraded ? '<div class="feedback" style="background:' + (correct ? 'var(--success-soft);color:#a7f3d0' : 'var(--danger-soft);color:#fecdd3') + '"><strong>' + (correct ? 'Correct!' : 'Incorrect — Expected: ' + esc(q.answer)) + '</strong><br>' + esc(q.explanation) + '</div>' : '';
        return '<div class="card"><div style="font-size:0.75rem;font-weight:700;color:var(--gold);margin-bottom:0.35rem;">QUESTION ' + (i + 1) + ' OF ' + STUDY_DATA.quiz.length + '</div><p style="font-weight:700;">' + esc(q.question) + '</p>' + body + fb + '</div>';
      }).join('');
    }

    function setAns(id, val) {
      const q = STUDY_DATA.quiz.find(x => x.id === id);
      if (q) q.userAnswer = val;
    }

    function isCorrect(q) {
      if (!q.userAnswer) return false;
      if (q.type === 'mcq') return q.userAnswer.trim() === q.answer.trim();
      const u = q.userAnswer.toLowerCase().replace(/[^a-z0-9]/g, '');
      const a = q.answer.toLowerCase().replace(/[^a-z0-9]/g, '');
      return u.length > 0 && (u === a || (a.length > 4 && u.includes(a)));
    }

    function submitQuiz() {
      quizGraded = true;
      const right = STUDY_DATA.quiz.filter(isCorrect).length;
      const pct = Math.round((right / STUDY_DATA.quiz.length) * 100);
      document.getElementById('quiz-score-text').textContent = 'Score: ' + right + ' / ' + STUDY_DATA.quiz.length + ' (' + pct + '%)';
      renderQuiz();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function retakeQuiz() {
      quizGraded = false;
      STUDY_DATA.quiz.forEach(q => { q.userAnswer = ''; });
      renderQuiz();
    }

    init();
  <\/script>
</body>
</html>`;

  const blob = new Blob([offlineHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFileName = (appState.title || 'study-reviewer')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${safeFileName || 'study-reviewer'}-offline.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast('Downloaded standalone offline WVSU HTML reviewer!', 'success');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


// --- Custom PWA Install Prompt Handler ---
let deferredInstallPrompt = null;
const installBtn = document.getElementById('btn-install-pwa');

window.addEventListener('beforeinstallprompt', (e) => {
  // Prevent the default mini-infobar from appearing automatically
  e.preventDefault();
  // Save the event so it can be triggered when the user clicks the button
  deferredInstallPrompt = e;

  if (installBtn) {
    installBtn.classList.remove('hidden');
    installBtn.classList.add('inline-flex');
  }
});

if (installBtn) {
  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;

    // Show the native browser install dialog
    deferredInstallPrompt.prompt();

    // Wait for the user's choice ('accepted' or 'dismissed')
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('Installing StudEasy App...', 'success');
    }

    // Clear the saved prompt (it can only be used once)
    deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
    installBtn.classList.remove('inline-flex');
  });
}

// Hide the button once the app is installed
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (installBtn) {
    installBtn.classList.add('hidden');
    installBtn.classList.remove('inline-flex');
  }
  showToast('StudEasy installed! Launch it anytime from your home screen or desktop.', 'success');
});
