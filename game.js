const questions = [
  {
    q: 'Lawan: "Semua orang sukses bangun jam 5 pagi, jadi kalau kamu bangun jam 7 pasti gagal."',
    options: [
      'Jam bangun bukan satu-satunya penyebab sukses; banyak faktor lain dan ada orang sukses yang kerja malam.',
      'Kamu sok tahu, orang sukses juga butuh tidur siang.',
      'Kalau begitu semua tukang roti yang bangun jam 3 pasti jadi miliarder.'
    ],
    answer: 0,
    explain: 'Tepat! Argumen lawan menyederhanakan sebab-akibat. Mematahkan asumsi tunggalnya langsung meruntuhkan klaimnya.'
  },
  {
    q: 'Lawan: "Pendapatmu soal pendidikan nggak valid karena kamu masih muda."',
    options: [
      'Kamu juga nggak lebih pintar dari aku!',
      'Usia tidak menentukan benar-salahnya sebuah argumen; fokuslah pada isi buktinya.',
      'Justru anak muda selalu lebih benar daripada orang tua.'
    ],
    answer: 1,
    explain: 'Mantap! Itu sesat pikir menyerang orangnya (ad hominem). Jawaban ini menarik debat kembali ke substansi.'
  },
  {
    q: 'Lawan: "Kalau kita bolehkan siswa bawa HP ke sekolah, besoknya pasti semua nilai anjlok total."',
    options: [
      'Bawa HP itu hak asasi manusia!',
      'Nggak mungkin semua anjlok, aturan penggunaan bisa dibuat supaya tetap fokus belajar.',
      'Kalau gitu sekolahnya tutup saja sekalian.'
    ],
    answer: 1,
    explain: 'Benar! Lawan melompat ke akibat ekstrem tanpa bukti (slippery slope).'
  }
];const debateTopics = [
  {
    topic: 'Mosi: "Kesuksesan seseorang mutlak ditentukan oleh jam bangun pagi."',
    hint: 'Bantah asumsi tunggalnya, sebutkan faktor lain, dan tunjukkan kontradiksinya.',
    referenceAnswer:
      'Jam bangun bukan satu-satunya penentu sukses; ada faktor strategi, eksekusi, dan konteks kerja, serta banyak orang yang tetap berhasil dengan pola kerja malam.',
    // Kata/frasa inti yang kamu susun sebagai acuan penilaian
    keyPoints: ['bukan satu-satunya', 'faktor', 'konteks', 'malam', 'bukti', 'asumsi'],
    // Bobot tambahan untuk kata/frasa penting (opsional)
    strongPhrases: ['bukan satu-satunya', 'tidak mutlak', 'faktor lain', 'sesat pikir']
  },
  {
    topic: 'Mosi: "Argumen lawan gugur hanya karena usia atau statusnya."',
    hint: 'Pisahkan identitas pembicara dari validitas logika argumennya.',
    referenceAnswer:
      'Status atau usia tidak menentukan benar-salahnya klaim; evaluasi harus bertumpu pada premis, data, dan koherensi logika.',
    keyPoints: ['usia', 'status', 'bukti', 'logika', 'substansi', 'ad hominem'],
    strongPhrases: ['tidak menentukan', 'fokus pada bukti', 'ad hominem']
  }
];

let debateIndex = 0;

const modeQuizBtn = document.getElementById('mode-quiz-btn');
const modeDebateBtn = document.getElementById('mode-debate-btn');
const debateBox = document.getElementById('debate-box');
const debateTopicEl = document.getElementById('debate-topic');
const debateHintEl = document.getElementById('debate-hint');
const debateInputEl = document.getElementById('debate-input');
const submitDebateBtn = document.getElementById('submit-debate-btn');
const nextDebateBtn = document.getElementById('next-debate-btn');
const debateResultEl = document.getElementById('debate-result');
const debateScoreEl = document.getElementById('debate-score');
const debateVerdictEl = document.getElementById('debate-verdict');
const debateMatchedEl = document.getElementById('debate-matched');
const debateRefEl = document.getElementById('debate-reference');

