(function () {
  'use strict';

  // ---------- DOM ----------
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const stagePanel = document.getElementById('stagePanel');
  const fileMeta = document.getElementById('fileMeta');
  const newImageBtn = document.getElementById('newImageBtn');
  const removeBgBtn = document.getElementById('removeBgBtn');
  const removeBgApiKeyInput = document.getElementById('removeBgApiKey');
  const removeBgKeyWrap = document.getElementById('removeBgKeyWrap');
  const removeBgHelpLink = document.getElementById('removeBgHelpLink');
  const removeBgHelp = document.getElementById('removeBgHelp');
  const bgProgress = document.getElementById('bgProgress');
  const autoDetectBtn = document.getElementById('autoDetectBtn');
  const autoDetectStatus = document.getElementById('autoDetectStatus');
  const autoPadding = document.getElementById('autoPadding');
  const autoAddBoxBtn = document.getElementById('autoAddBoxBtn');
  const btnV = document.getElementById('btnV');
  const btnH = document.getElementById('btnH');
  const customVInput = document.getElementById('customVInput');
  const customVUnit = document.getElementById('customVUnit');
  const addVBtn = document.getElementById('addVBtn');
  const customHInput = document.getElementById('customHInput');
  const customHUnit = document.getElementById('customHUnit');
  const addHBtn = document.getElementById('addHBtn');
  const gridCols = document.getElementById('gridCols');
  const gridRows = document.getElementById('gridRows');
  const genGridBtn = document.getElementById('genGridBtn');
  const vCountEl = document.getElementById('vCount');
  const hCountEl = document.getElementById('hCount');
  const pieceCountEl = document.getElementById('pieceCount');
  const clearLinesBtn = document.getElementById('clearLines');
  const splitBtn = document.getElementById('splitBtn');
  const fixedSizeToggle = document.getElementById('fixedSizeToggle');
  const fixedSizeRow = document.getElementById('fixedSizeRow');
  const fixedW = document.getElementById('fixedW');
  const fixedH = document.getElementById('fixedH');
  const fixedFit = document.getElementById('fixedFit');
  const multiSizeToggle = document.getElementById('multiSizeToggle');
  const multiSizeConfig = document.getElementById('multiSizeConfig');
  const multiCount = document.getElementById('multiCount');
  const multiCountSetBtn = document.getElementById('multiCountSetBtn');
  const multiAddBtn = document.getElementById('multiAddBtn');
  const multiCustomInput = document.getElementById('multiCustomInput');
  const multiSizeList = document.getElementById('multiSizeList');
  const multiFit = document.getElementById('multiFit');
  const resultsPanel = document.getElementById('resultsPanel');
  const pieceCountLabel = document.getElementById('pieceCountLabel');
  const gridOut = document.getElementById('gridOut');
  const downloadZipBtn = document.getElementById('downloadZipBtn');
  const zoomControls = document.getElementById('zoomControls');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomPct = document.getElementById('zoomPct');
  const PRESET_SIZES = [18, 28, 36, 56, 72, 112, 320, 500];
  const controlEls = [autoDetectBtn, btnV, btnH, customVInput, customVUnit, addVBtn, customHInput, customHUnit, addHBtn, gridCols, gridRows, genGridBtn, clearLinesBtn, splitBtn, fixedSizeToggle, multiSizeToggle];

  // ---------- State ----------
  let autoBoxes = []; // native-image pixel rectangles
  let autoMode = false;
  let addingAutoBox = false;
  let detectionBusy = false;
  let imageVersion = 0;
  let sourceCanvas = null; // full-resolution canvas holding the loaded image
  let imgW = 0,
    imgH = 0;
  let vLines = []; // fractions 0..1
  let hLines = []; // fractions 0..1
  let mode = null; // 'v' | 'h' | null
  let holder = null,
    mainCanvas = null,
    overlay = null;
  let pieces = [];
  const images = [];
  let activeIndex = -1,
    batchBusy = false,
    bgBusy = false;
  const batchStrip = document.getElementById('batchStrip');
  const batchList = document.getElementById('batchList');
  const batchSummary = document.getElementById('batchSummary');
  const clearBatchBtn = document.getElementById('clearBatchBtn');
  let zoomLevel = 1; // 1 = fitted to stage
  let baseW = 0,
    baseH = 0; // display size (px) at zoomLevel 1

  // ---------- Batch upload and per-image editing ----------
  function invalidateResults() {
    pieces = [];
    resultsPanel.style.display = 'none';
    gridOut.innerHTML = '';
    downloadZipBtn.disabled = true;
  }
  function saveActive() {
    if (activeIndex < 0 || !images[activeIndex]) return;
    Object.assign(images[activeIndex], {
      canvas: sourceCanvas,
      vLines,
      hLines,
      autoBoxes,
      autoMode
    });
  }
  function countFor(item) {
    if (item.autoMode) return item.autoBoxes.length;
    const xs = uniqueSorted([0, ...item.vLines, 1]).map(f => Math.round(f * item.canvas.width));
    const ys = uniqueSorted([0, ...item.hLines, 1]).map(f => Math.round(f * item.canvas.height));
    return (new Set(xs).size - 1) * (new Set(ys).size - 1);
  }
  function offsetFor(index) {
    return images.slice(0, index).reduce((n, item) => n + countFor(item), 0);
  }
  function refreshQueue() {
    batchStrip.hidden = !images.length;
    const pending = images.filter(item => item.status === 'new').length;
    batchSummary.textContent = images.length + (images.length === 1 ? ' image' : ' images') + ' · ' + images.reduce((n, item) => n + countFor(item), 0) + (pending ? ' estimated pieces · ' + pending + ' not detected' : ' total pieces');
    batchList.innerHTML = '';
    images.forEach((item, i) => {
      const el = document.createElement('div');
      el.className = 'batch-item' + (i === activeIndex ? ' active' : '');
      const select = document.createElement('button');
      select.className = 'batch-select';
      select.title = 'Edit ' + item.name;
      select.disabled = batchBusy || bgBusy;
      const thumb = document.createElement('img');
      thumb.src = item.thumb;
      thumb.alt = '';
      const info = document.createElement('div');
      const name = document.createElement('span');
      name.className = 'batch-name';
      name.textContent = i + 1 + '. ' + item.name;
      const detail = document.createElement('span');
      detail.className = 'batch-detail';
      detail.textContent = item.status === 'failed' ? 'Needs review' : item.status === 'new' ? 'Not detected' : countFor(item) + ' pieces';
      info.append(name, detail);
      select.append(thumb, info);
      select.addEventListener('click', () => activateImage(i));
      const remove = document.createElement('button');
      remove.className = 'danger-ghost batch-remove';
      remove.textContent = '×';
      remove.title = 'Remove ' + item.name;
      remove.disabled = batchBusy || bgBusy;
      remove.addEventListener('click', () => removeImage(i));
      el.append(select, remove);
      batchList.appendChild(el);
    });
    clearBatchBtn.disabled = batchBusy || bgBusy;
    document.getElementById('demo').hidden = images.length > 0 || batchBusy || bgBusy;
    newImageBtn.disabled = batchBusy || bgBusy;
  }
  function setBatchBusy(on) {
    batchBusy = on;
    batchList.classList.toggle('batch-busy', on);
    stagePanel.classList.toggle('batch-busy', on);
    enableControls(!on && !!sourceCanvas);
    autoAddBoxBtn.disabled = on || !autoMode;
    removeBgBtn.disabled = on || !sourceCanvas;
    refreshQueue();
  }
  function activateImage(index, save = true) {
    if (!images[index]) return;
    if (save) saveActive();
    activeIndex = index;
    const item = images[index];
    sourceCanvas = item.canvas;
    imgW = sourceCanvas.width;
    imgH = sourceCanvas.height;
    vLines = item.vLines;
    hLines = item.hLines;
    autoBoxes = item.autoBoxes;
    autoMode = item.autoMode;
    imageVersion++;
    addingAutoBox = false;
    mode = null;
    zoomLevel = 1;
    buildStage();
    setMode(null);
    renderLines();
    enableControls(!batchBusy);
    autoAddBoxBtn.disabled = batchBusy || !autoMode;
    autoAddBoxBtn.classList.remove('is-active');
    autoAddBoxBtn.textContent = '+ Add box';
    autoDetectStatus.className = 'auto-note' + (item.status === 'failed' ? ' error' : autoMode ? ' success' : '');
    autoDetectStatus.textContent = item.status === 'failed' ? 'Could not detect separated artwork. Add manual cuts or confirm this image as one piece.' : autoMode ? autoBoxes.length + ' elements detected. Adjust this image if needed.' : 'Use automatic detection or manual cuts.';
    fileMeta.textContent = index + 1 + ' / ' + images.length + ' · ' + imgW + '×' + imgH + 'px — ' + item.name;
    newImageBtn.style.display = removeBgBtn.style.display = removeBgKeyWrap.style.display = removeBgHelpLink.style.display = 'inline-block';
    removeBgHelp.style.display = 'block';
    updateStats(false);
  }
  function resetBatch() {
    removeBgApiKeyInput.value = '';
    images.length = 0;
    activeIndex = -1;
    sourceCanvas = null;
    imgW = imgH = 0;
    vLines = [];
    hLines = [];
    autoBoxes = [];
    autoMode = false;
    mode = null;
    holder = mainCanvas = overlay = null;
    stagePanel.classList.remove('is-zoomed');
    stagePanel.replaceChildren(dropzone);
    zoomControls.classList.remove('visible');
    fileMeta.textContent = '';
    newImageBtn.style.display = removeBgBtn.style.display = removeBgKeyWrap.style.display = removeBgHelpLink.style.display = removeBgHelp.style.display = 'none';
    btnV.classList.remove('is-active');
    btnH.classList.remove('is-active');
    autoDetectStatus.className = 'auto-note';
    autoDetectStatus.textContent = 'Find separated badges, emotes or other artwork automatically.';
    enableControls(false);
    autoAddBoxBtn.disabled = true;
    vCountEl.textContent = hCountEl.textContent = pieceCountEl.textContent = '0';
    invalidateResults();
    refreshQueue();
  }
  function removeImage(i) {
    if (batchBusy || bgBusy) return;
    saveActive();
    images.splice(i, 1);
    invalidateResults();
    if (!images.length) {
      resetBatch();
      return;
    }
    const next = i === activeIndex ? Math.min(i, images.length - 1) : activeIndex - (i < activeIndex ? 1 : 0);
    activateImage(next, false);
  }
  clearBatchBtn.addEventListener('click', () => {
    if (!batchBusy && !bgBusy) resetBatch();
  });
  newImageBtn.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  dropzone.addEventListener('click', () => fileInput.click());
  stagePanel.addEventListener('dragover', e => {
    e.preventDefault();
    dropzone.classList.add('drag-over');
  });
  stagePanel.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
  stagePanel.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    loadFiles(e.dataTransfer.files);
  });
  fileInput.addEventListener('change', e => {
    const files = Array.from(e.target.files);
    fileInput.value = '';
    loadFiles(files);
  });
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file),
        image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Unsupported image'));
      };
      image.src = url;
    });
  }
  async function loadFiles(files) {
    if (batchBusy || bgBusy) return;
    const selected = Array.from(files).filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name));
    if (!selected.length) return;
    saveActive();
    setBatchBusy(true);
    const failed = [];
    for (const file of selected) {
      try {
        const image = await loadImage(file),
          canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext('2d').drawImage(image, 0, 0);
        const thumb = document.createElement('canvas'),
          scale = Math.min(1, 80 / Math.max(canvas.width, canvas.height));
        thumb.width = Math.max(1, Math.round(canvas.width * scale));
        thumb.height = Math.max(1, Math.round(canvas.height * scale));
        thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
        images.push({
          name: file.name,
          canvas,
          thumb: thumb.toDataURL('image/png'),
          vLines: [],
          hLines: [],
          autoBoxes: [],
          autoMode: false,
          status: 'new'
        });
      } catch (e) {
        failed.push(file.name);
      }
    }
    if (images.length) {
      invalidateResults();
      activateImage(activeIndex < 0 ? 0 : activeIndex, false);
    }
    setBatchBusy(false);
    if (failed.length) alert('Could not load: ' + failed.join(', '));
  }
  // A transparent test motif, drawn locally so the demo works from file URLs.
  function flower(ctx, x, y, scale, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#285d48';
    ctx.fillRect(-4, 0, 8, 75);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = side === 1 ? '#479571' : '#285d48';
      ctx.fill(new Path2D('M0,71 Q-4,29 47,25 Q44,68 0,71Z'));
      ctx.restore();
    }
    ctx.fillStyle = color;
    ctx.translate(0, -25);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.ellipse(0, 27, 19, 25, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = '#f6c052';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  document.getElementById('demo').onclick = async () => {
    if (batchBusy || bgBusy) return;
    const files = [];
    for (let i = 0; i < 2; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 480;
      const colors = ['#db5772', '#ed8541', '#5f78dc', '#ac6cb9', '#db4545', '#3da6a1'];
      colors.forEach((_, j) => flower(canvas.getContext('2d'), 120 + j % 3 * 240, 120 + Math.floor(j / 3) * 240, 1.2, colors[(j + i * 3) % 6]));
      const png = await new Promise(resolve => canvas.toBlob(resolve));
      files.push(new File([png], 'Flowers-' + (i + 1) + '.png', {
        type: 'image/png'
      }));
    }
    await loadFiles(files);
    await detectBatch(true);
  };
  function buildStage() {
    stagePanel.innerHTML = '';
    holder = document.createElement('div');
    holder.id = 'canvasHolder';
    mainCanvas = document.createElement('canvas');
    mainCanvas.id = 'mainCanvas';
    mainCanvas.width = imgW;
    mainCanvas.height = imgH;
    mainCanvas.getContext('2d').drawImage(sourceCanvas, 0, 0);
    overlay = document.createElement('div');
    overlay.className = 'overlay';
    holder.appendChild(mainCanvas);
    holder.appendChild(overlay);
    stagePanel.appendChild(holder);
    holder.addEventListener('click', onStageClick);
    holder.addEventListener('mousemove', onStageHover);
    holder.addEventListener('mouseleave', clearGhostLine);
    holder.addEventListener('pointerdown', onDrawAutoBox);

    zoomControls.classList.add('visible');
    fitStage();
  }
  function fitStage() {
    if (!mainCanvas) return;
    const pad = parseFloat(getComputedStyle(stagePanel).paddingLeft) || 0;
    const fit = Math.min(1, (stagePanel.clientWidth-2*pad)/imgW, window.innerHeight*0.7/imgH);
    baseW = Math.max(1, Math.floor(imgW*fit));
    baseH = Math.max(1, Math.floor(imgH*fit));
    applyZoom(zoomLevel);
  }
  window.addEventListener('resize',fitStage);

  // ---------- Zoom ----------
  function applyZoom(z, focusClientX, focusClientY) {
    if (!mainCanvas) return;
    const rectBefore = holder.getBoundingClientRect();
    zoomLevel = Math.max(1, Math.min(8, z));
    const w = Math.round(baseW * zoomLevel);
    const h = Math.round(baseH * zoomLevel);
    mainCanvas.style.maxWidth = 'none';
    mainCanvas.style.maxHeight = 'none';
    mainCanvas.style.width = w + 'px';
    mainCanvas.style.height = h + 'px';
    stagePanel.classList.toggle('is-zoomed', zoomLevel > 1);
    zoomPct.textContent = Math.round(zoomLevel * 100) + '%';
    zoomOutBtn.disabled = zoomLevel <= 1;

    // keep the point under the cursor (or the stage center) stable while zooming
    if (typeof focusClientX === 'number') {
      const stageRect = stagePanel.getBoundingClientRect();
      const relX = (focusClientX - rectBefore.left) / rectBefore.width;
      const relY = (focusClientY - rectBefore.top) / rectBefore.height;
      requestAnimationFrame(() => {
        const rectAfter = holder.getBoundingClientRect();
        stagePanel.scrollLeft += rectAfter.left + relX * rectAfter.width - focusClientX;
        stagePanel.scrollTop += rectAfter.top + relY * rectAfter.height - focusClientY;
      });
    }
  }
  stagePanel.addEventListener('wheel', e => {
    if (!e.ctrlKey || !sourceCanvas) return;
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0035);
    applyZoom(zoomLevel * factor, e.clientX, e.clientY);
  }, {
    passive: false
  });
  zoomInBtn.addEventListener('click', () => applyZoom(zoomLevel * 1.25));
  zoomOutBtn.addEventListener('click', () => applyZoom(zoomLevel / 1.25));
  zoomPct.addEventListener('click', () => applyZoom(1));
  function enableControls(on) {
    controlEls.forEach(el => el.disabled = !on);
    fixedW.disabled = !on || !fixedSizeToggle.checked;
    fixedH.disabled = !on || !fixedSizeToggle.checked;
    fixedFit.disabled = !on || !fixedSizeToggle.checked;
    multiCount.disabled = !on || !multiSizeToggle.checked;
    multiCountSetBtn.disabled = !on || !multiSizeToggle.checked;
    multiFit.disabled = !on || !multiSizeToggle.checked;
    multiAddBtn.disabled = !on || !multiSizeToggle.checked || multiSizeList.querySelectorAll('[data-size-row]').length >= 12;
    multiCustomInput.disabled = !on || !multiSizeToggle.checked || multiSizeList.querySelectorAll('[data-size-row]').length >= 12;
    multiSizeList.querySelectorAll('select,button').forEach(el => {
      el.disabled = !on || !multiSizeToggle.checked;
    });
  }

  // ---------- Background removal (remove.bg API) ----------
  removeBgBtn.addEventListener('click', async () => {
    if (!sourceCanvas || batchBusy || bgBusy) return;
    const apiKey = removeBgApiKeyInput.value.trim();
    if (!apiKey) {
      alert('Enter your remove.bg API key first.');
      removeBgApiKeyInput.focus();
      return;
    }
    if (!confirm('Send this image to remove.bg for background removal? This can use credits on your account.')) return;
    bgBusy = true;
    removeBgBtn.disabled = true;
    newImageBtn.disabled = true;
    stagePanel.inert = true;
    enableControls(false);
    autoAddBoxBtn.disabled = true;
    refreshQueue();
    const prevText = removeBgBtn.textContent;
    bgProgress.style.display = 'inline';
    removeBgBtn.textContent = 'Removing background…';
    bgProgress.textContent = 'calling remove.bg…';
    try {
      const srcBlob = await new Promise(res => sourceCanvas.toBlob(res, 'image/png'));
      const formData = new FormData();
      formData.append('image_file', srcBlob, 'image.png');
      formData.append('size', 'auto');
      formData.append('format', 'png');
      const response = await fetch('https://api.remove.bg/v1.0/removebg', {
        method: 'POST',
        headers: {
          'X-Api-Key': apiKey
        },
        body: formData
      });
      if (!response.ok) {
        let msg = response.status + ' ' + response.statusText;
        try {
          const errJson = await response.json();
          if (errJson && errJson.errors && errJson.errors.length) {
            msg = errJson.errors.map(e => e.title).join('; ');
          }
        } catch (e) {/* body wasn't json */}
        throw new Error(msg);
      }
      const resultBlob = await response.blob();
      const url = URL.createObjectURL(resultBlob);
      const img = await new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = url;
      });
      const ctx = sourceCanvas.getContext('2d');
      ctx.clearRect(0, 0, imgW, imgH);
      ctx.drawImage(img, 0, 0, imgW, imgH);
      mainCanvas.getContext('2d').clearRect(0, 0, imgW, imgH);
      mainCanvas.getContext('2d').drawImage(sourceCanvas, 0, 0);
      URL.revokeObjectURL(url);
      invalidateResults();
      bgProgress.textContent = 'background removed';
      removeBgApiKeyInput.value = '';
      setTimeout(() => {
        bgProgress.style.display = 'none';
      }, 2500);
    } catch (err) {
      console.error(err);
      bgProgress.style.display = 'none';
      alert('Background removal failed:\n\n' + (err && err.message ? err.message : err));
    } finally {
      bgBusy = false;
      removeBgBtn.disabled = false;
      newImageBtn.disabled = false;
      stagePanel.inert = false;
      enableControls(true);
      autoAddBoxBtn.disabled = !autoMode;
      refreshQueue();
      removeBgBtn.textContent = prevText;
    }
  });

  // ---------- Mode toggles ----------
  btnV.addEventListener('click', () => setMode(mode === 'v' ? null : 'v'));
  btnH.addEventListener('click', () => setMode(mode === 'h' ? null : 'h'));
  function setMode(m) {
    if (m && autoMode) leaveAutoMode();
    if (m && images[activeIndex]) images[activeIndex].status = 'manual';
    mode = m;
    btnV.classList.toggle('is-active', mode === 'v');
    btnH.classList.toggle('is-active', mode === 'h');
    holder.classList.toggle('mode-v', mode === 'v');
    holder.classList.toggle('mode-h', mode === 'h');
    clearGhostLine();
  }
  function onStageClick(e) {
    if (!mode) return;
    if (e.target.closest('.line-handle')) return; // let handle logic own its own clicks
    const rect = holder.getBoundingClientRect();
    if (mode === 'v') {
      const frac = clamp01((e.clientX - rect.left) / rect.width);
      addLine('v', frac);
    } else if (mode === 'h') {
      const frac = clamp01((e.clientY - rect.top) / rect.height);
      addLine('h', frac);
    }
  }
  function clamp01(n) {
    return Math.max(0, Math.min(1, n));
  }
  function onStageHover(e) {
    if (!mode) {
      clearGhostLine();
      return;
    }
    if (e.target.closest('.line-handle')) {
      clearGhostLine();
      return;
    }
    const rect = holder.getBoundingClientRect();
    let ghost = overlay.querySelector('.ghost-line');
    if (!ghost) {
      ghost = document.createElement('div');
      ghost.className = 'ghost-line ' + mode;
      ghost.innerHTML = '<div class="tag"></div>';
      overlay.appendChild(ghost);
    }
    if (mode === 'v') {
      const frac = clamp01((e.clientX - rect.left) / rect.width);
      ghost.style.left = frac * 100 + '%';
      ghost.querySelector('.tag').textContent = Math.round(frac * imgW) + 'px · ' + (frac * 100).toFixed(1) + '%';
    } else {
      const frac = clamp01((e.clientY - rect.top) / rect.height);
      ghost.style.top = frac * 100 + '%';
      ghost.querySelector('.tag').textContent = Math.round(frac * imgH) + 'px · ' + (frac * 100).toFixed(1) + '%';
    }
  }
  function clearGhostLine() {
    const ghost = overlay && overlay.querySelector('.ghost-line');
    if (ghost) ghost.remove();
  }
  function addLine(type, frac) {
    if (images[activeIndex]) images[activeIndex].status = 'manual';
    if (autoMode) leaveAutoMode();
    const arr = type === 'v' ? vLines : hLines;
    // avoid near-duplicate lines
    if (arr.some(f => Math.abs(f - frac) < 0.006)) return;
    arr.push(frac);
    arr.sort((a, b) => a - b);
    renderLines();
    updateStats();
  }

  // ---------- Custom numeric add ----------
  addVBtn.addEventListener('click', () => addFromInput('v'));
  addHBtn.addEventListener('click', () => addFromInput('h'));
  customVInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addFromInput('v');
  });
  customHInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addFromInput('h');
  });
  function addFromInput(type) {
    const input = type === 'v' ? customVInput : customHInput;
    const unit = (type === 'v' ? customVUnit : customHUnit).value;
    const val = parseFloat(input.value);
    if (isNaN(val)) return;
    const dim = type === 'v' ? imgW : imgH;
    const frac = unit === 'pct' ? val / 100 : val / dim;
    addLine(type, clamp01(frac));
    input.value = '';
  }

  // ---------- Even grid ----------
  genGridBtn.addEventListener('click', () => {
    const cols = Math.min(64, Math.max(1, parseInt(gridCols.value, 10) || 1));
    const rows = Math.min(64, Math.max(1, parseInt(gridRows.value, 10) || 1));
    gridCols.value = cols;
    gridRows.value = rows;
    const targets = document.getElementById('allGrids').checked ? images : [images[activeIndex]];
    const lines = n => Array.from({
      length: n - 1
    }, (_, i) => (i + 1) / n);
    for (const item of targets) {
      Object.assign(item, {
        vLines: lines(cols),
        hLines: lines(rows),
        autoMode: false,
        autoBoxes: [],
        status: 'manual'
      });
    }
    invalidateResults();
    activateImage(activeIndex, false);
  });
  clearLinesBtn.addEventListener('click', () => {
    if (images[activeIndex]) images[activeIndex].status = 'manual';
    if (autoMode) leaveAutoMode();
    vLines = [];
    hLines = [];
    renderLines();
    updateStats();
  });

  // ---------- Output size settings (automatically saved locally) ----------
  // Reads the previous saved-size format as well as this version's numeric format.
  const EXPORT_SETTINGS_KEY = 'splitTool.exportSizes.v1';
  const DEFAULT_MULTI_SIZES = [18, 28, 56, 72];
  let restoringExportSettings = false;
  let customSizeOptions = []; // additional sizes that appear as normal dropdown options

  function cleanSize(value) {
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isInteger(n) && n > 0 && n <= 8192 ? n : null;
  }
  function normalizeSizeValue(entry, index) {
    // Older releases stored {choice: 'custom', custom: '36'}.
    let raw = entry;
    if (entry && typeof entry === 'object') {
      raw = entry.choice === 'custom' ? entry.custom : entry.choice;
    }
    return cleanSize(raw) || PRESET_SIZES[Math.min(index, PRESET_SIZES.length - 1)];
  }
  function selectedSizeRows() {
    return Array.from(multiSizeList.querySelectorAll('[data-size-row] select')).map(el => Number(el.value));
  }
  function knownSizeOptions() {
    return [...new Set([...PRESET_SIZES, ...customSizeOptions])].sort((a, b) => a - b);
  }
  function sizeOptionLabel(n) {
    return n + '×' + n + 'px';
  }
  function updateAllSizeDropdowns() {
    const options = knownSizeOptions();
    multiSizeList.querySelectorAll('[data-size-row] select').forEach(sel => {
      const selected = sel.value;
      sel.innerHTML = '';
      options.forEach(n => {
        const opt = document.createElement('option');
        opt.value = String(n);
        opt.textContent = sizeOptionLabel(n);
        sel.appendChild(opt);
      });
      sel.value = selected;
    });
  }
  function registerCustomSize(n) {
    if (!PRESET_SIZES.includes(n) && !customSizeOptions.includes(n)) {
      customSizeOptions.push(n);
      customSizeOptions.sort((a, b) => a - b);
      updateAllSizeDropdowns();
    }
  }
  function saveExportSettings() {
    if (restoringExportSettings) return;
    const settings = {
      fixedEnabled: fixedSizeToggle.checked,
      fixedW: fixedW.value,
      fixedH: fixedH.value,
      fixedFit: fixedFit.value,
      multiEnabled: multiSizeToggle.checked,
      multiFit: multiFit.value,
      customSizes: customSizeOptions.slice(),
      sizes: selectedSizeRows()
    };
    try {
      localStorage.setItem(EXPORT_SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {/* Private browsing or file permissions can disable local storage. */}
  }
  function syncExportControls() {
    fixedSizeRow.style.display = fixedSizeToggle.checked ? 'block' : 'none';
    multiSizeConfig.style.display = multiSizeToggle.checked ? 'block' : 'none';
    multiCount.value = selectedSizeRows().length;
    enableControls(!!sourceCanvas);
  }
  function createSizeRow(entry, index) {
    const size = normalizeSizeValue(entry, index);
    registerCustomSize(size);
    const row = document.createElement('div');
    row.className = 'row size-row';
    row.setAttribute('data-size-row', '');
    const sel = document.createElement('select');
    sel.style.flex = '1';
    sel.setAttribute('aria-label', 'Export size');
    knownSizeOptions().forEach(sz => {
      const opt = document.createElement('option');
      opt.value = String(sz);
      opt.textContent = sizeOptionLabel(sz);
      sel.appendChild(opt);
    });
    sel.value = String(size);
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'size-remove';
    removeBtn.textContent = '×';
    removeBtn.title = 'Remove this export size';
    removeBtn.setAttribute('aria-label', 'Remove export size');
    sel.addEventListener('change', saveExportSettings);
    removeBtn.addEventListener('click', () => {
      row.remove();
      syncExportControls();
      saveExportSettings();
    });
    row.append(sel, removeBtn);
    multiSizeList.appendChild(row);
    return row;
  }
  function setSizeRows(data) {
    multiSizeList.innerHTML = '';
    const rows = Array.isArray(data) ? data.slice(0, 12) : [];
    // Register all custom sizes before rendering dropdowns, so each row has every option.
    rows.forEach((item, index) => registerCustomSize(normalizeSizeValue(item, index)));
    rows.forEach((item, index) => createSizeRow(item, index));
    syncExportControls();
  }
  function buildMultiSizeRows() {
    const requested = Math.max(0, Math.min(12, parseInt(multiCount.value, 10) || 0));
    const existing = selectedSizeRows();
    while (existing.length < requested) {
      existing.push(PRESET_SIZES[Math.min(existing.length, PRESET_SIZES.length - 1)]);
    }
    setSizeRows(existing.slice(0, requested));
    saveExportSettings();
  }
  function addSizeFromBar() {
    const existing = selectedSizeRows();
    if (existing.length >= 12) return;
    const raw = multiCustomInput.value.trim();
    let newSize;
    if (raw !== '') {
      newSize = cleanSize(raw);
      if (newSize === null) {
        multiCustomInput.setCustomValidity('Enter a whole number between 1 and 8192.');
        multiCustomInput.reportValidity();
        return;
      }
    } else {
      newSize = PRESET_SIZES[Math.min(existing.length, PRESET_SIZES.length - 1)];
    }
    multiCustomInput.setCustomValidity('');
    createSizeRow(newSize, existing.length);
    multiCustomInput.value = '';
    syncExportControls();
    saveExportSettings();
  }
  fixedSizeToggle.addEventListener('change', () => {
    invalidateResults();
    syncExportControls();
    saveExportSettings();
  });
  multiSizeToggle.addEventListener('change', () => {
    syncExportControls();
    saveExportSettings();
  });
  fixedFit.addEventListener('change', invalidateResults);
  [fixedW, fixedH].forEach(el => {
    el.addEventListener('input', invalidateResults);
    el.addEventListener('input', saveExportSettings);
    el.addEventListener('change', saveExportSettings);
  });
  [fixedFit, multiFit].forEach(el => el.addEventListener('change', saveExportSettings));
  multiCountSetBtn.addEventListener('click', buildMultiSizeRows);
  multiCount.addEventListener('keydown', e => {
    if (e.key === 'Enter') buildMultiSizeRows();
  });
  multiAddBtn.addEventListener('click', addSizeFromBar);
  multiCustomInput.addEventListener('input', () => multiCustomInput.setCustomValidity(''));
  multiCustomInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addSizeFromBar();
    }
  });
  function restoreExportSettings() {
    restoringExportSettings = true;
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(EXPORT_SETTINGS_KEY) || 'null');
    } catch (e) {
      saved = null;
    }
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      fixedSizeToggle.checked = !!saved.fixedEnabled;
      fixedW.value = String(saved.fixedW || 500);
      fixedH.value = String(saved.fixedH || 500);
      if (['contain', 'cover', 'stretch'].includes(saved.fixedFit)) fixedFit.value = saved.fixedFit;
      multiSizeToggle.checked = !!saved.multiEnabled;
      if (['contain', 'cover', 'stretch'].includes(saved.multiFit)) multiFit.value = saved.multiFit;
      customSizeOptions = Array.isArray(saved.customSizes) ? [...new Set(saved.customSizes.map(cleanSize).filter(n => n && !PRESET_SIZES.includes(n)))].slice(0, 200) : [];
      setSizeRows(Array.isArray(saved.sizes) ? saved.sizes : DEFAULT_MULTI_SIZES);
    } else {
      setSizeRows(DEFAULT_MULTI_SIZES);
    }
    restoringExportSettings = false;
    syncExportControls();
    // Save immediately so any previous Custom… fields migrate to compact labels.
    saveExportSettings();
  }
  restoreExportSettings();
  function getMultiSizes() {
    return [...new Set(selectedSizeRows().map(cleanSize).filter(Boolean))];
  }

  // ---------- Local automatic object detection (no external service) ----------
  function leaveAutoMode() {
    autoMode = false;
    if (images[activeIndex]) images[activeIndex].status = 'manual';
    addingAutoBox = false;
    autoAddBoxBtn.disabled = true;
    autoAddBoxBtn.classList.remove('is-active');
    if (holder) holder.classList.remove('auto-add');
    autoDetectStatus.className = 'auto-note';
    autoDetectStatus.textContent = 'Manual cut lines active. Press Auto detect to restore object detection.';
    renderLines();
    updateStats();
  }
  async function detectBatch(onlyNew = false) {
    if (!images.length || batchBusy || bgBusy) return false;
    saveActive();
    setBatchBusy(true);
    const targets = images.filter(item => !onlyNew || item.status === 'new' || item.status === 'failed');
    for (let i = 0; i < targets.length; i++) {
      const item = targets[i];
      autoDetectBtn.textContent = 'Detecting ' + (i + 1) + ' / ' + targets.length + '…';
      autoDetectStatus.textContent = 'Analyzing ' + item.name + '…';
      await new Promise(resolve => setTimeout(resolve, 20));
      try {
        const found = detectArtObjects(item.canvas);
        if (found.length) {
          item.autoBoxes = found;
          item.autoMode = true;
          item.status = 'detected';
        } else {
          item.status = 'failed';
        }
      } catch (err) {
        console.error(err);
        item.status = 'failed';
      }
    }
    invalidateResults();
    activateImage(activeIndex, false);
    setBatchBusy(false);
    autoDetectBtn.textContent = '✦ Auto detect all images';
    const failures = images.filter(item => item.status === 'failed');
    autoDetectStatus.className = 'auto-note ' + (failures.length ? 'error' : 'success');
    autoDetectStatus.textContent = failures.length ? failures.length + ' image(s) need review. Select them and add cuts or click Clear current image cuts to keep the whole image.' : images.reduce((n, item) => n + countFor(item), 0) + ' elements across ' + images.length + ' image(s). Edit any image, then Split all images.';
    return failures.length === 0;
  }
  autoDetectBtn.addEventListener('click', () => detectBatch(false));
  autoPadding.addEventListener('change', () => {
    autoPadding.value = Math.min(200, Math.max(0, parseInt(autoPadding.value, 10) || 0));
  });
  autoAddBoxBtn.addEventListener('click', () => {
    if (!autoMode) return;
    addingAutoBox = !addingAutoBox;
    autoAddBoxBtn.classList.toggle('is-active', addingAutoBox);
    autoAddBoxBtn.textContent = addingAutoBox ? 'Cancel add' : '+ Add box';
    holder.classList.toggle('auto-add', addingAutoBox);
    autoDetectStatus.className = 'auto-note';
    autoDetectStatus.textContent = addingAutoBox ? 'Drag across the image to draw a box around a missed element.' : autoBoxes.length + ' elements marked.';
  });
  function onDrawAutoBox(e) {
    if (!autoMode || !addingAutoBox || e.button !== 0 || e.target.closest('.auto-box')) return;
    e.preventDefault();
    e.stopPropagation();
    const origin = pixelAtPointer(e);
    const draw = document.createElement('div');
    draw.className = 'auto-draw';
    overlay.appendChild(draw);
    const paint = pt => {
      const x = Math.min(origin.x, pt.x),
        y = Math.min(origin.y, pt.y);
      draw.style.left = 100 * x / imgW + '%';
      draw.style.top = 100 * y / imgH + '%';
      draw.style.width = 100 * Math.abs(origin.x - pt.x) / imgW + '%';
      draw.style.height = 100 * Math.abs(origin.y - pt.y) / imgH + '%';
    };
    const move = ev => paint(pixelAtPointer(ev));
    const up = ev => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      const end = pixelAtPointer(ev);
      draw.remove();
      const x = Math.min(origin.x, end.x),
        y = Math.min(origin.y, end.y);
      const w = Math.abs(origin.x - end.x),
        h = Math.abs(origin.y - end.y);
      if (w > 4 && h > 4) {
        autoBoxes.push({
          x,
          y,
          w,
          h,
          cx: x + w / 2,
          cy: y + h / 2
        });
        sortAutoBoxes();
      }
      addingAutoBox = false;
      holder.classList.remove('auto-add');
      autoAddBoxBtn.classList.remove('is-active');
      autoAddBoxBtn.textContent = '+ Add box';
      autoDetectStatus.textContent = autoBoxes.length + ' elements marked.';
      renderLines();
      updateStats();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up, {
      once: true
    });
  }
  function pixelAtPointer(e) {
    const rect = holder.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(imgW, (e.clientX - rect.left) * imgW / rect.width)),
      y: Math.max(0, Math.min(imgH, (e.clientY - rect.top) * imgH / rect.height))
    };
  }
  function sortAutoBoxes() {
    // Group boxes into approximately shared rows; keep left-to-right order within each row.
    autoBoxes = sortBoxes(autoBoxes);
  }
  function sortBoxes(boxes) {
    boxes.sort((a, b) => a.cy - b.cy);
    const rows = [];
    for (const b of boxes) {
      let r = rows.find(row => Math.abs(row.y - b.cy) < Math.max(8, Math.min(row.h, b.h) * .42));
      if (!r) {
        r = {
          y: b.cy,
          h: b.h,
          boxes: []
        };
        rows.push(r);
      }
      r.boxes.push(b);
      r.y = r.boxes.reduce((sum, obj) => sum + obj.cy, 0) / r.boxes.length;
    }
    rows.sort((a, b) => a.y - b.y);
    return rows.flatMap(r => r.boxes.sort((a, b) => a.cx - b.cx));
  }
  function renderAutoBoxes() {
    autoBoxes.forEach((b, i) => {
      const node = document.createElement('div');
      node.className = 'auto-box';
      node.style.left = 100 * b.x / imgW + '%';
      node.style.top = 100 * b.y / imgH + '%';
      node.style.width = 100 * b.w / imgW + '%';
      node.style.height = 100 * b.h / imgH + '%';
      node.innerHTML = '<span class="object-num">' + (offsetFor(activeIndex) + i + 1) + '</span><button class="box-del" title="Remove this box">×</button><span class="box-grip" title="Drag to resize"></span>';
      node.querySelector('.box-del').addEventListener('click', ev => {
        ev.stopPropagation();
        autoBoxes.splice(i, 1);
        renderLines();
        updateStats();
        autoDetectStatus.textContent = autoBoxes.length + ' elements marked.';
      });
      node.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('.box-del')) return;
        e.preventDefault();
        e.stopPropagation();
        const resizing = !!e.target.closest('.box-grip');
        const orig = {
          ...b
        };
        const start = pixelAtPointer(e);
        const move = ev => {
          const now = pixelAtPointer(ev);
          const dx = now.x - start.x,
            dy = now.y - start.y;
          if (resizing) {
            b.w = Math.max(6, Math.min(imgW - orig.x, orig.w + dx));
            b.h = Math.max(6, Math.min(imgH - orig.y, orig.h + dy));
          } else {
            b.x = Math.max(0, Math.min(imgW - orig.w, orig.x + dx));
            b.y = Math.max(0, Math.min(imgH - orig.h, orig.y + dy));
          }
          b.cx = b.x + b.w / 2;
          b.cy = b.y + b.h / 2;
          node.style.left = 100 * b.x / imgW + '%';
          node.style.top = 100 * b.y / imgH + '%';
          node.style.width = 100 * b.w / imgW + '%';
          node.style.height = 100 * b.h / imgH + '%';
        };
        const up = () => {
          document.removeEventListener('pointermove', move);
          sortAutoBoxes();
          renderLines();
          updateStats();
        };
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', up, {
          once: true
        });
      });
      overlay.appendChild(node);
    });
  }
  function detectArtObjects(source = sourceCanvas) {
    const imgW = source.width,
      imgH = source.height;
    const scale = Math.min(1, 1250 / Math.max(imgW, imgH));
    const w = Math.max(1, Math.round(imgW * scale)),
      h = Math.max(1, Math.round(imgH * scale));
    const small = document.createElement('canvas');
    small.width = w;
    small.height = h;
    const ctx = small.getContext('2d', {
      willReadFrequently: true
    });
    ctx.drawImage(source, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const N = w * h;
    // Determine backdrop from image borders. An alpha channel is preferred when present.
    const hist = new Map();
    let transparent = 0,
      sampled = 0;
    const take = (x, y) => {
      const k = 4 * (y * w + x),
        a = data[k + 3];
      sampled++;
      if (a < 100) {
        transparent++;
        return;
      }
      const r = data[k] >> 4,
        g = data[k + 1] >> 4,
        b = data[k + 2] >> 4;
      const key = r << 8 | g << 4 | b;
      hist.set(key, (hist.get(key) || 0) + 1);
    };
    const stride = Math.max(1, Math.round(Math.max(w, h) / 500));
    const rim = Math.max(1, Math.round(Math.min(w, h) * .015));
    for (let x = 0; x < w; x += stride) for (let off = 0; off < rim; off += Math.max(1, Math.round(rim / 3))) {
      take(x, off);
      take(x, h - 1 - off);
    }
    for (let y = 0; y < h; y += stride) for (let off = 0; off < rim; off += Math.max(1, Math.round(rim / 3))) {
      take(off, y);
      take(w - 1 - off, y);
    }
    const isAlpha = transparent / sampled > .08;
    let bestKey = 0,
      bestVotes = 0;
    for (const [k, v] of hist) if (v > bestVotes) {
      bestVotes = v;
      bestKey = k;
    }
    const bg = [(bestKey >> 8 & 15) * 16 + 8, (bestKey >> 4 & 15) * 16 + 8, (bestKey & 15) * 16 + 8];
    const threshold = 50;
    const mask = new Uint8Array(N),
      px = new Int32Array(w),
      py = new Int32Array(h);
    let total = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x,
        k = 4 * i,
        a = data[k + 3];
      let fg;
      if (isAlpha) fg = a > 70;else fg = a > 70 && Math.abs(data[k] - bg[0]) + Math.abs(data[k + 1] - bg[1]) + Math.abs(data[k + 2] - bg[2]) > threshold;
      if (fg) {
        mask[i] = 1;
        px[x]++;
        py[y]++;
        total++;
      }
    }
    if (total < Math.max(25, N * .001) || total > N * .93) return [];

    // Locate bands where a meaningful amount of artwork occurs.
    // A short closing pass reconnects bubbles/sparkles with the main drawing.
    function bands(profile, axisLength, otherLength) {
      const max = profile.reduce((a, b) => Math.max(a, b), 0);
      const cut = Math.max(2, Math.round(Math.max(otherLength * .008, max * .018)));
      const filled = new Uint8Array(axisLength);
      for (let i = 0; i < axisLength; i++) if (profile[i] >= cut) filled[i] = 1;
      const bridge = Math.max(2, Math.floor(axisLength * .006));
      let last = -1;
      for (let i = 0; i < axisLength; i++) if (filled[i]) {
        if (last >= 0 && i - last - 1 <= bridge) filled.fill(1, last, i + 1);
        last = i;
      }
      const ranges = [];
      let s = -1;
      for (let i = 0; i <= axisLength; i++) {
        if (i < axisLength && filled[i]) {
          if (s < 0) s = i;
        } else if (s >= 0) {
          const e = i;
          if (e - s >= Math.max(4, axisLength * .014)) ranges.push({
            s,
            e
          });
          s = -1;
        }
      }
      return ranges;
    }

    // Build rows first: each row can have different column spacings.
    const ys = bands(py, h, w);
    function rowCandidates() {
      const out = [];
      for (const yr of ys) {
        const rowProjection = new Int32Array(w);
        for (let y = yr.s; y < yr.e; y++) {
          const offset = y * w;
          for (let x = 0; x < w; x++) if (mask[offset + x]) rowProjection[x]++;
        }
        const xr = bands(rowProjection, w, yr.e - yr.s);
        for (const col of xr) out.push({
          x0: col.s,
          y0: yr.s,
          x1: col.e,
          y1: yr.e
        });
      }
      return out;
    }
    function colCandidates() {
      const out = [];
      const xs = bands(px, w, h);
      for (const xr of xs) {
        const p = new Int32Array(h);
        for (let y = 0; y < h; y++) {
          const offset = y * w;
          for (let x = xr.s; x < xr.e; x++) if (mask[offset + x]) p[y]++;
        }
        const yr = bands(p, h, xr.e - xr.s);
        for (const row of yr) out.push({
          x0: xr.s,
          y0: row.s,
          x1: xr.e,
          y1: row.e
        });
      }
      return out;
    }
    let rough = rowCandidates();
    const alternate = colCandidates();
    // Prefer the orientation with more plausible, useful rectangles.
    const viable = a => a.filter(b => b.x1 - b.x0 >= w * .025 && b.y1 - b.y0 >= h * .025 && a.length <= 200);
    rough = viable(rough);
    const alt = viable(alternate);
    if (alt.length > rough.length && alt.length <= Math.max(rough.length * 2, 4)) rough = alt;
    function rectangleFor(candidate) {
      let minX = w,
        minY = h,
        maxX = -1,
        maxY = -1,
        count = 0;
      for (let y = candidate.y0; y < candidate.y1; y++) {
        for (let x = candidate.x0; x < candidate.x1; x++) {
          if (!mask[y * w + x]) continue;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          count++;
        }
      }
      if (maxX < minX) return null;
      const rw = maxX - minX + 1,
        rh = maxY - minY + 1;
      return {
        x0: minX,
        y0: minY,
        x1: maxX + 1,
        y1: maxY + 1,
        count,
        rw,
        rh
      };
    }
    let refined = rough.map(rectangleFor).filter(Boolean);
    if (!refined.length) return [];
    const counts = refined.map(r => r.count).sort((a, b) => a - b);
    const median = counts[Math.floor(counts.length / 2)];
    // Ignore tiny ornaments/noise relative to the main images.
    refined = refined.filter(r => r.count >= Math.max(16, median * .075, N * .00013) && r.rw >= Math.max(4, w * .025) && r.rh >= Math.max(4, h * .025));
    if (refined.length > 150) return [];

    // Small detached details (bubbles, sparkles, floating hearts) can sit outside
    // the dense main silhouette. Attach them to the nearest detected object so the
    // exported crop includes the *whole* emote, not just its central body.
    if (refined.length) {
      const rects = refined.map(r => ({
        ...r,
        baseX0: r.x0,
        baseX1: r.x1,
        baseY0: r.y0,
        baseY1: r.y1
      }));
      for (let y = 0; y < h; y++) {
        const off = y * w;
        for (let x = 0; x < w; x++) {
          if (!mask[off + x]) continue;
          let best = -1,
            dist = Infinity;
          for (let i = 0; i < rects.length; i++) {
            const r = rects[i];
            const dx = Math.max(r.baseX0 - x, 0, x - (r.baseX1 - 1));
            const dy = Math.max(r.baseY0 - y, 0, y - (r.baseY1 - 1));
            // Keep isolated details within a sensible radius of their artwork.
            const maxGap = Math.max(8, Math.max(r.rw, r.rh) * .8);
            if (dx > maxGap || dy > maxGap) continue;
            const d = dx * dx + dy * dy;
            if (d < dist) {
              best = i;
              dist = d;
            }
          }
          if (best >= 0) {
            const r = rects[best];
            r.x0 = Math.min(r.x0, x);
            r.y0 = Math.min(r.y0, y);
            r.x1 = Math.max(r.x1, x + 1);
            r.y1 = Math.max(r.y1, y + 1);
          }
        }
      }
      refined = rects;
    }
    const pad = Math.max(0, Math.min(200, parseInt(autoPadding.value, 10) || 0));
    const result = refined.map(r => {
      const x = Math.max(0, Math.floor(r.x0 / scale) - pad);
      const y = Math.max(0, Math.floor(r.y0 / scale) - pad);
      const right = Math.min(imgW, Math.ceil(r.x1 / scale) + pad);
      const bottom = Math.min(imgH, Math.ceil(r.y1 / scale) + pad);
      return {
        x,
        y,
        w: Math.max(1, right - x),
        h: Math.max(1, bottom - y),
        cx: (right + x) / 2,
        cy: (bottom + y) / 2
      };
    });
    return sortBoxes(result);
  }

  // ---------- Render lines & drag interaction ----------
  function renderLines() {
    overlay.innerHTML = '';
    if (autoMode) {
      renderAutoBoxes();
      return;
    }
    vLines.forEach((frac, i) => {
      const h = document.createElement('div');
      h.className = 'line-handle v';
      h.style.left = frac * 100 + '%';
      h.innerHTML = '<div class="visual"></div><div class="tag"></div><div class="del">✕</div>';
      updateTag(h, 'v', frac);
      attachDrag(h, 'v', i);
      h.querySelector('.del').addEventListener('click', ev => {
        ev.stopPropagation();
        vLines.splice(i, 1);
        renderLines();
        updateStats();
      });
      overlay.appendChild(h);
    });
    hLines.forEach((frac, i) => {
      const h = document.createElement('div');
      h.className = 'line-handle h';
      h.style.top = frac * 100 + '%';
      h.innerHTML = '<div class="visual"></div><div class="tag"></div><div class="del">✕</div>';
      updateTag(h, 'h', frac);
      attachDrag(h, 'h', i);
      h.querySelector('.del').addEventListener('click', ev => {
        ev.stopPropagation();
        hLines.splice(i, 1);
        renderLines();
        updateStats();
      });
      overlay.appendChild(h);
    });
    renderCellNumbers();
  }
  function updateTag(handle, type, frac) {
    const tag = handle.querySelector('.tag');
    if (type === 'v') {
      tag.textContent = Math.round(frac * imgW) + 'px · ' + (frac * 100).toFixed(1) + '%';
    } else {
      tag.textContent = Math.round(frac * imgH) + 'px · ' + (frac * 100).toFixed(1) + '%';
    }
  }
  function attachDrag(handle, type, index) {
    handle.addEventListener('pointerdown', e => {
      if (e.target.closest('.del')) return;
      e.preventDefault();
      handle.classList.add('dragging');
      handle.setPointerCapture(e.pointerId);
      const move = ev => {
        const rect = holder.getBoundingClientRect();
        let frac;
        if (type === 'v') frac = clamp01((ev.clientX - rect.left) / rect.width);else frac = clamp01((ev.clientY - rect.top) / rect.height);
        const arr = type === 'v' ? vLines : hLines;
        arr[index] = frac;
        if (type === 'v') handle.style.left = frac * 100 + '%';else handle.style.top = frac * 100 + '%';
        updateTag(handle, type, frac);
        renderCellNumbers();
      };
      const up = ev => {
        handle.classList.remove('dragging');
        handle.releasePointerCapture(e.pointerId);
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        // resort + refresh indices since order may have changed
        const arr = type === 'v' ? vLines : hLines;
        arr.sort((a, b) => a - b);
        renderLines();
        updateStats();
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    });
  }
  function renderCellNumbers() {
    overlay.querySelectorAll('.cell-num').forEach(n => n.remove());
    const xs = [0, ...vLines.slice().sort((a, b) => a - b), 1];
    const ys = [0, ...hLines.slice().sort((a, b) => a - b), 1];
    let n = offsetFor(activeIndex) + 1;
    for (let r = 0; r < ys.length - 1; r++) {
      for (let c = 0; c < xs.length - 1; c++) {
        const num = document.createElement('div');
        num.className = 'cell-num';
        num.style.left = xs[c] * 100 + '%';
        num.style.top = ys[r] * 100 + '%';
        num.textContent = n++;
        overlay.appendChild(num);
      }
    }
  }
  function updateStats(edited = true) {
    saveActive();
    if (edited) invalidateResults();
    refreshQueue();
    vCountEl.textContent = autoMode ? '—' : vLines.length;
    hCountEl.textContent = autoMode ? '—' : hLines.length;
    pieceCountEl.textContent = images.reduce((n, item) => n + countFor(item), 0);
  }

  // ---------- Split ----------
  splitBtn.addEventListener('click', async () => {
    if (batchBusy || bgBusy || !images.length) return;
    saveActive();
    if (images.length > 1 && images.some(item => item.status === 'new' || item.status === 'failed')) {
      if (!(await detectBatch(true))) return;
    }
    if (images.some(item => item.status === 'failed')) {
      alert('Review images with failed detection before splitting.');
      return;
    }
    const n = images.reduce((sum, item) => sum + countFor(item), 0);
    if (n > 5000) return alert('Split into smaller batches of 5,000 pieces or fewer.');
    if (fixedSizeToggle.checked && (!fixedW.checkValidity() || !fixedH.checkValidity() || n * (Number(fixedW.value) || 500) * (Number(fixedH.value) || 500) > 80000000)) return alert('Choose dimensions of 1–8192 px, up to 80 megapixels for the whole batch.');
    pieces = [];
    let idx = 1;
    for (const item of images) {
      const source = item.canvas,
        imgW = source.width,
        imgH = source.height;
      const xs = uniqueSorted([0, ...item.vLines, 1]).map(f => Math.round(f * imgW));
      const ys = uniqueSorted([0, ...item.hLines, 1]).map(f => Math.round(f * imgH));
      const push = (sx, sy, sw, sh, row, col, auto) => {
        if (sw <= 0 || sh <= 0) return;
        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        canvas.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
        pieces.push({
          index: idx++,
          row,
          col,
          w: sw,
          h: sh,
          canvas,
          auto,
          source: item.name
        });
      };
      if (item.autoMode) {
        item.autoBoxes.forEach((b, i) => {
          const sx = Math.max(0, Math.min(imgW - 1, Math.round(b.x)));
          const sy = Math.max(0, Math.min(imgH - 1, Math.round(b.y)));
          const sw = Math.max(1, Math.min(imgW - sx, Math.round(b.w)));
          const sh = Math.max(1, Math.min(imgH - sy, Math.round(b.h)));
          push(sx, sy, sw, sh, 1, i + 1, true);
        });
      } else {
        for (let r = 0; r < ys.length - 1; r++) for (let c = 0; c < xs.length - 1; c++) push(xs[c], ys[r], xs[c + 1] - xs[c], ys[r + 1] - ys[r], r + 1, c + 1, false);
      }
    }
    if (fixedSizeToggle.checked) {
      const w = Math.max(1, parseInt(fixedW.value, 10) || 500);
      const h = Math.max(1, parseInt(fixedH.value, 10) || 500);
      const fit = fixedFit.value;
      pieces.forEach(p => {
        p.canvas = resizeCanvas(p.canvas, w, h, fit);
        p.w = w;
        p.h = h;
      });
    }
    renderResults();
  });
  function resizeCanvas(srcCanvas, w, h, fit) {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    const sw = srcCanvas.width,
      sh = srcCanvas.height;
    if (fit === 'stretch') {
      ctx.drawImage(srcCanvas, 0, 0, sw, sh, 0, 0, w, h);
    } else {
      const scale = fit === 'cover' ? Math.max(w / sw, h / sh) : Math.min(w / sw, h / sh);
      const dw = sw * scale,
        dh = sh * scale;
      const dx = (w - dw) / 2,
        dy = (h - dh) / 2;
      ctx.drawImage(srcCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
    }
    return out;
  }
  function uniqueSorted(arr) {
    const sorted = arr.slice().sort((a, b) => a - b);
    const out = [];
    sorted.forEach(v => {
      if (!out.length || Math.abs(out[out.length - 1] - v) > 1e-9) out.push(v);
    });
    return out;
  }
  function renderResults() {
    gridOut.innerHTML = '';
    pieceCountLabel.textContent = pieces.length;
    resultsPanel.style.display = pieces.length ? 'block' : 'none';
    downloadZipBtn.disabled = pieces.length === 0;
    pieces.forEach(p => {
      const tile = document.createElement('div');
      tile.className = 'tile';
      const img = document.createElement('img');
      img.src = p.canvas.toDataURL('image/png');
      const cap = document.createElement('div');
      cap.className = 'cap';
      cap.innerHTML = '<span>' + p.w + '×' + p.h + '</span>';
      const dl = document.createElement('button');
      dl.textContent = '⭳';
      dl.title = 'Download this piece';
      dl.addEventListener('click', () => downloadPiece(p));
      cap.appendChild(dl);
      const badge = document.createElement('div');
      badge.className = 'badge';
      badge.textContent = '#' + p.index;
      tile.title = p.source;
      tile.appendChild(badge);
      tile.appendChild(img);
      tile.appendChild(cap);
      gridOut.appendChild(tile);
    });
    resultsPanel.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });
  }
  function pieceFilename(p) {
    if (images.length > 1) return 'element_' + String(p.index).padStart(2, '0') + '.png';
    return p.auto ? 'element_' + String(p.index).padStart(2, '0') + '.png' : String(p.index).padStart(2, '0') + '_r' + p.row + '-c' + p.col + '.png';
  }
  function downloadPiece(p) {
    p.canvas.toBlob(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = pieceFilename(p);
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }, 'image/png');
  }
  downloadZipBtn.addEventListener('click', async () => {
    if (!pieces.length) return;
    downloadZipBtn.disabled = true;
    const prevLabel = downloadZipBtn.textContent;
    document.querySelector('.wrap').inert = true;
    const exportPieces = pieces.map(p => ({
      ...p,
      filename: pieceFilename(p)
    }));
    try {
      const zip = new PngArchive();
      if (multiSizeToggle.checked) {
        const sizes = getMultiSizes();
        if (!sizes.length) {
          alert('Pick at least one size for the multi-size export.');
          return;
        }
        const fit = multiFit.value || 'contain';
        for (const size of sizes) {
          downloadZipBtn.textContent = 'Rendering ' + size + '×' + size + '…';
          const prefix = size + 'x' + size + '/';
          for (const p of exportPieces) {
            const resized = resizeCanvas(p.canvas, size, size, fit);
            const blob = await new Promise(res => resized.toBlob(res, 'image/png'));
            resized.width = resized.height = 0;
            await zip.add(prefix + p.filename, blob);
          }
        }
        downloadZipBtn.textContent = 'Zipping…';
        const content = zip.finish();
        triggerDownload(content, 'split-pieces-multi-size.zip');
      } else {
        downloadZipBtn.textContent = 'Zipping…';
        for (const p of exportPieces) {
          const blob = await new Promise(res => p.canvas.toBlob(res, 'image/png'));
          await zip.add(p.filename, blob);
        }
        const content = zip.finish();
        triggerDownload(content, 'split-pieces.zip');
      }
    } catch (err) {
      alert('Could not export ZIP. ' + err.message);
    } finally {
      document.querySelector('.wrap').inert = false;
      downloadZipBtn.disabled = !pieces.length;
      downloadZipBtn.textContent = prevLabel;
    }
  });
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
})();
