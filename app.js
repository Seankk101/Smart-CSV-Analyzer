let csvData = [];
let headers = [];
let activeCol = 0;
let colChart;

const demoCSV = `Month,Revenue,Expenses,Customers,Category
Jan,12400,8200,134,SaaS
Feb,15800,9100,178,SaaS
Mar,11200,7800,112,SaaS
Apr,19500,10200,221,Enterprise
May,22100,11500,256,Enterprise
Jun,18700,10800,198,Enterprise
Jul,24500,12100,287,SaaS
Aug,21300,11200,245,SaaS
Sep,26800,13400,312,Enterprise
Oct,23100,12000,278,Enterprise
Nov,29400,14200,341,Enterprise
Dec,31200,15100,367,Enterprise`;

function loadDemo() {
  parseCSV(demoCSV, 'demo-sales-data.csv');
}

function handleFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => parseCSV(e.target.result, file.name);
  reader.readAsText(file);
}

function parseCSV(text, filename) {
  const result = Papa.parse(text.trim(), {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true
  });

  csvData  = result.data;
  headers  = result.meta.fields;
  activeCol = 0;

  document.getElementById('upload-section').classList.add('hidden');
  document.getElementById('analysis-section').classList.remove('hidden');
  document.getElementById('file-name').textContent =
    filename + ' · ' + csvData.length + ' rows · ' + headers.length + ' columns';

  renderMetrics();
  renderPreview();
  renderColTabs();
  renderColStats();
}

function reset() {
  csvData = []; headers = []; activeCol = 0;
  if (colChart) { colChart.destroy(); colChart = null; }
  document.getElementById('upload-section').classList.remove('hidden');
  document.getElementById('analysis-section').classList.add('hidden');
  document.getElementById('csv-input').value = '';
  document.getElementById('ai-output').textContent =
    'Click analyze to get AI-generated insights about your data.';
}

function renderMetrics() {
  document.getElementById('metrics-row').innerHTML = `
    <div class="metric">
      <p class="metric-label">Rows</p>
      <p class="metric-value">${csvData.length}</p>
    </div>
    <div class="metric">
      <p class="metric-label">Columns</p>
      <p class="metric-value">${headers.length}</p>
    </div>
    <div class="metric">
      <p class="metric-label">Numeric cols</p>
      <p class="metric-value">${headers.filter(h => analyzeColumn(h).type === 'numeric').length}</p>
    </div>
    <div class="metric">
      <p class="metric-label">Text cols</p>
      <p class="metric-value">${headers.filter(h => analyzeColumn(h).type === 'text').length}</p>
    </div>
  `;
}

function renderPreview() {
  const headerRow = headers.map(h => `<th>${h}</th>`).join('');
  const dataRows  = csvData.slice(0, 5).map(row => {
    const cells = headers.map(h => `<td>${row[h] ?? '—'}</td>`).join('');
    return `<tr>${cells}</tr>`;
  }).join('');
  document.getElementById('preview-table').innerHTML =
    `<thead><tr>${headerRow}</tr></thead><tbody>${dataRows}</tbody>`;
}

function renderColTabs() {
  document.getElementById('col-tabs').innerHTML = headers.map((h, i) => `
    <button class="col-tab ${i === activeCol ? 'active' : ''}"
      onclick="selectCol(${i})">${h}</button>
  `).join('');
}

function selectCol(i) {
  activeCol = i;
  renderColTabs();
  renderColStats();
}

function analyzeColumn(colName) {
  const values  = csvData.map(row => row[colName]);
  const numeric = values.filter(v => typeof v === 'number' && !isNaN(v));
  const strings = values.filter(v => typeof v === 'string');

  if (numeric.length > strings.length) {
    const min = Math.min(...numeric);
    const max = Math.max(...numeric);
    const avg = numeric.reduce((s, v) => s + v, 0) / numeric.length;
    const sum = numeric.reduce((s, v) => s + v, 0);
    return { type: 'numeric', min: min.toFixed(2), max: max.toFixed(2),
             avg: avg.toFixed(2), sum: sum.toFixed(2), count: numeric.length, values: numeric };
  } else {
    const unique = [...new Set(strings)];
    const freq   = {};
    strings.forEach(s => freq[s] = (freq[s] || 0) + 1);
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
    return { type: 'text', unique: unique.length, topValue: top?.[0],
             topCount: top?.[1], values: strings };
  }
}

function renderColStats() {
  const col  = headers[activeCol];
  const stat = analyzeColumn(col);
  const grid = document.getElementById('stat-grid');

  if (stat.type === 'numeric') {
    grid.innerHTML = `
      <div class="stat-card"><p class="stat-label">Min</p><p class="stat-val">${stat.min}</p></div>
      <div class="stat-card"><p class="stat-label">Max</p><p class="stat-val">${stat.max}</p></div>
      <div class="stat-card"><p class="stat-label">Average</p><p class="stat-val">${stat.avg}</p></div>
      <div class="stat-card"><p class="stat-label">Sum</p><p class="stat-val">${stat.sum}</p></div>
      <div class="stat-card"><p class="stat-label">Count</p><p class="stat-val">${stat.count}</p></div>
    `;
    plotNumeric(col, stat.values);
  } else {
    grid.innerHTML = `
      <div class="stat-card"><p class="stat-label">Unique values</p><p class="stat-val">${stat.unique}</p></div>
      <div class="stat-card"><p class="stat-label">Most common</p><p class="stat-val">${stat.topValue ?? '—'}</p></div>
      <div class="stat-card"><p class="stat-label">Frequency</p><p class="stat-val">${stat.topCount ?? '—'}</p></div>
    `;
    plotText(col, stat.values);
  }
}

function plotNumeric(col, values) {
  const labels = values.map((_, i) => i + 1);
  if (colChart) colChart.destroy();
  colChart = new Chart(document.getElementById('col-chart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: col, data: values, backgroundColor: '#3266ad',
                   borderRadius: 3, borderSkipped: false }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { autoSkip: true, maxTicksLimit: 12 } },
        y: { beginAtZero: true }
      }
    }
  });
}

function plotText(col, values) {
  const freq = {};
  values.forEach(v => freq[v] = (freq[v] || 0) + 1);
  const sorted  = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const labels  = sorted.map(([k]) => k);
  const data    = sorted.map(([, v]) => v);
  if (colChart) colChart.destroy();
  colChart = new Chart(document.getElementById('col-chart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Count', data, backgroundColor: '#1D9E75',
                   borderRadius: 3, borderSkipped: false }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } }
    }
  });
}

async function getInsights() {
  const output = document.getElementById('ai-output');
  output.textContent = 'Analyzing dataset...';

  const statsSummary = headers.map(h => {
    const s = analyzeColumn(h);
    if (s.type === 'numeric') {
      return `${h}: numeric, min=${s.min}, max=${s.max}, avg=${s.avg}, sum=${s.sum}`;
    } else {
      return `${h}: text, ${s.unique} unique values, most common="${s.topValue}"`;
    }
  }).join('\n');

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{
        role: 'user',
        content: `CSV dataset with ${csvData.length} rows and ${headers.length} columns.\n\nColumn statistics:\n${statsSummary}\n\nGive me:\n1. Key trends or patterns\n2. Any anomalies worth investigating\n3. Two actionable recommendations`
      }]
    })
  });

  const data = await response.json();
  output.textContent = data.content[0].text;
}