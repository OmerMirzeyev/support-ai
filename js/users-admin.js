// ============================================
// SupportAI — Admin User Management
// ============================================

import { apiFetch, showToast } from './app.js';
import { getUser } from './auth.js';

let usersList = [];
let editingUserId = null;

export function renderUsersAdmin(fullPage = false) {
  const wrapperClass = fullPage ? 'users-admin-page fade-in' : 'users-management-block';
  const header = fullPage
    ? `<div class="page-header">
        <h1>User Management</h1>
        <p>View, edit and delete all registered users</p>
      </div>`
    : '';

  return `
    <div class="${wrapperClass}">
      ${header}
      <div class="dash-chart-card users-management">
        <div class="dash-chart-header">
          <span class="dash-chart-title"><i class="fas fa-users-cog"></i> All Users</span>
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="users-count-badge" id="users-count-badge">0 users</span>
            <button type="button" class="btn btn-sm btn-ghost" id="refresh-users-btn" title="Refresh">
              <i class="fas fa-sync-alt"></i> Refresh
            </button>
          </div>
        </div>
        <div class="users-table-wrap">
          <table class="users-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody id="users-table-body">
              <tr><td colspan="6" class="users-loading">Loading users...</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="modal-overlay" id="user-edit-modal">
        <div class="modal" style="max-width:480px;" role="dialog" aria-modal="true">
          <form id="user-edit-form" novalidate>
            <div class="modal-header">
              <h2 id="user-modal-title">Edit User</h2>
              <button type="button" class="modal-close" id="close-user-modal" aria-label="Close"><i class="fas fa-times"></i></button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label" for="edit-user-name">Full Name</label>
                <input type="text" class="form-input" id="edit-user-name" placeholder="Full name" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="edit-user-email">Email</label>
                <input type="email" class="form-input" id="edit-user-email" placeholder="email@example.com" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="edit-user-phone">WhatsApp / Phone</label>
                <input type="tel" class="form-input" id="edit-user-phone" placeholder="994503094773">
              </div>
              <div class="form-group">
                <label class="form-label" for="edit-user-role">Role</label>
                <select class="form-select" id="edit-user-role">
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="edit-user-password">New Password <span style="font-weight:400;color:var(--text-tertiary);">(optional)</span></label>
                <input type="password" class="form-input" id="edit-user-password" placeholder="Leave blank to keep current" autocomplete="new-password">
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="cancel-user-edit">Cancel</button>
              <button type="submit" class="btn btn-primary" id="save-user-edit">
                <i class="fas fa-save"></i> Save Changes
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;
}

function formatPhoneDisplay(phone) {
  if (!phone) return '—';
  const p = String(phone);
  if (p.length === 12 && p.startsWith('994')) {
    return `+${p.slice(0, 3)} ${p.slice(3, 5)} ${p.slice(5, 8)} ${p.slice(8, 10)} ${p.slice(10)}`;
  }
  return `+${p}`;
}

function renderUsersTable() {
  const tbody = document.getElementById('users-table-body');
  const badge = document.getElementById('users-count-badge');
  const currentUser = getUser();

  if (!tbody) return;

  if (badge) {
    badge.textContent = `${usersList.length} user${usersList.length === 1 ? '' : 's'}`;
  }

  if (usersList.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="users-empty">No users found</td></tr>';
    return;
  }

  tbody.innerHTML = usersList.map(user => {
    const isSelf = currentUser?.id === user.id;
    return `
      <tr data-user-id="${user.id}">
        <td><code style="font-size:0.75rem;">${user.id}</code></td>
        <td>
          <div class="user-cell-name">
            <span class="user-avatar-sm">${user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}</span>
            <span>${user.name}${isSelf ? ' <em class="user-you">(you)</em>' : ''}</span>
          </div>
        </td>
        <td>${user.email}</td>
        <td>${formatPhoneDisplay(user.phone)}</td>
        <td><span class="role-badge ${user.role}">${user.role}</span></td>
        <td class="users-actions">
          <button type="button" class="btn btn-sm btn-ghost user-edit-btn" data-id="${user.id}" title="Edit">
            <i class="fas fa-pen"></i>
          </button>
          <button type="button" class="btn btn-sm btn-danger user-delete-btn" data-id="${user.id}" title="Delete" ${isSelf ? 'disabled' : ''}>
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function openEditUserModal(userId) {
  const user = usersList.find(u => u.id === userId);
  if (!user) return;

  editingUserId = userId;
  const modal = document.getElementById('user-edit-modal');
  const title = document.getElementById('user-modal-title');
  const nameInput = document.getElementById('edit-user-name');
  const emailInput = document.getElementById('edit-user-email');
  const phoneInput = document.getElementById('edit-user-phone');
  const roleInput = document.getElementById('edit-user-role');
  const passwordInput = document.getElementById('edit-user-password');

  if (!modal || !nameInput || !emailInput) return;

  if (title) title.textContent = `Edit — ${user.name}`;
  nameInput.value = user.name;
  emailInput.value = user.email;
  phoneInput.value = user.phone || '';
  roleInput.value = user.role;
  passwordInput.value = '';
  modal.classList.add('active');
}

function closeEditUserModal() {
  editingUserId = null;
  document.getElementById('user-edit-modal')?.classList.remove('active');
}

export async function loadUsers() {
  const tbody = document.getElementById('users-table-body');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="6" class="users-loading">Loading users...</td></tr>';
  }

  try {
    const res = await apiFetch('/api/users');
    usersList = await res.json();
    if (!Array.isArray(usersList)) {
      throw new Error('Invalid response from server');
    }
    renderUsersTable();
  } catch (err) {
    const msg = err.message || 'Failed to load users';
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" class="users-empty">${msg}<br><small style="opacity:0.8;">Restart server: npm start</small></td></tr>`;
    }
    showToast(msg, 'error');
  }
}

