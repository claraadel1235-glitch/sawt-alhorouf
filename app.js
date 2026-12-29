const HARAKAT = {
  "\u064E": { name: "فَتْحَة", cue: "حركة للأعلى ↑", vibe: [60] },
  "\u064F": { name: "ضَمَّة", cue: "ضمّ الشفتين ○", vibe: [90] },
  "\u0650": { name: "كَسْرَة", cue: "حركة للأسفل ↓", vibe: [60] },
  "\u0652": { name: "سُكُون", cue: "وقوف هادئ ■", vibe: [30] },
  "\u0651": { name: "شَدَّة", cue: "تشديد مضاعف ×2", vibe: [70, 40, 70] },
  "\u064B": { name: "تَنْوِين فَتْح", cue: "للأعلى مع نون ↑↑", vibe: [50, 30, 50] },
  "\u064C": { name: "تَنْوِين ضَمّ", cue: "ضمّ مع نون ○○", vibe: [50, 30, 50] },
  "\u064D": { name: "تَنْوِين كَسْر", cue: "للأسفل مع نون ↓↓", vibe: [50, 30, 50] }
};

const LETTER_NAMES = {
  "ا": "أَلِف", "أ": "أَلِف", "إ": "أَلِف", "آ": "أَلِف مَدّ",
  "ب": "بَاء", "ت": "تَاء", "ث": "ثَاء", "ج": "جِيم",
  "ح": "حَاء", "خ": "خَاء", "د": "دَال", "ذ": "ذَال",
  "ر": "رَاء", "ز": "زَاي", "س": "سِين", "ش": "شِين",
  "ص": "صَاد", "ض": "ضَاد", "ط": "طَاء", "ظ": "ظَاء",
  "ع": "عَيْن", "غ": "غَيْن", "ف": "فَاء", "ق": "قَاف",
  "ك": "كَاف", "ل": "لَام", "م": "مِيم", "ن": "نُون",
  "ه": "هَاء", "ة": "تَاء مَرْبُوطَة", "و": "وَاو", "ي": "يَاء",
  "ى": "أَلِف مَقْصُورَة", "ء": "هَمْزَة", "ؤ": "هَمْزَة عَلَى وَاو", "ئ": "هَمْزَة عَلَى يَاء"
};

const RECORDED_SENTENCES = {
  "كَتَبَ الطِّفْلُ دَرْسَهُ، ثُمَّ قَرَأَ القِصَّةَ.": "audio/sentence1.m4a",
  "مُعَلِّمٌ مُخْلِصٌ يُسَاعِدُ الجَمِيعَ.": "audio/sentence2.m4a",
  "القِرَاءَةُ نُورٌ يَفْتَحُ أَبْوَابَ العِلْمِ.": "audio/sentence3.m4a"
};

const sentenceInput = document.getElementById("sentenceInput");
const sentenceStage = document.getElementById("sentenceStage");
const stageName = document.getElementById("stageName");
const activeToken = document.getElementById("activeToken");
const harakaInfo = document.getElementById("harakaInfo");
const signImage = document.getElementById("signImage");
const signFallback = document.getElementById("signFallback");
const speedSelect = document.getElementById("speedSelect");
const pauseBtn = document.getElementById("pauseBtn");
const spacingBtn = document.getElementById("spacingBtn");
const stepPills = [...document.querySelectorAll(".step-pill")];
const presetBtns = [...document.querySelectorAll(".preset-btn")];
const voiceSwitchPopup = document.getElementById("voiceSwitchPopup");
const voiceChoices = [...document.querySelectorAll(".voice-choice")];
const heroTitle = document.querySelector(".app-header h1");

let currentRunId = 0;
let hoverTimer = null;
let hidePopupTimer = null;
let isPaused = false;
let stageFontRem = 2.25;
let wideSpacing = true;
let parsedWords = [];
let recordedAudio = null;
let useMyVoice = true;

sentenceStage.classList.add("wide-spacing");

function stopRecordedAudio() {
  if (recordedAudio) {
    recordedAudio.pause();
    recordedAudio.currentTime = 0;
    recordedAudio = null;
  }
}

