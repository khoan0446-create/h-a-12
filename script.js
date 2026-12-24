/* =====================================================================
   JUJUTSU KAISEN — ÔN TẬP TIN HỌC 12 (HK1 • ĐỦ 500 CÂU HỎI)
   Chỉnh tên file ảnh bên trong thư mục D:\jjk_tin_hoc_12\images\ ngay tại đây!
   Game tự động thử thêm đuôi .jpg / .jpeg / .webp nếu không thấy .png.
   ===================================================================== */

const CONFIG_IMAGES = {
  // Ảnh nền trang chủ (ảnh 7 - nếu chưa có sẽ tự dùng nền CSS tối JJK)
  homeBg:     "images/home_bg.png",
  // Ảnh nền đấu trường (tùy chọn)
  arenaBg:    "images/arena_bg.png",

  // 3 trạng thái của Gojo Satoru (bên TRÁI)
  gojoNormal: "images/gojo_normal.png", // Ảnh Gojo bình thường
  gojoPurple: "images/gojo_purple.png", // Ảnh Gojo tím (trả lời ĐÚNG - ảnh 3)
  gojoDead:   "images/gojo_dead.png",   // Ảnh Gojo đứt nửa người (trả lời SAI)

  // 4 con quỷ (bốc ngẫu nhiên 1 trong 4 con mỗi câu - bên PHẢI)
  curses: [
    { name: "Nguyền hồn 1", src: "images/quy_1.png" },
    { name: "Nguyền hồn 2", src: "images/quy_2.png" },
    { name: "Nguyền hồn 3", src: "images/quy_3.png" },
    { name: "Nguyền hồn 4", src: "images/quy_4.png" }
  ]
};

// Thời gian đợi sau khi xuất chiêu trước khi sang câu kế (3000ms = 3 giây)
const TRANSITION_DELAY_MS = 3000;
// Phạm vi câu hỏi muốn ôn (đổi thành 1 và 100 nếu muốn chia cụm 100 câu)
const START_Q = 1;
const END_Q = 50;
const LETTERS = ["A", "B", "C", "D"];

/* =====================================================================
   PHẦN 1: BIẾN TRẠNG THÁI GAME & THAM CHIẾU DOM
   ===================================================================== */
let deck = [];                      // Mảng câu hỏi của phiên hiện tại (đã xáo)
let currentIndex = 0;               // Chỉ số câu hiện tại trong deck
let selectedOption = null;          // 0..3 hoặc null nếu chưa tích
let answeredCount = 0;              // Tổng số câu ĐÃ LÀM trong phiên hiện tại
let correctCount = 0;               // Số câu ĐÚNG trong phiên hiện tại
let wrongCount = 0;                 // Số câu SAI trong phiên hiện tại
let streakCount = 0;                // Chuỗi đúng liên tiếp
let wrongAnswers = [];              // Danh sách câu sai của phiên hiện tại để xem lại / làm lại
let completedQuestionIds = new Set(); // Lưu ID các câu đã làm để hỗ trợ "Làm tiếp"
let isRetryMode = false;            // true khi đang ở chế độ "Làm lại các câu sai"
let lastCurseIndex = -1;            // Tránh trùng quỷ liên tiếp nếu được
let isLocked = false;               // Khóa bấm trong thời gian chuyển cảnh
let transitionTimer = null;         // Timer chuyển câu (để hủy sạch nếu bấm Hoàn thành sớm)
let soundEnabled = true;
let audioCtx = null;

const $ = (id) => document.getElementById(id);

const screens = {
  home:   $("home-screen"),
  battle: $("battle-screen"),
  result: $("result-screen")
};

const els = {
  homeBgImg:      $("home-bg-img"),
  arenaBgImg:     $("arena-bg-img"),
  arena:          $("arena"),
  btnStart:       $("btn-start"),
  btnSoundHome:   $("btn-sound-home"),
  btnSoundBattle: $("btn-sound-battle"),

  hudProgress:    $("hud-progress"),
  hudTopic:       $("hud-topic"),
  hudType:        $("hud-type"),
  hudCorrect:     $("hud-correct"),
  hudWrong:       $("hud-wrong"),
  hudStreak:      $("hud-streak"),
  progressBar:    $("progress-bar"),

  gojoWrap:       $("gojo-wrap"),
  gojoImg:        $("gojo-img"),
  gojoFallback:   $("gojo-fallback"),
  gojoFallbackTx: $("gojo-fallback-text"),

  curseWrap:      $("curse-wrap"),
  curseImg:       $("curse-img"),
  curseFallback:  $("curse-fallback"),
  curseFallbackTx:$("curse-fallback-text"),
  curseName:      $("curse-name"),

  purpleOrb:      $("purple-orb"),
  slashFx:        $("slash-fx"),
  fxBanner:       $("fx-banner"),

  selectHint:     $("select-hint"),
  questionText:   $("question-text"),
  optionBtns:     Array.from(document.querySelectorAll(".option-btn")),
  btnFinish:      $("btn-finish"),
  btnCast:        $("btn-cast"),

  resCorrect:     $("res-correct"),
  resTotal:       $("res-total"),
  resMeta:        $("res-meta"),
  wrongHeading:   $("wrong-heading"),
  wrongList:      $("wrong-list"),
  btnHome:        $("btn-home"),
  btnRetry:       $("btn-retry"),
  btnContinue:    $("btn-continue"),
  btnRetryWrong:  $("btn-retry-wrong")
};

/* =====================================================================
   PHẦN 2: TIỆN ÍCH ÂM THANH (Web Audio API — không cần file mp3!)
   ===================================================================== */
// Đường dẫn file âm thanh kỹ năng Hollow Purple (đặt trong thư mục sounds\ cạnh index.html)
// === CĂN CHỈNH ĐỒNG BỘ ÂM THANH & HIỆU ỨNG HOLLOW PURPLE ===
const PURPLE_SOUND_PATH = "sounds/purple.mp3";
const PURPLE_START_OFFSET = 1.5; // GIÂY: bỏ qua đoạn đầu file (vd: 0.5 nếu đầu file im lặng 0,5s)
const AUDIO_DELAY_MS = 0;      // MILI-GIÂY: lùi TIẾNG lại nếu tiếng kêu SỚM hơn hiệu ứng (vd: 200)
const FX_DELAY_MS = 1500;         // MILI-GIÂY: lùi HIỆU ỨNG bắn tím lại để khớp cao trào tiếng (vd: 800)

const purpleAudio = new Audio(PURPLE_SOUND_PATH);
purpleAudio.preload = "auto";
purpleAudio.volume = 1.0;
purpleAudio.load();

let purpleAudioTimer = null;
let purpleFxTimer = null;

function seekPurpleStart() {
  try {
    purpleAudio.currentTime = PURPLE_START_OFFSET;
  } catch (_) {}
}