async function saveUserEdit() {
  if (!editingUserId) {
    showToast('No user selected for editing', 'warning');
    return;
  }

  const nameInput = document.getElementById('edit-user-name');
  const emailInput = document.getElementById('edit-user-email');
  const phoneInput = document.getElementById('edit-user-phone');
  const roleInput = document.getElementById('edit-user-role');
  const passwordInput = document.getElementById('edit-user-password');
  const saveBtn = document.getElementById('save-user-edit');

  if (!nameInput || !emailInput || !saveBtn) {
    showToast('Edit form not found. Refresh the page.', 'error');
    return;
  }

  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const phone = (phoneInput?.value || '').trim();
  const role = roleInput?.value || 'user';
  const password = passwordInput?.value || '';

  if (!name || !email) {
    showToast('Name and email are required', 'warning');
    return;
  }

  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits && (phoneDigits.length < 7 || phoneDigits.length > 15)) {
    showToast('Enter a valid phone number (7–15 digits) or leave empty', 'warning');
    return;
  }

  const defaultBtnHtml = '<i class="fas fa-save"></i> Save Changes';
  saveBtn.disabled = true;
  saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

  try {
    const body = { name, email, phone: phoneDigits, role };
    if (password.trim()) body.password = password.trim();

    const res = await apiFetch(`/api/users/${encodeURIComponent(editingUserId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    const updated = await res.json();
    const idx = usersList.findIndex(u => u.id === editingUserId);
    if (idx !== -1) usersList[idx] = updated;

    renderUsersTable();
    closeEditUserModal();
    showToast('User updated successfully', 'success');

    const me = getUser();
    if (me?.id === updated.id) {
      localStorage.setItem('supportai_user', JSON.stringify(updated));
    }
  } catch (err) {
    showToast(err.message || 'Failed to update user', 'error');
  } finally {
    const btn = document.getElementById('save-user-edit');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = defaultBtnHtml;
    }
  }
}

async function deleteUser(userId) {
  const user = usersList.find(u => u.id === userId);
  if (!user) return;

  if (!confirm(`Delete user "${user.name}" (${user.email})? This cannot be undone.`)) {
    return;
  }

  try {
    await apiFetch(`/api/users/${userId}`, { method: 'DELETE' });
    usersList = usersList.filter(u => u.id !== userId);
    renderUsersTable();
    showToast(`User "${user.name}" deleted`, 'success');
  } catch (err) {
    showToast(err.message || 'Failed to delete user', 'error');
  }
}

let usersTableAbort = null;
let globalUsersEventsBound = false;

function bindGlobalUsersEvents() {
  if (globalUsersEventsBound) return;
  globalUsersEventsBound = true;

  document.addEventListener('submit', (e) => {
    if (e.target?.id === 'user-edit-form') {
      e.preventDefault();
      saveUserEdit();
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('#cancel-user-edit') || e.target.closest('#close-user-modal')) {
      e.preventDefault();
      closeEditUserModal();
      return;
    }

    const modal = document.getElementById('user-edit-modal');
    if (modal && e.target === modal) {
      closeEditUserModal();
    }
  });
}

function bindUsersTableEvents() {
  usersTableAbort?.abort();
  usersTableAbort = new AbortController();
  const { signal } = usersTableAbort;

  document.getElementById('users-table-body')?.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.user-edit-btn');
    const deleteBtn = e.target.closest('.user-delete-btn');

    if (editBtn) {
      e.preventDefault();
      e.stopPropagation();
      openEditUserModal(editBtn.dataset.id);
      return;
    }

    if (deleteBtn && !deleteBtn.disabled) {
      e.preventDefault();
      e.stopPropagation();
      deleteUser(deleteBtn.dataset.id);
    }
  }, { signal });

  document.getElementById('refresh-users-btn')?.addEventListener('click', loadUsers, { signal });
}

export function initUsersAdmin() {
  if (!document.getElementById('users-table-body')) return;

  bindGlobalUsersEvents();
  bindUsersTableEvents();
  loadUsers();
}