function playMyVoice(src) {
  return new Promise((resolve) => {
    stopRecordedAudio();
    const audio = new Audio(src);
    recordedAudio = audio;
    audio.onended = () => resolve(true);
    audio.onerror = () => resolve(false);
    audio.play().catch(() => resolve(false));
  });
}

function setStepIndicator(stepNumber) {
  stepPills.forEach((pill) => {
    pill.classList.toggle("current", Number(pill.dataset.step) === stepNumber);
  });
}

function showSignVisual(letter) {
  if (!letter) {
    signImage.hidden = true;
    signFallback.hidden = false;
    signFallback.textContent = "—";
    return;
  }

  signImage.onload = () => {
    signImage.hidden = false;
    signFallback.hidden = true;
  };
  signImage.onerror = () => {
    signImage.hidden = true;
    signFallback.hidden = false;
    signFallback.textContent = "حرف " + letter;
  };
  signImage.src = `signs/${letter}.png`;
}

function parseArabicWord(rawWord) {
  const clean = rawWord.replace(/[،.؟!؛:«»()"']/g, "");
  const pauseAfter = /[،؛:]/.test(rawWord) ? 450 : /[.؟!]/.test(rawWord) ? 750 : 200;
  const regex = /([\u0621-\u064A])([\u064B-\u065F]*)/g;
  const units = [];
  let match;

  while ((match = regex.exec(clean)) !== null) {
    units.push({
      letter: match[1],
      marks: [...match[2]],
      text: match[1] + match[2]
    });
  }
  return { rawWord, clean, units, pauseAfter };
}

async function waitIfPaused(runId) {
  while (isPaused && runId === currentRunId) {
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  return runId === currentRunId;
}

async function wait(ms, runId) {
  const factor = Number(speedSelect.value) || 1;
  await new Promise((resolve) => setTimeout(resolve, ms * factor));
  return waitIfPaused(runId);
}

function vibrate(pattern) {
  if (navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

function pickArabicVoice() {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === "ar-eg") ||
    voices.find((v) => v.lang.toLowerCase().startsWith("ar")) ||
    null
  );
}

async function speakText(text, runId) {
  if (!(await waitIfPaused(runId))) return false;
  if (!("speechSynthesis" in window)) {
    return wait(550, runId);
  }

  return new Promise((resolve) => {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const arabicVoice = pickArabicVoice();
    if (arabicVoice) {
      utter.voice = arabicVoice;
      utter.lang = arabicVoice.lang;
    } else {
      utter.lang = "ar";
    }
    utter.rate = Math.min(1.15, Math.max(0.65, 0.88 / (Number(speedSelect.value) || 1)));
    utter.onend = () => waitIfPaused(runId).then(resolve);
    utter.onerror = () => waitIfPaused(runId).then(resolve);
    window.speechSynthesis.speak(utter);
  });
}

async function speakWithSelectedVoice(fullText, runId) {
  if (!useMyVoice) {
    return speakText(fullText, runId);
  }

  const savedSentence = RECORDED_SENTENCES[fullText];
  if (savedSentence) {
    const played = await playMyVoice(savedSentence);
    if (played || runId !== currentRunId) return played;
  }

  const words = fullText.split(/\s+/).filter(Boolean);
  for (const rawWord of words) {
    if (!(await waitIfPaused(runId))) return false;
    const cleanWord = rawWord.replace(/[،.؟!؛:«»()"']/g, "");
    if (!cleanWord) continue;

    const playedWord = await playMyVoice(`audio/${cleanWord}.m4a`);
    if (!playedWord && runId === currentRunId) {
      await speakText(cleanWord, runId);
    }
  }
  return runId === currentRunId;
}

function clearHighlights() {
  sentenceStage.querySelectorAll(".word").forEach((el) => {
    el.classList.remove("active-word", "dimmed");
  });
  sentenceStage.querySelectorAll(".unit").forEach((el) => {
    el.classList.remove("active-letter", "active-haraka");
  });
}

function stopPlayback() {
  currentRunId++;
  stopRecordedAudio();
  isPaused = false;
  pauseBtn.textContent = "إيقاف مؤقت";
  clearTimeout(hoverTimer);
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  clearHighlights();
  setStepIndicator(0);
  stageName.textContent = "جاهز";
  activeToken.textContent = "—";
  harakaInfo.textContent = "—";
  showSignVisual(null);
}

async function readSentenceOnce() {
  stopPlayback();
  const runId = currentRunId;
  const fullText = sentenceInput.value.trim();
  if (!fullText) return;

  sentenceStage.querySelectorAll(".word").forEach((el) => el.classList.add("active-word"));
  setStepIndicator(4);
  stageName.textContent = "قراءة مباشرة";
  activeToken.textContent = fullText;
  harakaInfo.textContent = useMyVoice ? "صوت المعلم" : "الصوت الآلي (AI)";
  vibrate([120]);
  await speakWithSelectedVoice(fullText, runId);
}

async function runWord(wordIndex, runId) {
  const item = parsedWords[wordIndex];
  const wordEls = [...sentenceStage.querySelectorAll(".word")];
  const wordEl = wordEls[wordIndex];
  if (!item || !wordEl || !item.units.length) return true;

  wordEls.forEach((el, idx) => {
    el.classList.toggle("active-word", idx === wordIndex);
    el.classList.toggle("dimmed", idx !== wordIndex);
  });

  const unitEls = [...wordEl.querySelectorAll(".unit")];

  setStepIndicator(1);
  stageName.textContent = "1. الحروف";
  for (let i = 0; i < item.units.length; i++) {
    if (!(await waitIfPaused(runId))) return false;
    unitEls.forEach((el, idx) => el.classList.toggle("active-letter", idx === i));
    const letter = item.units[i].letter;
    activeToken.textContent = letter;
    harakaInfo.textContent = "اسم الحرف: " + (LETTER_NAMES[letter] || letter);
    showSignVisual(letter);
    vibrate([45]);
    if (!(await speakText(LETTER_NAMES[letter] || letter, runId))) return false;
    if (!(await wait(160, runId))) return false;
  }

  unitEls.forEach((el) => el.classList.remove("active-letter"));
  setStepIndicator(2);
  stageName.textContent = "2. التشكيل";
  for (let i = 0; i < item.units.length; i++) {
    if (!(await waitIfPaused(runId))) return false;
    const unit = item.units[i];
    unitEls.forEach((el, idx) => el.classList.toggle("active-haraka", idx === i));
    activeToken.textContent = unit.text;
    showSignVisual(unit.letter);

    const details = unit.marks.map((mark) => HARAKAT[mark]).filter(Boolean);
    if (details.length) {
      harakaInfo.textContent = details.map((d) => `${d.name} (${d.cue})`).join(" + ");
      vibrate(details.flatMap((d) => d.vibe));
    } else {
      harakaInfo.textContent = "حرف بدون حركة أو حرف مد";
      vibrate([30]);
    }
    if (!(await speakText(unit.text, runId))) return false;
    if (!(await wait(180, runId))) return false;
  }

  unitEls.forEach((el) => el.classList.remove("active-haraka"));
  setStepIndicator(3);
  stageName.textContent = "3. الكلمة كاملة";
  activeToken.textContent = item.clean;
  harakaInfo.textContent = "نطق الكلمة متصلة";
  showSignVisual(null);
  vibrate([100]);
  return speakText(item.clean, runId);
}

async function runFullSentence() {
  stopPlayback();
  const runId = currentRunId;
  const fullText = sentenceInput.value.trim();
  if (!fullText) return;

  for (let i = 0; i < parsedWords.length; i++) {
    if (!(await runWord(i, runId))) return;
    if (!(await wait(parsedWords[i].pauseAfter, runId))) return;
  }

  clearHighlights();
  sentenceStage.querySelectorAll(".word").forEach((el) => el.classList.add("active-word"));
  setStepIndicator(4);
  stageName.textContent = "4. الجملة كاملة";
  activeToken.textContent = fullText;
  harakaInfo.textContent = useMyVoice ? "صوت المعلم" : "الصوت الآلي (AI)";
  showSignVisual(null);
  await speakWithSelectedVoice(fullText, runId);
}

function renderSentence() {
  stopPlayback();
  sentenceStage.innerHTML = "";
  const rawTokens = sentenceInput.value.trim().split(/\s+/).filter(Boolean);
  parsedWords = rawTokens.map(parseArabicWord);

  parsedWords.forEach((item, wordIndex) => {
    const wordSpan = document.createElement("span");
    wordSpan.className = "word";

    item.units.forEach((unit) => {
      const unitSpan = document.createElement("span");
      unitSpan.className = "unit";
      unitSpan.textContent = unit.text;
      wordSpan.appendChild(unitSpan);
    });

    wordSpan.addEventListener("mouseenter", () => {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        stopPlayback();
        runWord(wordIndex, currentRunId);
      }, 250);
    });

    wordSpan.addEventListener("mouseleave", () => clearTimeout(hoverTimer));
    wordSpan.addEventListener("click", () => {
      stopPlayback();
      runWord(wordIndex, currentRunId);
    });

    sentenceStage.appendChild(wordSpan);
  });
}

function openVoicePopup() {
  clearTimeout(hidePopupTimer);
  if (voiceSwitchPopup) {
    voiceSwitchPopup.classList.add("show");
  }
}

function scheduleHideVoicePopup() {
  clearTimeout(hidePopupTimer);
  hidePopupTimer = setTimeout(() => {
    if (voiceSwitchPopup) {
      voiceSwitchPopup.classList.remove("show");
    }
  }, 280);
}

[...presetBtns, sentenceInput, heroTitle].filter(Boolean).forEach((el) => {
  el.addEventListener("mouseenter", openVoicePopup);
  el.addEventListener("focus", openVoicePopup);
  el.addEventListener("mouseleave", scheduleHideVoicePopup);
});

if (voiceSwitchPopup) {
  voiceSwitchPopup.addEventListener("mouseenter", openVoicePopup);
  voiceSwitchPopup.addEventListener("mouseleave", scheduleHideVoicePopup);
}

voiceChoices.forEach((btn) => {
  btn.addEventListener("click", () => {
    stopPlayback();
    useMyVoice = btn.dataset.voice === "teacher";
    voiceChoices.forEach((b) => b.classList.toggle("active-voice", b === btn));
  });
});

document.getElementById("loadBtn").addEventListener("click", renderSentence);
document.getElementById("readDirectBtn").addEventListener("click", readSentenceOnce);
document.getElementById("playSentenceBtn").addEventListener("click", runFullSentence);
document.getElementById("stopBtn").addEventListener("click", stopPlayback);

pauseBtn.addEventListener("click", () => {
  isPaused = !isPaused;
  pauseBtn.textContent = isPaused ? "متابعة" : "إيقاف مؤقت";
  if (isPaused) {
    stopRecordedAudio();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }
});

document.getElementById("fontPlusBtn").addEventListener("click", () => {
  stageFontRem = Math.min(3.4, stageFontRem + 0.25);
  document.documentElement.style.setProperty("--stage-font-size", `${stageFontRem}rem`);
});

document.getElementById("fontMinusBtn").addEventListener("click", () => {
  stageFontRem = Math.max(1.5, stageFontRem - 0.25);
  document.documentElement.style.setProperty("--stage-font-size", `${stageFontRem}rem`);
});

spacingBtn.addEventListener("click", () => {
  wideSpacing = !wideSpacing;
  sentenceStage.classList.toggle("wide-spacing", wideSpacing);
  spacingBtn.textContent = wideSpacing ? "تباعد مريح: مفعّل" : "تباعد مريح: عادي";
});

presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    presetBtns.forEach((b) => b.classList.remove("active-preset"));
    btn.classList.add("active-preset");
    sentenceInput.value = btn.dataset.text;
    renderSentence();
  });
});

