// ============================================
// SupportAI — Smart FAQ Page
// ============================================

import { getUser } from './auth.js';
import { showToast, apiFetch } from './app.js';
import { isSuperAdmin } from './roles.js';

let faqData = [];
let activeCategory = 'All';
let searchQuery = '';
let currentFaqId = null;

function filterFAQs() {
  return faqData.filter(faq => {
    const matchesCategory = activeCategory === 'All' || faq.category === activeCategory;
    const matchesSearch = !searchQuery || 
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) || 
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });
}

export function renderFAQ() {
  const user = getUser();
  const isAdmin = user && isSuperAdmin(user.role);

  return `
    <div class="faq-page fade-in">
      <div class="page-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px;">
        <div>
          <h1>Smart FAQ</h1>
          <p>Find instant answers with AI-powered search and suggestions</p>
        </div>
        ${isAdmin ? `
          <button class="btn btn-primary" id="add-faq-btn">
            <i class="fas fa-plus"></i> Add FAQ
          </button>
        ` : ''}
      </div>

      <!-- Search -->
      <div class="faq-search">
        <div class="faq-search-input">
          <i class="fas fa-search"></i>
          <input type="text" placeholder="Search for answers..." id="faq-search-input">
        </div>
      </div>

      <!-- AI Suggested -->
      <div class="faq-suggested">
        <div class="faq-suggested-header">
          <i class="fas fa-wand-magic-sparkles"></i>
          AI Suggested Questions
        </div>
        <div class="faq-suggested-list" id="faq-suggestions">
          <button class="faq-suggested-item" data-q="What is SupportAI?">What is SupportAI?</button>
          <button class="faq-suggested-item" data-q="pricing plans">Pricing plans</button>
          <button class="faq-suggested-item" data-q="multiple languages">Multi-language support</button>
          <button class="faq-suggested-item" data-q="reset password">Reset password</button>
          <button class="faq-suggested-item" data-q="GDPR">GDPR compliance</button>
          <button class="faq-suggested-item" data-q="integrate">Integrations</button>
        </div>
      </div>

      <!-- Categories -->
      <div class="faq-categories" id="faq-categories">
        <!-- Rendered dynamically -->
      </div>

      <!-- FAQ List -->
      <div class="faq-list" id="faq-list">
        <!-- Rendered by JS -->
      </div>

      <!-- FAQ Add/Edit Modal (rendered only for Admin for safety/logic, or always rendered but only usable by admin) -->
      ${isAdmin ? `
        <div class="modal-overlay" id="faq-modal">
          <div class="modal" style="max-width:500px;">
            <div class="modal-header">
              <h2 id="faq-modal-title">Add FAQ</h2>
              <button class="modal-close" id="close-faq-modal"><i class="fas fa-times"></i></button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">Category</label>
                <input type="text" class="form-input" id="faq-form-category" placeholder="e.g. General, Pricing, Technical">
              </div>
              <div class="form-group">
                <label class="form-label">Question</label>
                <input type="text" class="form-input" id="faq-form-question" placeholder="Enter the question">
              </div>
              <div class="form-group">
                <label class="form-label">Answer</label>
                <textarea class="form-textarea" id="faq-form-answer" placeholder="Enter the answer..." rows="5"></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" id="cancel-faq">Cancel</button>
              <button class="btn btn-primary" id="save-faq-btn">Save FAQ</button>
            </div>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderCategories(faqs) {
  const container = document.getElementById('faq-categories');
  if (!container) return;
  const cats = ['All', ...new Set(faqs.map(f => f.category))];
  container.innerHTML = cats.map(cat => `
    <button class="faq-category ${cat === activeCategory ? 'active' : ''}" data-category="${cat}">${cat}</button>
  `).join('');
}

function renderFAQList() {
  const container = document.getElementById('faq-list');
  if (!container) return;

  const filtered = filterFAQs();
  const user = getUser();
  const isAdmin = user && isSuperAdmin(user.role);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-search"></i>
        <h3>No results found</h3>
        <p>Try a different search term or browse by category</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(faq => `
    <div class="faq-item" data-id="${faq.id}">
      <div class="faq-question">
        <span>${faq.question} <span class="faq-category-tag">${faq.category}</span></span>
        <div style="display:flex; align-items:center; gap:8px;">
          ${isAdmin ? `
            <button class="btn btn-xs btn-ghost faq-edit-action" data-id="${faq.id}" title="Edit FAQ" style="padding:4px 8px;">
              <i class="fas fa-edit" style="color:var(--primary-500); font-size: 0.9rem;"></i>
            </button>
            <button class="btn btn-xs btn-ghost faq-delete-action" data-id="${faq.id}" title="Delete FAQ" style="padding:4px 8px;">
              <i class="fas fa-trash-alt" style="color:var(--danger-500); font-size: 0.9rem;"></i>
            </button>
          ` : ''}
          <i class="fas fa-chevron-down faq-chevron"></i>
        </div>
      </div>
      <div class="faq-answer">
        <p>${faq.answer}</p>
      </div>
    </div>
  `).join('');

  // Attach toggle events
  container.querySelectorAll('.faq-question').forEach(q => {
    q.addEventListener('click', (e) => {
      // If clicked inside action buttons, do not toggle accordion
      if (e.target.closest('.faq-edit-action') || e.target.closest('.faq-delete-action')) {
        return;
      }
      const item = q.parentElement;
      const wasActive = item.classList.contains('active');
      container.querySelectorAll('.faq-item.active').forEach(i => i.classList.remove('active'));
      if (!wasActive) item.classList.add('active');
    });
  });

  // Attach edit/delete events if admin
  if (isAdmin) {
    container.querySelectorAll('.faq-edit-action').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.id);
        openFaqModal(id);
      });
    });

    container.querySelectorAll('.faq-delete-action').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.id);
        deleteFaq(id);
      });
    });
  }
}

