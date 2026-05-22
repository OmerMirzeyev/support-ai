// ============================================
// SupportAI — Complaint Analyzer Page
// ============================================

import { showToast, apiFetch } from './app.js';

const sampleComplaints = [
  "I've been waiting for 3 weeks for my order and still haven't received it. This is completely unacceptable! I want a full refund immediately. Your customer service is terrible and I'll never order from you again.",
  "The product quality is okay but the packaging was slightly damaged. It would be nice if you could improve the packaging for fragile items. Overall I'm satisfied with the purchase.",
  "I absolutely love this product! It exceeded my expectations in every way. The quality is outstanding and the delivery was super fast. Will definitely recommend to friends!",
  "My account was charged twice for the same order. I've tried contacting support multiple times but no one is responding. This is fraud and I'm considering filing a complaint with consumer protection.",
  "The app keeps crashing whenever I try to access the settings page. I've tried reinstalling but the issue persists. Using iPhone 14 with iOS 17. Please fix this bug."
];

let analysisResult = null;
let sentimentChart = null;
let categoryChart = null;


export function renderAnalyzer() {
  return `
    <div class="analyzer-page fade-in">
      <div class="page-header">
        <h1>Complaint Analyzer</h1>
        <p>AI-powered sentiment analysis, categorization, and priority detection</p>
      </div>

      <div class="analyzer-layout">
        <!-- Input Section -->
        <div>
          <div class="analyzer-input-card">
            <h3><i class="fas fa-pen-to-square"></i> Customer Complaint</h3>
            <textarea class="analyzer-textarea" id="complaint-input" placeholder="Paste or type a customer complaint here to analyze..."></textarea>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;">
              <span style="font-size:0.78rem;color:var(--text-tertiary);" id="char-count">0 characters · 0 words</span>
            </div>
            <div class="analyzer-actions">
              <button class="btn btn-primary" id="analyze-btn">
                <i class="fas fa-wand-magic-sparkles"></i> Analyze
              </button>
              <button class="btn btn-secondary" id="clear-analysis-btn">
                <i class="fas fa-eraser"></i> Clear
              </button>
            </div>
          </div>

          <!-- Sample Complaints -->
          <div class="card" style="margin-top:16px;">
            <div class="card-header">
              <span class="card-title">Sample Complaints</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;" id="sample-complaints">
              ${sampleComplaints.map((s, i) => `
                <button class="btn btn-ghost" style="text-align:left;padding:8px 12px;font-size:0.8rem;justify-content:flex-start;" data-idx="${i}">
                  <i class="fas fa-file-lines" style="margin-right:6px;color:var(--primary-500);"></i>
                  ${s.substring(0, 80)}...
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Results Section -->
        <div class="analyzer-results" id="analyzer-results">
          <div class="empty-state" style="padding:60px 24px;">
            <i class="fas fa-magnifying-glass-chart"></i>
            <h3>No Analysis Yet</h3>
            <p>Enter a customer complaint and click "Analyze" to see AI-powered insights</p>
          </div>
        </div>
      </div>

      <!-- Charts Section -->
      <div class="grid-2" style="margin-top:20px;" id="charts-section" style="display:none;">
        <div class="analyzer-chart-card" id="sentiment-chart-card" style="display:none;">
          <h3><i class="fas fa-chart-pie" style="color:var(--primary-500);margin-right:8px;"></i>Sentiment Distribution</h3>
          <div class="chart-container">
            <canvas id="sentiment-chart"></canvas>
          </div>
        </div>
        <div class="analyzer-chart-card" id="category-chart-card" style="display:none;">
          <h3><i class="fas fa-chart-bar" style="color:var(--primary-500);margin-right:8px;"></i>Category Breakdown</h3>
          <div class="chart-container">
            <canvas id="category-chart"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderResults(result) {
  const container = document.getElementById('analyzer-results');
  if (!container) return;

  const { sentiment, categories, priority } = result;

  container.innerHTML = `
    <!-- Sentiment Card -->
    <div class="analyzer-result-card scale-in">
      <div class="analyzer-result-header">
        <div class="analyzer-result-icon" style="background:${sentiment.sentimentColor === 'negative' ? 'var(--error-light)' : sentiment.sentimentColor === 'positive' ? 'var(--success-light)' : 'var(--warning-light)'};color:${sentiment.sentimentColor === 'negative' ? 'var(--error)' : sentiment.sentimentColor === 'positive' ? 'var(--success)' : 'var(--warning)'};">
          <i class="fas ${sentiment.sentimentColor === 'negative' ? 'fa-face-frown' : sentiment.sentimentColor === 'positive' ? 'fa-face-smile' : 'fa-face-meh'}"></i>
        </div>
        <div>
          <div class="analyzer-result-title">Sentiment Analysis</div>
          <div class="analyzer-result-label">AI-detected emotional tone</div>
        </div>
      </div>
      
      <div style="margin-bottom:8px;">
        <div class="sentiment-label">
          <span style="color:var(--success);">Positive</span>
          <span class="percentage">${sentiment.positive}%</span>
        </div>
        <div class="sentiment-bar"><div class="sentiment-bar-fill positive" style="width:${sentiment.positive}%;"></div></div>
      </div>
      <div style="margin-bottom:8px;">
        <div class="sentiment-label">
          <span style="color:var(--warning);">Neutral</span>
          <span class="percentage">${sentiment.neutral}%</span>
        </div>
        <div class="sentiment-bar"><div class="sentiment-bar-fill neutral" style="width:${sentiment.neutral}%;"></div></div>
      </div>
      <div>
        <div class="sentiment-label">
          <span style="color:var(--error);">Negative</span>
          <span class="percentage">${sentiment.negative}%</span>
        </div>
        <div class="sentiment-bar"><div class="sentiment-bar-fill negative" style="width:${sentiment.negative}%;"></div></div>
      </div>
    </div>

    <!-- Category Card -->
    <div class="analyzer-result-card scale-in" style="animation-delay:0.1s;">
      <div class="analyzer-result-header">
        <div class="analyzer-result-icon" style="background:var(--info-light);color:var(--info);">
          <i class="fas fa-tags"></i>
        </div>
        <div>
          <div class="analyzer-result-title">Complaint Categories</div>
          <div class="analyzer-result-label">AI-detected complaint types</div>
        </div>
      </div>
      <div class="category-tags">
        ${categories.map(c => `<span class="category-tag active">${c}</span>`).join('')}
      </div>
    </div>

    <!-- Priority Card -->
    <div class="analyzer-result-card scale-in" style="animation-delay:0.2s;">
      <div class="analyzer-result-header">
        <div class="analyzer-result-icon" style="background:${priority.class === 'high' ? 'var(--error-light)' : priority.class === 'medium' ? 'var(--warning-light)' : 'var(--success-light)'};color:${priority.class === 'high' ? 'var(--error)' : priority.class === 'medium' ? 'var(--warning)' : 'var(--success)'};">
          <i class="fas fa-flag"></i>
        </div>
        <div>
          <div class="analyzer-result-title">Priority Level</div>
          <div class="analyzer-result-label">Recommended response urgency</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:4px;">
        <span class="priority-badge ${priority.class}">${priority.level}</span>
        <span style="font-size:0.82rem;color:var(--text-secondary);">Urgency score: ${priority.score}/100</span>
      </div>
      <div class="sentiment-bar" style="margin-top:10px;">
        <div class="sentiment-bar-fill ${priority.class === 'high' ? 'negative' : priority.class === 'medium' ? 'neutral' : 'positive'}" style="width:${priority.score}%;"></div>
      </div>
    </div>

    <!-- Stats Card -->
    <div class="analyzer-result-card scale-in" style="animation-delay:0.3s;">
      <div class="analyzer-result-header">
        <div class="analyzer-result-icon" style="background:var(--primary-50);color:var(--primary-600);">
          <i class="fas fa-chart-simple"></i>
        </div>
        <div>
          <div class="analyzer-result-title">Text Statistics</div>
          <div class="analyzer-result-label">Document analysis metrics</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:4px;">
        <div style="text-align:center;padding:8px;background:var(--bg-tertiary);border-radius:var(--radius-md);">
          <div style="font-size:1.25rem;font-weight:800;color:var(--primary-600);">${result.wordCount}</div>
          <div style="font-size:0.75rem;color:var(--text-tertiary);">Words</div>
        </div>
        <div style="text-align:center;padding:8px;background:var(--bg-tertiary);border-radius:var(--radius-md);">
          <div style="font-size:1.25rem;font-weight:800;color:var(--primary-600);">${result.characterCount}</div>
          <div style="font-size:0.75rem;color:var(--text-tertiary);">Characters</div>
        </div>
      </div>
    </div>
  `;
}

function renderCharts(result) {
  const sentCard = document.getElementById('sentiment-chart-card');
  const catCard = document.getElementById('category-chart-card');
  if (sentCard) sentCard.style.display = 'block';
  if (catCard) catCard.style.display = 'block';

  // Destroy previous charts
  if (sentimentChart) sentimentChart.destroy();
  if (categoryChart) categoryChart.destroy();

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#8b949e' : '#6b7280';

  // Sentiment Pie Chart
  const sentCtx = document.getElementById('sentiment-chart');
  if (sentCtx) {
    sentimentChart = new Chart(sentCtx, {
      type: 'doughnut',
      data: {
        labels: ['Positive', 'Neutral', 'Negative'],
        datasets: [{
          data: [result.sentiment.positive, result.sentiment.neutral, result.sentiment.negative],
          backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
          borderWidth: 0,
          hoverOffset: 8,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: textColor, padding: 16, usePointStyle: true, pointStyleWidth: 10, font: { family: 'Inter', size: 12 } }
          }
        },
        cutout: '65%',
      }
    });
  }

  // Category Bar Chart
  const catCtx = document.getElementById('category-chart');
  if (catCtx) {
    categoryChart = new Chart(catCtx, {
      type: 'bar',
      data: {
        labels: result.categories,
        datasets: [{
          label: 'Relevance',
          data: result.categories.map(() => Math.floor(Math.random() * 40) + 60),
          backgroundColor: 'rgba(59, 130, 246, 0.7)',
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { family: 'Inter', size: 11 } }
          },
          y: {
            beginAtZero: true,
            max: 100,
            grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' },
            ticks: { color: textColor, font: { family: 'Inter', size: 11 } }
          }
        }
      }
    });
  }
}

