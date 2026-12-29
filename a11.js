(() => {
  const bar = document.createElement("div");
  bar.className = "sawt-a11-bar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "طرق عرض ومساعدة القراءة");
  bar.innerHTML = `
    <button type="button" data-mode="normal" aria-pressed="true">عادي</button>
    <button type="button" data-mode="dyslexia" aria-pressed="false">قراءة مريحة</button>
    <button type="button" data-mode="deaf" aria-pressed="false">وضع الإشارة</button>
    <button type="button" data-mode="blind" aria-pressed="false">تباين عالٍ</button>
  `;
  document.body.prepend(bar);

  const deafNote = document.createElement("div");
  deafNote.id = "sawtDeafNote";
  deafNote.setAttribute("aria-live", "polite");
  deafNote.textContent = "الإشارة والتشكيل";
  bar.after(deafNote);

  function setMode(mode) {
    document.body.classList.remove("mode-dyslexia", "mode-deaf", "mode-blind");
    if (mode !== "normal") {
      document.body.classList.add(`mode-${mode}`);
    }

    bar.querySelectorAll("button").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.mode === mode));
    });

    const rate = mode === "dyslexia" ? 0.75 : 1.0;
    document.querySelectorAll("audio").forEach((audioEl) => {
      audioEl.playbackRate = rate;
    });

    localStorage.setItem("sawtMode", mode);
  }

  bar.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-mode]");
    if (btn) setMode(btn.dataset.mode);
  });

  setMode(localStorage.getItem("sawtMode") || "normal");
})();
