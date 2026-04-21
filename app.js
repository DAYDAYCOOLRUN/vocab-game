'use strict';

/* ════════════════════════════════════════════
   常量
   ════════════════════════════════════════════ */
const TOTAL_Q      = 10;
const PTS_CORRECT  = 10;
const MAX_LIVES    = 3;
const PRAISE       = ['太棒了！', '非常好！', '完美！', '答对了！', '好厉害！'];

/* ════════════════════════════════════════════
   游戏状态
   ════════════════════════════════════════════ */
let state = {};

function makeState(words) {
  const count = Math.min(TOTAL_Q, words.length);
  return {
    words,                              // 原始词库（用于下一轮复用）
    queue:    shuffle([...words]).slice(0, count),
    total:    count,
    index:    0,
    score:    0,
    lives:    MAX_LIVES,
    wrong:    [],
    answered: false,
  };
}

/* ════════════════════════════════════════════
   DOM 引用
   ════════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const dom = {
  progressFill:   $('progressFill'),
  livesDisplay:   $('livesDisplay'),
  wordCard:       $('wordCard'),
  wordText:       $('wordText'),
  wordMeta:       $('wordMeta'),
  answerInput:    $('answerInput'),
  checkBtn:       $('checkBtn'),
  feedbackPanel:  $('feedbackPanel'),
  feedbackIcon:   $('feedbackIcon'),
  feedbackTitle:  $('feedbackTitle'),
  feedbackHint:   $('feedbackHint'),
  continueBtn:    $('continueBtn'),
  scoreBadge:     $('scoreBadge'),
  resultsOverlay: $('resultsOverlay'),
  statCorrect:    $('statCorrect'),
  statScore:      $('statScore'),
  statWrong:      $('statWrong'),
  trophy:         $('trophy'),
  wrongSection:   $('wrongSection'),
  wrongList:      $('wrongList'),
};

/* ════════════════════════════════════════════
   初始化：加载词库
   ════════════════════════════════════════════ */
async function init() {
  try {
    const res = await fetch('words.json');
    if (!res.ok) throw new Error('fetch failed');
    const words = await res.json();
    startGame(words);
  } catch {
    // 直接用 file:// 打开时 fetch 会失败，使用内置备用词库
    startGame(FALLBACK_WORDS);
  }
}

/* ════════════════════════════════════════════
   开始 / 重启游戏
   ════════════════════════════════════════════ */
function startGame(words) {
  state = makeState(words);
  dom.resultsOverlay.classList.remove('show');
  renderLives();
  loadQuestion();
}

/* ════════════════════════════════════════════
   加载题目
   ════════════════════════════════════════════ */
function loadQuestion() {
  state.answered = false;
  const word = state.queue[state.index];

  // 进度条
  dom.progressFill.style.width = `${(state.index / state.total) * 100}%`;

  // 单词展示
  dom.wordText.textContent = word.word;
  dom.wordMeta.textContent = word.type || '';

  // 重置输入框
  dom.answerInput.value = '';
  dom.answerInput.className = 'answer-input';
  dom.answerInput.disabled = false;
  dom.checkBtn.disabled = true;

  // 收起反馈栏
  dom.feedbackPanel.className = 'feedback-panel';

  // 重触发单词卡入场动画（强制重排后重新加 class）
  dom.wordCard.classList.remove('entering');
  void dom.wordCard.offsetWidth;
  dom.wordCard.classList.add('entering');

  dom.answerInput.focus();
}

/* ════════════════════════════════════════════
   判断答案
   ════════════════════════════════════════════ */
function checkAnswer() {
  if (state.answered) return;
  const raw = dom.answerInput.value.trim();
  if (!raw) return;

  state.answered = true;
  dom.answerInput.disabled = true;
  dom.checkBtn.disabled = true;

  const word    = state.queue[state.index];
  const correct = isCorrect(raw, word.meaning);

  if (correct) {
    state.score += PTS_CORRECT;
    dom.answerInput.classList.add('correct');
    showFeedback(true, '');
    animateScore();
  } else {
    state.lives--;
    state.wrong.push(word);
    dom.answerInput.classList.add('wrong');
    showFeedback(false, word.meaning);
    renderLives();
  }
}

/* 答案匹配：支持含义中用 / , ， ; ； 、 分隔的多个等效答案 */
function isCorrect(input, meaning) {
  const norm  = s => s.trim().replace(/\s+/g, '');
  const typed = norm(input);
  const alts  = meaning.split(/[,，;；、/]+/).map(norm);
  return alts.includes(typed);
}

/* ════════════════════════════════════════════
   反馈栏
   ════════════════════════════════════════════ */
function showFeedback(correct, correctAnswer) {
  dom.feedbackIcon.textContent  = correct ? '✓' : '✗';
  dom.feedbackTitle.textContent = correct ? pick(PRAISE) : '差一点！';
  dom.feedbackHint.textContent  = correct ? '' : `正确答案：${correctAnswer}`;

  dom.feedbackPanel.className =
    `feedback-panel show ${correct ? 'correct-panel' : 'wrong-panel'}`;
}

function animateScore() {
  dom.scoreBadge.textContent = `+${PTS_CORRECT}`;
  dom.scoreBadge.classList.remove('pop');
  void dom.scoreBadge.offsetWidth;
  dom.scoreBadge.classList.add('pop');
}

/* ════════════════════════════════════════════
   下一题 / 结束
   ════════════════════════════════════════════ */
