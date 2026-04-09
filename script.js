// Global o'zgaruvchilar
let currentDuelData = null;
let currentQuestionIndex = 0;
let userScore = 0;
let botScore = 0;
let userAnswers = [];
let botAnswers = [];
let timerInterval = null;
let gameActive = false;
let botAnswered = false;
let userAnswered = false;
let statistics = { totalDuels: 0, wins: 0, winrate: 0, bestStreak: 0, currentStreak: 0 };

// LocalStorage
function loadStatistics() {
    const saved = localStorage.getItem('yhqDuelStats');
    if (saved) statistics = JSON.parse(saved);
    updateStatsDisplay();
}
function saveStatistics() {
    localStorage.setItem('yhqDuelStats', JSON.stringify(statistics));
}
function updateStatsDisplay() {
    document.getElementById('total-duels').textContent = statistics.totalDuels;
    document.getElementById('wins').textContent = statistics.wins;
    document.getElementById('winrate').textContent = statistics.winrate + '%';
    document.getElementById('best-streak').textContent = statistics.bestStreak;
    document.querySelector('.user-streak').textContent = `🔥 ${statistics.currentStreak}`;
}

// Navigatsiya
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.getElementById(`${btn.dataset.tab}-section`).classList.add('active');
        if (btn.dataset.tab === 'learn') loadLearnQuestions();
        if (btn.dataset.tab === 'stats') updateStatsDisplay();
    });
});

// Duel boshlash
document.getElementById('start-duel-btn').addEventListener('click', async () => {
    const count = parseInt(document.getElementById('question-count').value);
    const res = await fetch('/api/start_duel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ savol_soni: count })
    });
    const data = await res.json();
    if (data.status === 'success') {
        currentDuelData = data;
        currentQuestionIndex = 0;
        userScore = 0; botScore = 0;
        userAnswers = []; botAnswers = [];
        gameActive = true;
        document.getElementById('bot-name').textContent = data.raqib.ism;
        document.getElementById('bot-level').textContent = data.raqib.daraja;
        document.getElementById('duel-start-screen').style.display = 'none';
        document.getElementById('duel-game-screen').style.display = 'block';
        updateScores();
        loadQuestion(0);
    }
});

function loadQuestion(index) {
    if (!gameActive || index >= currentDuelData.savollar.length) { endDuel(); return; }
    const q = currentDuelData.savollar[index];
    document.getElementById('round-indicator').textContent = `${index+1}/${currentDuelData.savollar.length}`;
    document.getElementById('question-category').textContent = q.kategoriya || 'Umumiy';
    const diff = document.getElementById('question-difficulty');
    diff.textContent = q.qiyinlik === 'oson' ? 'Oson' : q.qiyinlik === 'orta' ? 'O\'rta' : 'Qiyin';
    document.getElementById('question-text').textContent = q.savol;
    
    const opts = document.getElementById('options-container');
    opts.innerHTML = '';
    q.variantlar.forEach((v, i) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.textContent = `${String.fromCharCode(65+i)}) ${v}`;
        btn.dataset.index = i;
        btn.addEventListener('click', () => handleUserAnswer(i, q));
        opts.appendChild(btn);
    });
    
    botAnswered = false; userAnswered = false;
    document.getElementById('bot-thinking').style.display = 'none';
    document.getElementById('bot-answered').style.display = 'none';
    document.getElementById('bot-emoji').textContent = '🤖';
    document.getElementById('user-emoji').textContent = '😊';
    document.querySelectorAll('.option-btn').forEach(b => { b.disabled = false; b.classList.remove('correct', 'wrong'); });
    
    startTimer(q);
    simulateBotAnswer(q);
}

function startTimer(q) {
    let limit = q.qiyinlik === 'qiyin' ? 20 : q.qiyinlik === 'oson' ? 12 : 15;
    let left = limit;
    const disp = document.getElementById('timer-display');
    const prog = document.getElementById('timer-progress');
    const circ = 283;
    disp.textContent = left;
    prog.style.strokeDashoffset = 0;
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (!gameActive) { clearInterval(timerInterval); return; }
        left--;
        disp.textContent = left;
        prog.style.strokeDashoffset = circ - (left / limit) * circ;
        prog.style.stroke = left <= 5 ? '#ef4444' : '#2563eb';
        if (left <= 0) { clearInterval(timerInterval); if (!userAnswered) handleUserAnswer(-1, q); }
    }, 1000);
}

async function simulateBotAnswer(q) {
    document.getElementById('bot-thinking').style.display = 'flex';
    document.getElementById('thinking-emoji').textContent = ['🤔','🧐','📝','💭'][Math.floor(Math.random()*4)];
    const res = await fetch('/api/bot_answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ savol: q, bot_darajasi: currentDuelData.raqib.daraja })
    });
    const data = await res.json();
    if (data.status === 'success' && gameActive && !botAnswered) {
        botAnswered = true;
        botAnswers.push({ answerIndex: data.javob_index, isCorrect: data.is_correct });
        if (data.is_correct) { botScore++; updateScores(); }
        document.getElementById('bot-emoji').textContent = data.emoji;
        document.getElementById('bot-thinking').style.display = 'none';
        document.getElementById('bot-answered').style.display = 'flex';
        document.getElementById('bot-answer-emoji').textContent = data.emoji;
        checkAndProceed();
    }
}