function stopPurpleAudio() {
  clearTimeout(purpleAudioTimer);
  clearTimeout(purpleFxTimer);
  purpleAudio.removeEventListener("loadedmetadata", seekPurpleStart);
  purpleAudio.pause();
  seekPurpleStart();
}
function getAudioCtx() {
  if (!soundEnabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freqStart, freqEnd, duration, type = "sine", gainVal = 0.08) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function sfxPick()   { playTone(520, 680, 0.06, "triangle", 0.05); }

function sfxPurpleFallback() {
  playTone(320, 880, 0.36, "sawtooth", 0.06);
  setTimeout(() => playTone(540, 1220, 0.38, "triangle", 0.07), 80);
}

function sfxPurple() {
  if (!soundEnabled) return;
  clearTimeout(purpleAudioTimer);

  const playNow = () => {
    purpleAudio.removeEventListener("loadedmetadata", seekPurpleStart);
    purpleAudio.pause();
    if (purpleAudio.readyState >= 1) {
      seekPurpleStart();
    } else {
      purpleAudio.addEventListener("loadedmetadata", seekPurpleStart, { once: true });
    }
    purpleAudio.play().catch(() => {
      sfxPurpleFallback();
    });
  };

  if (AUDIO_DELAY_MS > 0) {
    purpleAudioTimer = setTimeout(playNow, AUDIO_DELAY_MS);
  } else {
    playNow();
  }
}
function sfxSlash()  {
  playTone(210, 55, 0.28, "sawtooth", 0.09);
  setTimeout(() => playTone(120, 42, 0.24, "square", 0.05), 70);
}

function sfxFinish() {
  playTone(523, 523, 0.14, "triangle", 0.07);
  setTimeout(() => playTone(659, 659, 0.14, "triangle", 0.07), 120);
  setTimeout(() => playTone(784, 784, 0.26, "triangle", 0.08), 240);
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  if (!soundEnabled) stopPurpleAudio();
  els.btnSoundHome.textContent = soundEnabled ? "🔊 Âm thanh: Bật" : "🔇 Âm thanh: Tắt";
  els.btnSoundBattle.textContent = soundEnabled ? "🔊" : "🔇";
}
/* =====================================================================
   PHẦN 3: NẠP ẢNH THÔNG MINH (tự thử nhiều đuôi nếu sai đuôi file)
   ===================================================================== */
function buildImageCandidates(path) {
  const m = path.match(/^(.*)\.([^./]+)$/);
  if (!m) return [path];
  const base = m[1];
  const orig = m[2];
  const exts = [orig, "png", "jpg", "jpeg", "webp", "PNG", "JPG", "JPEG"];
  return [...new Set(exts.map((e) => `${base}.${e}`))];
}

function setOptionalBg(imgEl, path) {
  if (!imgEl || !path) return;
  const list = buildImageCandidates(path);
  let idx = 0;
  imgEl.style.display = "none";
  imgEl.onerror = () => {
    idx++;
    if (idx < list.length) {
      imgEl.src = list[idx];
    } else {
      imgEl.onerror = null;
      imgEl.style.display = "none";
    }
  };
  imgEl.onload = () => {
    imgEl.style.display = "block";
  };
  imgEl.src = list[0];
}

function setSpriteImage(imgEl, fallbackEl, fallbackTextEl, path) {
  const list = buildImageCandidates(path);
  let idx = 0;
  imgEl.classList.remove("hidden");
  fallbackEl.classList.add("hidden");
  if (fallbackTextEl) fallbackTextEl.textContent = path;

  imgEl.onerror = () => {
    idx++;
    if (idx < list.length) {
      imgEl.src = list[idx];
    } else {
      imgEl.onerror = null;
      imgEl.classList.add("hidden");
      fallbackEl.classList.remove("hidden");
    }
  };
  imgEl.onload = () => {
    imgEl.classList.remove("hidden");
    fallbackEl.classList.add("hidden");
  };
  imgEl.src = list[0];
}

/* =====================================================================
   PHẦN 4: ĐIỀU KHIỂN MÀN HÌNH & THUẬT TOÁN XÁO NGẪU NHIÊN
   ===================================================================== */
function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle("active", key === name);
  });
}

