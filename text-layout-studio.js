(function () {
  const host = document.getElementById("textLayoutStudio");
  if (!host) return;

  const STORAGE_KEY = "idCardTextLayoutStudioV1";

  const groups = [
    {
      title: "Front Text",
      items: [
        { id: "front_kaking", label: "Front Header 1", selector: "#frontKaking", color: "#ffffff" },
        { id: "front_company", label: "Front Header 2", selector: "#frontCompany", color: "#ffffff" },
        { id: "front_nickname", label: "Nickname", selector: "#frontNickname", color: "#ffffff" },
        { id: "front_name", label: "Employee Name", selector: "#frontName", color: "#ffffff" },
        { id: "front_position", label: "Position", selector: "#frontPosition", color: "#ffffff" },
        { id: "front_sig_caption", label: "Signature Caption", selector: "#frontCard .signature-line span", color: "#ffffff" },
        { id: "front_empno_label", label: "Employee No Label", selector: "#frontEmployeeNoLabelEl", color: "#1f2937" },
        { id: "front_empno_value", label: "Employee No Value", selector: "#frontEmployeeNo", color: "#0f172a" },
        { id: "front_date_label", label: "Date Label", selector: "#frontDateHiredLabelEl", color: "#1f2937" },
        { id: "front_date_value", label: "Date Value", selector: "#frontDateHired", color: "#0f172a" },
        { id: "front_valid_label", label: "Valid Label", selector: "#frontValidUntilLabelEl", color: "#1f2937" },
        { id: "front_valid_value", label: "Valid Value", selector: "#frontValidUntil", color: "#0f172a" },
        { id: "front_phone_label", label: "Phone Label", selector: "#frontPhoneNoLabelEl", color: "#1f2937" },
        { id: "front_phone_value", label: "Phone Value", selector: "#frontPhoneNo", color: "#0f172a" }
      ]
    },
    {
      title: "Back Text",
      items: [
        { id: "back_home_label", label: "Home Label", selector: "#backHomeAddressRow strong", color: "#ffffff" },
        { id: "back_home_value", label: "Home Address", selector: "#backHomeAddress", color: "#ffffff" },
        { id: "back_emg_label", label: "Emergency Label", selector: "#backEmergencyContactRow strong", color: "#ffffff" },
        { id: "back_emg_name", label: "Emergency Name", selector: "#backEmergencyPerson", color: "#ffffff" },
        { id: "back_emg_no", label: "Emergency No", selector: "#backEmergencyNo", color: "#ffffff" },
        { id: "back_return_label", label: "Return Label", selector: "#backReturnContactRow strong", color: "#ffffff" },
        { id: "back_return_name", label: "Return Contact", selector: "#backReturn", color: "#ffffff" },
        { id: "back_return_no", label: "Return No", selector: "#backReturnNo", color: "#ffffff" },
        { id: "back_signatory", label: "Signatory", selector: "#backSignatory", color: "#ffffff" },
        { id: "back_signatory_title", label: "Signatory Title", selector: "#backSignatoryTitle", color: "#ffffff" },
        { id: "back_notice", label: "Notice", selector: "#backNotice", color: "#dbe4ff" },
        { id: "back_office", label: "Office Address", selector: "#backAddress", color: "#ffffff" },
        { id: "back_tel_label", label: "Telephone Label", selector: "#backTelephoneRow", color: "#ffffff" },
        { id: "back_tel_value", label: "Telephone Value", selector: "#backTelephone", color: "#ffffff" }
      ]
    }
  ];

  const flatItems = groups.flatMap((group) => group.items);

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  const state = loadState();

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }

  function getOrInit(item) {
    if (!state[item.id] || typeof state[item.id] !== "object") {
      state[item.id] = { color: item.color, x: 0, y: 0 };
    }
    const entry = state[item.id];
    if (!/^#[0-9a-fA-F]{6}$/.test(String(entry.color || ""))) entry.color = item.color;
    if (!Number.isFinite(Number(entry.x))) entry.x = 0;
    if (!Number.isFinite(Number(entry.y))) entry.y = 0;
    return state[item.id];
  }

  function applyItem(item) {
    const el = document.querySelector(item.selector);
    if (!el) return;
    const entry = getOrInit(item);
    el.style.color = entry.color;
    el.style.translate = `${Number(entry.x) || 0}px ${Number(entry.y) || 0}px`;
  }

  function applyAll() {
    flatItems.forEach(applyItem);
  }

  function createSlider(min, max, value) {
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = "1";
    input.value = String(value);
    return input;
  }

  function makeRow(item) {
    const entry = getOrInit(item);
    const row = document.createElement("div");
    row.className = "text-layout-row";

    const name = document.createElement("div");
    name.className = "text-layout-row-name";
    name.textContent = item.label;

    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.value = entry.color;
    colorInput.title = `${item.label} color`;

    const xInput = createSlider(-160, 160, Number(entry.x) || 0);
    xInput.title = `${item.label} horizontal position`;

    const yInput = createSlider(-160, 160, Number(entry.y) || 0);
    yInput.title = `${item.label} vertical position`;

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "text-layout-reset-btn";
    resetBtn.textContent = "Reset";

    function sync() {
      entry.color = colorInput.value;
      entry.x = Number(xInput.value) || 0;
      entry.y = Number(yInput.value) || 0;
      applyItem(item);
      saveState();
    }

    colorInput.addEventListener("input", sync);
    colorInput.addEventListener("change", sync);
    xInput.addEventListener("input", sync);
    yInput.addEventListener("input", sync);

    resetBtn.addEventListener("click", () => {
      colorInput.value = item.color;
      xInput.value = "0";
      yInput.value = "0";
      sync();
    });

    row.appendChild(name);
    row.appendChild(colorInput);
    row.appendChild(xInput);
    row.appendChild(yInput);
    row.appendChild(resetBtn);

    return row;
  }

  function renderStudio() {
    host.innerHTML = "";

    const actions = document.createElement("div");
    actions.className = "text-layout-actions";

    const resetAllBtn = document.createElement("button");
    resetAllBtn.type = "button";
    resetAllBtn.className = "text-layout-reset-all";
    resetAllBtn.textContent = "Reset All Text Lines";
    resetAllBtn.addEventListener("click", () => {
      flatItems.forEach((item) => {
        state[item.id] = { color: item.color, x: 0, y: 0 };
      });
      saveState();
      renderStudio();
      applyAll();
    });

    actions.appendChild(resetAllBtn);
    host.appendChild(actions);

    groups.forEach((group) => {
      const panel = document.createElement("section");
      panel.className = "text-layout-group";

      const title = document.createElement("h4");
      title.className = "text-layout-group-title";
      title.textContent = group.title;

      panel.appendChild(title);
      group.items.forEach((item) => panel.appendChild(makeRow(item)));
      host.appendChild(panel);
    });
  }

  let reapplyTimer = null;
  function scheduleApply() {
    window.clearTimeout(reapplyTimer);
    reapplyTimer = window.setTimeout(applyAll, 30);
  }

  renderStudio();
  applyAll();

  document.addEventListener("input", scheduleApply, true);
  document.addEventListener("change", scheduleApply, true);
})();