function handleUserAnswer(idx, q) {
    if (!gameActive || userAnswered) return;
    userAnswered = true;
    clearInterval(timerInterval);
    const correct = idx === q.javob;
    document.querySelectorAll('.option-btn').forEach((b, i) => {
        b.disabled = true;
        if (i === q.javob) b.classList.add('correct');
        else if (i === idx && !correct) b.classList.add('wrong');
    });
    userAnswers.push({ answerIndex: idx, isCorrect: correct });
    document.getElementById('user-emoji').textContent = correct ? '🎉' : '😵';
    if (correct) { userScore++; updateScores(); }
    checkAndProceed();
}

function checkAndProceed() {
    if (userAnswered && botAnswered) {
        setTimeout(() => {
            if (gameActive) {
                currentQuestionIndex++;
                if (currentQuestionIndex < currentDuelData.savollar.length) loadQuestion(currentQuestionIndex);
                else endDuel();
            }
        }, 1500);
    }
}

function updateScores() {
    document.getElementById('user-score').textContent = userScore;
    document.getElementById('bot-score').textContent = botScore;
}

function endDuel() {
    gameActive = false;
    clearInterval(timerInterval);
    const total = currentDuelData.savollar.length;
    const pct = Math.round((userScore / total) * 100);
    const passed = userScore >= (total === 20 ? 18 : Math.ceil(total * 0.9));
    
    statistics.totalDuels++;
    if (userScore > botScore) { statistics.wins++; statistics.currentStreak++; }
    else statistics.currentStreak = 0;
    if (statistics.currentStreak > statistics.bestStreak) statistics.bestStreak = statistics.currentStreak;
    statistics.winrate = Math.round((statistics.wins / statistics.totalDuels) * 100);
    saveStatistics();
    
    document.getElementById('duel-game-screen').style.display = 'none';
    document.getElementById('duel-result-screen').style.display = 'block';
    
    const icon = document.getElementById('result-icon');
    const title = document.getElementById('result-title');
    if (userScore > botScore) { icon.textContent = '🏆'; title.textContent = 'G\'alaba!'; }
    else if (userScore < botScore) { icon.textContent = '😔'; title.textContent = 'Mag\'lubiyat'; }
    else { icon.textContent = '🤝'; title.textContent = 'Durang!'; }
    
    document.getElementById('final-user-score').textContent = `${userScore}/${total}`;
    document.getElementById('final-bot-score').textContent = `${botScore}/${total}`;
    document.getElementById('final-percentage').textContent = `${pct}%`;
    
    const exam = document.getElementById('exam-result');
    if (passed) {
        exam.className = 'exam-result passed';
        exam.innerHTML = '<i class="fas fa-check-circle"></i><h3>Tabriklaymiz! Siz imtihondan o\'tdingiz!</h3><p>Haydovchilik guvohnomasini olishingiz mumkin.</p>';
    } else {
        exam.className = 'exam-result failed';
        exam.innerHTML = '<i class="fas fa-times-circle"></i><h3>Afsuski, imtihondan o\'ta olmadingiz</h3><p>Yana tayyorlanib, qayta urinib ko\'ring.</p>';
    }
}

async function loadLearnQuestions() {
    const res = await fetch('/api/all_questions');
    const questions = await res.json();
    const cont = document.getElementById('questions-list');
    cont.innerHTML = '';
    questions.forEach((q, i) => {
        const card = document.createElement('div');
        card.className = 'question-card';
        card.innerHTML = `
            <div class="question-card-header">
                <span class="question-number">${i+1}</span>
                <span class="question-category">${q.kategoriya || 'Umumiy'}</span>
                <span class="difficulty-badge">${q.qiyinlik}</span>
            </div>
            <h4>${q.savol}</h4>
            <div class="answer-section">
                <div class="options-list">
                    ${q.variantlar.map((v, j) => `<div class="option-item ${j===q.javob?'correct':''}"><strong>${String.fromCharCode(65+j)})</strong> ${v} ${j===q.javob?'✅':''}</div>`).join('')}
                </div>
                ${q.izoh ? `<div class="explanation">📝 ${q.izoh}</div>` : ''}
            </div>
        `;
        card.addEventListener('click', () => card.classList.toggle('expanded'));
        cont.appendChild(card);
    });
}

document.getElementById('random-learn-btn')?.addEventListener('click', async () => {
    const res = await fetch('/api/random_questions?count=10');
    const questions = await res.json();
    const cont = document.getElementById('questions-list');
    cont.innerHTML = '';
    questions.forEach((q, i) => {
        const card = document.createElement('div');
        card.className = 'question-card';
        card.innerHTML = `
            <div class="question-card-header"><span class="question-number">${i+1}</span><span class="question-category">${q.kategoriya}</span></div>
            <h4>${q.savol}</h4>
            <div class="answer-section"><div class="options-list">${q.variantlar.map((v,j)=>`<div class="option-item ${j===q.javob?'correct':''}">${String.fromCharCode(65+j)}) ${v}</div>`).join('')}</div></div>
        `;
        card.addEventListener('click', () => card.classList.toggle('expanded'));
        cont.appendChild(card);
    });
});

document.getElementById('review-answers-btn')?.addEventListener('click', () => {
    document.querySelector('[data-tab="learn"]').click();
});

document.addEventListener('DOMContentLoaded', loadStatistics);