function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function evaluateDebateAnswer(userText, item) {
  const cleanUser = normalizeText(userText);
  const cleanRef = normalizeText(item.referenceAnswer);

  if (!cleanUser) {
    return { score: 0, matched: [], verdict: 'Kosong—belum ada argumen yang diuji.' };
  }

  const matched = item.keyPoints.filter((k) => cleanUser.includes(normalizeText(k)));
  const strongHits = (item.strongPhrases || []).filter((p) =>
    cleanUser.includes(normalizeText(p))
  );

  // Overlap kosakata sederhana (Jaccard) terhadap jawaban acuan
  const userTokens = new Set(cleanUser.split(' ').filter((w) => w.length > 3));
  const refTokens = new Set(cleanRef.split(' ').filter((w) => w.length > 3));
  let overlap = 0;
  refTokens.forEach((t) => {
    if (userTokens.has(t)) overlap++;
  });
  const overlapRatio = refTokens.size ? overlap / refTokens.size : 0;

  const keyRatio = item.keyPoints.length ? matched.length / item.keyPoints.length : 0;
  const lengthBonus = cleanUser.split(' ').length >= 12 ? 10 : 4;

  let rawScore = Math.round(keyRatio * 55 + overlapRatio * 30 + strongHits.length * 5 + lengthBonus);
  const score = Math.max(0, Math.min(100, rawScore));

  let verdict = 'Masih jauh dari acuan—perkuat poin utama dan bantahan spesifik.';
  if (score >= 80) verdict = 'Sangat mendekati acuan—struktur bantahanmu kuat.';
  else if (score >= 55) verdict = 'Cukup mendekati—beberapa poin inti sudah kena, tinggal tajamkan bukti.';
  else if (score >= 30) verdict = 'Baru menyentuh permukaan—tambahkan alasan yang lebih mengikat ke acuan.';

  return { score, matched, verdict };
}

function renderDebateTopic() {
  const item = debateTopics[debateIndex];
  statusEl.textContent = `Arena Debat ${debateIndex + 1} dari ${debateTopics.length}`;
  debateTopicEl.textContent = item.topic;
  debateHintEl.textContent = item.hint;
  debateInputEl.value = '';
  debateResultEl.classList.add('hidden');
  nextDebateBtn.classList.add('hidden');
  debateRefEl.textContent = item.referenceAnswer;
}

modeQuizBtn.onclick = () => {
  modeQuizBtn.classList.add('active');
  modeDebateBtn.classList.remove('active');
  debateBox.classList.add('hidden');
  resultBox.classList.add('hidden');
  quizBox.classList.remove('hidden');
  showQuestion();
};

modeDebateBtn.onclick = () => {
  modeDebateBtn.classList.add('active');
  modeQuizBtn.classList.remove('active');
  quizBox.classList.add('hidden');
  resultBox.classList.add('hidden');
  debateBox.classList.remove('hidden');
  renderDebateTopic();
};

submitDebateBtn.onclick = () => {
  const item = debateTopics[debateIndex];
  const evalResult = evaluateDebateAnswer(debateInputEl.value, item);

  debateScoreEl.textContent = `Skor Kemiripan: ${evalResult.score} / 100`;
  debateVerdictEl.textContent =
    (evalResult.score >= 55 ? '✅ ' : '⚠️ ') + evalResult.verdict;
  debateMatchedEl.textContent = evalResult.matched.length
    ? `Poin acuan yang kena: ${evalResult.matched.join(', ')}`
    : 'Poin acuan yang kena: belum ada yang terdeteksi persis.';

  debateResultEl.classList.remove('hidden');
  nextDebateBtn.classList.remove('hidden');
};

nextDebateBtn.onclick = () => {
  debateIndex = (debateIndex + 1) % debateTopics.length;
  renderDebateTopic();
};


let current = 0;
let score = 0;