export function initAnalyzer() {
  const input = document.getElementById('complaint-input');
  const analyzeBtn = document.getElementById('analyze-btn');
  const clearBtn = document.getElementById('clear-analysis-btn');
  const charCount = document.getElementById('char-count');

  // Character count
  input?.addEventListener('input', () => {
    const text = input.value;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    charCount.textContent = `${text.length} characters · ${words} words`;
  });

  // Analyze
  analyzeBtn?.addEventListener('click', async () => {
    const text = input.value.trim();
    if (!text) {
      showToast('Please enter a complaint text to analyze', 'warning');
      return;
    }

    analyzeBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
    analyzeBtn.disabled = true;

    try {
      const res = await apiFetch('/api/analyze', {
        method: 'POST',
        body: JSON.stringify({ text })
      });
      analysisResult = await res.json();
      renderResults(analysisResult);
      renderCharts(analysisResult);
      showToast('Analysis complete!', 'success');
    } catch (err) {
      showToast('Failed to analyze complaint', 'error');
    } finally {
      analyzeBtn.innerHTML = '<i class="fas fa-wand-magic-sparkles"></i> Analyze';
      analyzeBtn.disabled = false;
    }
  });

  // Clear
  clearBtn?.addEventListener('click', () => {
    input.value = '';
    charCount.textContent = '0 characters · 0 words';
    const resultsContainer = document.getElementById('analyzer-results');
    if (resultsContainer) {
      resultsContainer.innerHTML = `
        <div class="empty-state" style="padding:60px 24px;">
          <i class="fas fa-magnifying-glass-chart"></i>
          <h3>No Analysis Yet</h3>
          <p>Enter a customer complaint and click "Analyze" to see AI-powered insights</p>
        </div>
      `;
    }
    const sentCard = document.getElementById('sentiment-chart-card');
    const catCard = document.getElementById('category-chart-card');
    if (sentCard) sentCard.style.display = 'none';
    if (catCard) catCard.style.display = 'none';
    if (sentimentChart) { sentimentChart.destroy(); sentimentChart = null; }
    if (categoryChart) { categoryChart.destroy(); categoryChart = null; }
  });

  // Sample complaints
  document.getElementById('sample-complaints')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-idx]');
    if (!btn) return;
    const idx = parseInt(btn.dataset.idx);
    input.value = sampleComplaints[idx];
    input.dispatchEvent(new Event('input'));
  });
}
