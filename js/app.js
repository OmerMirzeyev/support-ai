// ============================================
// SupportAI — Main Application
// ============================================

import { renderHome, initHome } from './home.js';
import { renderChatbot, initChatbot } from './chatbot.js';
import { renderFAQ, initFAQ } from './faq.js';
import { renderAnalyzer, initAnalyzer } from './analyzer.js';
import { renderTickets, initTickets } from './tickets.js';
import { renderDashboard, initDashboard } from './dashboard.js';
import { renderUsersAdmin, initUsersAdmin } from './users-admin.js';
import { isAuthenticated, getUser, logout, getToken, renderLogin, initLogin, renderRegister, initRegister } from './auth.js';
import { updateWhatsAppFab } from './whatsapp.js';
import { formatRoleLabel, canAccessRoute } from './roles.js';

// --- Routes ---
const routes = {
  '/': { render: renderHome, init: initHome, title: 'Home' },
  '/chatbot': { render: renderChatbot, init: initChatbot, title: 'AI Chatbot' },
  '/faq': { render: renderFAQ, init: initFAQ, title: 'Smart FAQ' },
  '/analyzer': { render: renderAnalyzer, init: initAnalyzer, title: 'Complaint Analyzer' },
  '/tickets': { render: renderTickets, init: initTickets, title: 'Ticket System' },
  '/dashboard': { render: renderDashboard, init: initDashboard, title: 'Admin Dashboard' },
  '/users': { render: () => renderUsersAdmin(true), init: initUsersAdmin, title: 'User Management' },
  '/login': { render: renderLogin, init: initLogin, title: 'Login' },
  '/register': { render: renderRegister, init: initRegister, title: 'Register' },
};

// --- Notifications Data ---
const notifications = [
  { id: 1, type: 'info', icon: 'fa-ticket', title: 'New Ticket #1042', text: 'Customer reported a billing issue', time: '5 min ago', unread: true },
  { id: 2, type: 'success', icon: 'fa-check-circle', title: 'Ticket #1038 Resolved', text: 'Successfully resolved by Agent Smith', time: '23 min ago', unread: true },
  { id: 3, type: 'warning', icon: 'fa-exclamation-triangle', title: 'High Priority Alert', text: 'Complaint volume increased by 40%', time: '1 hour ago', unread: true },
  { id: 4, type: 'info', icon: 'fa-robot', title: 'AI Model Updated', text: 'Chatbot model has been retrained', time: '3 hours ago', unread: false },
  { id: 5, type: 'success', icon: 'fa-star', title: 'Customer Rating', text: 'You received a 5-star rating!', time: '5 hours ago', unread: false },
];

