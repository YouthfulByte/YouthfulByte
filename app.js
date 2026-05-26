(() => {
  const STORAGE_KEY = 'weightLossDiary.v1';
  const MAX_PHOTO_DIM = 1280;
  const PHOTO_QUALITY = 0.82;

  const $ = (id) => document.getElementById(id);
  const form = $('entryForm');
  const inputDate = $('inputDate');
  const inputWeight = $('inputWeight');
  const inputNote = $('inputNote');
  const inputPhotos = $('inputPhotos');
  const photoPreview = $('photoPreview');
  const entriesList = $('entriesList');
  const beforeSelect = $('beforeSelect');
  const afterSelect = $('afterSelect');
  const beforeSide = $('beforeSide');
  const afterSide = $('afterSide');
  const compareSummary = $('compareSummary');
  const lightbox = $('lightbox');
  const lightboxImg = $('lightboxImg');

  let entries = loadEntries();
  let pendingPhotos = [];
  let chart = null;

  inputDate.value = today();

  function today() {
    const d = new Date();
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d - tz).toISOString().slice(0, 10);
  }

  function loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error('读取存储失败', e);
      return [];
    }
  }

  function saveEntries() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (e) {
      alert('保存失败：浏览器存储空间不足。请尝试导出数据后删除一些旧照片。');
      console.error(e);
    }
  }

  function sortedEntries() {
    return [...entries].sort((a, b) => a.date.localeCompare(b.date));
  }

  function fileToCompressedDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('图片解析失败'));
        img.onload = () => {
          let { width, height } = img;
          const scale = Math.min(1, MAX_PHOTO_DIM / Math.max(width, height));
          width = Math.round(width * scale);
          height = Math.round(height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', PHOTO_QUALITY));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  inputPhotos.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    photoPreview.innerHTML = '<div class="empty" style="padding:8px">压缩图片中…</div>';
    try {
      const dataUrls = await Promise.all(files.map(fileToCompressedDataUrl));
      pendingPhotos = pendingPhotos.concat(dataUrls);
      renderPhotoPreview();
    } catch (err) {
      console.error(err);
      alert('图片处理失败，请重试。');
      photoPreview.innerHTML = '';
    }
    inputPhotos.value = '';
  });

  function renderPhotoPreview() {
    photoPreview.innerHTML = '';
    pendingPhotos.forEach((src, idx) => {
      const wrap = document.createElement('div');
      wrap.style.position = 'relative';
      const img = document.createElement('img');
      img.src = src;
      img.addEventListener('click', () => openLightbox(src));
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = '×';
      x.style.cssText = 'position:absolute;top:-6px;right:-6px;width:22px;height:22px;padding:0;border-radius:50%;background:#ef4444;font-size:14px;line-height:1;';
      x.addEventListener('click', () => {
        pendingPhotos.splice(idx, 1);
        renderPhotoPreview();
      });
      wrap.appendChild(img);
      wrap.appendChild(x);
      photoPreview.appendChild(wrap);
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const date = inputDate.value;
    const weight = parseFloat(inputWeight.value);
    if (!date || isNaN(weight)) return;

    const existingIdx = entries.findIndex((x) => x.date === date);
    const entry = {
      id: existingIdx >= 0 ? entries[existingIdx].id : crypto.randomUUID(),
      date,
      weight,
      note: inputNote.value.trim(),
      photos: existingIdx >= 0
        ? entries[existingIdx].photos.concat(pendingPhotos)
        : pendingPhotos.slice(),
      createdAt: existingIdx >= 0 ? entries[existingIdx].createdAt : Date.now(),
    };

    if (existingIdx >= 0) {
      if (!confirm(`${date} 已有记录，是否覆盖体重/备注，并追加照片？`)) return;
      entry.weight = weight;
      entry.note = inputNote.value.trim() || entries[existingIdx].note;
      entries[existingIdx] = entry;
    } else {
      entries.push(entry);
    }

    saveEntries();
    pendingPhotos = [];
    photoPreview.innerHTML = '';
    form.reset();
    inputDate.value = today();
    renderAll();
  });

  form.addEventListener('reset', () => {
    pendingPhotos = [];
    photoPreview.innerHTML = '';
    setTimeout(() => { inputDate.value = today(); }, 0);
  });

  function deleteEntry(id) {
    const target = entries.find((x) => x.id === id);
    if (!target) return;
    if (!confirm(`确认删除 ${target.date} 的记录？此操作不可撤销。`)) return;
    entries = entries.filter((x) => x.id !== id);
    saveEntries();
    renderAll();
  }

  function renderStats() {
    const sorted = sortedEntries();
    if (!sorted.length) {
      $('statStart').textContent = '— kg';
      $('statCurrent').textContent = '— kg';
      $('statDelta').textContent = '— kg';
      $('statDays').textContent = '0';
      return;
    }
    const start = sorted[0].weight;
    const current = sorted[sorted.length - 1].weight;
    const delta = current - start;
    $('statStart').textContent = `${start.toFixed(1)} kg`;
    $('statCurrent').textContent = `${current.toFixed(1)} kg`;
    const sign = delta > 0 ? '+' : '';
    $('statDelta').textContent = `${sign}${delta.toFixed(1)} kg`;
    $('statDays').textContent = String(sorted.length);
  }

  function renderChart() {
    const sorted = sortedEntries();
    const labels = sorted.map((x) => x.date);
    const data = sorted.map((x) => x.weight);
    const ctx = $('weightChart').getContext('2d');
    if (chart) chart.destroy();
    chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: '体重 (kg)',
          data,
          borderColor: '#4f8cff',
          backgroundColor: 'rgba(79,140,255,0.12)',
          fill: true,
          tension: 0.3,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: '#4f8cff',
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.parsed.y.toFixed(1)} kg`,
            },
          },
        },
        scales: {
          y: {
            ticks: { callback: (v) => `${v} kg` },
            grid: { color: 'rgba(0,0,0,0.05)' },
          },
          x: { grid: { display: false } },
        },
      },
    });
  }

  function renderEntries() {
    const sorted = sortedEntries().slice().reverse();
    if (!sorted.length) {
      entriesList.innerHTML = '<div class="empty">还没有任何记录，加油！💪</div>';
      return;
    }
    const allByDateAsc = sortedEntries();
    entriesList.innerHTML = '';
    sorted.forEach((entry) => {
      const idxAsc = allByDateAsc.findIndex((x) => x.id === entry.id);
      const prev = idxAsc > 0 ? allByDateAsc[idxAsc - 1] : null;
      const delta = prev ? entry.weight - prev.weight : null;

      const el = document.createElement('div');
      el.className = 'entry';
      const dateObj = new Date(entry.date + 'T00:00');
      const md = `${dateObj.getMonth() + 1}/${dateObj.getDate()}`;
      const y = dateObj.getFullYear();

      let deltaHtml = '';
      if (delta !== null) {
        const cls = delta < 0 ? 'down' : delta > 0 ? 'up' : '';
        const arrow = delta < 0 ? '↓' : delta > 0 ? '↑' : '→';
        deltaHtml = `<div class="delta ${cls}">${arrow} ${Math.abs(delta).toFixed(1)} kg vs 上次</div>`;
      }

      el.innerHTML = `
        <div class="date">${md}<small>${y}</small></div>
        <div class="info">
          <div class="weight">${entry.weight.toFixed(1)} kg</div>
          ${deltaHtml}
          ${entry.note ? `<div class="note">${escapeHtml(entry.note)}</div>` : ''}
          <div class="photos"></div>
        </div>
        <button class="delete" type="button">删除</button>
      `;
      const photosEl = el.querySelector('.photos');
      (entry.photos || []).forEach((src) => {
        const img = document.createElement('img');
        img.src = src;
        img.addEventListener('click', () => openLightbox(src));
        photosEl.appendChild(img);
      });
      el.querySelector('.delete').addEventListener('click', () => deleteEntry(entry.id));
      entriesList.appendChild(el);
    });
  }

  function renderCompare() {
    const sorted = sortedEntries();
    const prevBefore = beforeSelect.value;
    const prevAfter = afterSelect.value;
    [beforeSelect, afterSelect].forEach((sel) => { sel.innerHTML = ''; });
    if (!sorted.length) {
      beforeSide.innerHTML = '<div class="compare-empty">暂无记录</div>';
      afterSide.innerHTML = '<div class="compare-empty">暂无记录</div>';
      compareSummary.classList.remove('show');
      return;
    }
    sorted.forEach((e) => {
      const o1 = document.createElement('option');
      o1.value = e.id; o1.textContent = `${e.date} — ${e.weight.toFixed(1)} kg`;
      const o2 = o1.cloneNode(true);
      beforeSelect.appendChild(o1);
      afterSelect.appendChild(o2);
    });
    beforeSelect.value = sorted.find((x) => x.id === prevBefore) ? prevBefore : sorted[0].id;
    afterSelect.value = sorted.find((x) => x.id === prevAfter) ? prevAfter : sorted[sorted.length - 1].id;
    renderCompareSides();
  }

  function renderCompareSides() {
    const beforeEntry = entries.find((x) => x.id === beforeSelect.value);
    const afterEntry = entries.find((x) => x.id === afterSelect.value);
    beforeSide.innerHTML = renderSide(beforeEntry, 'Before');
    afterSide.innerHTML = renderSide(afterEntry, 'After');
    beforeSide.querySelectorAll('img').forEach((img) => img.addEventListener('click', () => openLightbox(img.src)));
    afterSide.querySelectorAll('img').forEach((img) => img.addEventListener('click', () => openLightbox(img.src)));

    if (beforeEntry && afterEntry) {
      const diff = afterEntry.weight - beforeEntry.weight;
      const days = Math.round((new Date(afterEntry.date) - new Date(beforeEntry.date)) / 86400000);
      const sign = diff > 0 ? '+' : '';
      compareSummary.textContent =
        `跨度 ${Math.abs(days)} 天，体重变化 ${sign}${diff.toFixed(1)} kg` +
        (diff < 0 ? ' 🎉 干得漂亮！' : diff > 0 ? ' 别气馁，继续坚持。' : ' 保持稳定。');
      compareSummary.classList.add('show');
      compareSummary.classList.toggle('gain', diff > 0);
    } else {
      compareSummary.classList.remove('show');
    }
  }

  function renderSide(entry, label) {
    if (!entry) return '<div class="compare-empty">选择记录</div>';
    const photo = (entry.photos && entry.photos[0])
      ? `<img src="${entry.photos[0]}" alt="${label}" />`
      : '<div class="compare-empty">该日期没有照片</div>';
    return `
      <div class="meta">${label} · ${entry.date}<strong>${entry.weight.toFixed(1)} kg</strong></div>
      ${photo}
    `;
  }

  beforeSelect.addEventListener('change', renderCompareSides);
  afterSelect.addEventListener('change', renderCompareSides);

  function openLightbox(src) {
    lightboxImg.src = src;
    lightbox.classList.remove('hidden');
  }
  $('lightboxClose').addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLightbox(); });
  function closeLightbox() { lightbox.classList.add('hidden'); lightboxImg.src = ''; }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weight-diary-${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  $('importInput').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!Array.isArray(data)) throw new Error('格式无效');
      if (!confirm(`导入将合并 ${data.length} 条记录（同日期会用导入数据覆盖）。继续？`)) {
        e.target.value = '';
        return;
      }
      const byDate = new Map(entries.map((x) => [x.date, x]));
      data.forEach((item) => {
        if (item && item.date && typeof item.weight === 'number') {
          byDate.set(item.date, {
            id: item.id || crypto.randomUUID(),
            date: item.date,
            weight: item.weight,
            note: item.note || '',
            photos: Array.isArray(item.photos) ? item.photos : [],
            createdAt: item.createdAt || Date.now(),
          });
        }
      });
      entries = Array.from(byDate.values());
      saveEntries();
      renderAll();
      alert('导入成功！');
    } catch (err) {
      console.error(err);
      alert('导入失败：' + err.message);
    }
    e.target.value = '';
  });

  function renderAll() {
    renderStats();
    renderChart();
    renderEntries();
    renderCompare();
  }

  renderAll();
})();