const questionEl = document.getElementById('question');
const optionsEl = document.getElementById('options');
const feedbackEl = document.getElementById('feedback');
const nextBtn = document.getElementById('next-btn');
const quizBox = document.getElementById('quiz-box');
const resultBox = document.getElementById('result-box');
const scoreText = document.getElementById('score-text');
const scoreNote = document.getElementById('score-note');
const restartBtn = document.getElementById('restart-btn');
const statusEl = document.getElementById('status');

function showQuestion() {
  const item = questions[current];
  statusEl.textContent = `Soal ${current + 1} dari ${questions.length}`;
  questionEl.textContent = item.q;
  optionsEl.innerHTML = '';
  feedbackEl.textContent = '';
  nextBtn.classList.add('hidden');

  item.options.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.textContent = opt;
    btn.onclick = () => chooseAnswer(btn, idx);
    optionsEl.appendChild(btn);
  });
}

function chooseAnswer(clickedBtn, idx) {
  const item = questions[current];
  const allBtns = optionsEl.querySelectorAll('button');
  allBtns.forEach(b => (b.disabled = true));

  if (idx === item.answer) {
    clickedBtn.classList.add('correct');
    score++;
    feedbackEl.textContent = '✅ ' + item.explain;
  } else {
    clickedBtn.classList.add('wrong');
    allBtns[item.answer].classList.add('correct');
    feedbackEl.textContent = '❌ Kurang tepat. ' + item.explain;
  }

  nextBtn.classList.remove('hidden');
}

nextBtn.onclick = () => {
  current++;
  if (current < questions.length) {
    showQuestion();
  } else {
    showResult();
  }
};

function showResult() {
  quizBox.classList.add('hidden');
  resultBox.classList.remove('hidden');
  statusEl.textContent = 'Debat selesai!';
  scoreText.textContent = `Skor kamu: ${score} / ${questions.length}`;
  scoreNote.textContent =
    score === questions.length
      ? 'Sempurna! Logikamu tajam.'
      : 'Bagus! Coba lagi atau tambah soal buatanmu sendiri di game.js.';
}

restartBtn.onclick = () => {
  current = 0;
  score = 0;
  resultBox.classList.add('hidden');
  quizBox.classList.remove('hidden');
  showQuestion();
};

showQuestion();
const nameGateEl = document.getElementById('name-gate');
const playerNameInput = document.getElementById('player-name-input');
const enterArenaBtn = document.getElementById('enter-arena-btn');
const nameErrorEl = document.getElementById('name-error');
const arenaBoxEl = document.getElementById('arena-box');
const playerNameDisplay = document.getElementById('player-name-display');
const changeNameBtn = document.getElementById('change-name-btn');

let currentPlayerName = localStorage.getItem('debate_player_name') || '';
let debateLogs = JSON.parse(localStorage.getItem('debate_logs') || '[]');

function ensureHistoryUI() {
  if (!debateResultEl || document.getElementById('debate-history-box')) return;
  const box = document.createElement('div');
  box.id = 'debate-history-box';
  box.className = 'history-box';
  box.innerHTML =
    '<strong>Riwayat Nilai (perangkat ini)</strong><ul id="debate-history-list" class="history-list"></ul>';
  debateResultEl.appendChild(box);
}

const leaderboardListEl = document.getElementById('leaderboard-list');
const clearLeaderboardBtn = document.getElementById('clear-leaderboard-btn');

function formatTimeNow() {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getSortedLeaderboard() {
  return [...debateLogs].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.timestamp || 0) - (a.timestamp || 0);
  });
}

function renderLeaderboard() {
  if (!leaderboardListEl) return;
  const sorted = getSortedLeaderboard();

  if (!sorted.length) {
    leaderboardListEl.innerHTML =
      '<li class="leaderboard-item"><span class="leaderboard-meta">Belum ada skor debat tercatat.</span></li>';
    return;
  }

  leaderboardListEl.innerHTML = sorted
    .slice(0, 10)
    .map((entry, idx) => {
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      const topicTag = entry.topic ? ` • ${entry.topic}` : '';
      return `
        <li class="leaderboard-item">
          <div>
            <strong>${medal} ${entry.name}</strong>
            <div class="leaderboard-meta">Jam ${entry.time || '-'}${topicTag}</div>
          </div>
          <strong>${entry.score}/100</strong>
        </li>
      `;
    })
    .join('');
}