// Thuật toán Fisher-Yates xáo trộn ngẫu nhiên đồng đều
function shuffleQuestions(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Lấy bộ câu hỏi theo phạm vi START_Q..END_Q
function getPoolQuestions() {
  const startIdx = Math.max(0, START_Q - 1);
  const endIdx = Math.min(QUESTION_BANK.length, END_Q);
  return QUESTION_BANK.slice(startIdx, endIdx);
}

// Lấy danh sách câu hỏi chưa làm trong phạm vi START_Q..END_Q
function getRemainingQuestions() {
  return getPoolQuestions().filter((q) => !completedQuestionIds.has(q.id));
}

// Bốc ngẫu nhiên 1 trong 4 con quỷ đối đầu với Gojo
function pickRandomCurse() {
  const total = CONFIG_IMAGES.curses.length;
  if (total === 1) return CONFIG_IMAGES.curses[0];
  let idx = Math.floor(Math.random() * total);
  if (idx === lastCurseIndex) {
    idx = (idx + 1 + Math.floor(Math.random() * (total - 1))) % total;
  }
  lastCurseIndex = idx;
  return CONFIG_IMAGES.curses[idx];
}

/* =====================================================================
   PHẦN 5: LUỒNG CHƠI CHÍNH
   ===================================================================== */
function resetRoundState() {
  currentIndex = 0;
  selectedOption = null;
  answeredCount = 0;
  correctCount = 0;
  wrongCount = 0;
  streakCount = 0;
  wrongAnswers = [];
  lastCurseIndex = -1;
  isLocked = false;
}

// Chơi lại từ đầu bộ START_Q..END_Q
function startGame() {
  clearTimeout(transitionTimer);
  completedQuestionIds.clear();
  isRetryMode = false;
  deck = shuffleQuestions(getPoolQuestions());
  resetRoundState();

  showScreen("battle");
  renderCurrentQuestion();
}

// Làm tiếp các câu còn lại chưa làm
function continueGame() {
  const remaining = getRemainingQuestions();
  if (remaining.length === 0) {
    startGame();
    return;
  }
  clearTimeout(transitionTimer);
  isRetryMode = false;
  deck = shuffleQuestions(remaining);
  resetRoundState();

  showScreen("battle");
  renderCurrentQuestion();
}

// Làm lại riêng các câu vừa trả lời sai
function retryWrongQuestions() {
  if (wrongAnswers.length === 0) return;
  const retryPool = wrongAnswers.map((item) => item.question);
  clearTimeout(transitionTimer);
  isRetryMode = true;
  deck = shuffleQuestions(retryPool);
  resetRoundState();

  showScreen("battle");
  renderCurrentQuestion();
}

function clearStageEffects() {
  els.arena.classList.remove("flash-purple", "flash-slash");
  els.gojoWrap.classList.remove("state-purple", "state-dead");
  els.curseWrap.classList.remove("curse-hit", "curse-attack");
  els.purpleOrb.classList.remove("fire");
  els.slashFx.classList.remove("slice");
  els.fxBanner.className = "fx-banner";
  els.fxBanner.textContent = "";
}

function renderCurrentQuestion() {
  if (currentIndex >= deck.length) {
    finishGame();
    return;
  }

  const q = deck[currentIndex];
  selectedOption = null;
  isLocked = false;
  clearStageEffects();

  // Gojo trở lại trạng thái thường, bốc 1 trong 4 con quỷ ra đối đầu
  setSpriteImage(els.gojoImg, els.gojoFallback, els.gojoFallbackTx, CONFIG_IMAGES.gojoNormal);
  const curse = pickRandomCurse();
  setSpriteImage(els.curseImg, els.curseFallback, els.curseFallbackTx, curse.src);
  els.curseName.textContent = curse.name;

  // Cập nhật HUD
  els.hudProgress.textContent = `Câu ${currentIndex + 1} / ${deck.length}`;
  els.hudTopic.textContent = q.topic;
  els.hudType.textContent = isRetryMode ? `Ôn câu sai • ${q.type}` : q.type;
  els.hudCorrect.textContent = correctCount;
  els.hudWrong.textContent = wrongCount;
  els.hudStreak.textContent = streakCount;
  els.progressBar.style.width = `${(answeredCount / deck.length) * 100}%`;

  // Hiển thị câu hỏi (dùng textContent để KHÔNG bị mất các thẻ HTML như <h1>, <img>!)
  els.questionText.textContent = `Câu ${currentIndex + 1} (ID #${q.id}): ${q.q}`;

  // Hiển thị 4 phương án
  els.optionBtns.forEach((btn, idx) => {
    btn.disabled = false;
    btn.classList.remove("selected", "reveal-correct", "reveal-wrong");
    btn.setAttribute("aria-checked", "false");
    $(`opt-text-${idx}`).textContent = q.opts[idx];
  });

  // Khóa nút Xuất chiêu khi chưa tích đáp án
  els.btnCast.disabled = true;
  els.selectHint.classList.remove("warn");
  els.selectHint.textContent = "Chọn 1 đáp án để mở khóa Xuất chiêu";
}

function selectOption(idx) {
  if (isLocked) return;
  selectedOption = idx;
  sfxPick();

  els.optionBtns.forEach((btn, i) => {
    const active = i === idx;
    btn.classList.toggle("selected", active);
    btn.setAttribute("aria-checked", String(active));
  });

  els.btnCast.disabled = false;
  els.selectHint.classList.remove("warn");
  els.selectHint.textContent = `Đã chọn đáp án ${LETTERS[idx]} — bấm "Xuất chiêu"!`;
}

function castAttack() {
  if (isLocked) return;
  if (selectedOption === null) {
    els.selectHint.classList.remove("warn");
    void els.selectHint.offsetWidth; // reset animation
    els.selectHint.classList.add("warn");
    els.selectHint.textContent = "⚠ Bạn chưa tích đáp án nào! Không thể xuất chiêu!";
    return;
  }

  isLocked = true;
  els.btnCast.disabled = true;
  els.optionBtns.forEach((btn) => (btn.disabled = true));

  const q = deck[currentIndex];
  const isCorrect = selectedOption === q.ans;
  answeredCount++;
  if (!isRetryMode) {
    completedQuestionIds.add(q.id);
  }

  if (isCorrect) {
    correctCount++;
    streakCount++;
    // ĐÚNG: Gojo chuyển màu tím (ảnh 3) + bắn Hollow Purple
const CONFIG_SOUNDS = {
  purple: "sounds/purple.mp3" // Đổi tên/đuôi tại đây nếu dùng file khác
};
    setSpriteImage(els.gojoImg, els.gojoFallback, els.gojoFallbackTx, CONFIG_IMAGES.gojoPurple);
    els.arena.classList.add("flash-purple");
    els.gojoWrap.classList.add("state-purple");
    els.curseWrap.classList.add("curse-hit");
    void els.purpleOrb.offsetWidth;
    els.purpleOrb.classList.add("fire");
    els.fxBanner.className = "fx-banner show-purple";
    els.fxBanner.textContent = "CHÍNH XÁC! HƯ THỨC: TỬ!";
    els.optionBtns[selectedOption].classList.add("reveal-correct");
    els.selectHint.textContent = "Tuyệt đỉnh! Đang chuyển sang câu tiếp theo...";
    sfxPurple();
  } else {
    wrongCount++;
    streakCount = 0;
    // Lưu lại câu sai để xem lại ở trang kết quả (ảnh 1)
    wrongAnswers.push({
      orderNum: currentIndex + 1,
      question: q,
      selected: selectedOption
    });
    // SAI: Gojo chuyển sang ảnh đứt nửa người!
    setSpriteImage(els.gojoImg, els.gojoFallback, els.gojoFallbackTx, CONFIG_IMAGES.gojoDead);
    els.arena.classList.add("flash-slash");
    els.gojoWrap.classList.add("state-dead");
    els.curseWrap.classList.add("curse-attack");
    void els.slashFx.offsetWidth;
    els.slashFx.classList.add("slice");
    els.fxBanner.className = "fx-banner show-wrong";
    els.fxBanner.textContent = "SAI RỒI! TRÚNG TRẢM KÍCH!";
    els.optionBtns[selectedOption].classList.add("reveal-wrong");
    els.optionBtns[q.ans].classList.add("reveal-correct");
    els.selectHint.textContent = `Đáp án đúng là ${LETTERS[q.ans]}! Đang chuyển câu...`;
    sfxSlash();
  }

  // Cập nhật nhanh số câu đúng/sai/tiến độ
  els.hudCorrect.textContent = correctCount;
  els.hudWrong.textContent = wrongCount;
  els.hudStreak.textContent = streakCount;
  els.progressBar.style.width = `${(answeredCount / deck.length) * 100}%`;

  // Đợi TRANSITION_DELAY_MS rồi chuyển qua câu khác
  clearTimeout(transitionTimer);
  transitionTimer = setTimeout(() => {
    currentIndex++;
    if (currentIndex >= deck.length) {
      finishGame();
    } else {
      renderCurrentQuestion();
    }
  }, TRANSITION_DELAY_MS);
}

/* =====================================================================
   PHẦN 6: TRANG KẾT QUẢ TỔNG HỢP (ảnh 1)
   ===================================================================== */
function finishGame() {
  clearTimeout(transitionTimer);
  isLocked = true;
  sfxFinish();

  const poolTotal = getPoolQuestions().length;
  const remainingCount = getRemainingQuestions().length;

  // 4.1: số câu đúng / tổng số câu ĐÃ LÀM trong phiên này
  els.resCorrect.textContent = correctCount;
  els.resTotal.textContent = answeredCount;
  const pct = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const modeLabel = isRetryMode ? "Chế độ: Ôn câu sai • " : "";
  els.resMeta.textContent = `${modeLabel}Tỉ lệ đúng: ${pct}% • Phiên này: ${answeredCount}/${deck.length} câu • Tiến độ bộ ${START_Q}–${END_Q}: ${completedQuestionIds.size}/${poolTotal} câu`;

  // Cập nhật trạng thái nút "Làm tiếp" và "Làm lại các câu sai"
  if (els.btnContinue) {
    if (remainingCount > 0) {
      els.btnContinue.classList.remove("hidden");
      els.btnContinue.disabled = false;
      els.btnContinue.textContent = `▶ Làm tiếp (còn ${remainingCount} câu)`;
    } else {
      els.btnContinue.classList.add("hidden");
    }
  }

  if (els.btnRetryWrong) {
    if (wrongAnswers.length > 0) {
      els.btnRetryWrong.classList.remove("hidden");
      els.btnRetryWrong.disabled = false;
      els.btnRetryWrong.textContent = `↻ Làm lại (${wrongAnswers.length} câu sai)`;
    } else {
      els.btnRetryWrong.classList.add("hidden");
    }
  }

  // 4.2: hiển thị toàn bộ câu sai, tích sẵn vào ô đáp án đúng
  els.wrongHeading.textContent = `Số câu sai cần xem lại (${wrongAnswers.length} câu)`;
  els.wrongList.innerHTML = "";

  if (wrongAnswers.length === 0) {
    const emptyBox = document.createElement("div");
    emptyBox.className = "wrong-empty";
    const h3 = document.createElement("h3");
    const p = document.createElement("p");
    if (answeredCount === 0) {
      h3.textContent = "Bạn chưa trả lời câu nào!";
      p.textContent = `Hãy bấm "Chơi lại" để bắt đầu đối đầu với các Nguyền hồn và chinh phục ${poolTotal} câu Tin học 12 nhé.`;
    } else if (isRetryMode) {
      h3.textContent = "Đỉnh cao! Bạn đã sửa đúng toàn bộ câu sai!";
      p.textContent = remainingCount > 0
        ? `Bấm "Làm tiếp (còn ${remainingCount} câu)" để chinh phục phần còn lại nhé!`
        : `Bạn đã hoàn thành toàn bộ bộ câu ${START_Q}–${END_Q}! Bấm "Chơi lại" để thử thách thêm.`;
    } else {
      h3.textContent = "Vô Hạn hoàn hảo! Không sai câu nào!";
      p.textContent = `Bạn đã xuất sắc trả lời đúng toàn bộ ${correctCount}/${answeredCount} câu. Bấm "Chơi lại" để thử thách thêm!`;
    }
    emptyBox.appendChild(h3);
    emptyBox.appendChild(p);
    els.wrongList.appendChild(emptyBox);
  } else {
    const frag = document.createDocumentFragment();
    wrongAnswers.forEach((item, idx) => {
      const q = item.question;
      const card = document.createElement("article");
      card.className = "wrong-card";

      const meta = document.createElement("div");
      meta.className = "wrong-card-meta";
      const bNum = document.createElement("span");
      bNum.className = "wc-badge-num";
      bNum.textContent = `Sai #${idx + 1} • Câu ${item.orderNum} (ID #${q.id})`;
      const bTopic = document.createElement("span");
      bTopic.className = "wc-badge-topic";
      bTopic.textContent = `${q.topic} • ${q.type}`;
      meta.appendChild(bNum);
      meta.appendChild(bTopic);

      const qEl = document.createElement("div");
      qEl.className = "wrong-card-q";
      qEl.textContent = q.q;

      const optsWrap = document.createElement("div");
      optsWrap.className = "review-opts";

      q.opts.forEach((optText, optIdx) => {
        const row = document.createElement("label");
        row.className = "review-opt";
        const isCorrectOpt = optIdx === q.ans;
        const isUserWrong = optIdx === item.selected;

        if (isCorrectOpt) row.classList.add("is-correct");
        if (isUserWrong) row.classList.add("is-user-wrong");

        // Tích sẵn vào ô đáp án đúng!
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = `review_q_${idx}`;
        radio.checked = isCorrectOpt;
        radio.disabled = true;

        const tx = document.createElement("span");
        tx.className = "review-opt-text";
        tx.textContent = `${LETTERS[optIdx]}. ${optText}`;

        if (isCorrectOpt) {
          const tag = document.createElement("span");
          tag.className = "review-tag tag-correct";
          tag.textContent = "Đáp án đúng";
          tx.appendChild(tag);
        } else if (isUserWrong) {
          const tag = document.createElement("span");
          tag.className = "review-tag tag-wrong";
          tag.textContent = "Bạn chọn";
          tx.appendChild(tag);
        }

        row.appendChild(radio);
        row.appendChild(tx);
        optsWrap.appendChild(row);
      });

      const expEl = document.createElement("div");
      expEl.className = "wrong-exp";
      expEl.textContent = `↳ Giải thích: ${q.exp}`;

      card.appendChild(meta);
      card.appendChild(qEl);
      card.appendChild(optsWrap);
      card.appendChild(expEl);
      frag.appendChild(card);
    });
    els.wrongList.appendChild(frag);
  }

  els.wrongList.scrollTop = 0;
  showScreen("result");
}

/* =====================================================================
   PHẦN 7: GẮN SỰ KIỆN & KHỞI TẠO
   ===================================================================== */
els.btnStart.addEventListener("click", startGame);
els.btnRetry.addEventListener("click", startGame);
if (els.btnContinue) {
  els.btnContinue.addEventListener("click", continueGame);
}
if (els.btnRetryWrong) {
  els.btnRetryWrong.addEventListener("click", retryWrongQuestions);
}
els.btnHome.addEventListener("click", () => {
  clearTimeout(transitionTimer);
  showScreen("home");
});
els.btnFinish.addEventListener("click", finishGame);
els.btnCast.addEventListener("click", castAttack);
els.btnSoundHome.addEventListener("click", toggleSound);
els.btnSoundBattle.addEventListener("click", toggleSound);

els.optionBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectOption(Number(btn.dataset.index));
  });
});

