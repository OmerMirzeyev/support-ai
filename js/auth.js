// ============================================
// SupportAI — Authentication Views & Utilities
// ============================================

import { showToast } from './app.js';

const API_BASE = '/api';

export function isAuthenticated() {
  return !!localStorage.getItem('supportai_token');
}

export function getUser() {
  try {
    const userStr = localStorage.getItem('supportai_user');
    return userStr ? JSON.parse(userStr) : null;
  } catch (e) {
    return null;
  }
}

export function getToken() {
  return localStorage.getItem('supportai_token');
}

export function logout() {
  localStorage.removeItem('supportai_token');
  localStorage.removeItem('supportai_user');
  document.body.classList.add('auth-layout');
  showToast('Logged out successfully', 'info');
  window.location.hash = '#/login';
}

// Render Login View
export function renderLogin() {
  document.body.classList.add('auth-layout');
  return `
    <div class="auth-container">
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-logo">
            <i class="fas fa-headset"></i>
          </div>
          <h2>Welcome back</h2>
          <p>Login to your SupportAI account</p>
        </div>

        <div class="auth-error" id="auth-error">
          <i class="fas fa-exclamation-circle"></i>
          <span id="auth-error-msg">Invalid credentials</span>
        </div>

        <form id="login-form">
          <div class="auth-form-group">
            <label class="auth-label">Email Address</label>
            <div class="auth-input-wrapper">
              <i class="fas fa-envelope auth-input-icon"></i>
              <input type="email" id="login-email" class="auth-input" placeholder="name@company.com" required autocomplete="email">
            </div>
          </div>

          <div class="auth-form-group">
            <label class="auth-label">Password</label>
            <div class="auth-input-wrapper">
              <i class="fas fa-lock auth-input-icon"></i>
              <input type="password" id="login-password" class="auth-input" placeholder="••••••••" required autocomplete="current-password">
            </div>
          </div>

          <button type="submit" class="btn btn-primary auth-btn" id="login-submit-btn">
            Sign In
          </button>
        </form>

        <div class="auth-footer">
          Don't have an account? <a href="#/register">Sign up</a>
        </div>
      </div>
    </div>
  `;
}

async function parseAuthResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }
  const text = await response.text();
  if (response.status === 404) {
    return {
      message: 'API tapılmadı. Deploy zamanı Node server (api/index.js) aktiv olmalıdır.',
    };
  }
  if (response.status >= 500) {
    return {
      message: text?.slice(0, 200) || 'Server xətası. Vercel Functions loglarına baxın.',
    };
  }
  return { message: text?.slice(0, 200) || 'Server cavab vermədi' };
}

function showAuthError(errorBox, errorMsg, submitBtn, defaultLabel, message) {
  if (errorMsg) errorMsg.textContent = message;
  if (errorBox) errorBox.style.display = 'flex';
  if (submitBtn) {
    submitBtn.innerHTML = defaultLabel;
    submitBtn.disabled = false;
  }
}

// Init Login Event Listeners
export function initLogin() {
  const form = document.getElementById('login-form');
  const errorBox = document.getElementById('auth-error');
  const errorMsg = document.getElementById('auth-error-msg');
  const submitBtn = document.getElementById('login-submit-btn');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errorBox) errorBox.style.display = 'none';

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
      showAuthError(errorBox, errorMsg, submitBtn, 'Sign In', 'Email and password are required');
      return;
    }

    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';
    submitBtn.disabled = true;

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await parseAuthResponse(response);

      if (!response.ok) {
        throw new Error(data.message || 'Invalid credentials');
      }

      if (!data.token || !data.user) {
        throw new Error('Invalid server response. Please try again.');
      }

      localStorage.setItem('supportai_token', data.token);
      localStorage.setItem('supportai_user', JSON.stringify(data.user));

      showToast(`Welcome back, ${data.user.name}!`, 'success');
      document.body.classList.remove('auth-layout');
      window.location.hash = '#/';
    } catch (err) {
      const message = err.message === 'Failed to fetch'
        ? 'Serverə qoşula bilmədi. API deploy olunmayıb və ya server işləmir.'
        : (err.message || 'Invalid credentials');
      showAuthError(errorBox, errorMsg, submitBtn, 'Sign In', message);
    }
  });
}

