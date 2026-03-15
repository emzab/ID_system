(function () {
  const signatorySizeInput = document.getElementById("backSignatorySize");
  const titleSizeInput = document.getElementById("backSignatoryTitleSize");
  const signatoryEl = document.getElementById("backSignatory");
  const titleEl = document.getElementById("backSignatoryTitle");

  if (!signatorySizeInput || !titleSizeInput || !signatoryEl || !titleEl) return;

  const storageKey = "idCardSignatoryFontSizesV1";

  function clampSize(value, min, max, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, num));
  }

  function loadSaved() {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;

      if (parsed.signatory !== undefined) {
        signatorySizeInput.value = String(clampSize(parsed.signatory, 10, 28, 14));
      }
      if (parsed.title !== undefined) {
        titleSizeInput.value = String(clampSize(parsed.title, 8, 24, 12));
      }
    } catch {
      // ignore invalid saved values
    }
  }

  function save() {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          signatory: Number(signatorySizeInput.value) || 14,
          title: Number(titleSizeInput.value) || 12
        })
      );
    } catch {
      // ignore storage failures
    }
  }

  function fitSignatoryToOneLine(maxPx) {
    const parent = signatoryEl.parentElement;
    if (!parent) return;

    signatoryEl.style.whiteSpace = "nowrap";

    let size = clampSize(maxPx, 10, 28, 14);
    signatoryEl.style.fontSize = `${size}px`;

    // Reduce until it fits in one line, but keep readable.
    while (size > 9 && signatoryEl.scrollWidth > signatoryEl.clientWidth) {
      size -= 0.5;
      signatoryEl.style.fontSize = `${size}px`;
    }
  }

  function apply() {
    const signatorySize = clampSize(signatorySizeInput.value, 10, 28, 14);
    const titleSize = clampSize(titleSizeInput.value, 8, 24, 12);

    fitSignatoryToOneLine(signatorySize);
    titleEl.style.fontSize = `${titleSize}px`;
  }

  function handleChange() {
    apply();
    save();
  }

  loadSaved();
  apply();

  signatorySizeInput.addEventListener("input", handleChange);
  signatorySizeInput.addEventListener("change", handleChange);
  titleSizeInput.addEventListener("input", handleChange);
  titleSizeInput.addEventListener("change", handleChange);

  const observer = new MutationObserver(() => {
    apply();
  });

  observer.observe(signatoryEl, { childList: true, characterData: true, subtree: true });
  observer.observe(titleEl, { childList: true, characterData: true, subtree: true });

  window.addEventListener("resize", () => {
    apply();
  });
})();