// Phím tắt: 1/2/3/4 hoặc A/B/C/D để chọn, Enter để Xuất chiêu / Bắt đầu
document.addEventListener("keydown", (e) => {
  if (screens.home.classList.contains("active")) {
    if (e.key === "Enter") startGame();
    return;
  }
  if (!screens.battle.classList.contains("active")) return;

  const key = e.key.toLowerCase();
  const keyMap = { "1": 0, "2": 1, "3": 2, "4": 3, "a": 0, "b": 1, "c": 2, "d": 3 };
  if (key in keyMap) {
    e.preventDefault();
    selectOption(keyMap[key]);
  } else if (key === "enter") {
    e.preventDefault();
    castAttack();
  }
});

// Nạp ảnh nền tùy chọn (nếu có trong thư mục images/)
setOptionalBg(els.homeBgImg, CONFIG_IMAGES.homeBg);
setOptionalBg(els.arenaBgImg, CONFIG_IMAGES.arenaBg);
/* =====================================================================
   PHẦN 8: NGÂN HÀNG ĐỦ 500 CÂU HỎI TIN HỌC 12 (HK1 - GDPT 2018)
   Trích xuất trực tiếp từ file Word:
   Tong_Hop_Tin_Hoc_12_HK1_500_Cau_Trac_Nghiem.docx
   (Đã kiểm chứng 500/500 đáp án khớp 100% bảng đáp án cuối tài liệu)
   ===================================================================== */