function openFaqModal(id = null) {
  currentFaqId = id;
  const modal = document.getElementById('faq-modal');
  const title = document.getElementById('faq-modal-title');
  const catInput = document.getElementById('faq-form-category');
  const qInput = document.getElementById('faq-form-question');
  const aInput = document.getElementById('faq-form-answer');

  if (!modal || !title || !catInput || !qInput || !aInput) return;

  if (id) {
    title.textContent = 'Edit FAQ';
    const faq = faqData.find(f => f.id === id);
    if (faq) {
      catInput.value = faq.category;
      qInput.value = faq.question;
      aInput.value = faq.answer;
    }
  } else {
    title.textContent = 'Add FAQ';
    catInput.value = '';
    qInput.value = '';
    aInput.value = '';
  }
  
  modal.classList.add('active');
}

function closeFaqModal() {
  const modal = document.getElementById('faq-modal');
  modal?.classList.remove('active');
}

async function saveFaq() {
  const category = document.getElementById('faq-form-category').value.trim();
  const question = document.getElementById('faq-form-question').value.trim();
  const answer = document.getElementById('faq-form-answer').value.trim();

  if (!category || !question || !answer) {
    showToast('Please fill in all fields', 'warning');
    return;
  }

  const url = currentFaqId ? `/api/faqs/${currentFaqId}` : '/api/faqs';
  const method = currentFaqId ? 'PUT' : 'POST';

  try {
    const res = await apiFetch(url, {
      method,
      body: JSON.stringify({ category, question, answer })
    });
    const saved = await res.json();
    
    if (currentFaqId) {
      const idx = faqData.findIndex(f => f.id === currentFaqId);
      if (idx !== -1) faqData[idx] = saved;
      showToast('FAQ updated successfully', 'success');
    } else {
      faqData.push(saved);
      showToast('FAQ created successfully', 'success');
    }

    closeFaqModal();
    renderCategories(faqData);
    renderFAQList();
  } catch (err) {
    showToast('Failed to save FAQ', 'error');
  }
}

async function deleteFaq(id) {
  if (!confirm('Are you sure you want to delete this FAQ?')) return;

  try {
    await apiFetch(`/api/faqs/${id}`, { method: 'DELETE' });
    faqData = faqData.filter(f => f.id !== id);
    showToast('FAQ deleted successfully', 'success');
    renderCategories(faqData);
    renderFAQList();
  } catch (err) {
    showToast('Failed to delete FAQ', 'error');
  }
}

export async function initFAQ() {
  // Load FAQs from API
  try {
    const res = await apiFetch('/api/faqs');
    faqData = await res.json();
  } catch (err) {
    console.error('Failed to load FAQs:', err);
  }

  renderCategories(faqData);
  renderFAQList();

  const user = getUser();
  const isAdmin = user && isSuperAdmin(user.role);

  if (isAdmin) {
    // Add FAQ button
    document.getElementById('add-faq-btn')?.addEventListener('click', () => {
      openFaqModal();
    });

    // Save button
    document.getElementById('save-faq-btn')?.addEventListener('click', () => {
      saveFaq();
    });

    // Cancel buttons
    document.getElementById('cancel-faq')?.addEventListener('click', closeFaqModal);
    document.getElementById('close-faq-modal')?.addEventListener('click', closeFaqModal);
    
    const modal = document.getElementById('faq-modal');
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeFaqModal();
    });
  }

  // Search
  const searchInput = document.getElementById('faq-search-input');
  let debounceTimer;
  searchInput?.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      searchQuery = e.target.value;
      renderFAQList();
    }, 250);
  });

  // Category filters
  document.getElementById('faq-categories')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.faq-category');
    if (!btn) return;
    activeCategory = btn.dataset.category;
    document.querySelectorAll('.faq-category').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderFAQList();
  });

  // AI Suggestions
  document.getElementById('faq-suggestions')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.faq-suggested-item');
    if (!btn) return;
    const query = btn.dataset.q;
    if (searchInput) searchInput.value = query;
    searchQuery = query;
    renderFAQList();
  });
}
