import { showToast, apiFetch } from './app.js';
import { getUser } from './auth.js';
import { notifySupportViaWhatsApp } from './whatsapp.js';

let tickets = [];
let activeFilter = 'all';
let selectedTicket = null;

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getFilteredTickets() {
  if (activeFilter === 'all') return tickets;
  return tickets.filter(t => t.status === activeFilter);
}

function getStatusCounts() {
  return {
    all: tickets.length,
    open: tickets.filter(t => t.status === 'open').length,
    'in-progress': tickets.filter(t => t.status === 'in-progress').length,
    solved: tickets.filter(t => t.status === 'solved').length,
    closed: tickets.filter(t => t.status === 'closed').length,
  };
}

export function renderTickets() {
  const counts = getStatusCounts();
  return `
    <div class="tickets-page fade-in">
      <div class="page-header">
        <h1>Ticket System</h1>
        <p>Manage and track customer support tickets</p>
      </div>

      <div class="tickets-header">
        <div class="tickets-filters" id="ticket-filters">
          <button class="ticket-filter-btn active" data-filter="all">All (${counts.all})</button>
          <button class="ticket-filter-btn" data-filter="open">Open (${counts.open})</button>
          <button class="ticket-filter-btn" data-filter="in-progress">In Progress (${counts['in-progress']})</button>
          <button class="ticket-filter-btn" data-filter="solved">Solved (${counts.solved})</button>
          <button class="ticket-filter-btn" data-filter="closed">Closed (${counts.closed})</button>
        </div>
        <button class="btn btn-primary" id="create-ticket-btn">
          <i class="fas fa-plus"></i> New Ticket
        </button>
      </div>

      <div class="tickets-list" id="tickets-list">
        <!-- Rendered by JS -->
      </div>

      <!-- Create Ticket Modal -->
      <div class="modal-overlay" id="create-ticket-modal">
        <div class="modal">
          <div class="modal-header">
            <h2>Create New Ticket</h2>
            <button class="modal-close" id="close-create-modal"><i class="fas fa-times"></i></button>
          </div>
          <div class="modal-body">
            <div class="form-group">
              <label class="form-label">Your Name</label>
              <input type="text" class="form-input" id="ticket-name" placeholder="Enter your name">
            </div>
            <div class="form-group">
              <label class="form-label">Email</label>
              <input type="email" class="form-input" id="ticket-email" placeholder="Enter your email">
            </div>
            <div class="form-group">
              <label class="form-label">Subject</label>
              <input type="text" class="form-input" id="ticket-subject" placeholder="Brief description of the issue">
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select class="form-select" id="ticket-category">
                <option value="Technical">Technical</option>
                <option value="Billing">Billing</option>
                <option value="Account">Account</option>
                <option value="Feature Request">Feature Request</option>
                <option value="Feedback">Feedback</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Priority</label>
              <select class="form-select" id="ticket-priority">
                <option value="low">Low</option>
                <option value="medium" selected>Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Description</label>
              <textarea class="form-textarea" id="ticket-description" placeholder="Describe your issue in detail..."></textarea>
            </div>
            <!-- File Upload -->
            <div class="form-group">
              <label class="form-label">Attachments</label>
              <div class="file-upload-area" id="file-upload-area">
                <i class="fas fa-cloud-arrow-up"></i>
                <p>Drag & drop files here or <span class="browse-link">browse</span></p>
                <p style="font-size:0.75rem;color:var(--text-tertiary);margin-top:4px;">Max 10MB · PNG, JPG, PDF, DOC</p>
              </div>
              <input type="file" id="file-input" style="display:none" multiple accept=".png,.jpg,.jpeg,.pdf,.doc,.docx,.txt">
              <div class="file-list" id="file-list"></div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" id="cancel-create-ticket">Cancel</button>
            <button class="btn btn-primary" id="submit-ticket">
              <i class="fas fa-paper-plane"></i> Submit Ticket
            </button>
          </div>
        </div>
      </div>

      <!-- View Ticket Modal -->
      <div class="modal-overlay" id="view-ticket-modal">
        <div class="modal" style="max-width:640px;">
          <div class="modal-header">
            <h2 id="view-ticket-title">Ticket Details</h2>
            <button class="modal-close" id="close-view-modal"><i class="fas fa-times"></i></button>
          </div>
          <div class="modal-body" id="view-ticket-body">
            <!-- Rendered by JS -->
          </div>
          <div class="modal-footer" id="view-ticket-footer">
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderTicketList() {
  const container = document.getElementById('tickets-list');
  if (!container) return;

  const filtered = getFilteredTickets();

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-ticket"></i>
        <h3>No tickets found</h3>
        <p>There are no tickets matching the current filter</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(ticket => `
    <div class="ticket-item" data-id="${ticket.id}">
      <span class="ticket-id">${ticket.id}</span>
      <div class="ticket-info">
        <h4>${ticket.subject}</h4>
        <p>${ticket.customer} · ${ticket.category}</p>
      </div>
      <span class="status-badge ${ticket.status}">
        <span class="status-dot"></span>
        ${ticket.status === 'in-progress' ? 'In Progress' : ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)}
      </span>
      <span class="priority-badge ${ticket.priority}">${ticket.priority}</span>
      <span class="ticket-date">${formatDate(ticket.created)}</span>
    </div>
  `).join('');
}

function openViewTicket(ticketId) {
  const ticket = tickets.find(t => t.id === ticketId);
  if (!ticket) return;
  selectedTicket = ticket;

  const modal = document.getElementById('view-ticket-modal');
  const title = document.getElementById('view-ticket-title');
  const body = document.getElementById('view-ticket-body');
  const footer = document.getElementById('view-ticket-footer');

  title.textContent = ticket.id;

  body.innerHTML = `
    <div class="ticket-detail">
      <div class="ticket-detail-row">
        <span class="ticket-detail-label">Subject</span>
        <span class="ticket-detail-value">${ticket.subject}</span>
      </div>
      <div class="ticket-detail-row">
        <span class="ticket-detail-label">Customer</span>
        <span class="ticket-detail-value">${ticket.customer}</span>
      </div>
      <div class="ticket-detail-row">
        <span class="ticket-detail-label">Email</span>
        <span class="ticket-detail-value">${ticket.email}</span>
      </div>
      <div class="ticket-detail-row">
        <span class="ticket-detail-label">Category</span>
        <span class="ticket-detail-value">${ticket.category}</span>
      </div>
      <div class="ticket-detail-row">
        <span class="ticket-detail-label">Status</span>
        <span class="status-badge ${ticket.status}"><span class="status-dot"></span>${ticket.status === 'in-progress' ? 'In Progress' : ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)}</span>
      </div>
      <div class="ticket-detail-row">
        <span class="ticket-detail-label">Priority</span>
        <span class="priority-badge ${ticket.priority}">${ticket.priority}</span>
      </div>
      <div class="ticket-detail-row">
        <span class="ticket-detail-label">Created</span>
        <span class="ticket-detail-value">${formatDate(ticket.created)}</span>
      </div>
    </div>

    <div style="margin-top:16px;">
      <h4 style="font-size:0.85rem;font-weight:700;margin-bottom:8px;">Description</h4>
      <p style="font-size:0.85rem;color:var(--text-secondary);line-height:1.7;padding:12px;background:var(--bg-tertiary);border-radius:var(--radius-md);">${ticket.description}</p>
    </div>

    <div class="ticket-timeline">
      <h4>Ticket History</h4>
      ${ticket.history.map(h => `
        <div class="timeline-item">
          <div class="timeline-dot" style="background:var(--${h.color}-light);color:var(--${h.color});">
            <i class="fas ${h.icon}"></i>
          </div>
          <div>
            <div class="timeline-text">${h.action}</div>
            <div class="timeline-time">${h.time}</div>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  // Footer actions based on status
  if (ticket.status === 'open' || ticket.status === 'in-progress') {
    footer.innerHTML = `
      <button class="btn btn-secondary" id="update-status-btn">
        <i class="fas fa-arrow-right"></i> ${ticket.status === 'open' ? 'Start Progress' : 'Mark Solved'}
      </button>
      <button class="btn btn-danger btn-sm" id="close-ticket-btn">
        <i class="fas fa-times"></i> Close Ticket
      </button>
    `;

    document.getElementById('update-status-btn')?.addEventListener('click', async () => {
      const nextStatus = ticket.status === 'open' ? 'in-progress' : 'solved';
      const actionText = ticket.status === 'open' ? 'Status changed to In Progress' : 'Marked as solved';
      try {
        const res = await apiFetch(`/api/tickets/${ticket.id}/status`, {
          method: 'PUT',
          body: JSON.stringify({ status: nextStatus, action: actionText })
        });
        const updatedTicket = await res.json();
        const idx = tickets.findIndex(t => t.id === ticket.id);
        if (idx !== -1) tickets[idx] = updatedTicket;
        showToast(`Ticket ${ticket.id} updated`, 'success');
        modal.classList.remove('active');
        renderTicketList();
        updateFilterCounts();
      } catch (err) {
        showToast('Failed to update ticket', 'error');
      }
    });

    document.getElementById('close-ticket-btn')?.addEventListener('click', async () => {
      try {
        const res = await apiFetch(`/api/tickets/${ticket.id}/status`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'closed', action: 'Ticket closed' })
        });
        const updatedTicket = await res.json();
        const idx = tickets.findIndex(t => t.id === ticket.id);
        if (idx !== -1) tickets[idx] = updatedTicket;
        showToast(`Ticket ${ticket.id} closed`, 'info');
        modal.classList.remove('active');
        renderTicketList();
        updateFilterCounts();
      } catch (err) {
        showToast('Failed to close ticket', 'error');
      }
    });
  } else {
    footer.innerHTML = `<span style="font-size:0.82rem;color:var(--text-tertiary);">This ticket is ${ticket.status}</span>`;
  }

  modal.classList.add('active');
}

function updateFilterCounts() {
  const counts = getStatusCounts();
  document.querySelectorAll('.ticket-filter-btn').forEach(btn => {
    const filter = btn.dataset.filter;
    const count = counts[filter] || 0;
    const label = filter === 'all' ? 'All' : filter === 'in-progress' ? 'In Progress' : filter.charAt(0).toUpperCase() + filter.slice(1);
    btn.textContent = `${label} (${count})`;
  });
}

let uploadedFiles = [];

export async function initTickets() {
  // Prefill user details in ticket modal
  const user = getUser();
  if (user) {
    const nameInput = document.getElementById('ticket-name');
    const emailInput = document.getElementById('ticket-email');
    if (nameInput) {
      nameInput.value = user.name;
      nameInput.disabled = true;
    }
    if (emailInput) {
      emailInput.value = user.email;
      emailInput.disabled = true;
    }
  }

  // Fetch tickets from backend
  try {
    const res = await apiFetch('/api/tickets');
    tickets = await res.json();
  } catch (err) {
    console.error('Failed to fetch tickets:', err);
  }

  renderTicketList();

  // Filter buttons
  document.getElementById('ticket-filters')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.ticket-filter-btn');
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    document.querySelectorAll('.ticket-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderTicketList();
  });

  // Click ticket to view
  document.getElementById('tickets-list')?.addEventListener('click', (e) => {
    const item = e.target.closest('.ticket-item');
    if (!item) return;
    openViewTicket(item.dataset.id);
  });

  // Create ticket modal
  const createBtn = document.getElementById('create-ticket-btn');
  const createModal = document.getElementById('create-ticket-modal');
  const closeCreateModal = document.getElementById('close-create-modal');
  const cancelCreate = document.getElementById('cancel-create-ticket');

  createBtn?.addEventListener('click', () => createModal.classList.add('active'));
  closeCreateModal?.addEventListener('click', () => createModal.classList.remove('active'));
  cancelCreate?.addEventListener('click', () => createModal.classList.remove('active'));

  // View ticket modal close
  const viewModal = document.getElementById('view-ticket-modal');
  document.getElementById('close-view-modal')?.addEventListener('click', () => viewModal.classList.remove('active'));

  // Close modals on overlay click
  [createModal, viewModal].forEach(modal => {
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });
  });

  // File upload
  const fileUploadArea = document.getElementById('file-upload-area');
  const fileInput = document.getElementById('file-input');
  const fileList = document.getElementById('file-list');

  fileUploadArea?.addEventListener('click', () => fileInput.click());

  fileUploadArea?.addEventListener('dragover', (e) => {
    e.preventDefault();
    fileUploadArea.classList.add('dragover');
  });

  fileUploadArea?.addEventListener('dragleave', () => {
    fileUploadArea.classList.remove('dragover');
  });

  fileUploadArea?.addEventListener('drop', (e) => {
    e.preventDefault();
    fileUploadArea.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
  });

  fileInput?.addEventListener('change', (e) => {
    handleFiles(e.target.files);
  });

  function handleFiles(files) {
    Array.from(files).forEach(file => {
      if (file.size > 10 * 1024 * 1024) {
        showToast(`File "${file.name}" exceeds 10MB limit`, 'warning');
        return;
      }
      uploadedFiles.push(file);
    });
    renderFileList();
  }

  function renderFileList() {
    if (!fileList) return;
    fileList.innerHTML = uploadedFiles.map((file, i) => `
      <div class="file-item">
        <i class="fas fa-file"></i>
        <span class="file-name">${file.name}</span>
        <span class="file-size">${(file.size / 1024).toFixed(1)} KB</span>
        <span class="file-remove" data-idx="${i}"><i class="fas fa-times"></i></span>
      </div>
    `).join('');

    fileList.querySelectorAll('.file-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(btn.dataset.idx);
        uploadedFiles.splice(idx, 1);
        renderFileList();
      });
    });
  }

  // Submit ticket
  document.getElementById('submit-ticket')?.addEventListener('click', async () => {
    const subject = document.getElementById('ticket-subject').value.trim();
    const category = document.getElementById('ticket-category').value;
    const priority = document.getElementById('ticket-priority').value;
    const description = document.getElementById('ticket-description').value.trim();

    if (!subject || !description) {
      showToast('Please fill in all required fields', 'warning');
      return;
    }

    const submitBtn = document.getElementById('submit-ticket');
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
    submitBtn.disabled = true;

    try {
      const res = await apiFetch('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, description, category, priority })
      });
      const newTicket = await res.json();
      tickets.unshift(newTicket);
      uploadedFiles = [];

      // Reset form
      ['ticket-subject', 'ticket-description'].forEach(id => {
        document.getElementById(id).value = '';
      });
      if (fileList) fileList.innerHTML = '';

      createModal.classList.remove('active');
      showToast(`Ticket ${newTicket.id} created successfully!`, 'success');

      const user = getUser();
      const ticketText = [
        `Ticket: ${newTicket.id}`,
        `Subject: ${subject}`,
        `Category: ${category}`,
        `Priority: ${priority}`,
        '',
        description,
      ].join('\n');
      await notifySupportViaWhatsApp({ user, message: ticketText, type: 'Support Ticket' });

      renderTicketList();
      updateFilterCounts();
    } catch (err) {
      showToast('Failed to submit ticket', 'error');
    } finally {
      submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Ticket';
      submitBtn.disabled = false;
    }
  });
}