if (heroTitle) {
  heroTitle.title = "اضغطي لسماع الترحيب";
  heroTitle.addEventListener("click", async () => {
    stopPlayback();
    const runId = currentRunId;
    const welcomeText = "هَيَّا! صَوْتُ الحُرُوفِ، هَيَّا لِلْمُذَاكَرَةِ!";
    stageName.textContent = "ترحيب";
    activeToken.textContent = "صَوْتُ الحُرُوفِ";
    harakaInfo.textContent = "هَيَّا لِلْمُذَاكَرَةِ!";
    vibrate([60, 40, 90]);

    const played = useMyVoice ? await playMyVoice("audio/welcome.m4a") : false;
    if (!played && runId === currentRunId) {
      await speakText(welcomeText, runId);
    }
  });
}

renderSentence();
let selectedStep = 4;
setStepIndicator(selectedStep);

async function runSingleStepForWord(wordIndex, step, runId) {
  const item = parsedWords[wordIndex];
  const wordEls = [...sentenceStage.querySelectorAll(".word")];
  const wordEl = wordEls[wordIndex];
  if (!item || !wordEl || !item.units.length) return true;

  wordEls.forEach((el, idx) => {
    el.classList.toggle("active-word", idx === wordIndex);
    el.classList.toggle("dimmed", idx !== wordIndex);
  });

  const unitEls = [...wordEl.querySelectorAll(".unit")];
  setStepIndicator(step);

  if (step === 1) {
    stageName.textContent = "1. الحروف";
    for (let i = 0; i < item.units.length; i++) {
      if (!(await waitIfPaused(runId))) return false;
      unitEls.forEach((el, idx) => el.classList.toggle("active-letter", idx === i));
      const letter = item.units[i].letter;
      activeToken.textContent = letter;
      harakaInfo.textContent = "اسم الحرف: " + (LETTER_NAMES[letter] || letter);
      showSignVisual(letter);
      vibrate([45]);
      if (!(await speakText(LETTER_NAMES[letter] || letter, runId))) return false;
      if (!(await wait(160, runId))) return false;
    }
    return true;
  }

  if (step === 2) {
    stageName.textContent = "2. التشكيل";
    for (let i = 0; i < item.units.length; i++) {
      if (!(await waitIfPaused(runId))) return false;
      const unit = item.units[i];
      unitEls.forEach((el, idx) => el.classList.toggle("active-haraka", idx === i));
      activeToken.textContent = unit.text;
      showSignVisual(unit.letter);
      const details = unit.marks.map((mark) => HARAKAT[mark]).filter(Boolean);
      if (details.length) {
        harakaInfo.textContent = details.map((d) => `${d.name} (${d.cue})`).join(" + ");
        vibrate(details.flatMap((d) => d.vibe));
      } else {
        harakaInfo.textContent = "حرف بدون حركة أو حرف مد";
        vibrate([30]);
      }
      if (!(await speakText(unit.text, runId))) return false;
      if (!(await wait(180, runId))) return false;
    }
    return true;
  }

  stageName.textContent = "3. الكلمة";
  activeToken.textContent = item.clean;
  harakaInfo.textContent = "نطق الكلمة متصلة";
  showSignVisual(null);
  vibrate([100]);
  return speakWithSelectedVoice(item.clean, runId);
}

