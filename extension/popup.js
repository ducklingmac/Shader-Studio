(async () => {
  const $ = (id) => document.getElementById(id);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const testGl = document.createElement('canvas').getContext('webgl');

  const TEMPLATE = `// My new effect: describe it here.
// Available: pick(uv), uTime, uResolution, uBass, uMid, uTreble, uBeat, uSpin, PI
vec3 customEffect(vec2 uv) {
    return pick(uv);
}
`;
  const PERF_HINTS = {
    light: 'Half resolution, 30 fps. Easiest on battery and GPU.',
    balanced: 'Good looks with moderate load (recommended).',
    high: 'Full resolution, 60 fps. Uses the most GPU.'
  };

  const state = {
    mode: 'both',
    perf: 'balanced',
    activeId: null,
    effects: [],
    ambient: { ...SS.DEFAULT_AMBIENT }
  };
  const current = () => state.effects.find((e) => e.id === state.activeId);
  const persistEffects = () => chrome.storage.local.set({ activeId: state.activeId, effects: state.effects });

  function setStatus(msg, kind) {
    const el = $('status');
    el.textContent = msg || '';
    el.className = kind || '';
  }

  // Two-step confirmation on the button itself: the first click arms it, a second
  // click within a few seconds does the action. Browser dialogs (confirm) are not
  // used because they are unreliable inside extension popups.
  const armed = new Map(); // button -> { label, timer }
  function disarm(btn) {
    const a = armed.get(btn);
    if (!a) return;
    clearTimeout(a.timer);
    btn.textContent = a.label;
    btn.classList.remove('armed');
    armed.delete(btn);
  }
  function disarmAll() {
    [...armed.keys()].forEach(disarm);
  }
  function confirmClick(btn, armedLabel, hint, action) {
    if (armed.has(btn)) {
      disarm(btn);
      setStatus('');
      action();
      return;
    }
    disarmAll();
    armed.set(btn, {
      label: btn.textContent,
      timer: setTimeout(() => { disarm(btn); setStatus(''); }, 3500)
    });
    btn.textContent = armedLabel;
    btn.classList.add('armed');
    setStatus(hint, 'warn');
  }

  function validate(code) {
    if (!testGl) return 'WebGL is not available in this popup.';
    const res = SS.compile(testGl, code);
    if (res.error) return res.error;
    testGl.deleteProgram(res.program);
    return null;
  }

  const hueOf = (id) => {
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
    return h;
  };

  // ---------- load ----------
  async function load() {
    const s = await chrome.storage.local.get(['mode', 'perf', 'activeId', 'effects', 'ambient', 'enabled']);
    state.mode = SS.resolveMode(s);
    if (SS.PERF[s.perf]) state.perf = s.perf;
    state.ambient = { ...SS.DEFAULT_AMBIENT, ...(s.ambient || {}) };
    state.effects = Array.isArray(s.effects) && s.effects.length ? s.effects : clone(SS.DEFAULT_EFFECTS);
    // built-in effects can't be deleted, so make sure they all exist
    for (const d of SS.DEFAULT_EFFECTS) {
      if (!state.effects.some((e) => e.id === d.id)) state.effects.push(clone(d));
    }
    state.activeId = state.effects.some((e) => e.id === s.activeId) ? s.activeId : state.effects[0].id;
    if (!Array.isArray(s.effects) || !s.effects.length) persistEffects();
  }

  // ---------- render ----------
  function renderModes() {
    document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === state.mode));
    $('effectCard').classList.toggle('dim', state.mode === 'off' || state.mode === 'ambient');
    $('ambientCard').classList.toggle('dim', state.mode === 'off' || state.mode === 'effect');
    $('perfCard').classList.toggle('dim', state.mode === 'off');
  }

  function renderChips() {
    const box = $('chips');
    box.textContent = '';
    for (const fx of state.effects) {
      const b = document.createElement('button');
      b.className = 'chip' + (fx.id === state.activeId ? ' on' : '');
      b.dataset.id = fx.id;
      const dot = document.createElement('i');
      dot.style.background = 'hsl(' + hueOf(fx.id) + ' 85% 60%)';
      const label = document.createElement('span');
      label.textContent = fx.name;
      b.append(dot, label);
      box.appendChild(b);
    }
    const add = document.createElement('button');
    add.className = 'chip add';
    add.id = 'btnNew';
    add.textContent = '+ New';
    box.appendChild(add);
  }

  function renderEditor() {
    disarmAll();
    const fx = current();
    $('name').value = fx.name;
    $('code').value = fx.code;
    $('btnReset').disabled = !fx.builtin;
    $('btnDelete').disabled = !!fx.builtin;
    setStatus('');
  }

  function renderAmbient() {
    $('ambIntensity').value = state.ambient.intensity;
    $('ambSize').value = state.ambient.size;
    $('ambSat').value = state.ambient.saturation;
  }

  function renderPerf() {
    document.querySelectorAll('#perf button').forEach((b) => b.classList.toggle('on', b.dataset.perf === state.perf));
    $('perfHint').textContent = PERF_HINTS[state.perf];
  }

  function renderAll() {
    renderModes();
    renderChips();
    renderEditor();
    renderAmbient();
    renderPerf();
  }

  let timer = null;
  const setMode = (m) => {
    state.mode = m;
    chrome.storage.local.set({ mode: m });
    renderModes();
  };

  // ---------- events ----------
  $('modes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (b) setMode(b.dataset.mode);
  });

  $('perf').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-perf]');
    if (!b) return;
    state.perf = b.dataset.perf;
    chrome.storage.local.set({ perf: state.perf });
    renderPerf();
  });

  [['ambIntensity', 'intensity'], ['ambSize', 'size'], ['ambSat', 'saturation']].forEach(([id, key]) => {
    $(id).addEventListener('input', (e) => {
      state.ambient[key] = parseFloat(e.target.value);
      chrome.storage.local.set({ ambient: state.ambient });
    });
  });

  // keep the mode highlight in sync when Alt+E changes it on the page
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.mode && SS.MODES.includes(changes.mode.newValue)) {
      state.mode = changes.mode.newValue;
      renderModes();
    }
  });

  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    clearTimeout(timer);
    if (b.id === 'btnNew') {
      const n = state.effects.filter((x) => !x.builtin).length + 1;
      const fx = { id: 'custom-' + Date.now(), name: 'My effect ' + n, builtin: false, code: TEMPLATE };
      state.effects.push(fx);
      state.activeId = fx.id;
      $('editor').hidden = false;
      $('btnEdit').textContent = 'Hide code ▴';
    } else {
      state.activeId = b.dataset.id;
    }
    persistEffects();
    // picking an effect turns the effect on if it was off
    if (state.mode === 'off') setMode('effect');
    else if (state.mode === 'ambient') setMode('both');
    renderChips();
    renderEditor();
  });

  $('btnEdit').addEventListener('click', () => {
    const ed = $('editor');
    ed.hidden = !ed.hidden;
    $('btnEdit').textContent = ed.hidden ? 'Edit code ▾' : 'Hide code ▴';
  });

  $('name').addEventListener('input', (e) => {
    const fx = current();
    fx.name = e.target.value.trim() || 'Untitled';
    const label = document.querySelector('.chip.on span');
    if (label) label.textContent = fx.name;
    persistEffects();
  });

  $('code').addEventListener('input', () => {
    clearTimeout(timer);
    setStatus('Checking…');
    timer = setTimeout(() => {
      const fx = current();
      const code = $('code').value;
      const err = validate(code);
      if (err) {
        setStatus(err, 'err');
        return;
      }
      fx.code = code;
      persistEffects();
      setStatus('✓ Applied live', 'ok');
    }, 400);
  });

  // Tab key inserts spaces instead of leaving the editor
  $('code').addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const ta = e.target;
    const s = ta.selectionStart;
    ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(ta.selectionEnd);
    ta.selectionStart = ta.selectionEnd = s + 4;
    ta.dispatchEvent(new Event('input'));
  });

  $('btnDup').addEventListener('click', () => {
    clearTimeout(timer);
    const src = current();
    const fx = { id: 'custom-' + Date.now(), name: src.name + ' copy', builtin: false, code: $('code').value };
    state.effects.push(fx);
    state.activeId = fx.id;
    persistEffects();
    renderChips();
    renderEditor();
  });

  $('btnReset').addEventListener('click', () => {
    const fx = current();
    const def = SS.DEFAULT_EFFECTS.find((d) => d.id === fx.id);
    if (!def) return;
    confirmClick($('btnReset'), 'Confirm reset',
      'Click again within 3 seconds to restore "' + def.name + '" to its original code.', () => {
        clearTimeout(timer);
        fx.code = def.code;
        fx.name = def.name;
        persistEffects();
        renderChips();
        renderEditor();
        setStatus('✓ Reset to original', 'ok');
      });
  });

  $('btnDelete').addEventListener('click', () => {
    const fx = current();
    if (fx.builtin) return;
    confirmClick($('btnDelete'), 'Confirm delete',
      'Click again within 3 seconds to delete "' + fx.name + '".', () => {
        clearTimeout(timer);
        state.effects = state.effects.filter((e) => e.id !== fx.id);
        state.activeId = state.effects[0].id;
        persistEffects();
        renderChips();
        renderEditor();
        setStatus('✓ Deleted', 'ok');
      });
  });

  await load();
  renderAll();
})();