function renderDebateHistory() {
  ensureHistoryUI();
  renderLeaderboard();
}

if (clearLeaderboardBtn) {
  clearLeaderboardBtn.onclick = () => {
    debateLogs = [];
    localStorage.setItem('debate_logs', '[]');
    renderLeaderboard();
  };
}

// Pastikan tiap submit debat nyimpen skor, jam, dan timestamp buat tie-breaker
const latestDebateSubmit = submitDebateBtn ? submitDebateBtn.onclick : null;
if (submitDebateBtn) {
  submitDebateBtn.onclick = () => {
    if (latestDebateSubmit) latestDebateSubmit();

    const item = debateTopics[debateIndex];
    const evalResult = evaluateDebateAnswer(
      debateInputEl ? debateInputEl.value : '',
      item
    );

    // Hindari dobel catat kalau blok sebelumnya sudah push di klik yang sama
    const lastEntry = debateLogs[debateLogs.length - 1];
    const isDuplicate =
      lastEntry &&
      lastEntry.name === (currentPlayerName || 'Anonim') &&
      lastEntry.score === evalResult.score &&
      Math.abs(Date.now() - (lastEntry.timestamp || 0)) < 1500;

    if (!isDuplicate) {
      debateLogs.push({
        name: currentPlayerName || 'Anonim',
        score: evalResult.score,
        time: formatTimeNow(),
        timestamp: Date.now(),
        topic: `Mosi #${debateIndex + 1}`
      });
      localStorage.setItem('debate_logs', JSON.stringify(debateLogs));
    }

    renderLeaderboard();
  };
}

renderLeaderboard();


function unlockArena(name) {
  currentPlayerName = name;
  localStorage.setItem('debate_player_name', name);
  if (playerNameDisplay) playerNameDisplay.textContent = name;
  if (nameErrorEl) nameErrorEl.classList.add('hidden');
  if (nameGateEl) nameGateEl.classList.add('hidden');
  if (arenaBoxEl) arenaBoxEl.classList.remove('hidden');
  renderDebateHistory();
}

if (enterArenaBtn) {
  enterArenaBtn.onclick = () => {
    const cleanName = (playerNameInput ? playerNameInput.value : '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!cleanName) {
      if (nameErrorEl) {
        nameErrorEl.textContent = 'Tulis nama atau alias dulu sebelum masuk arena.';
        nameErrorEl.classList.remove('hidden');
      }
      return;
    }
    unlockArena(cleanName);
  };
}

if (changeNameBtn) {
  changeNameBtn.onclick = () => {
    if (playerNameInput) playerNameInput.value = currentPlayerName;
    if (arenaBoxEl) arenaBoxEl.classList.add('hidden');
    if (nameGateEl) nameGateEl.classList.remove('hidden');
  };
}

const originalDebateSubmit = submitDebateBtn ? submitDebateBtn.onclick : null;
if (submitDebateBtn) {
  submitDebateBtn.onclick = () => {
    if (originalDebateSubmit) originalDebateSubmit();

    const item = debateTopics[debateIndex];
    const evalResult = evaluateDebateAnswer(
      debateInputEl ? debateInputEl.value : '',
      item
    );
    const now = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit'
    });

    debateLogs.push({
      name: currentPlayerName || 'Anonim',
      score: evalResult.score,
      time: now
    });
    localStorage.setItem('debate_logs', JSON.stringify(debateLogs));
    renderDebateHistory();
  };
}

if (currentPlayerName) {
  if (playerNameInput) playerNameInput.value = currentPlayerName;
  unlockArena(currentPlayerName);
}