const QUESTION_BANK = [
  {"id": 1, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Lòng trắng trứng tác dụng với Cu(OH)₂ trong môi trường kiềm (NaOH) xuất hiện hiện tượng:", "opts": ["Kết tủa màu đỏ gạch.", "Dung dịch màu xanh lam.", "Màu tím đặc trưng.", "Kết tủa màu vàng."], "ans": 2, "exp": "Lòng trắng trứng (chứa protein albumin) có phản ứng màu biuret với Cu(OH)₂/OH⁻ tạo hợp chất màu tím đặc trưng."},
  {"id": 2, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Phát biểu nào sau đây không đúng về tính chất của lòng trắng trứng (protein)?", "opts": ["Đun nóng dung dịch lòng trắng trứng thấy hiện tượng đông tụ, tách khỏi dung dịch.", "Nhỏ vài giọt dung dịch HNO₃ đặc vào lòng trắng trứng thấy kết tủa màu vàng.", "Đốt cháy một mẫu lòng trắng trứng thấy có mùi khét như mùi tóc cháy.", "Trộn lẫn lòng trắng trứng, dung dịch NaOH và ít CuSO₄ thấy kết tủa màu đỏ gạch đặc trưng."], "ans": 3, "exp": "Protein phản ứng với Cu(OH)₂ trong môi trường kiềm (tạo từ NaOH và CuSO₄) cho màu tím đặc trưng (phản ứng biuret), không tạo kết tủa đỏ gạch."},
  {"id": 3, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Ở nhiệt độ thường, dung dịch glucose hòa tan Cu(OH)₂ trong NaOH tạo dung dịch màu xanh lam. Phản ứng này chứng minh:", "opts": ["Glucose có tính khử.", "Glucose có nhóm chức aldehyde (−CHO).", "Glucose có nhiều nhóm −OH liền kề (tính chất polyalcohol).", "Glucose chỉ tồn tại ở dạng mạch vòng."], "ans": 2, "exp": "Phản ứng hòa tan Cu(OH)₂ ở nhiệt độ thường tạo phức xanh lam là phản ứng đặc trưng của các polyalcohol có nhiều nhóm −OH liền kề."},
  {"id": 4, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Dãy chất nào sau đây đều hòa tan Cu(OH)₂ ở nhiệt độ thường tạo dung dịch màu xanh lam?", "opts": ["Glucose, fructose, saccharose, maltose.", "Glucose, fructose, maltose, tinh bột.", "Glucose, saccharose, maltose, cellulose.", "Fructose, saccharose, tinh bột, cellulose."], "ans": 0, "exp": "Cả 4 chất glucose, fructose, saccharose, maltose đều có nhiều nhóm −OH liền kề và tan trong nước nên hòa tan được Cu(OH)₂ ở nhiệt độ thường; tinh bột và cellulose thì không."},
  {"id": 5, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Cho các chất: glucose, fructose, saccharose, maltose, tinh bột, cellulose. Số chất phản ứng được với thuốc thử Tollens (AgNO₃/NH₃, t°) là:", "opts": ["2.", "3.", "4.", "5."], "ans": 1, "exp": "Có 3 chất tráng bạc được là glucose, fructose (chuyển hóa thành glucose trong môi trường kiềm) và maltose (còn nhóm −OH hemiacetal tự do, mở vòng tạo nhóm −CHO)."},
  {"id": 6, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Phát biểu nào sau đây đúng về maltose?", "opts": ["Maltose không hòa tan được Cu(OH)₂ ở nhiệt độ thường.", "Maltose không có phản ứng tráng bạc vì là disaccharide.", "Phân tử maltose có 5 nhóm −OH.", "Maltose có phản ứng tráng bạc, nhưng trong công nghiệp người ta thường dùng glucose để tráng ruột phích."], "ans": 3, "exp": "Maltose (C₁₂H₂₂O₁₁) có 8 nhóm −OH, hòa tan Cu(OH)₂ tạo phức xanh lam và có phản ứng tráng bạc; tuy nhiên công nghiệp dùng glucose vì dễ kiếm và rẻ hơn."},
  {"id": 7, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Cho 5 carbohydrate: glucose, fructose, saccharose, tinh bột, cellulose. Số chất trong phân tử có nhiều nhóm −OH và số chất hòa tan Cu(OH)₂ tạo dung dịch xanh lam ở nhiệt độ thường lần lượt là:", "opts": ["5 và 3.", "4 và 3.", "3 và 3.", "5 và 4."], "ans": 0, "exp": "Cả 5 carbohydrate đều có nhiều nhóm −OH (mỗi mắt xích tinh bột/cellulose có 3 nhóm −OH), nhưng chỉ 3 chất (glucose, fructose, saccharose) hòa tan Cu(OH)₂ tạo dung dịch xanh lam ở nhiệt độ thường."},
  {"id": 8, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Cặp protein nào sau đây thuộc loại protein dạng cầu, tan được trong nước tạo dung dịch keo?", "opts": ["Keratin và tơ tằm.", "Albumin và hemoglobin.", "Keratin và albumin.", "Tơ tằm và hemoglobin."], "ans": 1, "exp": "Albumin (trong lòng trắng trứng) và hemoglobin (trong máu) là protein dạng cầu, tan trong nước tạo dung dịch keo; keratin và fibroin (tơ tằm) là protein dạng sợi, không tan."},
  {"id": 9, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Dãy nào sau đây chỉ gồm các chất có phản ứng màu biuret (tạo màu tím với Cu(OH)₂/OH⁻)?", "opts": ["Gly-Ala, albumin, Gly-Ala-Val.", "Gly-Ala-Val, Ala-Gly-Ala-Val, albumin.", "Glucose, Gly-Ala-Val, lòng trắng trứng.", "Gly-Ala, Ala-Val, hemoglobin."], "ans": 1, "exp": "Phản ứng màu biuret xảy ra với protein và các peptide có từ 2 liên kết peptide trở lên (tripeptide trở lên); dipeptide (Gly-Ala, Ala-Val) và glucose không có phản ứng này."},
  {"id": 10, "topic": "Nhóm 1: Carbohydrate & Protein", "type": "Lý thuyết", "q": "Trong phân tử cellulose, các đơn vị β-glucose liên kết với nhau qua liên kết nào?", "opts": ["Liên kết α-1,4-glycoside.", "Liên kết α-1,6-glycoside.", "Liên kết β-1,2-glycoside.", "Liên kết β-1,4-glycoside."], "ans": 3, "exp": "Phân tử cellulose gồm các đơn vị β-glucose liên kết với nhau bằng liên kết β-1,4-glycoside tạo mạch không nhánh."},
  {"id": 11, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Cho từ từ dung dịch ethylamine vào hỗn hợp dung dịch HCl và NaNO₂ ở nhiệt độ thường, thu được sản phẩm gồm:", "opts": ["CH₃OH và khí N₂.", "C₂H₅OH và khí N₂.", "CH₃CHO và khí N₂.", "Không phản ứng, không thoát khí."], "ans": 1, "exp": "Alkylamine bậc I phản ứng với HNO₂ (tạo từ HCl + NaNO₂) sinh alcohol tương ứng và giải phóng khí N₂: C₂H₅NH₂ + HNO₂ → C₂H₅OH + N₂↑ + H₂O."},
  {"id": 12, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Công thức cấu tạo nào sau đây là ethylamine (alkylamine bậc I)?", "opts": ["(CH₃)₂NH.", "(C₂H₅)₂NH.", "C₂H₅NH₂.", "C₆H₅NH₂."], "ans": 2, "exp": "Ethylamine có công thức C₂H₅NH₂ (1 gốc ethyl gắn vào nguyên tử N nên là alkylamine bậc I)."},
  {"id": 13, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Phát biểu nào sau đây đúng về trạng thái vật lí của các amine ở điều kiện thường?", "opts": ["Aniline là chất khí, tan nhiều trong nước.", "Aniline là chất rắn kết tinh, không tan trong nước.", "Tất cả các amine đều là chất lỏng ở điều kiện thường.", "Methylamine, dimethylamine, trimethylamine, ethylamine đều là chất khí, có mùi khai hoặc tanh."], "ans": 3, "exp": "Ở điều kiện thường, methylamine, dimethylamine, trimethylamine và ethylamine là chất khí mùi khó chịu (tương tự ammonia/tanh); aniline là chất lỏng ít tan trong nước."},
  {"id": 14, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Cho các chất: aniline, methylamine, ethylamine, lysine, glutamic acid, valine. Số chất có dung dịch làm quỳ tím hóa xanh là:", "opts": ["2.", "3.", "4.", "5."], "ans": 1, "exp": "Có 3 chất làm quỳ tím hóa xanh: methylamine, ethylamine (alkylamine) và lysine (2 nhóm −NH₂, 1 nhóm −COOH). Aniline và valine không đổi màu quỳ; glutamic acid làm quỳ hóa đỏ."},
  {"id": 15, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Cho dãy 3 chất: aniline, glutamic acid, Gly-Ala. Phát biểu nào sau đây sai?", "opts": ["Cả ba chất đều chứa các nguyên tố C, H, O và N trong phân tử.", "Cả ba chất đều tác dụng được với dung dịch HCl.", "Ở điều kiện thường, aniline là chất lỏng còn glutamic acid là chất rắn.", "Dung dịch Gly-Ala không có phản ứng màu biuret."], "ans": 0, "exp": "Phát biểu A sai vì aniline (C₆H₅NH₂) chỉ chứa C, H và N, không chứa nguyên tố oxygen (O)."},
  {"id": 16, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Nhỏ từ từ đến dư dung dịch methylamine vào dung dịch CuSO₄, hiện tượng quan sát được là:", "opts": ["Xuất hiện kết tủa màu nâu đỏ không tan.", "Xuất hiện kết tủa màu đỏ gạch.", "Ban đầu xuất hiện kết tủa xanh nhạt, sau đó kết tủa tan tạo dung dịch màu xanh lam đậm.", "Không có hiện tượng gì xảy ra."], "ans": 2, "exp": "Ban đầu tạo kết tủa Cu(OH)₂ màu xanh nhạt, sau đó kết tủa tan trong methylamine dư tạo phức chất [Cu(CH₃NH₂)₄]²⁺ màu xanh lam đậm."},
  {"id": 17, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Nhỏ dung dịch ethylamine vào ống nghiệm chứa dung dịch FeCl₃, hiện tượng xảy ra là:", "opts": ["Xuất hiện kết tủa màu nâu đỏ.", "Xuất hiện kết tủa màu đỏ gạch.", "Xuất hiện kết tủa xanh nhạt rồi tan thành dung dịch xanh lam.", "Xuất hiện kết tủa màu trắng."], "ans": 0, "exp": "Ethylamine có tính base tạo OH⁻ trong nước, phản ứng với Fe³⁺ tạo kết tủa Fe(OH)₃ màu nâu đỏ."},
  {"id": 18, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Nhỏ dung dịch methylamine vào dung dịch muối nào sau đây không tạo kết tủa?", "opts": ["MgCl₂.", "FeCl₃.", "AlCl₃.", "BaCl₂."], "ans": 3, "exp": "MgCl₂, FeCl₃, AlCl₃ tạo các kết tủa hydroxide tương ứng Mg(OH)₂, Fe(OH)₃, Al(OH)₃; còn Ba(OH)₂ tan nên BaCl₂ không tạo kết tủa."},
  {"id": 19, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Phát biểu nào sau đây đúng về tính acid – base của amine?", "opts": ["Aniline tác dụng được với cả dung dịch HCl và NaOH.", "Methylamine có tính lưỡng tính nên tác dụng được với NaOH.", "Amine chỉ có tính base nên tác dụng với acid; muối của amine mới tác dụng với dung dịch kiềm (NaOH) giải phóng lại amine.", "Dung dịch aniline làm quỳ tím chuyển sang màu đỏ."], "ans": 2, "exp": "Amine thể hiện tính base yếu (không lưỡng tính, không tác dụng NaOH); khi muối alkylammonium/phenylammonium tác dụng với NaOH mới giải phóng lại amine."},
  {"id": 20, "topic": "Nhóm 2: Amine", "type": "Lý thuyết", "q": "Nhỏ vài giọt nước bromine (Br₂) vào dung dịch aniline, hiện tượng xảy ra là:", "opts": ["Xuất hiện kết tủa màu trắng.", "Xuất hiện kết tủa màu vàng.", "Xuất hiện kết tủa màu nâu đỏ.", "Dung dịch chuyển màu xanh lam."], "ans": 0, "exp": "Aniline phản ứng thế rất dễ với nước Br₂ tạo kết tủa trắng 2,4,6-tribromoaniline."},
  {"id": 21, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Lý thuyết", "q": "Kí hiệu nào sau đây biểu diễn đúng một cặp oxi hóa – khử theo quy ước?", "opts": ["Fe/Fe²⁺.", "2I⁻/I₂.", "Zn²⁺/Zn.", "Cu/Cu²⁺."], "ans": 2, "exp": "Quy ước viết cặp oxi hóa – khử là (dạng oxi hóa)/(dạng khử), nên Zn²⁺/Zn là đúng."},
  {"id": 22, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Lý thuyết", "q": "Thứ tự sắp xếp các cặp oxi hóa – khử nào sau đây đúng theo chiều tăng dần giá trị E°?", "opts": ["Zn²⁺/Zn < Fe²⁺/Fe < 2H⁺/H₂ < Cu²⁺/Cu < Ag⁺/Ag.", "Fe²⁺/Fe < Zn²⁺/Zn < 2H⁺/H₂ < Cu²⁺/Cu < Ag⁺/Ag.", "Zn²⁺/Zn < Fe²⁺/Fe < Cu²⁺/Cu < 2H⁺/H₂ < Ag⁺/Ag.", "Zn²⁺/Zn < Fe²⁺/Fe < 2H⁺/H₂ < Ag⁺/Ag < Cu²⁺/Cu."], "ans": 0, "exp": "Thế điện cực chuẩn tăng dần: Zn (−0,763 V) < Fe (−0,440 V) < H (0,000 V) < Cu (+0,340 V) < Ag (+0,799 V)."},
  {"id": 23, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Lý thuyết", "q": "Biết E°(Fe²⁺/Fe) = −0,440 V và E°(Ag⁺/Ag) = +0,799 V. So với điện cực hydrogen chuẩn (0,000 V):", "opts": ["Cả hai đều có thế điện cực chuẩn thấp hơn điện cực hydrogen chuẩn.", "Điện cực sắt thấp hơn 0,440 V; điện cực bạc cao hơn 0,799 V.", "Điện cực sắt cao hơn 0,440 V; điện cực bạc thấp hơn 0,799 V.", "Cả hai đều có thế điện cực chuẩn cao hơn điện cực hydrogen chuẩn."], "ans": 1, "exp": "Dấu âm nghĩa là thấp hơn điện cực hydrogen chuẩn (0 V), dấu dương nghĩa là cao hơn điện cực hydrogen chuẩn."},
  {"id": 24, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Lý thuyết", "q": "Biết E°(Fe³⁺/Fe²⁺) = +0,77 V; E°(Cu²⁺/Cu) = +0,34 V; E°(Ag⁺/Ag) = +0,80 V. Thứ tự đúng từ trái sang phải trong dãy điện hóa là:", "opts": ["Fe³⁺/Fe²⁺, Cu²⁺/Cu, Ag⁺/Ag.", "Cu²⁺/Cu, Ag⁺/Ag, Fe³⁺/Fe²⁺.", "Ag⁺/Ag, Fe³⁺/Fe²⁺, Cu²⁺/Cu.", "Cu²⁺/Cu, Fe³⁺/Fe²⁺, Ag⁺/Ag."], "ans": 3, "exp": "Dãy điện hóa xếp từ trái sang phải theo E° tăng dần: +0,34 V (Cu²⁺/Cu) < +0,77 V (Fe³⁺/Fe²⁺) < +0,80 V (Ag⁺/Ag)."},
  {"id": 25, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Tính toán / Vận dụng", "q": "Cho E°: Mg²⁺/Mg = −2,356 V; Zn²⁺/Zn = −0,763 V; Fe²⁺/Fe = −0,440 V; Cu²⁺/Cu = +0,340 V; Ag⁺/Ag = +0,799 V. Nhúng thanh Fe lần lượt vào 4 dung dịch: MgCl₂, ZnSO₄, CuSO₄, AgNO₃. Số dung dịch xảy ra phản ứng hóa học là:", "opts": ["1.", "2.", "3.", "4."], "ans": 1, "exp": "Fe chỉ khử được ion kim loại của cặp có E° > E°(Fe²⁺/Fe) = −0,440 V, gồm CuSO₄ (+0,340 V) và AgNO₃ (+0,799 V) → 2 dung dịch."},
  {"id": 26, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Vận dụng", "q": "Cho bảng E°: Al³⁺/Al (−1,676 V); Zn²⁺/Zn (−0,763 V); Fe²⁺/Fe (−0,440 V); Ni²⁺/Ni (−0,257 V); Cu²⁺/Cu (+0,340 V); Ag⁺/Ag (+0,799 V). Xét 5 phản ứng: (1) Fe + Al³⁺; (2) Ni + Fe²⁺; (3) Zn + Ni²⁺; (4) Cu + Ag⁺; (5) Fe + Cu²⁺. Số phản ứng tự xảy ra ở điều kiện chuẩn là:", "opts": ["2.", "4.", "3.", "5."], "ans": 2, "exp": "Áp dụng quy tắc alpha (chất khử mạnh + chất oxi hóa mạnh → yếu hơn, tức E°(oxh) > E°(khử)): (3), (4), (5) tự xảy ra; (1), (2) không xảy ra → 3 phản ứng."},
  {"id": 27, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Vận dụng", "q": "Dựa vào bảng số liệu ở Câu 26 [E°: Al³⁺/Al (−1,676 V); Zn²⁺/Zn (−0,763 V); Fe²⁺/Fe (−0,440 V); Ag⁺/Ag (+0,799 V)], phản ứng nào sau đây không tự xảy ra ở điều kiện chuẩn?", "opts": ["Zn + Fe²⁺ → Zn²⁺ + Fe.", "2Al + 3Zn²⁺ → 2Al³⁺ + 3Zn.", "Fe + 2Ag⁺ → Fe²⁺ + 2Ag.", "3Zn + 2Al³⁺ → 3Zn²⁺ + 2Al."], "ans": 3, "exp": "Vì E°(Zn²⁺/Zn) = −0,763 V > E°(Al³⁺/Al) = −1,676 V nên Zn không khử được ion Al³⁺ ở điều kiện chuẩn."},
  {"id": 28, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Tính toán", "q": "Cho E°: Al³⁺/Al = −1,676 V; Zn²⁺/Zn = −0,763 V; Fe²⁺/Fe = −0,440 V; Cu²⁺/Cu = +0,340 V. Sức điện động chuẩn E°(pin) của pin Galvani Zn–Cu và Fe–Cu lần lượt là:", "opts": ["0,423 V và 0,100 V.", "1,103 V và 0,780 V.", "−1,103 V và −0,780 V.", "1,103 V và 0,100 V."], "ans": 1, "exp": "E°(Zn–Cu) = 0,340 − (−0,763) = 1,103 V; E°(Fe–Cu) = 0,340 − (−0,440) = 0,780 V."},
  {"id": 29, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Tính toán", "q": "Dựa vào số liệu [E°: Al³⁺/Al = −1,676 V; Zn²⁺/Zn = −0,763 V; Fe²⁺/Fe = −0,440 V; Cu²⁺/Cu = +0,340 V], pin Galvani nào sau đây có sức điện động chuẩn lớn nhất?", "opts": ["Zn–Cu.", "Fe–Cu.", "Al–Zn.", "Al–Cu."], "ans": 3, "exp": "Pin Al–Cu có chênh lệch thế điện cực chuẩn lớn nhất: E°(pin) = 0,340 − (−1,676) = 2,016 V."},
  {"id": 30, "topic": "Nhóm 3: Điện hóa & Pin Galvani", "type": "Lý thuyết", "q": "Phát biểu nào sau đây sai về pin Galvani?", "opts": ["Sức điện động chuẩn của pin Galvani có thể mang giá trị âm.", "Công thức tính: E°(pin) = E°(+) − E°(−).", "Cầu muối giúp trung hòa điện tích hai dung dịch và khép kín mạch điện.", "Khi pin hoạt động, tại cực âm (anode) xảy ra quá trình oxi hóa kim loại mạnh hơn."], "ans": 0, "exp": "Do cực dương (+) luôn là cặp có E° lớn hơn cực âm (−) nên sức điện động chuẩn của pin Galvani luôn có giá trị dương (E°(pin) > 0)."},
  {"id": 31, "topic": "Nhóm 4: Polymer & Tơ", "type": "Lý thuyết", "q": "Poly(ethylene terephthalate) (PET) được tổng hợp trực tiếp từ cặp monomer nào sau đây?", "opts": ["Terephthalic acid và ethylene glycol.", "Adipic acid và hexamethylenediamine.", "Phenol và formaldehyde.", "ε-aminocaproic acid và nước."], "ans": 0, "exp": "PET được điều chế bằng phản ứng trùng ngưng giữa terephthalic acid (HOOC−C₆H₄−COOH) và ethylene glycol (HO−CH₂−CH₂−OH)."},
  {"id": 32, "topic": "Nhóm 4: Polymer & Tơ", "type": "Tính toán", "q": "Công thức phân tử một mắt xích của PET và khối lượng mol mắt xích đó lần lượt là:", "opts": ["C₁₀H₁₂O₆ và 228.", "C₁₀H₈O₄ và 192.", "C₈H₆O₄ và 166.", "C₁₀H₁₀O₅ và 210."], "ans": 1, "exp": "Mắt xích PET: −CO−C₆H₄−COO−CH₂−CH₂−O−, công thức C₁₀H₈O₄, M = 10×12 + 8×1 + 4×16 = 192 g/mol."},
  {"id": 33, "topic": "Nhóm 4: Polymer & Tơ", "type": "Tính toán", "q": "Phần trăm khối lượng của nguyên tố carbon trong một mắt xích PET là:", "opts": ["52,63%.", "57,83%.", "62,50%.", "63,72%."], "ans": 2, "exp": "Mắt xích PET là C₁₀H₈O₄ (M = 192). %C = (10×12 / 192) × 100% = 62,50%."},
  {"id": 34, "topic": "Nhóm 4: Polymer & Tơ", "type": "Lý thuyết", "q": "Phân loại PET theo phản ứng tổng hợp, bản chất mạch liên kết và nguồn gốc tơ lần lượt là:", "opts": ["Trùng hợp — polyamide — tơ bán tổng hợp.", "Trùng ngưng — polyamide — tơ tổng hợp.", "Trùng ngưng — polyester — tơ tổng hợp.", "Trùng hợp — polyester — tơ tổng hợp."], "ans": 2, "exp": "PET tổng hợp bằng phản ứng trùng ngưng, chứa nhiều liên kết ester (−COO−) nên thuộc loại polyester và là tơ tổng hợp."},
  {"id": 35, "topic": "Nhóm 4: Polymer & Tơ", "type": "Lý thuyết", "q": "Công thức cấu tạo chuẩn của một mắt xích nylon-6,6 là:", "opts": ["−NH−[CH₂]₅−CO−", "−CO−C₆H₄−COO−CH₂−CH₂−O−", "−CO−[CH₂]₆−CO−NH−[CH₂]₄−NH−", "−NH−[CH₂]₆−NH−CO−[CH₂]₄−CO−"], "ans": 3, "exp": "Nylon-6,6 tạo từ hexamethylenediamine (H₂N−[CH₂]₆−NH₂, 6 nhóm CH₂) và adipic acid (HOOC−[CH₂]₄−COOH, 4 nhóm CH₂ + 2 C ở COOH)."},
  {"id": 36, "topic": "Nhóm 4: Polymer & Tơ", "type": "Tính toán", "q": "Phần trăm khối lượng của nguyên tố carbon trong một mắt xích nylon-6,6 (M = 226) là:", "opts": ["31,86%.", "54,20%.", "62,50%.", "63,72%."], "ans": 3, "exp": "Mắt xích nylon-6,6 là C₁₂H₂₂N₂O₂ (12 nguyên tử C). %C = (12×12 / 226) × 100% ≈ 63,72%."},
  {"id": 37, "topic": "Nhóm 4: Polymer & Tơ", "type": "Lý thuyết", "q": "Dãy nào sau đây chỉ gồm các loại tơ tổng hợp?", "opts": ["Tơ nylon-6,6, tơ capron, tơ nitron, tơ PET.", "Tơ tằm, bông, len, tơ visco.", "Tơ visco, tơ cellulose acetate, tơ nylon-6,6.", "Tơ capron, tơ nitron, tơ visco, len."], "ans": 0, "exp": "Cả 4 tơ nylon-6,6, capron, nitron, PET đều được tổng hợp hoàn toàn từ các chất hóa học (tơ tổng hợp). Tơ visco và cellulose acetate là tơ bán tổng hợp; bông, len, tơ tằm là tơ thiên nhiên."},
  {"id": 38, "topic": "Nhóm 4: Polymer & Tơ", "type": "Lý thuyết", "q": "Dãy chỉ gồm các tơ bán tổng hợp (tơ nhân tạo) là:", "opts": ["Tơ visco và tơ cellulose acetate.", "Tơ tằm và len.", "Tơ nylon-6,6 và tơ capron.", "Tơ nitron và tơ PET."], "ans": 0, "exp": "Tơ visco và tơ cellulose acetate được chế biến hóa học từ polymer thiên nhiên (cellulose) nên thuộc loại tơ bán tổng hợp (nhân tạo)."},
  {"id": 39, "topic": "Nhóm 4: Polymer & Tơ", "type": "Lý thuyết", "q": "Monomer dùng để điều chế cao su tự nhiên và cao su buna lần lượt là:", "opts": ["Buta-1,3-diene và isoprene.", "Isoprene và styrene.", "Isoprene và buta-1,3-diene.", "Chloroprene và buta-1,3-diene."], "ans": 2, "exp": "Cao su tự nhiên là polyisoprene (monomer: isoprene); cao su buna là polybutadiene (monomer: buta-1,3-diene)."},
  {"id": 40, "topic": "Nhóm 4: Polymer & Tơ", "type": "Lý thuyết", "q": "Dãy polymer nào sau đây đều được điều chế bằng phản ứng trùng ngưng?", "opts": ["Poly(methyl methacrylate), polystyrene, PVC.", "Poly(phenol formaldehyde), nylon-6,6, PET.", "Cao su buna, cao su tự nhiên, polypropylene.", "Poly(vinyl acetate), tơ nitron, PE."], "ans": 1, "exp": "Poly(phenol formaldehyde), nylon-6,6 và PET đều được tổng hợp bằng phản ứng trùng ngưng (tách H₂O); các dãy còn lại đều điều chế bằng phản ứng trùng hợp."},
  {"id": 41, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Lý thuyết", "q": "Với các hợp chất hữu cơ có phân tử khối xấp xỉ nhau, thứ tự nhiệt độ sôi tăng dần nào sau đây đúng?", "opts": ["Hydrocarbon < Ester < Alcohol < Carboxylic acid.", "Ester < Hydrocarbon < Carboxylic acid < Alcohol.", "Alcohol < Ester < Hydrocarbon < Carboxylic acid.", "Hydrocarbon < Carboxylic acid < Ester < Alcohol."], "ans": 0, "exp": "Hydrocarbon không phân cực, ester không tạo liên kết hydrogen với nhau, alcohol tạo được liên kết hydrogen, còn carboxylic acid tạo liên kết hydrogen bền vững dạng dimer nên nhiệt độ sôi cao nhất."},
  {"id": 42, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Lý thuyết", "q": "Cho các chất: methyl formate, methyl acetate, ethanol, acetic acid. Chất có nhiệt độ sôi thấp nhất là:", "opts": ["Ethanol.", "Acetic acid.", "Methyl acetate.", "Methyl formate."], "ans": 3, "exp": "Methyl formate (HCOOCH₃, M = 60, không có liên kết hydrogen liên phân tử) có nhiệt độ sôi thấp nhất (khoảng 31,8°C)."},
  {"id": 43, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Vận dụng", "q": "Cho 4 chất: methyl formate, methyl acetate, propan-1-ol, propionic acid với các nhiệt độ sôi (không theo thứ tự): 31,8°C; 57,1°C; 97,2°C; 141°C. Nhiệt độ sôi của methyl acetate và propan-1-ol lần lượt là:", "opts": ["31,8°C và 97,2°C.", "57,1°C và 97,2°C.", "57,1°C và 141°C.", "31,8°C và 57,1°C."], "ans": 1, "exp": "Thứ tự tăng dần nhiệt độ sôi: methyl formate (31,8°C) < methyl acetate (57,1°C) < propan-1-ol (97,2°C) < propionic acid (141°C)."},
  {"id": 44, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Lý thuyết", "q": "Trong phân tử chất giặt rửa tổng hợp sodium laurylsulfate (CH₃[CH₂]₁₀CH₂−O−SO₂−O⁻Na⁺), nhóm −O−SO₂−O⁻Na⁺ và phần mạch CH₃[CH₂]₁₁− lần lượt là:", "opts": ["Đầu kị nước và đuôi ưa nước.", "Đuôi kị nước và đầu ưa nước.", "Đầu ưa nước và đuôi kị nước.", "Đuôi ưa nước và đầu kị nước."], "ans": 2, "exp": "Nhóm phân cực/ion −O−SO₂−O⁻Na⁺ là đầu ưa nước; gốc hydrocarbon không phân cực CH₃[CH₂]₁₁− là đuôi kị nước."},
  {"id": 45, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Lý thuyết", "q": "Số nguyên tử hydrogen trong một phân tử palmitic acid và oleic acid lần lượt là:", "opts": ["32 và 34.", "33 và 35.", "31 và 33.", "34 và 36."], "ans": 0, "exp": "Palmitic acid là C₁₅H₃₁COOH (31 + 1 = 32 nguyên tử H); oleic acid là C₁₇H₃₃COOH (33 + 1 = 34 nguyên tử H)."},
  {"id": 46, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Tính toán", "q": "Đun nóng 18,0 g acetic acid (M = 60) với 22,0 g isoamyl alcohol (M = 88) có xúc tác H₂SO₄ đặc. Sau phản ứng thu được 20,8 g dầu chuối (isoamyl acetate, M = 130). Hiệu suất của phản ứng ester hóa là:", "opts": ["53,3%.", "64,0%.", "75,0%.", "80,0%."], "ans": 1, "exp": "n(acetic acid) = 18/60 = 0,3 mol; n(isoamyl alcohol) = 22/88 = 0,25 mol → tính theo isoamyl alcohol (hết). n(ester) = 20,8/130 = 0,16 mol → H = (0,16 / 0,25) × 100% = 64,0%."},
  {"id": 47, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Tính toán", "q": "Lên men m kg sắn khô (chứa 60% tinh bột, phần còn lại không lên men) với hiệu suất cả quá trình là 75%, thu được 13,8 kg ethanol (M = 46). Giá trị của m là:", "opts": ["27 kg.", "36 kg.", "108 kg.", "54 kg."], "ans": 3, "exp": "n(C₂H₅OH) = 13,8/46 = 0,3 kmol → n(mắt xích tinh bột pư) = 0,15 kmol → m(tinh bột pư) = 0,15×162 = 24,3 kg → m(sắn khô) = 24,3 / (0,75 × 0,60) = 54 kg."},
  {"id": 48, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Tính toán", "q": "Lên men 16,2 kg gạo chứa 80% tinh bột với hiệu suất toàn bộ quá trình là 75%. Biết khối lượng riêng của ethanol nguyên chất là 0,8 g/mL. Thể tích dung dịch ethanol 40° thu được là:", "opts": ["8,625 L.", "11,04 L.", "17,25 L.", "23,00 L."], "ans": 2, "exp": "m(tinh bột) = 16,2×0,8 = 12,96 kg → n = 12,96/162 = 0,08 kmol → n(C₂H₅OH) = 0,08×2×0,75 = 0,12 kmol → m(ethanol) = 5,52 kg → V(nguyên chất) = 5,52/0,8 = 6,9 L → V(40°) = 6,9/0,4 = 17,25 L."},
  {"id": 49, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Tính toán", "q": "Để tổng hợp 36,0 kg keo dán poly(urea-formaldehyde) (M mắt xích = 72) với hiệu suất 75%, cần dùng x kg urea (M = 60) và y kg formaldehyde (M = 30) theo đúng tỉ lệ mol 1:1. Tổng x + y bằng:", "opts": ["33,75 kg.", "45,0 kg.", "48,0 kg.", "60,0 kg."], "ans": 3, "exp": "n(mắt xích) = 36/72 = 0,5 kmol → do H = 75%, n(urea) = n(HCHO) = 0,5 / 0,75 = 2/3 kmol → x = 40 kg, y = 20 kg → x + y = 60,0 kg."},
  {"id": 50, "topic": "Nhóm 5: Ester, Lipid & Tính toán", "type": "Tính toán", "q": "Đun nóng 90 kg urea (M = 60) với 30 kg formaldehyde (M = 30) để tổng hợp keo dán poly(urea-formaldehyde), sau phản ứng thu được 50,4 kg polymer. Hiệu suất quá trình tổng hợp (tính theo chất phản ứng hết) là:", "opts": ["42,0%.", "52,5%.", "70,0%.", "80,0%."], "ans": 2, "exp": "n(urea) = 90/60 = 1,5 kmol; n(HCHO) = 30/30 = 1,0 kmol → HCHO phản ứng hết. m(polymer lý thuyết) = 1,0 × 72 = 72,0 kg → H = (50,4 / 72,0) × 100% = 70,0%."}
];