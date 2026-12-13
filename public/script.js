// Global state
let lastCalcState = null;
let selectedPlatform = 'Custom / Direct';
let analyticsProducts = [];
let revProfitChartInstance = null;
let salesChartInstance = null;

// Utility: Format INR
function fmt(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

// Toast Notification
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3800);
}

// Sidebar & Tab Navigation
function switchTab(tabId, title) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  const activeBtn = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
  if (activeBtn) activeBtn.classList.add('active');
  document.getElementById('topbar-title').innerHTML = title;
  document.getElementById('sidebar').classList.remove('open');

  if (tabId === 'analytics-tab') {
    renderAnalyticsDashboard();
  }
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// Check Backend API Health on Load
async function checkApiHealth() {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    const gemDot = document.getElementById('dot-gemini');
    const gemText = document.getElementById('status-gemini');
    const prDot = document.getElementById('dot-photoroom');
    const prText = document.getElementById('status-photoroom');

    if (data.geminiConfigured) {
      gemDot.className = 'status-dot online';
      gemText.textContent = 'Connected';
      gemText.style.color = 'var(--success)';
    } else {
      gemDot.className = 'status-dot offline';
      gemText.textContent = 'Key Missing';
      gemText.style.color = 'var(--warning)';
    }

    if (data.photoroomConfigured) {
      prDot.className = 'status-dot online';
      prText.textContent = 'Connected';
      prText.style.color = 'var(--success)';
    } else {
      prDot.className = 'status-dot offline';
      prText.textContent = 'Key Missing';
      prText.style.color = 'var(--warning)';
    }
  } catch (err) {
    console.warn('Health check failed:', err);
  }
}

// ============================================================
// PRESERVED EXISTING PRICING CALCULATOR (Bug-fixed for 0 profit)
// ============================================================
function setPlatform(name, pct) {
  selectedPlatform = `${name} (${pct}%)`;
  document.getElementById('commission').value = pct;
  document.getElementById('platform-name').textContent = selectedPlatform;
  document.getElementById('platform-tag').style.display = 'block';
  calculate();
}

function clearPlatform() {
  selectedPlatform = 'Custom / Direct';
  document.getElementById('commission').value = 0;
  document.getElementById('platform-tag').style.display = 'none';
  calculate();
}