// --- Toast System ---
export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = {
    success: 'fa-check-circle',
    error: 'fa-times-circle',
    warning: 'fa-exclamation-triangle',
    info: 'fa-info-circle',
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i class="fas ${icons[type]} toast-icon"></i>
    <span class="toast-text">${message}</span>
    <button class="toast-close"><i class="fas fa-times"></i></button>
  `;

  container.appendChild(toast);

  toast.querySelector('.toast-close').addEventListener('click', () => removeToast(toast));
  setTimeout(() => removeToast(toast), 4000);
}

function removeToast(toast) {
  if (toast.classList.contains('removing')) return;
  toast.classList.add('removing');
  setTimeout(() => toast.remove(), 300);
}

// --- Theme ---
function initTheme() {
  const saved = localStorage.getItem('supportai-theme') || 'light';
  applyTheme(saved);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('supportai-theme', theme);
  const icon = document.getElementById('theme-icon');
  const label = document.getElementById('theme-label');
  if (icon) {
    icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
  }
  if (label) {
    label.textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  showToast(`${next === 'dark' ? 'Dark' : 'Light'} mode activated`, 'info');
}

// --- Sidebar ---
function initSidebar() {
  const menuToggle = document.getElementById('menu-toggle');
  const sidebarClose = document.getElementById('sidebar-close');
  const overlay = document.getElementById('sidebar-overlay');
  const sidebar = document.getElementById('sidebar');

  menuToggle?.addEventListener('click', () => {
    sidebar.classList.add('active');
    overlay.classList.add('active');
  });

  sidebarClose?.addEventListener('click', closeSidebar);
  overlay?.addEventListener('click', closeSidebar);
}

function closeSidebar() {
  document.getElementById('sidebar')?.classList.remove('active');
  document.getElementById('sidebar-overlay')?.classList.remove('active');
}

function updateActiveNav(path) {
  document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    link.classList.toggle('active', link.getAttribute('data-page') === path);
  });
}

// --- Notifications ---
function initNotifications() {
  const btn = document.getElementById('notification-btn');
  const panel = document.getElementById('notification-panel');
  const list = document.getElementById('notification-list');
  const clearBtn = document.getElementById('notification-clear');

  renderNotifications(list);

  btn?.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.toggle('active');
  });

  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && !btn.contains(e.target)) {
      panel.classList.remove('active');
    }
  });

  clearBtn?.addEventListener('click', () => {
    notifications.forEach(n => n.unread = false);
    renderNotifications(list);
    updateBadge();
    showToast('All notifications marked as read', 'success');
  });
}

function renderNotifications(container) {
  if (!container) return;
  container.innerHTML = notifications.map(n => `
    <div class="notification-item ${n.unread ? 'unread' : ''}" data-id="${n.id}">
      <div class="notification-icon ${n.type}">
        <i class="fas ${n.icon}"></i>
      </div>
      <div class="notification-text">
        <h4>${n.title}</h4>
        <p>${n.text}</p>
        <div class="time">${n.time}</div>
      </div>
    </div>
  `).join('');
}

function updateBadge() {
  const badge = document.getElementById('notification-badge');
  const unreadCount = notifications.filter(n => n.unread).length;
  if (badge) {
    badge.textContent = unreadCount;
    badge.style.display = unreadCount > 0 ? 'flex' : 'none';
  }
}

// --- Fullscreen ---
function initFullscreen() {
  const btn = document.getElementById('fullscreen-btn');
  btn?.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });
}

// --- Authenticated fetch wrapper ---
export async function apiFetch(url, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401) {
    logout();
    throw new Error('Session expired. Please login again.');
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data.message) message = data.message;
    } catch {
      if (res.status === 404) {
        message = 'API not found. Restart the server with: npm start';
      }
    }
    throw new Error(message);
  }

  return res;
}

// --- Dynamic Role-based UI Helper ---
function updateUserUI() {
  const user = getUser();
  if (!user) return;

  // Update user name and role in sidebar footer
  const nameEl = document.querySelector('.sidebar-user-name');
  const roleEl = document.querySelector('.sidebar-user-role');
  if (nameEl) nameEl.textContent = user.name;
  if (roleEl) roleEl.textContent = formatRoleLabel(user.role);

  // Update avatar initials
  const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  const sidebarAvatar = document.querySelector('.sidebar-user-avatar');
  const topbarAvatar = document.querySelector('.topbar-avatar');
  if (sidebarAvatar) sidebarAvatar.innerHTML = `<span>${initials}</span>`;
  if (topbarAvatar) topbarAvatar.innerHTML = `<span>${initials}</span>`;

  // Show/hide sidebar links by role
  document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    const page = link.getAttribute('data-page');
    const visible = canAccessRoute(page, user.role);
    link.style.display = visible ? 'flex' : 'none';
  });
}

// --- Router ---
function navigate() {
  const hash = location.hash.slice(1) || '/';
  const authenticated = isAuthenticated();

  // Redirect logic
  if (hash === '/login' || hash === '/register') {
    if (authenticated) {
      location.hash = '#/';
      return;
    }
    document.body.classList.add('auth-layout');
  } else {
    if (!authenticated) {
      location.hash = '#/login';
      return;
    }
    document.body.classList.remove('auth-layout');
  }

  const route = routes[hash];
  if (!route) {
    location.hash = '#/';
    return;
  }

  const app = document.getElementById('app');
  if (!app) return;

  // Role-based route guard (only for logged-in users)
  if (authenticated) {
    const userRole = getUser()?.role;
    if (!canAccessRoute(hash, userRole)) {
      const msg = hash === '/dashboard' || hash === '/users'
        ? 'Access denied: Super Admin only'
        : 'Access denied';
      showToast(msg, 'error');
      location.hash = '#/';
      return;
    }
  }
  app.style.animation = 'none';
  app.offsetHeight; // trigger reflow
  app.style.animation = '';
  app.innerHTML = route.render();
  route.init();

  // Update nav, dynamic layout details
  updateWhatsAppFab();
  if (authenticated) {
    updateUserUI();
    updateActiveNav(hash);
  }
  document.title = `SupportAI — ${route.title}`;

  // Close sidebar on mobile
  closeSidebar();
  hideLoadingScreen();

  // Scroll to top
  app.scrollTop = 0;
}

// --- Loading Screen ---
function hideLoadingScreen() {
  const loader = document.getElementById('loading-screen');
  if (!loader) return;
  // Apply hidden class for fade‑out transition
  loader.classList.add('hidden');
  // After transition, remove from layout
  setTimeout(() => {
    loader.style.display = 'none';
  }, 600); // matches CSS transition duration
}

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initSidebar();
  initNotifications();
  initFullscreen();

  // Theme toggle
  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);

  // Logout button handler
  document.getElementById('logout-btn')?.addEventListener('click', logout);

  // Initial route
  navigate();
  updateWhatsAppFab();
  hideLoadingScreen();

  // Listen for hash changes
  window.addEventListener('hashchange', navigate);
});