stepPills.forEach((pill) => {
  pill.addEventListener("click", async () => {
    stopPlayback();
    selectedStep = Number(pill.dataset.step) || 4;
    setStepIndicator(selectedStep);
    const runId = currentRunId;

    if (selectedStep === 4) {
      await readSentenceOnce();
      return;
    }

    for (let i = 0; i < parsedWords.length; i++) {
      if (!(await runSingleStepForWord(i, selectedStep, runId))) return;
      if (!(await wait(parsedWords[i].pauseAfter, runId))) return;
    }
  });
});
const srAnnouncer = document.createElement("div");
srAnnouncer.className = "sr-only";
srAnnouncer.setAttribute("aria-live", "assertive");
srAnnouncer.setAttribute("aria-atomic", "true");
document.body.appendChild(srAnnouncer);

function announceForBlind(message) {
  srAnnouncer.textContent = "";
  setTimeout(() => {
    srAnnouncer.textContent = message;
  }, 40);
}

document.addEventListener("keydown", (event) => {
  if (document.activeElement === sentenceInput) return;

  if (event.key === "1" || event.key === "2" || event.key === "3" || event.key === "4") {
    const step = Number(event.key);
    const targetPill = stepPills.find((pill) => Number(pill.dataset.step) === step);
    if (targetPill) {
      announceForBlind(`تم اختيار المرحلة ${step}`);
      targetPill.click();
    }
  } else if (event.code === "Space") {
    event.preventDefault();
    announceForBlind("قراءة الجملة كاملة");
    readSentenceOnce();
  } else if (event.key === "Escape") {
    stopPlayback();
    announceForBlind("تم إيقاف القراءة");
  }
});