function calculate() {
  const income    = parseFloat(document.getElementById('income').value) || 0;
  const raw       = parseFloat(document.getElementById('raw').value) || 0;
  const pkg       = parseFloat(document.getElementById('packaging').value) || 0;
  const shipping  = parseFloat(document.getElementById('shipping').value) || 0;
  const returnPct = parseFloat(document.getElementById('returns').value) || 0;
  const gstPct    = parseFloat(document.getElementById('gst').value) || 0;
  let profitPct   = parseFloat(document.getElementById('profit').value) || 0;
  const commPct   = parseFloat(document.getElementById('commission').value) || 0;

  // Guard against >= 100% margin division by zero
  if (profitPct >= 99) {
    profitPct = 95;
    document.getElementById('profit').value = 95;
    showToast('Profit margin capped at 95% for valid calculation.', 'error');
  }

  const baseCost     = raw + pkg + shipping;
  const gstAmt       = baseCost * (gstPct / 100);
  const costAfterGST = baseCost + gstAmt;
  const commAmt      = costAfterGST * (commPct / 100);
  const returnBuffer = baseCost * (returnPct / 100);
  const totalCost    = costAfterGST + commAmt + returnBuffer;
  const sellingPrice = totalCost / (1 - profitPct / 100);
  const netProfit    = sellingPrice - totalCost;

  // Bug Fix: Prevent Infinity when netProfit <= 0
  const ordersNeeded = netProfit > 0 ? Math.ceil(income / netProfit) : 0;
  const dailyOrders  = ordersNeeded > 0 ? Math.ceil(ordersNeeded / 30) : 0;

  document.getElementById('res-price').textContent  = fmt(sellingPrice);
  document.getElementById('res-profit').textContent = fmt(netProfit);
  document.getElementById('res-orders').textContent = netProfit > 0 ? ordersNeeded.toLocaleString('en-IN') : 'N/A';
  document.getElementById('res-daily').textContent  = netProfit > 0 ? dailyOrders : 'N/A';

  document.getElementById('b-raw').textContent      = fmt(raw);
  document.getElementById('b-pkg').textContent      = fmt(pkg);
  document.getElementById('b-ship').textContent     = fmt(shipping);
  document.getElementById('b-gst-pct').textContent  = gstPct;
  document.getElementById('b-gst').textContent      = fmt(gstAmt);
  document.getElementById('b-comm-pct').textContent = commPct;
  document.getElementById('b-comm').textContent     = fmt(commAmt);
  document.getElementById('b-ret').textContent      = fmt(returnBuffer);
  document.getElementById('b-total').textContent    = fmt(totalCost);

  let insight = '';
  if (profitPct < 15) {
    insight = `<strong>Low margin alert:</strong> Your profit margin of ${profitPct}% is below the recommended 15–20% for sustainable e-commerce.`;
  } else if (dailyOrders > 50) {
    insight = `<strong>High volume target:</strong> You need ${dailyOrders} orders/day to meet your goal. Consider raising margin slightly.`;
  } else if (returnPct > 15) {
    insight = `<strong>High return rate:</strong> A ${returnPct}% return rate adds ₹${returnBuffer.toFixed(2)} per unit to your cost.`;
  } else {
    insight = `<strong>Looking good!</strong> At ${fmt(sellingPrice)} per unit with a ${profitPct}% margin, you need <strong>${dailyOrders} orders/day</strong> to reach ₹${income.toLocaleString('en-IN')}/month.`;
  }
  document.getElementById('insight-text').innerHTML = insight;

  lastCalcState = {
    productName: document.getElementById('prod-name').value.trim() || 'Calculated Product',
    platform: selectedPlatform,
    raw,
    packaging: pkg,
    shipping,
    returns: returnPct,
    gst: gstPct,
    profitMargin: profitPct,
    commission: commPct,
    competitorPrice: document.getElementById('competitor-price').value || null,
    calculatedSellingPrice: Number(sellingPrice.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    netProfit: Number(netProfit.toFixed(2)),
    ordersNeeded
  };
}

// ============================================================
// FEATURE 1: AI SMART PRICING ADVISOR
// ============================================================
async function runAIPricingAdvisor() {
  calculate();
  const btn = document.getElementById('btn-ai-pricing');
  const origHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Analyzing...';

  try {
    const res = await fetch('/api/pricing/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lastCalcState)
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'AI analysis failed');

    const d = json.data;
    document.getElementById('ai-rec-price').textContent = fmt(d.recommendedPrice);
    document.getElementById('ai-psych-price').textContent = fmt(d.psychologicalPrice);
    document.getElementById('ai-est-profit').textContent = fmt(d.estimatedProfitPerUnit);
    document.getElementById('ai-est-margin').textContent = `${d.estimatedMarginPercent}%`;
    document.getElementById('ai-reasoning').textContent = d.reasoning;
    document.getElementById('ai-competitor-note').textContent = d.competitorComparison;
    document.getElementById('ai-risk-badge').textContent = `Risk: ${d.riskLevel}`;

    const list = document.getElementById('ai-suggestions-list');
    list.innerHTML = (d.actionableSuggestions || []).map(item => `<li>${item}</li>`).join('');

    document.getElementById('ai-pricing-card').style.display = 'block';
    showToast('AI Pricing Strategy generated!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = origHtml;
  }
}

// ============================================================
// FEATURE 2: AI PRODUCT DESCRIPTION GENERATOR
// ============================================================
function copyText(text) {
  navigator.clipboard.writeText(text);
  showToast('Copied to clipboard!', 'success');
}

async function generateProductCopy() {
  const productName = document.getElementById('copy-name').value.trim();
  if (!productName) {
    showToast('Please enter a Product Name first.', 'error');
    return;
  }

  const btn = document.getElementById('btn-gen-copy');
  const origHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Writing Copy...';

  try {
    const res = await fetch('/api/product/description', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productName,
        category: document.getElementById('copy-category').value,
        features: document.getElementById('copy-features').value,
        targetAudience: document.getElementById('copy-audience').value,
        tone: document.getElementById('copy-tone').value
      })
    });

    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Failed to generate copy');

    const d = json.data;
    const titlesText = d.titles.join('\n');
    const keywordsText = d.seoKeywords.join(', ');

    document.getElementById('copy-output-area').innerHTML = `
      <div class="ai-box">
        <div class="ai-box-header">
          <span class="ai-box-title">Professional Product Titles</span>
          <button class="copy-btn" onclick='copyText(${JSON.stringify(titlesText)})'>Copy All</button>
        </div>
        <ul style="padding-left:1.1rem; font-size:0.83rem; display:flex; flex-direction:column; gap:5px;">
          ${d.titles.map(t => `<li><strong>${t}</strong></li>`).join('')}
        </ul>
      </div>

      <div class="ai-box">
        <div class="ai-box-header">
          <span class="ai-box-title">Short Description</span>
          <button class="copy-btn" onclick='copyText(${JSON.stringify(d.shortDescription)})'>Copy</button>
        </div>
        <p style="font-size:0.83rem; color:var(--ink-light);">${d.shortDescription}</p>
      </div>

      <div class="ai-box">
        <div class="ai-box-header">
          <span class="ai-box-title">Detailed Marketplace Description</span>
          <button class="copy-btn" onclick='copyText(${JSON.stringify(d.detailedDescription)})'>Copy</button>
        </div>
        <p style="font-size:0.83rem; color:var(--ink-light); white-space:pre-line;">${d.detailedDescription}</p>
      </div>

      <div class="ai-box">
        <div class="ai-box-header">
          <span class="ai-box-title">SEO Keywords</span>
          <button class="copy-btn" onclick='copyText(${JSON.stringify(keywordsText)})'>Copy</button>
        </div>
        <div class="tag-cloud">
          ${d.seoKeywords.map(k => `<span class="tag-pill">${k}</span>`).join('')}
        </div>
      </div>

      <div class="ai-box" style="margin-bottom:0;">
        <div class="ai-box-header">
          <span class="ai-box-title">Marketing &amp; Ad Caption</span>
          <button class="copy-btn" onclick='copyText(${JSON.stringify(d.marketingHook)})'>Copy</button>
        </div>
        <p style="font-size:0.83rem; color:var(--ink-light);">${d.marketingHook}</p>
      </div>
    `;
    showToast('Product descriptions generated!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = origHtml;
  }
}