// Render Register View
export function renderRegister() {
  document.body.classList.add('auth-layout');
  return `
    <div class="auth-container">
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-logo">
            <i class="fas fa-headset"></i>
          </div>
          <h2>Create account</h2>
          <p>Get started with SupportAI today</p>
        </div>

        <div class="auth-error" id="auth-error">
          <i class="fas fa-exclamation-circle"></i>
          <span id="auth-error-msg">Registration failed</span>
        </div>

        <form id="register-form">
          <div class="auth-form-group">
            <label class="auth-label">Full Name</label>
            <div class="auth-input-wrapper">
              <i class="fas fa-user auth-input-icon"></i>
              <input type="text" id="register-name" class="auth-input" placeholder="John Doe" required autocomplete="name">
            </div>
          </div>

          <div class="auth-form-group">
            <label class="auth-label">Email Address</label>
            <div class="auth-input-wrapper">
              <i class="fas fa-envelope auth-input-icon"></i>
              <input type="email" id="register-email" class="auth-input" placeholder="name@company.com" required autocomplete="email">
            </div>
          </div>

          <div class="auth-form-group">
            <label class="auth-label">WhatsApp Number</label>
            <div class="auth-input-wrapper">
              <i class="fab fa-whatsapp auth-input-icon"></i>
              <input type="tel" id="register-phone" class="auth-input" placeholder="994501234567" required autocomplete="tel" inputmode="numeric">
            </div>
            <p class="auth-hint">Your WhatsApp contact number (e.g. 994501234567)</p>
          </div>

          <div class="auth-form-group">
            <label class="auth-label">Password</label>
            <div class="auth-input-wrapper">
              <i class="fas fa-lock auth-input-icon"></i>
              <input type="password" id="register-password" class="auth-input" placeholder="••••••••" required autocomplete="new-password">
            </div>
          </div>

          <button type="submit" class="btn btn-primary auth-btn" id="register-submit-btn">
            Create Account
          </button>
        </form>

        <div class="auth-footer">
          Already have an account? <a href="#/login">Sign in</a>
        </div>
      </div>
    </div>
  `;
}

// Init Register Event Listeners
export function initRegister() {
  const form = document.getElementById('register-form');
  const errorBox = document.getElementById('auth-error');
  const errorMsg = document.getElementById('auth-error-msg');
  const submitBtn = document.getElementById('register-submit-btn');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errorBox) errorBox.style.display = 'none';

    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const phone = document.getElementById('register-phone').value.trim();
    const password = document.getElementById('register-password').value;

    if (!name || !email || !phone || !password) {
      showAuthError(errorBox, errorMsg, submitBtn, 'Create Account', 'All fields are required');
      return;
    }

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      showAuthError(errorBox, errorMsg, submitBtn, 'Create Account', 'Enter a valid WhatsApp number (7–15 digits)');
      return;
    }

    if (password.length < 6) {
      showAuthError(errorBox, errorMsg, submitBtn, 'Create Account', 'Password must be at least 6 characters');
      return;
    }

    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
    submitBtn.disabled = true;

    try {
      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone: phoneDigits, password })
      });

      const data = await parseAuthResponse(response);

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      if (!data.token || !data.user) {
        throw new Error('Invalid server response. Please try again.');
      }

      localStorage.setItem('supportai_token', data.token);
      localStorage.setItem('supportai_user', JSON.stringify(data.user));

      showToast(`Account created! Welcome, ${data.user.name}!`, 'success');
      document.body.classList.remove('auth-layout');
      window.location.hash = '#/';
    } catch (err) {
      const message = err.message === 'Failed to fetch'
        ? 'Serverə qoşula bilmədi. API deploy olunmayıb — vercel.json və api/index.js push edib yenidən deploy edin.'
        : (err.message || 'Registration failed');
      showAuthError(errorBox, errorMsg, submitBtn, 'Create Account', message);
    }
  });
}