function advance() {
  state.index++;
  if (state.index >= state.total || state.lives <= 0) {
    endGame();
  } else {
    loadQuestion();
  }
}

/* ════════════════════════════════════════════
   结束游戏
   ════════════════════════════════════════════ */
function endGame() {
  dom.feedbackPanel.className = 'feedback-panel';
  dom.progressFill.style.width = '100%';

  const correctCount = state.score / PTS_CORRECT;
  const wrongCount   = state.wrong.length;
  const pct          = correctCount / state.total;

  // 奖杯 emoji 按正确率选择
  dom.trophy.textContent      = pct >= 0.9 ? '🏆' : pct >= 0.6 ? '⭐' : '💪';
  dom.statCorrect.textContent = correctCount;
  dom.statScore.textContent   = state.score;
  dom.statWrong.textContent   = wrongCount;

  // 错题列表
  dom.wrongList.innerHTML = '';
  if (wrongCount === 0) {
    dom.wrongSection.style.display = 'none';
  } else {
    dom.wrongSection.style.display = 'block';
    state.wrong.forEach(w => {
      const li = document.createElement('li');
      li.className = 'wrong-item';
      li.innerHTML =
        `<span class="wrong-word">${w.word}</span>` +
        `<span class="wrong-meaning">${w.meaning}</span>`;
      dom.wrongList.appendChild(li);
    });
  }

  saveWrong();
  dom.resultsOverlay.classList.add('show');
}

/* ════════════════════════════════════════════
   本地存储：错题本
   ════════════════════════════════════════════ */
function saveWrong() {
  try {
    const existing = JSON.parse(localStorage.getItem('vocabWrong') || '[]');
    const map = Object.fromEntries(existing.map(w => [w.word, w]));
    state.wrong.forEach(w => { map[w.word] = w; });
    localStorage.setItem('vocabWrong', JSON.stringify(Object.values(map)));
  } catch { /* localStorage 不可用时静默忽略 */ }
}

/* ════════════════════════════════════════════
   工具函数
   ════════════════════════════════════════════ */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function renderLives() {
  dom.livesDisplay.innerHTML = Array.from({ length: MAX_LIVES }, (_, i) =>
    `<span class="heart${i >= state.lives ? ' lost' : ''}">❤️</span>`
  ).join('');
}

/* ════════════════════════════════════════════
   事件绑定
   ════════════════════════════════════════════ */

// 输入框有内容时才激活检查按钮
dom.answerInput.addEventListener('input', () => {
  dom.checkBtn.disabled = !dom.answerInput.value.trim();
});

// Enter 键：答题中提交，已答后继续下一题
dom.answerInput.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (!state.answered) checkAnswer();
  else                 advance();
});

dom.checkBtn.addEventListener('click', checkAnswer);
dom.continueBtn.addEventListener('click', advance);
$('restartBtn').addEventListener('click', () => startGame(state.words));
$('closeBtn').addEventListener('click', () => {
  if (confirm('确定要结束本轮练习吗？')) endGame();
});

/* ════════════════════════════════════════════
   备用词库（直接双击 index.html 打开时使用）
   ════════════════════════════════════════════ */
const FALLBACK_WORDS = [
  { word: 'abandon',   meaning: '放弃',   type: 'v.'   },
  { word: 'abstract',  meaning: '抽象的', type: 'adj.' },
  { word: 'accurate',  meaning: '精确的', type: 'adj.' },
  { word: 'achieve',   meaning: '实现',   type: 'v.'   },
  { word: 'ancient',   meaning: '古老的', type: 'adj.' },
  { word: 'brave',     meaning: '勇敢的', type: 'adj.' },
  { word: 'brilliant', meaning: '灿烂的', type: 'adj.' },
  { word: 'calm',      meaning: '平静的', type: 'adj.' },
  { word: 'challenge', meaning: '挑战',   type: 'n.'   },
  { word: 'curious',   meaning: '好奇的', type: 'adj.' },
  { word: 'desperate', meaning: '绝望的', type: 'adj.' },
  { word: 'discover',  meaning: '发现',   type: 'v.'   },
  { word: 'elegant',   meaning: '优雅的', type: 'adj.' },
  { word: 'encourage', meaning: '鼓励',   type: 'v.'   },
  { word: 'explore',   meaning: '探索',   type: 'v.'   },
  { word: 'flexible',  meaning: '灵活的', type: 'adj.' },
  { word: 'grateful',  meaning: '感激的', type: 'adj.' },
  { word: 'hesitate',  meaning: '犹豫',   type: 'v.'   },
  { word: 'imagine',   meaning: '想象',   type: 'v.'   },
  { word: 'jealous',   meaning: '嫉妒的', type: 'adj.' },
  { word: 'knowledge', meaning: '知识',   type: 'n.'   },
  { word: 'loyal',     meaning: '忠诚的', type: 'adj.' },
  { word: 'mystery',   meaning: '谜',     type: 'n.'   },
  { word: 'narrow',    meaning: '狭窄的', type: 'adj.' },
  { word: 'ordinary',  meaning: '普通的', type: 'adj.' },
  { word: 'patient',   meaning: '耐心的', type: 'adj.' },
  { word: 'predict',   meaning: '预测',   type: 'v.'   },
  { word: 'quiet',     meaning: '安静的', type: 'adj.' },
  { word: 'reliable',  meaning: '可靠的', type: 'adj.' },
  { word: 'sincere',   meaning: '真诚的', type: 'adj.' },
];

/* ════════════════════════════════════════════
   启动
   ════════════════════════════════════════════ */
init();