// ============================================================
// FEATURE 3: AI PRODUCT IMAGE STUDIO
// ============================================================
function handleStudioFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  document.getElementById('studio-selected-name').textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
}

async function processStudioImage() {
  const fileInput = document.getElementById('studio-file-input');
  if (!fileInput.files || !fileInput.files[0]) {
    showToast('Please select a product image first.', 'error');
    return;
  }

  const btn = document.getElementById('btn-process-studio');
  const origHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Removing Background &amp; Studio Lighting...';

  try {
    const formData = new FormData();
    formData.append('image', fileInput.files[0]);

    const res = await fetch('/api/image/studio', {
      method: 'POST',
      body: formData
    });

    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Image studio processing failed');

    document.getElementById('studio-before-img').src = json.data.originalUrl;
    document.getElementById('studio-after-img').src = json.data.processedUrl;
    const dlBtn = document.getElementById('studio-download-btn');
    dlBtn.href = json.data.processedUrl;
    dlBtn.download = json.data.filename;

    document.getElementById('studio-result-grid').style.display = 'grid';
    showToast('1:1 Pure White Studio image ready!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = origHtml;
  }
}

// ============================================================
// FEATURE 4: AI PRODUCT INTELLIGENCE
// ============================================================
async function runProductIntelligence() {
  const fileInput = document.getElementById('intel-image');
  const name = document.getElementById('intel-name').value.trim();
  const notes = document.getElementById('intel-notes').value.trim();

  if (!fileInput.files[0] && !name) {
    showToast('Please upload an image or enter a product name.', 'error');
    return;
  }

  const btn = document.getElementById('btn-run-intel');
  const origHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Analyzing Product...';

  try {
    const formData = new FormData();
    if (fileInput.files[0]) formData.append('image', fileInput.files[0]);
    formData.append('productName', name);
    formData.append('notes', notes);

    const res = await fetch('/api/product/intelligence', {
      method: 'POST',
      body: formData
    });

    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || 'Product intelligence failed');

    const d = json.data;
    document.getElementById('intel-output-area').innerHTML = `
      <div class="ai-box">
        <div class="ai-box-header">
          <span class="ai-box-title" style="color:var(--success);">✔ Verified Visual / Stated Characteristics</span>
          <span class="tag-pill verified">Verified Input</span>
        </div>
        <ul style="padding-left:1.1rem; font-size:0.83rem; color:var(--ink-light);">
          ${(d.verifiedCharacteristics || []).map(c => `<li>${c}</li>`).join('')}
        </ul>
      </div>

      <div class="ai-box">
        <div class="ai-box-header">
          <span class="ai-box-title" style="color:var(--warning);">⚡ AI Market Estimates (Indicative)</span>
          <span class="tag-pill estimate">AI Estimate</span>
        </div>
        <p style="font-size:0.83rem; margin-bottom:6px;"><strong>Suggested Category:</strong> ${d.aiEstimates.suggestedCategory}</p>
        <p style="font-size:0.83rem; margin-bottom:6px;"><strong>Est. Market Price Range:</strong> ${d.aiEstimates.estimatedPriceRangeINR}</p>
        <p style="font-size:0.83rem; margin-bottom:6px;"><strong>Seasonal Demand:</strong> ${d.aiEstimates.seasonalDemand}</p>
        <p style="font-size:0.83rem;"><strong>Target Customers:</strong> ${(d.aiEstimates.targetCustomers || []).join(', ')}</p>
      </div>

      <div class="ai-box">
        <div class="ai-box-header"><span class="ai-box-title">Recommended Product Tags</span></div>
        <div class="tag-cloud">
          ${(d.recommendedTags || []).map(t => `<span class="tag-pill">#${t}</span>`).join('')}
        </div>
      </div>

      <div class="ai-box" style="margin-bottom:0;">
        <div class="ai-box-header"><span class="ai-box-title">Marketplace Listing Suggestions</span></div>
        <ul style="padding-left:1.1rem; font-size:0.82rem; color:var(--ink-light);">
          ${(d.listingSuggestions || []).map(s => `<li>${s}</li>`).join('')}
        </ul>
      </div>
    `;
    showToast('Product intelligence report ready!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = origHtml;
  }
}

// ============================================================
// FEATURE 5: SALES & PROFIT ANALYTICS DASHBOARD (Chart.js)
// ============================================================
async function loadDemoAnalytics() {
  try {
    const res = await fetch('/api/analytics/demo');
    const json = await res.json();
    if (json.success) {
      analyticsProducts = json.products.map(p => ({ ...p, isDemo: true }));
    }
  } catch (err) {
    console.error('Failed to load demo analytics:', err);
  }
}

function resetDemoAnalytics() {
  loadDemoAnalytics().then(() => {
    renderAnalyticsDashboard();
    showToast('Reset to clearly labeled demo dataset.', 'info');
  });
}

function saveCurrentProductToAnalytics() {
  if (!lastCalcState) calculate();
  const units = lastCalcState.ordersNeeded > 0 ? Math.min(lastCalcState.ordersNeeded, 150) : 50;

  analyticsProducts.unshift({
    id: Date.now(),
    name: lastCalcState.productName,
    sellingPrice: lastCalcState.calculatedSellingPrice,
    totalCost: lastCalcState.totalCost,
    unitsSold: units,
    isDemo: false
  });

  showToast(`Added "${lastCalcState.productName}" to Analytics Dashboard!`, 'success');
}

function renderAnalyticsDashboard() {
  let totalRevenue = 0;
  let totalProfit = 0;
  let marginSum = 0;

  const hasUserItems = analyticsProducts.some(p => !p.isDemo);
  const badge = document.getElementById('analytics-data-badge');
  if (hasUserItems) {
    badge.className = 'tag-pill verified';
    badge.textContent = '✔ Includes Your Calculated Products + Demo Items';
  } else {
    badge.className = 'tag-pill estimate';
    badge.textContent = '⚠️ Sample Demo Dataset (Labeled)';
  }

  const tbody = document.getElementById('analytics-table-body');
  tbody.innerHTML = '';

  const labels = [];
  const revData = [];
  const profitData = [];
  const unitsData = [];

  analyticsProducts.forEach(p => {
    const rev = p.sellingPrice * p.unitsSold;
    const prof = (p.sellingPrice - p.totalCost) * p.unitsSold;
    const margin = p.sellingPrice > 0 ? (((p.sellingPrice - p.totalCost) / p.sellingPrice) * 100) : 0;

    totalRevenue += rev;
    totalProfit += prof;
    marginSum += margin;

    labels.push(p.name.length > 18 ? p.name.slice(0, 18) + '…' : p.name);
    revData.push(Math.round(rev));
    profitData.push(Math.round(prof));
    unitsData.push(p.unitsSold);

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${p.name}</strong></td>
      <td>${p.isDemo ? '<span class="tag-pill estimate">Demo Data</span>' : '<span class="tag-pill verified">Your Product</span>'}</td>
      <td>${fmt(p.sellingPrice)}</td>
      <td>${fmt(p.totalCost)}</td>
      <td>${p.unitsSold}</td>
      <td>${fmt(rev)}</td>
      <td style="color:var(--success); font-weight:600;">${fmt(prof)}</td>
      <td>${margin.toFixed(1)}%</td>
    `;
    tbody.appendChild(tr);
  });

  const avgMargin = analyticsProducts.length ? (marginSum / analyticsProducts.length) : 0;

  document.getElementById('kpi-revenue').textContent = '₹' + Math.round(totalRevenue).toLocaleString('en-IN');
  document.getElementById('kpi-profit').textContent = '₹' + Math.round(totalProfit).toLocaleString('en-IN');
  document.getElementById('kpi-products').textContent = analyticsProducts.length;
  document.getElementById('kpi-margin').textContent = avgMargin.toFixed(1) + '%';

  // Render Chart 1: Revenue vs Profit Bar Chart
  const ctx1 = document.getElementById('revenueProfitChart').getContext('2d');
  if (revProfitChartInstance) revProfitChartInstance.destroy();
  revProfitChartInstance = new Chart(ctx1, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Revenue (₹)', data: revData, backgroundColor: '#3a5bef', borderRadius: 6 },
        { label: 'Net Profit (₹)', data: profitData, backgroundColor: '#0e9f6e', borderRadius: 6 }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'bottom' } }
    }
  });

  // Render Chart 2: Sales Performance Line/Doughnut Chart
  const ctx2 = document.getElementById('salesPerformanceChart').getContext('2d');
  if (salesChartInstance) salesChartInstance.destroy();
  salesChartInstance = new Chart(ctx2, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Units Sold',
          data: unitsData,
          borderColor: '#d97706',
          backgroundColor: 'rgba(217, 119, 6, 0.14)',
          fill: true,
          tension: 0.35
        }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'bottom' } }
    }
  });
}

// Preserved Query Form Submission
function submitQuery() {
  const name = document.getElementById('q-name').value.trim();
  const email = document.getElementById('q-email').value.trim();
  const message = document.getElementById('q-message').value.trim();
  if (!name || !email.includes('@') || !message) {
    showToast('Please fill in your name, valid email, and message.', 'error');
    return;
  }
  closeModal('queries-modal');
  showToast('Query sent successfully! We will respond within 24 hours.', 'success');
}

// Initialize App
window.addEventListener('load', async () => {
  calculate();
  checkApiHealth();
  await loadDemoAnalytics();
});
