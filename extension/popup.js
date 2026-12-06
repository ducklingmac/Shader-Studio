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

  const state = { enabled: true, activeId: null, effects: [], ambient: { ...SS.DEFAULT_AMBIENT } };
  const current = () => state.effects.find((e) => e.id === state.activeId);
  const persistEffects = () => chrome.storage.local.set({ activeId: state.activeId, effects: state.effects });

  function setStatus(msg, kind) {
    const el = $('status');
    el.textContent = msg || '';
    el.className = kind || '';
  }

  function validate(code) {
    if (!testGl) return 'WebGL is not available in this popup.';
    const res = SS.compile(testGl, code);
    if (res.error) return res.error;
    testGl.deleteProgram(res.program);
    return null;
  }

  // ---------- load ----------
  async function load() {
    const s = await chrome.storage.local.get(['enabled', 'activeId', 'effects', 'ambient']);
    state.enabled = s.enabled !== false;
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
  function render() {
    const sel = $('effectSelect');
    sel.textContent = '';
    for (const fx of state.effects) {
      const o = document.createElement('option');
      o.value = fx.id;
      o.textContent = fx.name;
      if (fx.id === state.activeId) o.selected = true;
      sel.appendChild(o);
    }
    const fx = current();
    $('name').value = fx.name;
    $('code').value = fx.code;
    $('enabled').checked = state.enabled;
    $('btnReset').disabled = !fx.builtin;
    $('btnDelete').disabled = !!fx.builtin;
    setStatus('');
  }

  function renderAmbient() {
    const a = state.ambient;
    $('ambEnabled').checked = a.enabled;
    $('ambIntensity').value = a.intensity;
    $('ambSize').value = a.size;
    $('ambSat').value = a.saturation;
    $('ambControls').classList.toggle('off', !a.enabled);
  }

  const saveAmbient = () => chrome.storage.local.set({ ambient: state.ambient });

  let timer = null;

  // ---------- events ----------
  $('ambEnabled').addEventListener('change', (e) => {
    state.ambient.enabled = e.target.checked;
    $('ambControls').classList.toggle('off', !state.ambient.enabled);
    saveAmbient();
  });
  [['ambIntensity', 'intensity'], ['ambSize', 'size'], ['ambSat', 'saturation']].forEach(([id, key]) => {
    $(id).addEventListener('input', (e) => {
      state.ambient[key] = parseFloat(e.target.value);
      saveAmbient();
    });
  });

  $('enabled').addEventListener('change', (e) => {
    state.enabled = e.target.checked;
    chrome.storage.local.set({ enabled: state.enabled });
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) {
      state.enabled = changes.enabled.newValue !== false;
      $('enabled').checked = state.enabled;
    }
  });

  $('effectSelect').addEventListener('change', (e) => {
    clearTimeout(timer);
    state.activeId = e.target.value;
    persistEffects();
    render();
  });

  $('name').addEventListener('input', (e) => {
    const fx = current();
    fx.name = e.target.value.trim() || 'Untitled';
    const opt = $('effectSelect').selectedOptions[0];
    if (opt) opt.textContent = fx.name;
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

  $('btnNew').addEventListener('click', () => {
    clearTimeout(timer);
    const n = state.effects.filter((e) => !e.builtin).length + 1;
    const fx = { id: 'custom-' + Date.now(), name: 'My effect ' + n, builtin: false, code: TEMPLATE };
    state.effects.push(fx);
    state.activeId = fx.id;
    persistEffects();
    render();
  });

  $('btnDup').addEventListener('click', () => {
    clearTimeout(timer);
    const src = current();
    const fx = { id: 'custom-' + Date.now(), name: src.name + ' copy', builtin: false, code: $('code').value };
    state.effects.push(fx);
    state.activeId = fx.id;
    persistEffects();
    render();
  });

  $('btnReset').addEventListener('click', () => {
    const fx = current();
    const def = SS.DEFAULT_EFFECTS.find((d) => d.id === fx.id);
    if (!def || !confirm('Reset "' + fx.name + '" to its original code?')) return;
    clearTimeout(timer);
    fx.code = def.code;
    fx.name = def.name;
    persistEffects();
    render();
    setStatus('✓ Reset to original', 'ok');
  });

  $('btnDelete').addEventListener('click', () => {
    const fx = current();
    if (fx.builtin || !confirm('Delete "' + fx.name + '"?')) return;
    clearTimeout(timer);
    state.effects = state.effects.filter((e) => e.id !== fx.id);
    state.activeId = state.effects[0].id;
    persistEffects();
    render();
  });

  await load();
  render();
  renderAmbient();
})();
