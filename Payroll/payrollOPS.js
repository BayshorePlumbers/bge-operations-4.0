document.addEventListener('DOMContentLoaded', () => {
  // =========================
  // Bayshore Standard Utilities (HOURLY behavior)
  // =========================
  const STATE_KEY = 'bs_payrollOPS_state_v1';

  const OPS_PRINT_PAYLOAD_KEY = 'payrollOPS_print_payload_v1';
  const OPS_PRINT_RETURN_KEY = 'payrollOPS_print_return_v1';
  const OPS_PRINT_PAGE_URL = 'payrollOPS-print.html';
  const OPS_CALCULATOR_URL = 'payrollOPS.html';
  const PRINT_BUTTON_LOCK_MS = 2500;

  function setButtonBusy(button, busyText) {
    if (!button) return;
    if (!button.dataset.originalText) {
      button.dataset.originalText = button.textContent.trim();
    }
    button.disabled = true;
    button.classList.add('is-busy');
    button.setAttribute('aria-disabled', 'true');
    button.textContent = busyText;
  }

  function clearButtonBusy(button) {
    if (!button) return;
    button.disabled = false;
    button.classList.remove('is-busy');
    button.setAttribute('aria-disabled', 'false');
    if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
    }
  }

  const moneyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const longDateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

  function showEl(el) { if (el) el.classList.remove('is-hidden'); }
  function hideEl(el) { if (el) el.classList.add('is-hidden'); }

  function ensureHintEl(input) {
    if (!input || !input.parentElement) return null;

    const id = `hint-${input.id || Math.random().toString(16).slice(2)}`;
    let hint = input.parentElement.querySelector(`.field-hint[data-for="${input.id}"]`);
    if (hint) return hint;

    hint = document.createElement('div');
    hint.className = 'field-hint';
    hint.dataset.for = input.id || '';
    hint.id = id;
    hint.textContent = '';
    input.insertAdjacentElement('afterend', hint);
    return hint;
  }

  function showHint(input, msg) {
    const hint = ensureHintEl(input);
    if (!hint) return;
    hint.textContent = msg || '';
    hint.classList.add('is-visible');
    input.classList.add('has-error');
  }

  function clearHint(input) {
    const hint = ensureHintEl(input);
    if (!hint) return;
    hint.textContent = '';
    hint.classList.remove('is-visible');
    input.classList.remove('has-error');
  }

  function selectAllOnEdit(el) {
    if (!el) return;
    if (el.hasAttribute('readonly') || el.disabled) return;
    if (el.tagName === 'INPUT' && el.type === 'hidden') return;
    if (el.dataset.autoSelectBound === '1') return;
    el.dataset.autoSelectBound = '1';

    const handler = () => {
      // Safari/iPad: delay helps selection stick
      setTimeout(() => {
        try {
          if (typeof el.select === 'function') el.select();
          if (typeof el.setSelectionRange === 'function') el.setSelectionRange(0, (el.value || '').length);
        } catch (_) {}
      }, 0);
    };

    el.addEventListener('pointerdown', handler);
    el.addEventListener('pointerup', handler);
    el.addEventListener('touchstart', handler, { passive: true });
    el.addEventListener('click', handler);
    el.addEventListener('focus', handler);
  }

  // Money: allow sloppy typing; format on blur; no negatives
  function parseMoneyToNumber(raw) {
    const s = String(raw ?? '').trim();
    if (!s) return 0;

    // Keep digits, dot, minus
    const cleaned = s.replace(/[^0-9.\-]/g, '');
    if (!cleaned) return 0;

    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function formatMoney(n) {
    const x = Number(n || 0);
    return moneyFormatter.format(Number.isFinite(x) ? x : 0);
  }

  function snapHalfHour(n) {
    const x = Number(n || 0);
    if (!Number.isFinite(x) || x <= 0) return 0;
    return Math.round(x * 2) / 2;
  }

  function formatRawNumberForEdit(n) {
    const x = Number(n || 0);
    return Number.isFinite(x) ? String(x) : '0';
  }

  function wireMoneyInput(input) {
    if (!input) return;

    selectAllOnEdit(input);

    input.addEventListener('focus', () => {
      const n = parseMoneyToNumber(input.value);
      input.value = formatRawNumberForEdit(n);
      try { input.setSelectionRange(0, (input.value || '').length); } catch (_) {}
    });

    input.addEventListener('input', () => {
      const n = parseMoneyToNumber(input.value);
      if (String(input.value).includes('-') || n < 0) {
        showHint(input, 'No negatives');
      } else {
        clearHint(input);
      }
    });

    input.addEventListener('blur', () => {
      const n = parseMoneyToNumber(input.value);
      if (String(input.value).includes('-') || n < 0) {
        input.value = formatMoney(0);
        showHint(input, 'No negatives');
      } else {
        input.value = formatMoney(n);
        clearHint(input);
      }
    });
  }

  // Hours: text input; format "12.50 hrs"; empty->"0.00 hrs"; no negatives; 0.5 increments
  function formatHours(n) {
    const x = snapHalfHour(Number(n || 0));
    const safe = Number.isFinite(x) && x > 0 ? x : 0;
    return `${safe.toFixed(2)} hrs`;
  }

  function parseHoursToNumber(raw) {
    const s = String(raw ?? '').trim();
    if (!s) return 0;
    const cleaned = s.replace(/[^0-9.\-]/g, '');
    if (!cleaned) return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function wireHoursInput(input, { isPD = false } = {}) {
    if (!input) return;

    selectAllOnEdit(input);

    input.addEventListener('focus', () => {
      const n = parseHoursToNumber(input.value);
      input.value = formatRawNumberForEdit(n);
      try { input.setSelectionRange(0, (input.value || '').length); } catch (_) {}
    });

    input.addEventListener('input', () => {
      const n = parseHoursToNumber(input.value);
      if (String(input.value).includes('-') || n < 0) {
        showHint(input, 'No negatives');
        return;
      }
      if (isPD && n > 0 && n < 1) {
        showHint(input, 'Min 1 hr');
        return;
      }
      clearHint(input);
    });

    input.addEventListener('blur', () => {
      let n = parseHoursToNumber(input.value);

      if (String(input.value).includes('-') || n < 0) {
        input.value = formatHours(0);
        showHint(input, 'No negatives');
        return;
      }

      n = snapHalfHour(n);

      if (isPD && n < 1) {
        n = 1;
        showHint(input, 'Min 1 hr');
      } else {
        clearHint(input);
      }

      input.value = formatHours(n);
    });
  }

  // Date: text input; autofill today (main date only); parse en-US; format "Dec 31, 2025"
  function todayLocalDate() {
    const d = new Date();
    // normalize to local midnight for stable formatting
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function parseFlexibleDateEnUS(raw) {
    const s = String(raw ?? '').trim();
    if (!s) return null;

    // Digits only: MMDDYYYY
    const mmddyyyy = s.match(/^(\d{2})(\d{2})(\d{4})$/);
    if (mmddyyyy) {
      const mm = Number(mmddyyyy[1]);
      const dd = Number(mmddyyyy[2]);
      const yy = Number(mmddyyyy[3]);
      const dt = new Date(yy, mm - 1, dd);
      if (dt && dt.getFullYear() === yy && dt.getMonth() === (mm - 1) && dt.getDate() === dd) return dt;
      return null;
    }

    // Digits only: MMDDYY
    const mmddyy = s.match(/^(\d{2})(\d{2})(\d{2})$/);
    if (mmddyy) {
      const mm = Number(mmddyy[1]);
      const dd = Number(mmddyy[2]);
      let yy = Number(mmddyy[3]);
      yy = yy >= 70 ? 1900 + yy : 2000 + yy;
      const dt = new Date(yy, mm - 1, dd);
      if (dt && dt.getFullYear() === yy && dt.getMonth() === (mm - 1) && dt.getDate() === dd) return dt;
      return null;
    }

    // ISO: YYYY-MM-DD
    const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (iso) {
      const y = Number(iso[1]);
      const m = Number(iso[2]);
      const d = Number(iso[3]);
      const dt = new Date(y, m - 1, d);
      if (dt && dt.getFullYear() === y && dt.getMonth() === (m - 1) && dt.getDate() === d) return dt;
      return null;
    }

    // US styles: M/D/YYYY, MM/DD/YY, etc. (also accepts separators -, .)
    const us = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (us) {
      const mm = Number(us[1]);
      const dd = Number(us[2]);
      let yy = Number(us[3]);
      if (us[3].length === 2) yy = yy >= 70 ? 1900 + yy : 2000 + yy;

      const dt = new Date(yy, mm - 1, dd);
      if (dt && dt.getFullYear() === yy && dt.getMonth() === (mm - 1) && dt.getDate() === dd) return dt;
      return null;
    }

    const fallback = new Date(s);
    if (!isNaN(fallback.getTime())) return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
    return null;
  }

  function wireDateInput(input, { autofillToday = false } = {}) {
    if (!input) return;

    selectAllOnEdit(input);

    if (autofillToday && !String(input.value || '').trim()) {
      const t = todayLocalDate();
      input.value = longDateFormatter.format(t);
    }

    input.addEventListener('blur', () => {
      const dt = parseFlexibleDateEnUS(input.value);
      if (!dt) {
        showHint(input, 'Invalid date');
        return;
      }
      clearHint(input);
      input.value = longDateFormatter.format(dt);
    });
  }

  // Title Case (Job Address) on blur
  function titleCase(str) {
    const s = String(str ?? '').trim();
    if (!s) return '';
    return s
      .toLowerCase()
      .replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }

  function wireTitleCase(input) {
    if (!input) return;
    selectAllOnEdit(input);
    input.addEventListener('blur', () => {
      input.value = titleCase(input.value);
    });
  }

  // Tooltips (tap-friendly modal; class-based only)
  function openTipModal(title, text) {
    const backdrop = document.createElement('div');
    backdrop.className = 'bs-tip-backdrop';

    const modal = document.createElement('div');
    modal.className = 'bs-tip-modal';

    const card = document.createElement('div');
    card.className = 'bs-tip-card';

    const h = document.createElement('div');
    h.className = 'bs-tip-title';
    h.textContent = title;

    const p = document.createElement('div');
    p.className = 'bs-tip-text';
    p.textContent = text;

    const actions = document.createElement('div');
    actions.className = 'bs-tip-actions';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-primary';
    closeBtn.textContent = 'Close';

    actions.appendChild(closeBtn);
    card.appendChild(h);
    card.appendChild(p);
    card.appendChild(actions);
    modal.appendChild(card);

    function close() {
      try { backdrop.remove(); } catch (_) {}
      try { modal.remove(); } catch (_) {}
    }

    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', close);

    document.body.appendChild(backdrop);
    document.body.appendChild(modal);
  }

  const TIP_TEXT = {
    pd: {
      title: 'Project Duration (PD)',
      text: 'Enter the total project duration in hours.'
    },
    labor: {
      title: 'Estimated ManHours',
      text: 'Man-hours (labor time).'
    }
  };

  // =========================
  // Grab elements
  // =========================
  const projectDurationInput = document.getElementById('pd');
  const totalPriceInput = document.getElementById('tp');
  const materialExpensesInput = document.getElementById('material');
  const otherExpensesInput = document.getElementById('oe');
  const calculateBtn = document.getElementById('calculateBtn');
  const printButton = document.getElementById('printButton');
  const bppField = document.getElementById('bpp');

  const jobStatus = document.getElementById('jobStatus');
  const jobStatusTitle = document.getElementById('jobStatusTitle');
  const jobStatusDetail = document.getElementById('jobStatusDetail');

  const jobTypeSelect = document.getElementById('jobType');

  // GNI UI (Company only)
  const gniContainer = document.getElementById('gniContainer');
  const gniCheckbox  = document.getElementById('gni');

  // S/W/G/CS UI (Technician + Sales only)
  const swgcsContainer = document.getElementById('swgcsContainer');
  const swgcsHidden = document.getElementById('swgcs'); // "yes" / "no" (default no)
  const swgcsYesBtn = document.getElementById('swgcsYes');
  const swgcsNoBtn  = document.getElementById('swgcsNo');

  // Payment UI
  const paymentReceivedHidden = document.getElementById('paymentReceived'); // "yes" / "no"
  const payRecYesBtn = document.getElementById('payRecYes');
  const payRecNoBtn  = document.getElementById('payRecNo');
  const payRecAccountBtn = document.getElementById('payRecAccount');

  const paymentMethodRow = document.getElementById('paymentMethodRow');
  const paymentMethodHidden = document.getElementById('paymentMethod'); // CASH/CHECK/CARD/""
  const payMethodCashBtn = document.getElementById('payMethodCash');
  const payMethodCheckBtn = document.getElementById('payMethodCheck');
  const payMethodCardBtn = document.getElementById('payMethodCard');

  const cashAmountRow = document.getElementById('cashAmountRow');
  const cashAmountInput = document.getElementById('cashAmount');

  const checkNumberRow = document.getElementById('checkNumberRow');
  const checkNumberInput = document.getElementById('checkNumber');

  const cardFeeRow = document.getElementById('cardFeeRow');
  const cardFeeAddedHidden = document.getElementById('cardFeeAdded'); // "yes" / "no"
  const cardFeeYesBtn = document.getElementById('cardFeeYes');
  const cardFeeNoBtn  = document.getElementById('cardFeeNo');

  // On-screen output
  const kickerSpan = document.getElementById('kicker');

  // Hidden internal values (for print)
  const enteredTotalPriceHidden = document.getElementById('enteredTotalPrice');
  const updatedTotalPriceHidden = document.getElementById('updatedTotalPrice');
  const commissionAmountHidden = document.getElementById('commissionAmount');
  const totalCommissionHidden = document.getElementById('totalCommission');
  const profitBeforeKickerHidden = document.getElementById('profitBeforeKicker');
  const profitAfterKickerHidden = document.getElementById('profitAfterKicker');

  // =========================
  // QA Button Selection (HOURLY: blue highlight)
  // =========================
  function setQaPressed(btn, pressed) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    btn.classList.toggle('is-selected', !!pressed);
    // Remove legacy color classes if they exist
    btn.classList.remove('assisted', 'non-assisted');
  }

  function setYesNoButtons(yesBtn, noBtn, hiddenInput, newValueYesNo) {
    hiddenInput.value = newValueYesNo; // "yes" or "no"
    setQaPressed(yesBtn, newValueYesNo === 'yes');
    setQaPressed(noBtn, newValueYesNo === 'no');
  }

  function setPaymentReceivedButtons(value) {
    paymentReceivedHidden.value = value; // "yes" | "no" | "account"
    setQaPressed(payRecYesBtn, value === 'yes');
    setQaPressed(payRecNoBtn, value === 'no');
    setQaPressed(payRecAccountBtn, value === 'account');
  }

  function setChoiceButtons(buttons, hiddenInput, chosenValue) {
    hiddenInput.value = chosenValue;
    buttons.forEach(btn => {
      const isChosen = btn.dataset.value === chosenValue;
      setQaPressed(btn, isChosen);
    });
  }

  // =========================
  // Money + Hours + Date + TitleCase wiring (HOURLY)
  // =========================
  wireMoneyInput(totalPriceInput);
  wireMoneyInput(materialExpensesInput);
  wireMoneyInput(otherExpensesInput);
  wireMoneyInput(cashAmountInput);

  wireHoursInput(projectDurationInput, { isPD: true });
  ['day1','day2','day3','day4','day5','ah','toh'].forEach(id => {
    wireHoursInput(document.getElementById(id), { isPD: false });
  });

  const dateInput = document.getElementById('date');
  wireDateInput(dateInput, { autofillToday: true });

  const jobAddressInput = document.getElementById('ja');
  wireTitleCase(jobAddressInput);

  // Tooltips
  document.querySelectorAll('.tip-btn[data-tip]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-tip');
      const cfg = TIP_TEXT[key];
      if (!cfg) return;
      openTipModal(cfg.title, cfg.text);
    });
  });

  // =========================
  // Labor multi-select + notes (Day 1-5 + AH)
  // =========================
  function normalizeWhitespace(s) {
    return String(s ?? '').replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function parseLaborEntries(raw) {
    // Format: "Name::Note||Name::Note"
    const text = String(raw ?? '').trim();
    if (!text) return [];
    return text.split('||').map(part => {
      const [name, note] = part.split('::');
      return {
        name: normalizeWhitespace(name),
        note: normalizeWhitespace(note)
      };
    }).filter(x => x.name.length > 0);
  }

  function serializeLaborEntries(entries) {
    return entries
      .map(e => `${normalizeWhitespace(e.name)}::${normalizeWhitespace(e.note)}`)
      .join('||');
  }

  function renderLaborList(day) {
    const prefix = String(day) === 'ah' ? 'ah' : `day${day}`;
    const hidden = document.getElementById(`${prefix}Names`);
    const listDiv = document.getElementById(`${prefix}LaborList`);
    if (!hidden || !listDiv) return;

    const entries = parseLaborEntries(hidden.value);

    if (entries.length === 0) {
      listDiv.innerHTML = `<div class="labor-empty">No labor added</div>`;
      return;
    }

    listDiv.innerHTML = entries.map((e, idx) => {
      const safeName = escapeHtml(e.name);
      const safeNote = escapeHtml(e.note);
      return `
        <div class="labor-item">
          <div class="labor-item-main">
            <span class="labor-item-name">${safeName}</span>
            ${e.note ? `<span class="labor-item-note"> — ${safeNote}</span>` : ``}
          </div>
          <button type="button" class="dynamic-button labor-remove-btn" data-day="${day}" data-index="${idx}">REMOVE</button>
        </div>
      `;
    }).join('');
  }

  function addLaborEntry(day, name, note) {
    const prefix = String(day) === 'ah' ? 'ah' : `day${day}`;
    const hidden = document.getElementById(`${prefix}Names`);
    if (!hidden) return;

    const n = normalizeWhitespace(name);
    const t = normalizeWhitespace(note);
    if (!n) return;

    const entries = parseLaborEntries(hidden.value);

    const exists = entries.some(e => e.name.toLowerCase() === n.toLowerCase() && e.note.toLowerCase() === t.toLowerCase());
    if (!exists) {
      entries.push({ name: n, note: t });
      hidden.value = serializeLaborEntries(entries);
    }

    renderLaborList(day);
  }

  function removeLaborEntry(day, index) {
    const prefix = String(day) === 'ah' ? 'ah' : `day${day}`;
    const hidden = document.getElementById(`${prefix}Names`);
    if (!hidden) return;

    const entries = parseLaborEntries(hidden.value);
    if (index < 0 || index >= entries.length) return;

    entries.splice(index, 1);
    hidden.value = serializeLaborEntries(entries);
    renderLaborList(day);
  }

  let __laborWired = false;

function wireLaborUI() {
  // Always re-render (safe), but only wire event listeners once
  [1, 2, 3, 4, 5, 'ah'].forEach(day => renderLaborList(day));

  if (__laborWired) return;
  __laborWired = true;

  document.querySelectorAll('.labor-add-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const day = btn.dataset.day; // "1"-"5" or "ah"
      const prefix = String(day) === 'ah' ? 'ah' : `day${day}`;
      const nameInput = document.getElementById(`${prefix}NameInput`);
      const noteInput = document.getElementById(`${prefix}NoteInput`);
      if (!nameInput) return;

      addLaborEntry(day, nameInput.value, noteInput?.value || '');
      nameInput.value = '';
      if (noteInput) noteInput.value = '';
      nameInput.focus();

      saveState();
      calculateReport();
    });
  });

  [1, 2, 3, 4, 5, 'ah'].forEach(day => {
    const prefix = String(day) === 'ah' ? 'ah' : `day${day}`;
    const nameInput = document.getElementById(`${prefix}NameInput`);
    const noteInput = document.getElementById(`${prefix}NoteInput`);

    [nameInput, noteInput].forEach(el => {
      if (!el) return;
      selectAllOnEdit(el);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const n = nameInput?.value || '';
          const t = noteInput?.value || '';
          addLaborEntry(day, n, t);
          if (nameInput) nameInput.value = '';
          if (noteInput) noteInput.value = '';
          if (nameInput) nameInput.focus();
          saveState();
          calculateReport();
        }
      });
    });
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.labor-remove-btn');
    if (!btn) return;
    const day = btn.dataset.day;
    const index = Number(btn.dataset.index);
    removeLaborEntry(day, index);
    saveState();
    calculateReport();
  });
}

  // =========================
  // Dynamic visibility (questions)
  // =========================
  function updateGniVisibility() {
    if (jobTypeSelect.value === 'company') {
      showEl(gniContainer);
    } else {
      hideEl(gniContainer);
      gniCheckbox.checked = false;
    }
  }

  function updateSwgcsVisibility() {
    const shouldShow = (jobTypeSelect.value === 'technician' || jobTypeSelect.value === 'sales');
    if (shouldShow) {
      showEl(swgcsContainer);
    } else {
      hideEl(swgcsContainer);
      swgcsHidden.value = 'no';
      setQaPressed(swgcsYesBtn, false);
      setQaPressed(swgcsNoBtn, true);
    }
  }

  function updatePaymentVisibility() {
    const received = paymentReceivedHidden.value === 'yes';

    if (received) showEl(paymentMethodRow);
    else hideEl(paymentMethodRow);

    if (!received) {
      // reset dependent fields
      paymentMethodHidden.value = '';
      [payMethodCashBtn, payMethodCheckBtn, payMethodCardBtn].forEach(b => setQaPressed(b, false));

      hideEl(cashAmountRow);
      cashAmountInput.value = formatMoney(0);
      clearHint(cashAmountInput);

      hideEl(checkNumberRow);
      checkNumberInput.value = '';

      hideEl(cardFeeRow);
      cardFeeAddedHidden.value = 'yes';
      setQaPressed(cardFeeYesBtn, true);
      setQaPressed(cardFeeNoBtn, false);
    }
  }

  function updatePaymentMethodFollowups() {
    const method = paymentMethodHidden.value;

    if (method === 'CASH') showEl(cashAmountRow);
    else {
      hideEl(cashAmountRow);
      cashAmountInput.value = formatMoney(0);
      clearHint(cashAmountInput);
    }

    if (method === 'CHECK') showEl(checkNumberRow);
    else {
      hideEl(checkNumberRow);
      checkNumberInput.value = '';
    }

    if (method === 'CARD') showEl(cardFeeRow);
    else {
      hideEl(cardFeeRow);
      cardFeeAddedHidden.value = 'yes';
      setQaPressed(cardFeeYesBtn, true);
      setQaPressed(cardFeeNoBtn, false);
    }
  }

  // =========================
  // Reading values (critical: money strings must be parsed)
  // =========================
  function readMoneyInput(inputEl) {
    if (!inputEl) return 0;
    return Math.max(0, parseMoneyToNumber(inputEl.value));
  }

  function readHoursInput(inputEl) {
    if (!inputEl) return 0;
    return Math.max(0, parseHoursToNumber(inputEl.value));
  }

  function money2(n) {
    return formatMoney(n);
  }

  function updateOEDisplays() {
    const ccFeeDisplay = document.getElementById('ccFeeDisplay');
    const oeTotalDisplay = document.getElementById('oeTotalDisplay');
    if (!ccFeeDisplay || !oeTotalDisplay) return;

    const baseOE = readMoneyInput(otherExpensesInput);
    const enteredPrice = readMoneyInput(totalPriceInput);
    const paymentReceived = (paymentReceivedHidden.value === 'yes');
    const paymentMethod = paymentMethodHidden.value;
    const cardFeeAdded = (cardFeeAddedHidden.value === 'yes');

    const fee3pct = enteredPrice * 0.03;
    let ccFeeValue = formatMoney(0);
    let totalOE = baseOE;

    if (paymentReceived && paymentMethod === 'CARD') {
      if (!cardFeeAdded) {
        ccFeeValue = formatMoney(fee3pct);
        totalOE = baseOE + fee3pct;
      } else {
        ccFeeValue = `Already Added in the Total Price (3% = ${formatMoney(fee3pct)})`;
        totalOE = baseOE;
      }
    }

    ccFeeDisplay.value = ccFeeValue;
    oeTotalDisplay.value = formatMoney(totalOE);
  }

  // =========================
  // Existing helper: retrieve labor input values
  // =========================
  const getLaborValues = () => {
    return {
      day1: readHoursInput(document.getElementById('day1')),
      day2: readHoursInput(document.getElementById('day2')),
      day3: readHoursInput(document.getElementById('day3')),
      day4: readHoursInput(document.getElementById('day4')),
      day5: readHoursInput(document.getElementById('day5')),
      additionalHours: readHoursInput(document.getElementById('ah')),
      overtimeHours: readHoursInput(document.getElementById('toh'))
    };
  };

  // =========================
  // Core calculation (LOGIC UNCHANGED)
  // =========================
  function computeUpdatedPriceAndCommission(effectiveEnteredPrice) {
    const jobType = jobTypeSelect.value;
    const isSwgcs = (swgcsHidden.value === 'yes');

    let updatedTotal = effectiveEnteredPrice;
    let commission = 0;

    if (jobType === 'company') {
      if (gniCheckbox.checked) {
        updatedTotal = effectiveEnteredPrice / 1.1;
        commission = effectiveEnteredPrice - updatedTotal;
      } else {
        updatedTotal = effectiveEnteredPrice;
        commission = 0;
      }
    } else if (jobType === 'office') {
      commission = 0.03 * effectiveEnteredPrice;
      updatedTotal = effectiveEnteredPrice - commission;
    } else if (jobType === 'technician') {
      const rate = isSwgcs ? 0.12 : 0.10;
      commission = rate * effectiveEnteredPrice;
      updatedTotal = effectiveEnteredPrice - commission;
    } else if (jobType === 'sales') {
      const rate = isSwgcs ? 0.15 : 0.10;
      commission = rate * effectiveEnteredPrice;
      updatedTotal = effectiveEnteredPrice - commission;
    } else if (jobType === 'newtech') {
      const rate = 0.10;
      commission = rate * effectiveEnteredPrice;
      updatedTotal = effectiveEnteredPrice - commission;
    }

    return { updatedTotal, commission };
  }

  function bppEmojiMessageOnly(pct) {
    const p = Number.isFinite(pct) ? pct : 0;

    // Pick whichever thresholds/messages you want for OPS:
    if (p < 30) return "🚨 POOR";
    if (p < 35) return "⚠️ AVERAGE";
    if (p < 50) return "✅ GOOD";
    return "🌟 EXCELLENT";
    }

  function calculateReport() {
    const enteredPrice = readMoneyInput(totalPriceInput);
    const materialExpenses = readMoneyInput(materialExpensesInput);
    const otherExpenses = readMoneyInput(otherExpensesInput);

    // PD: read from text like "1.5 hrs"
    const projectDuration = Math.max(1, snapHalfHour(readHoursInput(projectDurationInput)));

    const { day1, day2, day3, day4, day5, additionalHours, overtimeHours } = getLaborValues();
    const totalHours = snapHalfHour(day1 + day2 + day3 + day4 + day5 + additionalHours + (1.5 * overtimeHours));

    const totalHoursEl = document.getElementById('totalHours');
    if (totalHoursEl) totalHoursEl.value = formatHours(totalHours);

    if (projectDurationInput && document.activeElement !== projectDurationInput) {
      projectDurationInput.value = formatHours(projectDuration);
    }

    updateOEDisplays();

    // CARD fee adjustment (only if payment received + method CARD + fee NOT already added)
    let effectiveEnteredPrice = enteredPrice;

    // Hourly Technician Job: always reduce entered price by 5% for all calculations
    if (jobTypeSelect.value === 'hourlytech') {
      effectiveEnteredPrice = effectiveEnteredPrice * 0.95;
    }

    const paymentReceived = (paymentReceivedHidden.value === 'yes');
    const paymentMethod = paymentMethodHidden.value;
    const cardFeeAdded = (cardFeeAddedHidden.value === 'yes');

    if (paymentReceived && paymentMethod === 'CARD' && !cardFeeAdded) {
      // Apply 3% reduction AFTER any hourlytech reduction (precedence requirement)
      effectiveEnteredPrice = effectiveEnteredPrice * 0.97;
    }

    // Job type commission system (uses effectiveEnteredPrice)
    const { updatedTotal, commission } = computeUpdatedPriceAndCommission(effectiveEnteredPrice);

    const updatedTotalAfterTips = Math.max(0, updatedTotal);
    const totalCommission = commission;

    // Updated cost rules
    const laborCost = totalHours * 95;
    const overheads = projectDuration * 290;

    // Profit before kicker must subtract: materials, labor, overhead, other, commissions, tips
    // Material cost rule kept as existing: material * 1.2
    const profitBeforeKicker = updatedTotalAfterTips
      - (materialExpenses * 1.2)
      - laborCost
      - otherExpenses
      - overheads
      - commission;

    const initialBpp = updatedTotalAfterTips !== 0
      ? ((profitBeforeKicker / updatedTotalAfterTips) * 100)
      : 0;

    // JOB BUST (keep) — class-based (no inline styles)
    if (initialBpp < 10) {
      showEl(jobStatus);
      jobStatus.classList.add('is-bust');
      jobStatusTitle.textContent = 'Attention Required: Low Margin Job';
      jobStatusDetail.textContent = 'This job is below the minimum margin threshold. Please review pricing, costs, and notes before submitting.';
    } else {
      hideEl(jobStatus);
      jobStatus.classList.remove('is-bust');
      jobStatusTitle.textContent = '';
      jobStatusDetail.textContent = '';
    }

    // Kicker schedule (tiers) + cap so final BPP never below 35%
    let computedKicker = 0;
    if (initialBpp >= 35.01 && initialBpp <= 39.99) {
      computedKicker = 0.010 * updatedTotalAfterTips;
    } else if (initialBpp >= 40.01 && initialBpp <= 49.99) {
      computedKicker = 0.015 * updatedTotalAfterTips;
    } else if (initialBpp >= 50.01 && initialBpp <= 59.99) {
      computedKicker = 0.020 * updatedTotalAfterTips;
    } else if (initialBpp >= 60.01) {
      computedKicker = 0.025 * updatedTotalAfterTips;
    }

    // Only pay kicker if BPP > 35%
    let kicker = 0;
    if (initialBpp > 35) {
      const allowedKicker = Math.max(0, profitBeforeKicker - (0.35 * updatedTotalAfterTips));
      kicker = Math.min(computedKicker, allowedKicker);
    }

    const profitAfterKicker = profitBeforeKicker - kicker;
    const finalBpp = updatedTotalAfterTips !== 0
      ? ((profitAfterKicker / updatedTotalAfterTips) * 100)
      : 0;

    // Display BPP% (emoji + message only — no percent)
    bppField.value = bppEmojiMessageOnly(finalBpp);

    // SW/WH/RD percentages (same as existing, but use UPDATED total as base)
    const sw = updatedTotalAfterTips !== 0 ? ((materialExpenses * 1.2) / updatedTotalAfterTips) * 100 : 0;
    document.getElementById('sw').value = sw.toFixed(2);
    document.getElementById('wh').value = sw.toFixed(2);
    document.getElementById('rd').value = sw.toFixed(2);

    // On-screen output rules: only show Kicker
    kickerSpan.textContent = money2(kicker);

    // Store internal values for printing (now currency formatted like HOURLY)
    if (enteredTotalPriceHidden) enteredTotalPriceHidden.value = formatMoney(enteredPrice);
    if (updatedTotalPriceHidden) updatedTotalPriceHidden.value = formatMoney(updatedTotalAfterTips);
    if (commissionAmountHidden) commissionAmountHidden.value = formatMoney(commission);
    if (totalCommissionHidden) totalCommissionHidden.value = formatMoney(totalCommission);
    if (profitBeforeKickerHidden) profitBeforeKickerHidden.value = formatMoney(profitBeforeKicker);
    if (profitAfterKickerHidden) profitAfterKickerHidden.value = formatMoney(profitAfterKicker);

    syncCalculatorPrintSheet();
  }

  // =========================
  // Wire up dynamic question buttons (defaults)
  // =========================
  setYesNoButtons(swgcsYesBtn, swgcsNoBtn, swgcsHidden, 'no');
  setPaymentReceivedButtons('no');
  setYesNoButtons(cardFeeYesBtn, cardFeeNoBtn, cardFeeAddedHidden, 'yes');

  // S/W/G/CS
  swgcsYesBtn.addEventListener('click', () => { setYesNoButtons(swgcsYesBtn, swgcsNoBtn, swgcsHidden, 'yes'); saveState(); calculateReport(); });
  swgcsNoBtn.addEventListener('click', () => { setYesNoButtons(swgcsYesBtn, swgcsNoBtn, swgcsHidden, 'no'); saveState(); calculateReport(); });

  // Payment Received
  payRecYesBtn.addEventListener('click', () => {
    setPaymentReceivedButtons('yes');
    updatePaymentVisibility();
    updatePaymentMethodFollowups();
    saveState();
    calculateReport();
  });
  payRecNoBtn.addEventListener('click', () => {
    setPaymentReceivedButtons('no');
    updatePaymentVisibility();
    updatePaymentMethodFollowups();
    saveState();
    calculateReport();
  });
  payRecAccountBtn.addEventListener('click', () => {
    setPaymentReceivedButtons('account');
    updatePaymentVisibility();
    updatePaymentMethodFollowups();
    saveState();
    calculateReport();
  });

  // Payment method buttons
  [
    [payMethodCashBtn, 'CASH'],
    [payMethodCheckBtn, 'CHECK'],
    [payMethodCardBtn, 'CARD']
  ].forEach(([btn, val]) => {
    btn.dataset.value = val;
    btn.addEventListener('click', () => {
      setChoiceButtons([payMethodCashBtn, payMethodCheckBtn, payMethodCardBtn], paymentMethodHidden, val);
      updatePaymentMethodFollowups();
      saveState();
      calculateReport();
    });
  });

  // Card fee added?
  cardFeeYesBtn.addEventListener('click', () => { setYesNoButtons(cardFeeYesBtn, cardFeeNoBtn, cardFeeAddedHidden, 'yes'); saveState(); calculateReport(); });
  cardFeeNoBtn.addEventListener('click', () => { setYesNoButtons(cardFeeYesBtn, cardFeeNoBtn, cardFeeAddedHidden, 'no'); saveState(); calculateReport(); });

  // Inputs that impact report
  [gniCheckbox, jobTypeSelect].forEach(el => el.addEventListener('change', () => {
    updateGniVisibility();
    updateSwgcsVisibility();
    saveState();
    calculateReport();
  }));

  // Save state on general changes (debounced)
  let saveTimer = null;
  function saveStateDebounced() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveState, 150);
  }

  document.querySelectorAll('input, textarea, select').forEach(input => {
    if (input.tagName === 'INPUT' && input.type === 'hidden') return;
    input.addEventListener('input', () => { saveStateDebounced(); calculateReport(); });
    input.addEventListener('change', () => { saveStateDebounced(); calculateReport(); });
    if (!input.hasAttribute('readonly')) selectAllOnEdit(input);
  });

  // Initialize visibility on load
  updateGniVisibility();
  updateSwgcsVisibility();
  updatePaymentVisibility();
  updatePaymentMethodFollowups();
  wireLaborUI();

  // =========================
  // State restore (best-effort)
  // =========================
  function saveState() {
    try {
      const data = {};
      document.querySelectorAll('input, textarea, select').forEach(el => {
        if (!el.id) return;
        if (el.type === 'checkbox') data[el.id] = !!el.checked;
        else data[el.id] = el.value;
      });
      sessionStorage.setItem(STATE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function restoreState() {
    try {
      const raw = sessionStorage.getItem(STATE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);

      Object.keys(data || {}).forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (el.type === 'checkbox') el.checked = !!data[id];
        else el.value = data[id];
      });

      // Re-sync QA buttons from hidden values
      setYesNoButtons(swgcsYesBtn, swgcsNoBtn, swgcsHidden, swgcsHidden.value === 'yes' ? 'yes' : 'no');
      setPaymentReceivedButtons(
        paymentReceivedHidden.value === 'yes'
          ? 'yes'
          : (paymentReceivedHidden.value === 'account' ? 'account' : 'no')
      );
      setYesNoButtons(cardFeeYesBtn, cardFeeNoBtn, cardFeeAddedHidden, cardFeeAddedHidden.value === 'no' ? 'no' : 'yes');

      [payMethodCashBtn, payMethodCheckBtn, payMethodCardBtn].forEach(b => {
        b.dataset.value = b.dataset.value || b.textContent.trim();
      });
      const method = paymentMethodHidden.value || '';
      setChoiceButtons([payMethodCashBtn, payMethodCheckBtn, payMethodCardBtn], paymentMethodHidden, method);

      updateGniVisibility();
      updateSwgcsVisibility();
      updatePaymentVisibility();
      updatePaymentMethodFollowups();
      wireLaborUI();

    } catch (_) {}
  }

  restoreState();

  // Initial formatting pass (so blanks become HOURLY defaults)
  // Money
  [totalPriceInput, materialExpensesInput, otherExpensesInput, cashAmountInput].forEach(inp => {
    if (!inp) return;
    if (!String(inp.value || '').trim()) inp.value = formatMoney(0);
  });
  // Hours
  ['pd','day1','day2','day3','day4','day5','ah','toh'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!String(el.value || '').trim()) el.value = (id === 'pd') ? '1.00 hrs' : '0.00 hrs';
  });
  // Date
  if (dateInput && !String(dateInput.value || '').trim()) {
    dateInput.value = longDateFormatter.format(todayLocalDate());
  }

  // Initial calc
  calculateReport();

    // Buttons
    calculateBtn.addEventListener('click', () => {
      if (calculateBtn.disabled) return;
      setButtonBusy(calculateBtn, 'Generating...');
      saveState();
      calculateReport();
      setTimeout(() => clearButtonBusy(calculateBtn), 400);
    });

  // =========================
  // GOLD STANDARD PRINT (dedicated same-tab print page)
  // =========================

  function buildPrintSheetHTML() {
    const baseUrl = new URL('.', window.location.href).href;
    const logoUrl = new URL(`BP.png?v=${Date.now()}`, baseUrl).href;
    const getVal = (id) => document.getElementById(id)?.value ?? '';
    const getChecked = (id) => !!document.getElementById(id)?.checked;
    const ccFeeDisplayText = document.getElementById('ccFeeDisplay')?.value || formatMoney(0);
    const oeTotalDisplayText = document.getElementById('oeTotalDisplay')?.value || getVal('oe');

    function formatLaborForPrint(raw) {
      const entries = parseLaborEntries(raw);
      if (entries.length === 0) return '';
      return entries
        .map((e) => (e.note ? `${e.name} — ${e.note}` : `${e.name}`))
        .join('\n');
    }

    const jobTypeText = jobTypeSelect.options[jobTypeSelect.selectedIndex].text;
    const jobTypeVal = jobTypeSelect.value;

    const gniText =
      jobTypeVal === 'company' ? (getChecked('gni') ? 'Yes' : 'No') : 'N/A';

    const swgcsText =
      (jobTypeVal === 'technician' || jobTypeVal === 'sales')
        ? (swgcsHidden.value === 'yes' ? 'Yes' : 'No')
        : 'N/A';

    const paymentReceivedText =
      paymentReceivedHidden.value === 'yes'
        ? 'Yes'
        : (paymentReceivedHidden.value === 'account' ? 'Account' : 'No');
    const paymentMethodText = paymentReceivedHidden.value === 'yes' ? (paymentMethodHidden.value || '') : '';
    const cashAmountText = getVal('cashAmount');
    const checkNumberText = getVal('checkNumber');
    const cardFeeAddedText =
      (paymentMethodHidden.value === 'CARD')
        ? (cardFeeAddedHidden.value === 'yes' ? 'Yes' : 'No')
        : '';

    const enteredTotalPrice = enteredTotalPriceHidden?.value || getVal('tp');
    const kickerText = kickerSpan.textContent || '0.00';

    // Build compact A4-friendly sheet (matches the prior print content, just same-tab now)
    return `
      <div class="print-document">
        <div class="print-header">
          <img src="${logoUrl}" alt="BP logo" class="logo">
          <h2>OPERATIONS PROJECT REPORT</h2>
        </div>

        <div class="print-body">
          <div class="no-break details-section">
            <h3>DETAILS:</h3>
            <table class="input-data">
              <tr><th>Job Type</th><td>${escapeHtml(jobTypeText)}</td></tr>
              <tr><th>GNI</th><td>${escapeHtml(gniText)}</td></tr>
              <tr><th>S/W/G/CS</th><td>${escapeHtml(swgcsText)}</td></tr>

              <tr><th>Payment Received</th><td>${escapeHtml(paymentReceivedText)}</td></tr>
              <tr><th>Payment Method</th><td>${escapeHtml(paymentMethodText)}</td></tr>
              <tr><th>Cash Amount</th><td>${escapeHtml(cashAmountText)}</td></tr>
              <tr><th>Check Number</th><td>${escapeHtml(checkNumberText)}</td></tr>
              <tr><th>Card Fee Added</th><td>${escapeHtml(cardFeeAddedText)}</td></tr>

              <tr><th>Job Address</th><td>${escapeHtml(getVal('ja'))}</td></tr>
              <tr><th>Date</th><td>${escapeHtml(getVal('date'))}</td></tr>

              <tr><th>Entered Total Price</th><td>${escapeHtml(enteredTotalPrice)}</td></tr>
              <tr><th>Material Expense</th><td>${escapeHtml(getVal('material'))}</td></tr>
              <tr><th>Other Expense (Base)</th><td>${escapeHtml(getVal('oe'))}</td></tr>
              <tr><th>Credit Card Fee (3%)</th><td>${escapeHtml(ccFeeDisplayText)}</td></tr>
              <tr><th>Other Expense (Total)</th><td>${escapeHtml(oeTotalDisplayText)}</td></tr>
              <tr><th>Project Duration</th><td>${escapeHtml(getVal('pd'))}</td></tr>

              <tr><th>Notes</th><td>${escapeHtml(getVal('notes')).replaceAll('\n','<br/>')}</td></tr>
            </table>
          </div>

          <div class="no-break">
            <h3>LABOR DETAILS:</h3>

            <table class="input-data">
              <thead>
                <tr>
                  <th>Day 1 (Hrs)</th><th>Day 1 (Names)</th>
                  <th>Day 2 (Hrs)</th><th>Day 2 (Names)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${escapeHtml(getVal('day1'))}</td>
                  <td>${escapeHtml(formatLaborForPrint(getVal('day1Names'))).replaceAll('\n','<br/>')}</td>
                  <td>${escapeHtml(getVal('day2'))}</td>
                  <td>${escapeHtml(formatLaborForPrint(getVal('day2Names'))).replaceAll('\n','<br/>')}</td>
                </tr>
              </tbody>
            </table>

            <table class="input-data">
              <thead>
                <tr>
                  <th>Day 3 (Hrs)</th><th>Day 3 (Names)</th>
                  <th>Day 4 (Hrs)</th><th>Day 4 (Names)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${escapeHtml(getVal('day3'))}</td>
                  <td>${escapeHtml(formatLaborForPrint(getVal('day3Names'))).replaceAll('\n','<br/>')}</td>
                  <td>${escapeHtml(getVal('day4'))}</td>
                  <td>${escapeHtml(formatLaborForPrint(getVal('day4Names'))).replaceAll('\n','<br/>')}</td>
                </tr>
              </tbody>
            </table>

            <table class="input-data">
              <thead>
                <tr>
                  <th>Day 5 (Hrs)</th><th>Day 5 (Names)</th>
                  <th>Additional (Hrs)</th><th>Additional (Labor/Notes)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${escapeHtml(getVal('day5'))}</td>
                  <td>${escapeHtml(formatLaborForPrint(getVal('day5Names'))).replaceAll('\n','<br/>')}</td>
                  <td>${escapeHtml(getVal('ah'))}</td>
                  <td>${escapeHtml(formatLaborForPrint(getVal('ahNames'))).replaceAll('\n','<br/>')}</td>
                </tr>
              </tbody>
            </table>

            <table class="input-data">
              <thead>
                <tr><th>Overtime Hours</th><th>Total Hours</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>${escapeHtml(getVal('toh'))}</td>
                  <td>${escapeHtml(getVal('totalHours'))}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="no-break">
            <h3>FOR OFFICE USE ONLY:</h3>
            <table class="input-data">
              <tr><th>SW21/RP21</th><td>${escapeHtml(getVal('sw'))}</td><th>WH32</th><td>${escapeHtml(getVal('wh'))}</td></tr>
              <tr><th>RD15/UL15</th><td>${escapeHtml(getVal('rd'))}</td><th>BPP%</th><td>${escapeHtml(getVal('bpp'))}</td></tr>
            </table>
          </div>

          <div class="no-break">
            <h3>PAYOUTS:</h3>
            <table class="input-data">
              <tr><th>Kicker</th><td>${escapeHtml(kickerText)}</td></tr>
            </table>
          </div>

        </div>
      </div>
    `;
  }

  function syncCalculatorPrintSheet() {
    const sheet = document.getElementById('printSheet');
    if (!sheet) return;

    sheet.innerHTML = `<div id="printRoot">${buildPrintSheetHTML()}</div>`;
    sheet.classList.add('is-hidden');
    sheet.setAttribute('aria-hidden', 'true');
  }

  window.addEventListener('beforeprint', () => {
    calculateReport();
    syncCalculatorPrintSheet();

    const sheet = document.getElementById('printSheet');
    if (sheet) {
      sheet.classList.remove('is-hidden');
      sheet.setAttribute('aria-hidden', 'false');
    }

    document.body.classList.add('is-printing');
  });

  window.addEventListener('afterprint', () => {
    document.body.classList.remove('is-printing');

    const sheet = document.getElementById('printSheet');
    if (sheet) {
      sheet.classList.add('is-hidden');
      sheet.setAttribute('aria-hidden', 'true');
    }
  });

  if (printButton) {
    printButton.type = 'button';
    printButton.addEventListener('click', (event) => {
    event.preventDefault();
      if (printButton.disabled) return;

      setButtonBusy(printButton, 'Confirming...');

      const userConfirmed = confirm('I HEREBY CONFIRM THAT ALL THE DETAILS ENTERED ARE CORRECT AND I TAKE FULL RESPONSIBILITY OF THIS DOCUMENT.');
      if (!userConfirmed) {
        clearButtonBusy(printButton);
        return;
      }

      setButtonBusy(printButton, 'Preparing Print Page...');
      saveState();
      calculateReport();
      syncCalculatorPrintSheet();

      sessionStorage.setItem(OPS_PRINT_PAYLOAD_KEY, buildPrintSheetHTML());
      sessionStorage.setItem(OPS_PRINT_RETURN_KEY, OPS_CALCULATOR_URL);

      setTimeout(() => {
        window.location.href = OPS_PRINT_PAGE_URL;
      }, 120);

      setTimeout(() => clearButtonBusy(printButton), PRINT_BUTTON_LOCK_MS);
    });
  }
});
