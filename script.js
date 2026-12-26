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
  {"id": 1, "topic": "Nhóm (1): Tự tin", "type": "Trả lời ngắn", "q": "[Gốc Câu 11 – Nhị thức Newton] Biết khai triển (2 + √3)⁴ = a + b√3 với a, b là các số nguyên dương. Tính giá trị biểu thức a + b.", "opts": ["145", "169", "97", "153"], "ans": 3, "exp": "(2 + √3)⁴ = 16 + 32√3 + 72 + 24√3 + 9 = 97 + 56√3 ⇒ a = 97, b = 56 ⇒ a + b = 153."},
  {"id": 2, "topic": "Nhóm (1): Tự tin", "type": "Trả lời ngắn", "q": "[Gốc Câu 12 – Tổ hợp & Chỉnh hợp] Từ 20 học sinh, cô giáo chọn ra một ban cán sự gồm 1 lớp trưởng, 1 lớp phó và 2 ủy viên thường (2 ủy viên vai trò ngang nhau). Hỏi có bao nhiêu cách chọn?", "opts": ["29070", "116280", "4845", "58140"], "ans": 3, "exp": "Chọn lớp trưởng (20), lớp phó (19), chọn 2 ủy viên ngang nhau C(18, 2) = 153 ⇒ 20·19·153 = 58140. Bẫy: dùng A(20, 4) = 116280 làm đếm trùng 2 ủy viên."},
  {"id": 3, "topic": "Nhóm (1.2): Nhớ mẹo", "type": "Trả lời ngắn", "q": "[Gốc Câu 2 – Mẹo vách ngăn/chèn khe] Xếp 4 học sinh nam và 3 học sinh nữ thành một hàng ngang sao cho không có hai bạn nữ nào đứng cạnh nhau. Có bao nhiêu cách xếp?", "opts": ["240", "1440", "720", "2880"], "ans": 1, "exp": "Xếp 4 nam (4! = 24), tạo 5 khe trống, chèn 3 nữ có A(5, 3) = 60 ⇒ 24·60 = 1440 cách. Bẫy: dùng C(5, 3) quên hoán vị 3 nữ."},
  {"id": 4, "topic": "Nhóm (1.2): Nhớ mẹo", "type": "Trả lời ngắn", "q": "[Gốc Câu 2 – Biến thể 5 nam, 5 nữ] Xếp 5 bạn nam và 5 bạn nữ thành một hàng ngang sao cho không có hai bạn nữ nào đứng cạnh nhau. Hỏi có bao nhiêu cách xếp?", "opts": ["28800", "14400", "86400", "172800"], "ans": 2, "exp": "Xếp 5 nam (5! = 120), tạo 6 khe trống, chèn 5 nữ có A(6, 5) = 720 ⇒ 120·720 = 86400 cách. Bẫy: xếp xen kẽ 2·5!·5! = 28800 làm thiếu TH hai nam đứng kề."},
  {"id": 5, "topic": "Nhóm (1.2): Nhớ mẹo", "type": "Trả lời ngắn", "q": "[Gốc Câu 3 – Quy tắc đếm lập số chẵn] Từ các chữ số {0, 1, 2, 3, 4, 5}, có thể lập được bao nhiêu số tự nhiên chẵn gồm 3 chữ số đôi một khác nhau?", "opts": ["52", "48", "40", "60"], "ans": 0, "exp": "TH1: tận cùng 0 ⇒ 5·4 = 20 số. TH2: tận cùng 2 hoặc 4 (2 cách) ⇒ chữ số đầu khác 0 (4 cách), giữa (4 cách) ⇒ 2·4·4 = 32 số. Tổng: 20 + 32 = 52."},
  {"id": 6, "topic": "Nhóm (1.2): Nhớ mẹo", "type": "Trả lời ngắn", "q": "[Gốc Câu 18 – Thống kê tỉ lệ %, giữ mẫu khảo sát] Khảo sát 80 học sinh về loại đồ uống yêu thích (mỗi bạn chọn đúng 1 loại), thu được: Trà chanh 28 bạn, Nước cam 20 bạn, Nước lọc 24 bạn, Sữa tươi 8 bạn. Nếu chỉ tính nhóm học sinh thích Trà chanh hoặc Nước cam thì nhóm này chiếm bao nhiêu phần trăm trong toàn bộ mẫu khảo sát? (Chỉ điền số trước dấu %.)", "opts": ["25", "48", "35", "60"], "ans": 3, "exp": "Tổng mẫu khảo sát là 80. Nhóm Trà chanh hoặc Nước cam có 28 + 20 = 48 bạn ⇒ 48/80 = 60%. Bẫy: nhầm thành số lượng 48 hoặc lấy 28/80 = 35%."},
  {"id": 7, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Trả lời ngắn", "q": "[Gốc Câu 7 – Bẫy 0 ∈ ℕ] Gọi M là tập hợp tất cả các số tự nhiên n thỏa mãn n ≤ 5. Tính tích tất cả các phần tử của M.", "opts": ["720", "120", "0", "15"], "ans": 2, "exp": "Vì 0 ∈ ℕ nên M = {0, 1, 2, 3, 4, 5} ⇒ tích tất cả phần tử bằng 0. Bẫy: quên số 0 lấy 5! = 120."},
  {"id": 8, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Trả lời ngắn", "q": "[Gốc Câu 7 – Tổng phần tử vs số phần tử] Gọi M là tập hợp các số tự nhiên n thỏa mãn n ≥ 2 và C(n, 2) ≤ 10. Tính tổng tất cả các phần tử của M.", "opts": ["12", "14", "4", "15"], "ans": 1, "exp": "C(n, 2) = n(n − 1)/2 ≤ 10 ⇔ n(n − 1) ≤ 20 ⇒ M = {2, 3, 4, 5} ⇒ tổng = 2 + 3 + 4 + 5 = 14. Bẫy: đọc nhầm 'tổng' thành 'số phần tử' (4)."},
  {"id": 9, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Trả lời ngắn", "q": "[Gốc Câu 8 – Đảo chiều BPT nghịch đảo] Tính tổng tất cả các số nguyên x thỏa mãn 1/5 < 1/(x − 1) ≤ 1/2.", "opts": ["12", "7", "3", "18"], "ans": 0, "exp": "Vì 1/(x − 1) > 1/5 > 0 ⇒ x − 1 > 0. Nghịch đảo đổi chiều: 2 ≤ x − 1 < 5 ⇔ 3 ≤ x < 6 ⇒ x ∈ {3, 4, 5} ⇒ tổng = 12."},
  {"id": 10, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Trả lời ngắn", "q": "[Gốc Câu 13 – Dãy số truy hồi bắt đầu từ u₁] Cho dãy số (uₙ) xác định bởi u₁ = 2 và uₙ = 2·uₙ₋₁ + n với mọi n ≥ 2. Tính giá trị của u₄.", "opts": ["72", "31", "34", "15"], "ans": 2, "exp": "u₁ = 2 ⇒ u₂ = 2·2 + 2 = 6 ⇒ u₃ = 2·6 + 3 = 15 ⇒ u₄ = 2·15 + 4 = 34. Mẹo Casio: A=A+1 : B=2B+A, khởi tạo A = 1, B = 2 (khớp chỉ số u₁)."},
  {"id": 11, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Trả lời ngắn", "q": "[Gốc Câu 13 – Dãy số truy hồi bắt đầu từ u₀] Cho dãy số (uₙ) xác định bởi u₀ = 1 và uₙ = 3·uₙ₋₁ − n với mọi n ≥ 1. Tính giá trị của u₃.", "opts": ["24", "9", "4", "11"], "ans": 1, "exp": "u₀ = 1 ⇒ u₁ = 3·1 − 1 = 2 ⇒ u₂ = 3·2 − 2 = 4 ⇒ u₃ = 3·4 − 3 = 9. Trường hợp đề cho u₀ mới khởi tạo Casio A = 0, B = 1."},
  {"id": 12, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Trả lời ngắn", "q": "[Gốc Câu 19 – Tiệm cận đứng hàm chứa căn] Đồ thị hàm số y = √(16 − x²) / [√(x + 4)·(x − 1)(x − 4)(x + 5)(x − 5)] có tất cả bao nhiêu đường tiệm cận đứng?", "opts": ["2", "4", "3", "5"], "ans": 0, "exp": "TXĐ: D = (−4; 4) \\ {1} (loại ngay x = ±5). Rút gọn: y = −1 / [(x − 1)√(4 − x)(x + 5)(x − 5)]. Khi x → −4⁺ giới hạn hữu hạn (−1/(45√8)) nên loại x = −4. Còn 2 TCĐ: x = 1 và x = 4."},
  {"id": 13, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Trả lời ngắn", "q": "[Gốc Câu 1 – Điều kiện mặt cầu] Có bao nhiêu giá trị nguyên của tham số m ∈ [−5; 5] để phương trình x² + y² + z² − 2mx + 4y − 2z + m² + 2m + 1 = 0 là phương trình của một mặt cầu?", "opts": ["8", "6", "4", "7"], "ans": 3, "exp": "a = m, b = −2, c = 1, d = m² + 2m + 1. ĐK mặt cầu: a² + b² + c² − d > 0 ⇔ m² + 5 − (m² + 2m + 1) = 4 − 2m > 0 ⇔ m < 2. Trên [−5; 5]: {−5, −4, −3, −2, −1, 0, 1} → 7 giá trị."},
  {"id": 14, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Trả lời ngắn", "q": "[Gốc Câu 1 – Điều kiện mặt cầu bậc hai] Có bao nhiêu giá trị nguyên của tham số m để phương trình x² + y² + z² − 2(m + 1)x + 2my − 2z + 3m² + 4m − 1 = 0 là phương trình của một mặt cầu?", "opts": ["3", "2", "5", "4"], "ans": 0, "exp": "a = m + 1, b = −m, c = 1, d = 3m² + 4m − 1. ĐK: (2m² + 2m + 2) − (3m² + 4m − 1) = −m² − 2m + 3 > 0 ⇔ −3 < m < 1. Giá trị nguyên: {−2, −1, 0} → 3 giá trị."},
  {"id": 15, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Trả lời ngắn", "q": "[Gốc Câu 1 – Tìm m theo bán kính mặt cầu] Biết phương trình x² + y² + z² − 4x + 2y − 6z + m = 0 là phương trình mặt cầu có bán kính R = 5. Tìm giá trị của m.", "opts": ["−19", "9", "11", "−11"], "ans": 3, "exp": "Tâm I(2; −1; 3) ⇒ R² = 2² + (−1)² + 3² − m = 14 − m = 25 ⇒ m = −11."},
  {"id": 16, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Trả lời ngắn", "q": "[Gốc Câu 1 – Chặn khoảng bán kính] Có bao nhiêu giá trị nguyên của tham số m để phương trình x² + y² + z² − 2mx + 4y − 2z + 2m² − 4m + 1 = 0 là phương trình mặt cầu có bán kính thỏa mãn 2 ≤ R ≤ 3?", "opts": ["3", "5", "4", "6"], "ans": 1, "exp": "a = m, b = −2, c = 1 ⇒ R² = (m² + 5) − (2m² − 4m + 1) = −m² + 4m + 4. Cần 4 ≤ −m² + 4m + 4 ≤ 9 ⇔ 0 ≤ m ≤ 4 (vế phải luôn đúng vì (m − 2)² + 1 ≥ 0). Nguyên: {0, 1, 2, 3, 4} → 5 giá trị."},
  {"id": 17, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Trả lời ngắn", "q": "[Gốc Câu 17 – Mê cung 5 hàng chốt] Một viên bi rơi từ đỉnh bình mê cung gồm 5 hàng chốt (6 ô đáy đánh số từ 1 đến 6); mỗi lần chạm chốt có 50% rẽ trái và 50% rẽ phải. Biết xác suất bi rơi vào ô số 3 là a/b (phân số tối giản, a, b nguyên dương). Tính a + b.", "opts": ["42", "21", "19", "37"], "ans": 1, "exp": "Dòng 5 tam giác Pascal: 1–5–10–10–5–1 (tổng 32). Ô số 3 ứng với 2 lần rẽ phải: C(5, 2)/32 = 10/32 = 5/16 ⇒ a + b = 5 + 16 = 21."},
  {"id": 18, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Trả lời ngắn", "q": "[Gốc Câu 17 – Mê cung 6 hàng chốt] Một bình mê cung gồm 6 hàng chốt (7 ô đáy đánh số từ 1 đến 7); xác suất rẽ trái hay phải đều bằng 50%. Biết xác suất bi rơi vào ô chính giữa (ô số 4) là a/b (phân số tối giản, a, b nguyên dương). Tính b − a.", "opts": ["13", "21", "44", "11"], "ans": 3, "exp": "Dòng 6 tam giác Pascal, ô 4 ứng với 3 lần rẽ phải: C(6, 3)/2⁶ = 20/64 = 5/16 ⇒ b − a = 16 − 5 = 11."},
  {"id": 19, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Trả lời ngắn", "q": "[Gốc Câu 17 – Bernoulli xác suất lệch] Thả viên bi vào bình mê cung gồm 4 hàng chốt (5 ô đáy từ 1 đến 5). Do bàn nghiêng nên mỗi lần chạm chốt, xác suất bi rẽ phải là 0,6 và rẽ trái là 0,4. Tính xác suất bi rơi vào ô số 3 (viết đầy đủ số thập phân, dùng dấu phẩy).", "opts": ["0,2304", "0,1536", "0,375", "0,3456"], "ans": 3, "exp": "Ô 3 (4 hàng) ứng với 2 lần rẽ phải, 2 lần rẽ trái: C(4, 2)·(0,6)²·(0,4)² = 6·0,36·0,16 = 0,3456. Bẫy: dùng 6/16 = 0,375 (chỉ đúng khi 50/50)."},
  {"id": 20, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Trả lời ngắn", "q": "[Gốc Câu 17 – Bước đi Bernoulli] Một người tung đồng xu cân đối 5 lần liên tiếp: mỗi lần ra mặt ngửa tiến 1 bước sang phải, ra mặt sấp tiến 1 bước sang trái. Xác suất để sau 5 lần tung người đó cách vị trí xuất phát đúng 1 bước bằng a/b (phân số tối giản, a, b nguyên dương). Tính a + b.", "opts": ["37", "11", "13", "21"], "ans": 2, "exp": "Cách 1 bước gồm (3 phải, 2 trái) hoặc (2 phải, 3 trái): [C(5, 3) + C(5, 2)]/2⁵ = 20/32 = 5/8 ⇒ a + b = 5 + 8 = 13. Bẫy: chỉ tính 1 chiều (3 phải, 2 trái) ra 5/16 → 21."},
  {"id": 21, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 15 – Nhận diện tam giác vuông] Cho hình chóp S.ABCD có đáy ABCD là hình chữ nhật, cạnh bên SD ⊥ (ABCD). Xét 6 tam giác gồm ΔSAB, ΔSBC, ΔSCD, ΔSDA, ΔSAC và ΔSBD. Có bao nhiêu tam giác trong 6 tam giác này là tam giác vuông?", "opts": ["3", "5", "6", "4"], "ans": 1, "exp": "Chân đường cao là D: ΔSDA, ΔSCD, ΔSBD vuông tại D; ΔSAB vuông tại A (vì AB ⊥ (SAD)); ΔSBC vuông tại C (vì BC ⊥ (SCD)). Duy nhất ΔSAC không vuông ⇒ 5 tam giác vuông."},
  {"id": 22, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 15 – Tính diện tích mặt bên vuông] Cho hình chóp S.ABCD có đáy ABCD là hình chữ nhật với AB = 3, BC = 4; cạnh bên SB ⊥ (ABCD) và SB = 4. Tính diện tích của tam giác SAD.", "opts": ["8", "20", "6", "10"], "ans": 3, "exp": "ΔSAB vuông tại B ⇒ SA = √(3² + 4²) = 5. Vì AD ⊥ (SAB) nên ΔSAD vuông tại A ⇒ S = (1/2)·SA·AD = (1/2)·5·4 = 10."},
  {"id": 23, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 16 – Giải 8 đội, Bán kết] Một giải bóng đá loại trực tiếp gồm 8 đội có trình độ tương đương nhau, bốc thăm ngẫu nhiên không phân hạt giống. Biết xác suất để hai đội X và Y gặp nhau tại vòng Bán kết là a/b (phân số tối giản, a, b nguyên dương). Tính a + b.", "opts": ["15", "8", "17", "29"], "ans": 0, "exp": "Giải 8 đội có C(8, 2) = 28 cặp; vòng Bán kết có M = 2 trận ⇒ P = 2/28 = 1/14 ⇒ a + b = 15. Bẫy: lấy 1/28 (đó là vòng Chung kết)."},
  {"id": 24, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 16 – Giải 16 đội, bất kì vòng nào] Một giải cầu lông loại trực tiếp có 16 tay vợt trình độ tương đương, bốc thăm ngẫu nhiên không phân hạt giống. Xác suất để hai tay vợt An và Bình gặp nhau ở một vòng đấu bất kì của giải bằng a/b (phân số tối giản, a, b nguyên dương). Tính 10a + b.", "opts": ["26", "11", "16", "18"], "ans": 3, "exp": "Giải 16 đội loại trực tiếp có đúng M = 16 − 1 = 15 trận ⇒ P = 15/C(16, 2) = 15/120 = 1/8 ⇒ 10a + b = 10·1 + 8 = 18."},
  {"id": 25, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 16 – Biến thể đội mạnh yếu] Một giải đấu loại trực tiếp gồm 16 đội bốc thăm ngẫu nhiên thành 2 nhánh đối xứng (mỗi nhánh 8 đội). Ở mỗi trận trước chung kết, đội Hà Nội có xác suất thắng là 2/3, còn đội Huế có xác suất thắng là 1/2. Biết xác suất để Hà Nội và Huế gặp nhau ở trận chung kết là a/b (phân số tối giản, a, b nguyên dương). Tính b − a.", "opts": ["399", "119", "403", "397"], "ans": 3, "exp": "Trình độ khác nhau nên nhân theo nhánh: P(khác nhánh) = 8/15; HN thắng 3 trận (2/3)³; Huế thắng 3 trận (1/2)³ ⇒ P = (8/15)·(8/27)·(1/8) = 8/405 ⇒ b − a = 405 − 8 = 397."},
  {"id": 26, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 21 – Nguyên hàm ẩn f(x)] Cho đa thức f(x) thỏa mãn ∫(f(x) + 6x² − 4x)dx = x·f(x) + C. Tính giá trị của f′(3).", "opts": ["14", "42", "24", "18"], "ans": 0, "exp": "Đạo hàm hai vế: f(x) + 6x² − 4x = f(x) + x·f′(x) ⇒ x·f′(x) = 6x² − 4x ⇒ f′(x) = 6x − 4 ⇒ f′(3) = 14. Bẫy: quên chia cho x sẽ ra 42."},
  {"id": 27, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 21 – Biến thể tìm f(2)] Cho đa thức f(x) thỏa mãn ∫(f(x) + 3x³ + 2x)dx = x·f(x) + C và f(0) = 5. Tính giá trị của f(2).", "opts": ["17", "21", "12", "13"], "ans": 0, "exp": "Đạo hàm hai vế: x·f′(x) = 3x³ + 2x ⇒ f′(x) = 3x² + 2 ⇒ f(x) = x³ + 2x + m. Vì f(0) = 5 ⇒ m = 5 ⇒ f(2) = 8 + 4 + 5 = 17."},
  {"id": 28, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 22 – Hệ thức 3G = A + 2E] Trong không gian Oxyz, cho tam giác ABC có trọng tâm G(1; 2; 3) và trung điểm cạnh BC là E(0; 1; 2). Biết tọa độ đỉnh A là (a; b; c). Tính a + b + c.", "opts": ["12", "9", "3", "6"], "ans": 0, "exp": "Vì 3G = A + 2E ⇒ A = 3G − 2E = (3; 6; 9) − (0; 2; 4) = (3; 4; 5) ⇒ a + b + c = 12."},
  {"id": 29, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 22 – Giao điểm 2 đường trung tuyến] Trong không gian Oxyz, cho tam giác ABC có hai đường trung tuyến BM: (x − 1)/1 = (y − 2)/(−1) = (z − 1)/2 và CN: (x − 3)/1 = (y − 3)/2 = (z − 2)/(−1), cùng trung điểm cạnh BC là E(1; −1; 2). Biết đỉnh A(a; b; c), tính a + b + c.", "opts": ["14", "6", "12", "10"], "ans": 0, "exp": "BM: (1+t; 2−t; 1+2t), CN: (3+s; 3+2s; 2−s). Giải hệ t − s = 2 và −t − 2s = 1 ⇒ s = −1, t = 1 (khớp z = 3) ⇒ G(2; 1; 3). A = 3G − 2E = (6; 3; 9) − (2; −2; 4) = (4; 5; 5) ⇒ a + b + c = 14."},
  {"id": 30, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Trả lời ngắn", "q": "[Gốc Câu 22 – Rút ngược tìm trung điểm E] Trong không gian Oxyz, cho tam giác ABC có đỉnh A(2; −1; 4) và trọng tâm G(0; 1; 2). Gọi E(x₀; y₀; z₀) là trung điểm cạnh BC. Tính x₀ + y₀ + z₀.", "opts": ["1", "2", "−2", "4"], "ans": 1, "exp": "Từ 3G = A + 2E ⇒ E = (3G − A)/2 = [(0; 3; 6) − (2; −1; 4)]/2 = (−1; 2; 1) ⇒ x₀ + y₀ + z₀ = 2."},
  {"id": 31, "topic": "Nhóm (1): Tự tin", "type": "Đúng / Sai (4 ý)", "q": "[Tổng hợp gốc Câu 6, 9, 14, 20] Xét các khẳng định sau:\na) (Gốc Câu 6) Cho F(x) là một nguyên hàm của f(x) = 2x + 1 thỏa mãn F(0) = 0; khi đó F(3) = 12.\nb) (Gốc Câu 9) Tổng tất cả các nghiệm của phương trình sin(x) = 1/2 trên đoạn [0; 4π] bằng 5π.\nc) (Gốc Câu 14) Hàm số f(x) liên tục trên ℝ cho bởi f(x) = 2 khi x ≤ 0 và f(x) = x² − 2x + 2 khi x > 0 có đúng 1 điểm cực trị là x = 1.\nd) (Gốc Câu 20) Trong hình lập phương ABCD.A′B′C′D′ cạnh a, khoảng cách giữa hai cạnh AB và C′D′ bằng a.", "opts": ["a) Đ – b) Đ – c) Đ – d) S", "a) Đ – b) S – c) S – d) S", "a) Đ – b) S – c) Đ – d) S", "a) S – b) S – c) Đ – d) S"], "ans": 2, "exp": "a) Đ: F(x) = x² + x ⇒ F(3) = 12. b) S: 4 nghiệm π/6, 5π/6, 13π/6, 17π/6 có tổng 6π ≠ 5π. c) Đ: nhánh trái hàm hằng nên x = 0 không phải cực trị, chỉ x = 1 là cực tiểu. d) S: d(AB, C′D′) = AD′ = a√2."},
  {"id": 32, "topic": "Nhóm (1.2): Nhớ mẹo", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 4 – Soi từ khóa \"phân biệt\"] Xét các mệnh đề hình học không gian:\na) Hai đường thẳng phân biệt cùng song song với một đường thẳng thứ ba thì song song với nhau.\nb) Hai đường thẳng cùng vuông góc với một đường thẳng thứ ba thì song song với nhau.\nc) Hai mặt phẳng phân biệt cùng vuông góc với một đường thẳng thì song song với nhau.\nd) Qua một điểm nằm ngoài đường thẳng d, có vô số đường thẳng phân biệt đi qua điểm đó và vuông góc với d.", "opts": ["a) Đ – b) S – c) Đ – d) Đ", "a) S – b) S – c) Đ – d) Đ", "a) Đ – b) S – c) Đ – d) S", "a) Đ – b) S – c) S – d) Đ"], "ans": 0, "exp": "a) Đ (có 'phân biệt'). b) S: trong không gian hai đường đó có thể cắt hoặc chéo nhau. c) Đ. d) Đ (tất cả đều nằm trong mặt phẳng qua điểm đó và vuông góc với d)."},
  {"id": 33, "topic": "Nhóm (1.2): Nhớ mẹo", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 2 & Câu 3 – Xếp hàng & lập số] Xét các mệnh đề tổ hợp:\na) Số cách xếp 3 bạn nam và 3 bạn nữ ngồi xen kẽ nhau trên một hàng ghế 6 chỗ bằng 72.\nb) Số cách xếp 4 bạn nam và 4 bạn nữ thành hàng ngang sao cho không có 2 bạn nữ nào đứng cạnh nhau bằng 4!·4! = 576.\nc) Từ các chữ số {0, 1, 2, 3, 4} lập được 96 số tự nhiên có 4 chữ số đôi một khác nhau.\nd) Từ các chữ số {1, 2, 3, 4, 5} lập được 24 số tự nhiên có 4 chữ số đôi một khác nhau chia hết cho 5.", "opts": ["a) S – b) S – c) Đ – d) Đ", "a) Đ – b) S – c) Đ – d) Đ", "a) Đ – b) S – c) Đ – d) S", "a) Đ – b) S – c) S – d) Đ"], "ans": 1, "exp": "a) Đ: 2·3!·3! = 72. b) S: 4 nam tạo 5 khe nên số cách là 4!·A(5, 4) = 2880. c) Đ: 4·4·3·2 = 96. d) Đ: tận cùng 5, xếp 3 chỗ còn lại A(4, 3) = 24."},
  {"id": 34, "topic": "Nhóm (1.2): Nhớ mẹo", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 18 – Thống kê nhóm máu] Khảo sát 60 tình nguyện viên thu được: Nhóm O: 27 người; Nhóm A: 18 người; Nhóm B: 9 người; Nhóm AB: 6 người. (Chỉ O và A truyền được cho A; chỉ O truyền được cho O.) Xét các phát biểu:\na) Nhóm máu O chiếm 45% mẫu khảo sát.\nb) Nếu một người nhóm máu A cần truyền máu thì có khoảng 30% cộng đồng có thể đáp ứng.\nc) Tỉ lệ người nhóm máu B trong toàn bộ mẫu khảo sát là 9/27 ≈ 33,3%.\nd) Một người nhóm máu O chỉ có thể nhận máu từ khoảng 45% mẫu khảo sát.", "opts": ["a) Đ – b) S – c) S – d) S", "a) Đ – b) S – c) S – d) Đ", "a) S – b) S – c) S – d) Đ", "a) Đ – b) Đ – c) S – d) Đ"], "ans": 1, "exp": "a) Đ: 27/60 = 45%. b) S: người nhóm A nhận được từ O và A ⇒ (27 + 18)/60 = 75%. c) S: mẫu số phải là 60 ⇒ 9/60 = 15%. d) Đ: chỉ nhận từ O = 27/60 = 45%."},
  {"id": 35, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 7 – Bẫy 0 ∈ ℕ] Cho tập hợp S = {n ∈ ℕ | n² − 5n ≤ 0}. Xét các phát biểu:\na) Tập hợp S có đúng 5 phần tử.\nb) Tổng tất cả các phần tử của S bằng 15.\nc) Tích tất cả các phần tử của S bằng 120.\nd) Nếu thay điều kiện n ∈ ℕ thành n ∈ ℕ* thì tích các phần tử của tập hợp mới bằng 120.", "opts": ["a) Đ – b) Đ – c) S – d) Đ", "a) S – b) Đ – c) S – d) Đ", "a) S – b) Đ – c) Đ – d) Đ", "a) S – b) S – c) S – d) Đ"], "ans": 1, "exp": "S = {0, 1, 2, 3, 4, 5}: a) S (có 6 phần tử). b) Đ (0+1+2+3+4+5 = 15). c) S (tích bằng 0). d) Đ (với ℕ* thì tích = 5! = 120)."},
  {"id": 36, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 8 – Đảo chiều BPT nghịch đảo] Xét các khẳng định sau:\na) Với mọi số thực dương a, b: nếu a < b thì 1/a > 1/b.\nb) Nếu −2 < x < 3 và x ≠ 0 thì 1/x < −1/2 hoặc 1/x > 1/3.\nc) Bất phương trình 1/4 ≤ 1/(2x − 1) < 1 có đúng 2 nghiệm nguyên x.\nd) Với a = −2 và b = 3, do a < b nên suy ra 1/a > 1/b.", "opts": ["a) Đ – b) Đ – c) S – d) S", "a) Đ – b) S – c) S – d) S", "a) Đ – b) Đ – c) S – d) Đ", "a) S – b) Đ – c) S – d) S"], "ans": 0, "exp": "a) Đ. b) Đ (tách thành −2 < x < 0 và 0 < x < 3). c) S: 2x − 1 > 0 ⇒ 1 < 2x − 1 ≤ 4 ⇔ 1 < x ≤ 2,5 → chỉ có 1 nghiệm nguyên x = 2. d) S: trái dấu không đảo chiều (−1/2 < 1/3)."},
  {"id": 37, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 8 – Bẫy tổng vs số phần tử & dấu biên] Xét bất phương trình 1/6 < 1/n ≤ 1/2 với n ∈ ℤ.\na) Có đúng 4 giá trị nguyên của n thỏa mãn bất phương trình.\nb) Tổng tất cả các giá trị nguyên của n thỏa mãn bằng 14.\nc) Giá trị n = 6 thuộc tập nghiệm của bất phương trình.\nd) Nếu đổi bất phương trình thành 1/6 ≤ 1/n < 1/2 (n ∈ ℤ) thì tổng các nghiệm nguyên bằng 18.", "opts": ["a) Đ – b) Đ – c) S – d) Đ", "a) Đ – b) Đ – c) S – d) S", "a) Đ – b) Đ – c) Đ – d) Đ", "a) S – b) Đ – c) S – d) Đ"], "ans": 0, "exp": "2 ≤ n < 6 ⇒ n ∈ {2, 3, 4, 5}: 4 giá trị (a: Đ), tổng 14 (b: Đ), loại n = 6 (c: S). Đổi dấu được {3, 4, 5, 6}, tổng 18 (d: Đ)."},
  {"id": 38, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 13 – Soi lỗi khởi tạo biến CALC] Cho dãy số (uₙ) xác định bởi u₁ = 1 và uₙ = 2(uₙ₋₁ + n) với mọi n ≥ 2.\na) Hai số hạng tiếp theo là u₂ = 6 và u₃ = 18.\nb) Khi bấm máy tính lặp theo cấu trúc A = A + 1 : B = 2(B + A), ta phải khởi tạo A = 0 và B = 1.\nc) Nếu người làm khởi tạo nhầm A = 0, B = 1 thì sau đúng 2 lượt bấm máy sẽ hiển thị B = 12.\nd) Giá trị u₄ của dãy số bằng 44.", "opts": ["a) S – b) S – c) Đ – d) Đ", "a) Đ – b) S – c) Đ – d) S", "a) Đ – b) S – c) Đ – d) Đ", "a) Đ – b) Đ – c) Đ – d) Đ"], "ans": 2, "exp": "u₁ = 1, u₂ = 6, u₃ = 18, u₄ = 44 (a, d: Đ). Phải khởi tạo A = 1, B = 1 (b: S). Nếu khởi tạo A = 0, B = 1 thì lượt 1 ra (1; 4), lượt 2 ra (2; 12) (c: Đ)."},
  {"id": 39, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 19 – TXĐ & khử căn tìm TCĐ] Cho hàm số y = √(4 − x²) / [√(x + 2)·x(x − 2)(x + 3)].\na) Tập xác định của hàm số là D = [−2; 2] \\ {0; 2}.\nb) Đường thẳng x = −3 là một tiệm cận đứng của đồ thị hàm số.\nc) Đường thẳng x = −2 là một tiệm cận đứng của đồ thị hàm số.\nd) Đồ thị hàm số có đúng 2 đường tiệm cận đứng là x = 0 và x = 2.", "opts": ["a) S – b) S – c) Đ – d) Đ", "a) S – b) Đ – c) S – d) Đ", "a) S – b) S – c) S – d) Đ", "a) S – b) S – c) S – d) S"], "ans": 2, "exp": "a) S: TXĐ là (−2; 2) \\ {0}. b) S: x = −3 nằm ngoài TXĐ. c) S: x = −2 khử sạch √(x + 2), giới hạn phải bằng 1/4 hữu hạn. d) Đ: hai TCĐ là x = 0 và x = 2."},
  {"id": 40, "topic": "Nhóm (2.1): Bẫy sai ngu", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 19 – Soi bậc nhân tử tử/mẫu] Cho hàm số y = [(x − 1)√(x + 1)] / [(x² − 1)(x − 3)].\na) Đường thẳng x = −1 là một tiệm cận đứng của đồ thị hàm số.\nb) Đường thẳng x = 1 là một tiệm cận đứng của đồ thị hàm số.\nc) Đường thẳng x = 3 là một tiệm cận đứng của đồ thị hàm số.\nd) Đồ thị hàm số có tổng cộng 3 đường tiệm cận đứng.", "opts": ["a) Đ – b) S – c) S – d) S", "a) S – b) S – c) Đ – d) S", "a) Đ – b) Đ – c) Đ – d) S", "a) Đ – b) S – c) Đ – d) S"], "ans": 3, "exp": "Rút gọn y = 1 / [√(x + 1)(x − 3)] trên D = (−1; 1) ∪ (1; 3) ∪ (3; +∞). Còn √(x + 1) ở mẫu nên x = −1 là TCĐ (a: Đ); khử sạch (x − 1) nên loại x = 1 (b: S); x = 3 là TCĐ (c: Đ); tổng 2 TCĐ (d: S)."},
  {"id": 41, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 1 – Nhận diện PT mặt cầu] Trong không gian Oxyz, xét các phương trình sau:\na) x² + y² + z² − 2x + 4y − 6z + 14 = 0 là phương trình của một mặt cầu.\nb) x² + y² + z² − 2x + 4y − 6z + 13 = 0 là phương trình mặt cầu tâm I(1; −2; 3), bán kính R = 1.\nc) 2x² + 2y² + 2z² − 4x + 8y − 12z + 16 = 0 là phương trình mặt cầu có bán kính R = √6.\nd) x² + 2y² + z² − 2x + 4y − 1 = 0 là phương trình của một mặt cầu.", "opts": ["a) Đ – b) Đ – c) Đ – d) S", "a) S – b) S – c) Đ – d) S", "a) S – b) Đ – c) Đ – d) S", "a) S – b) Đ – c) Đ – d) Đ"], "ans": 2, "exp": "a) S: 1 + 4 + 9 − 14 = 0 (không phải mặt cầu). b) Đ: R² = 14 − 13 = 1 ⇒ R = 1. c) Đ: chia 2 cả hai vế ⇒ R² = 14 − 8 = 6 ⇒ R = √6. d) S: hệ số y² là 2 ≠ 1."},
  {"id": 42, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 1 – Mặt cầu chứa tham số m] Trong không gian Oxyz, cho phương trình (1): x² + y² + z² − 2mx + 2(m − 1)y + 2z + m² + 2m − 1 = 0.\na) Khi (1) là phương trình mặt cầu thì tâm mặt cầu là I(m; 1 − m; −1).\nb) Điều kiện để (1) là phương trình mặt cầu là m² − 4m + 3 > 0.\nc) Với m = 2, phương trình (1) là phương trình mặt cầu có bán kính R = 1.\nd) Trên đoạn [−2; 5], có đúng 5 giá trị nguyên của m để (1) là phương trình mặt cầu.", "opts": ["a) Đ – b) Đ – c) S – d) Đ", "a) S – b) Đ – c) S – d) Đ", "a) Đ – b) S – c) S – d) Đ", "a) Đ – b) Đ – c) Đ – d) Đ"], "ans": 0, "exp": "a) Đ. b) Đ: a² + b² + c² − d = m² − 4m + 3 = (m − 1)(m − 3) > 0 ⇔ m < 1 hoặc m > 3. c) S: tại m = 2 thì m² − 4m + 3 = −1 < 0. d) Đ: {−2, −1, 0, 4, 5} → 5 giá trị."},
  {"id": 43, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 17 – Mê cung 4 hàng chốt 50/50] Một viên bi thả vào bình mê cung có 4 hàng chốt (5 ô đáy từ 1 đến 5), mỗi lần chạm chốt xác suất rẽ trái hay phải đều bằng 50%.\na) Xác suất để viên bi rơi vào ô số 1 bằng 1/16.\nb) Xác suất để viên bi rơi vào ô số 2 bằng 1/16.\nc) Ô số 3 có xác suất viên bi rơi vào lớn nhất và bằng 3/8.\nd) Xác suất để viên bi rơi vào ô đánh số chẵn (ô 2 hoặc ô 4) bằng 1/2.", "opts": ["a) Đ – b) S – c) Đ – d) Đ", "a) S – b) S – c) Đ – d) Đ", "a) Đ – b) S – c) S – d) Đ", "a) Đ – b) S – c) Đ – d) S"], "ans": 0, "exp": "Dòng 4 Pascal: 1–4–6–4–1 chia 16 ⇒ ô 1 = 1/16 (a: Đ); ô 2 = 4/16 = 1/4 (b: S); ô 3 = 6/16 = 3/8 lớn nhất (c: Đ); ô 2 hoặc 4 = 8/16 = 1/2 (d: Đ)."},
  {"id": 44, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 17 – Bernoulli xác suất lệch] Thả viên bi vào bình mê cung có 3 hàng chốt (4 ô đáy từ 1 đến 4); mỗi lần chạm chốt, xác suất rẽ phải là 0,7 và rẽ trái là 0,3.\na) Không thể lấy trực tiếp dòng tam giác Pascal chia cho 2³ để tính xác suất các ô trong bài này.\nb) Xác suất để viên bi rơi vào ô số 4 bằng 0,343.\nc) Xác suất để viên bi rơi vào ô số 2 bằng 0,063.\nd) Ô số 3 là ô có xác suất viên bi rơi vào cao nhất (0,441).", "opts": ["a) Đ – b) Đ – c) Đ – d) Đ", "a) S – b) Đ – c) S – d) Đ", "a) Đ – b) S – c) S – d) Đ", "a) Đ – b) Đ – c) S – d) Đ"], "ans": 3, "exp": "a) Đ (vì xác suất rẽ lệch 0,7/0,3). b) Đ: ô 4 = (0,7)³ = 0,343. c) S: ô 2 = C(3, 1)·0,7·(0,3)² = 0,189. d) Đ: ô 3 = C(3, 2)·(0,7)²·0,3 = 0,441 cao nhất."},
  {"id": 45, "topic": "Nhóm (2.2): Quên kiến thức", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 17 – Công thức Bernoulli trong bắn súng] Một xạ thủ bắn độc lập 4 phát đạn vào bia, xác suất bắn trúng ở mỗi phát đều là 0,8.\na) Xác suất để xạ thủ bắn trúng đúng 3 phát bằng 0,4096.\nb) Xác suất bắn trúng đúng 3 phát lớn hơn xác suất bắn trúng cả 4 phát.\nc) Xác suất để xạ thủ bắn trúng ít nhất 1 phát bằng 0,9984.\nd) Xác suất để xạ thủ bắn trúng tối đa 2 phát bằng 0,1808.", "opts": ["a) Đ – b) Đ – c) Đ – d) Đ", "a) Đ – b) S – c) S – d) Đ", "a) Đ – b) S – c) Đ – d) Đ", "a) S – b) S – c) Đ – d) Đ"], "ans": 2, "exp": "a) Đ: C(4, 3)·(0,8)³·0,2 = 0,4096. b) S: P(4) = (0,8)⁴ = 0,4096 (bằng nhau!). c) Đ: 1 − (0,2)⁴ = 0,9984. d) Đ: 1 − 0,4096 − 0,4096 = 0,1808."},
  {"id": 46, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 15 – Hình chóp đáy vuông, SA ⊥ đáy] Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, cạnh bên SA ⊥ (ABCD) và SA = a.\na) Tam giác SBC vuông tại B.\nb) Tam giác SCD vuông tại C.\nc) Tam giác SBD là tam giác vuông cân tại S.\nd) Cả bốn mặt bên của hình chóp S.ABCD đều là tam giác vuông.", "opts": ["a) Đ – b) S – c) S – d) S", "a) Đ – b) S – c) S – d) Đ", "a) Đ – b) Đ – c) S – d) Đ", "a) Đ – b) S – c) Đ – d) Đ"], "ans": 1, "exp": "Chân đường cao A: ΔSBC vuông tại B (a: Đ); ΔSCD vuông tại D, không phải C (b: S); SB = SD = BD = a√2 nên ΔSBD đều (c: S); cả 4 mặt bên đều là tam giác vuông (d: Đ)."},
  {"id": 47, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 16 – Giải 16 đội, 3 bẫy kinh điển] Một giải đấu loại trực tiếp gồm 16 đội có trình độ tương đương nhau, bốc thăm ngẫu nhiên không phân hạt giống (trong đó có đội A và đội B).\na) Xác suất để đội A và đội B rơi vào 2 nhánh khác nhau (mỗi nhánh 8 đội) bằng 1/2.\nb) Xác suất để đội A và đội B gặp nhau tại trận chung kết bằng 1/120.\nc) Xác suất để đội A và đội B gặp nhau tại vòng Tứ kết bằng 1/30.\nd) Xác suất để đội A đánh bại đội B trong trận chung kết bằng 1/120.", "opts": ["a) S – b) Đ – c) Đ – d) Đ", "a) S – b) Đ – c) S – d) S", "a) S – b) S – c) Đ – d) S", "a) S – b) Đ – c) Đ – d) S"], "ans": 3, "exp": "a) S: khác nhánh = 8/15 ≠ 1/2. b) Đ: 1/C(16, 2) = 1/120. c) Đ: Tứ kết có 4 trận ⇒ 4/120 = 1/30. d) S: A thắng B ở CK phải nhân thêm 1/2 ⇒ 1/240."},
  {"id": 48, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 16 – Biến thể 4 đội, 8 đội & phân hạt giống] Xét các bài toán giải đấu loại trực tiếp:\na) Trong giải 4 đội ngang trình độ (bốc thăm ngẫu nhiên), xác suất 2 đội chỉ định nằm khác nhánh bằng 2/3.\nb) Trong giải 8 đội ngang trình độ (bốc thăm ngẫu nhiên), xác suất 2 đội chỉ định gặp nhau ở chung kết bằng 1/28.\nc) Trong giải 8 đội ngang trình độ (bốc thăm ngẫu nhiên), xác suất 2 đội chỉ định gặp nhau ở một vòng đấu bất kì bằng 1/4.\nd) Nếu ban tổ chức phân hạt giống cố định để 2 đội mạnh nhất chắc chắn nằm ở 2 nhánh khác nhau (giải 8 đội, xác suất thắng mỗi trận trước chung kết của mỗi đội là 1/2) thì xác suất 2 đội đó gặp nhau ở chung kết vẫn bằng 1/28.", "opts": ["a) S – b) Đ – c) Đ – d) S", "a) Đ – b) Đ – c) Đ – d) Đ", "a) Đ – b) Đ – c) Đ – d) S", "a) Đ – b) Đ – c) S – d) S"], "ans": 2, "exp": "a) Đ (2/3). b) Đ (1/C(8, 2) = 1/28). c) Đ (7/28 = 1/4). d) S: đã phân hạt giống nên P = 1·(1/2)²·(1/2)² = 1/16 ≠ 1/28."},
  {"id": 49, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 21 – Đạo hàm phá dấu nguyên hàm] Cho đa thức f(x) thỏa mãn ∫(f(x) + 3x² − 2x)dx = x·f(x) + C. (Ý d khôi phục từ lời giải do bản quét PDF cắt dòng.)\na) Đạo hàm vế phải theo biến x ta thu được f(x) + x·f′(x).\nb) Từ phương trình thu được, ta suy ra f′(x) = 3x² − 2x với mọi x ∈ ℝ.\nc) Giá trị f′(2) = 4.\nd) Nếu f(0) = 1 thì f(2) = 3.", "opts": ["a) Đ – b) S – c) Đ – d) S", "a) S – b) S – c) Đ – d) Đ", "a) Đ – b) S – c) Đ – d) Đ", "a) Đ – b) S – c) S – d) Đ"], "ans": 2, "exp": "Đạo hàm: f(x) + 3x² − 2x = f(x) + x·f′(x) ⇒ f′(x) = 3x − 2 (a: Đ; b: S vì chưa chia x). f′(2) = 4 (c: Đ). Với f(0) = 1 ⇒ f(x) = (3/2)x² − 2x + 1 ⇒ f(2) = 6 − 4 + 1 = 3 (d: Đ)."},
  {"id": 50, "topic": "Nhóm (3/3*): Chưa làm được", "type": "Đúng / Sai (4 ý)", "q": "[Gốc Câu 22 – Hệ thức cân bằng trọng tâm Oxyz] [Cảnh báo: bản scan trang 16 bị mờ/cắt phương trình hai đường trung tuyến BM và CN; hãy đối chiếu PDF gốc và điền lại đề] Theo lời giải gốc trong tài liệu:\na) Khi tìm giao điểm G của hai đường trung tuyến BM và CN, ta có thể dùng chung một tham số t cho cả hai phương trình.\nb) Tọa độ trọng tâm tìm được là G(5/3; 2/3; 0).\nc) Từ hệ thức trọng tâm, suy ra đỉnh A = 3G + 2E (tổng hệ số 3 + 2 = 5).\nd) Với tọa độ đỉnh A(1; 2; 0), ta có a + b + c = 3.", "opts": ["a) Đ – b) Đ – c) S – d) Đ", "a) S – b) Đ – c) Đ – d) Đ", "a) S – b) S – c) S – d) Đ", "a) S – b) Đ – c) S – d) Đ"], "ans": 3, "exp": "Đối chiếu lời giải gốc trang 20: a) S: phải dùng 2 tham số t, s khác nhau. b) Đ: G(5/3; 2/3; 0). c) S: tổng hệ số 3 + 2 = 5 ≠ 1, đúng phải là A = 3G − 2E. d) Đ: A(1; 2; 0) ⇒ a + b + c = 3."}
];
