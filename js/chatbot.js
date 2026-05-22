// ============================================
// SupportAI — AI Chatbot Page
// ============================================

import { showToast, apiFetch } from './app.js';
import { getUser } from './auth.js';
import { notifySupportViaWhatsApp } from './whatsapp.js';

let chatMessages = [];

function getTimeNow() {
  return new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

export function renderChatbot() {
  return `
    <div class="chatbot-page fade-in">
      <div class="page-header">
        <h1>AI Chatbot</h1>
        <p>Real-time intelligent conversation with AI-powered responses</p>
      </div>

      <div class="chatbot-container">
        <!-- Chat Main -->
        <div class="chat-main">
          <div class="chat-header">
            <div class="chat-header-left">
              <div class="chat-bot-avatar">
                <i class="fas fa-robot"></i>
                <div class="online-dot"></div>
              </div>
              <div>
                <div class="chat-bot-name">SupportAI Bot</div>
                <div class="chat-bot-status"><i class="fas fa-circle" style="font-size:6px;margin-right:4px;"></i>Online</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-sm btn-ghost" id="chat-clear" title="Clear chat">
                <i class="fas fa-trash-alt"></i>
              </button>
              <button class="btn btn-sm btn-outline" id="chat-transfer">
                <i class="fas fa-user-tie"></i> Transfer to Agent
              </button>
            </div>
          </div>

          <div class="chat-messages" id="chat-messages">
            <!-- Messages render here -->
          </div>

          <!-- Chat Rating -->
          <div id="chat-rating-area"></div>

          <!-- Input -->
          <div class="chat-input-area">
            <div class="chat-input-wrapper">
              <button class="chat-input-btn" id="chat-attach" title="Attach file">
                <i class="fas fa-paperclip"></i>
              </button>
              <input type="text" placeholder="Type your message..." id="chat-input" autocomplete="off">
              <button class="chat-input-btn" id="chat-emoji" title="Emoji">
                <i class="fas fa-smile"></i>
              </button>
            </div>
            <button class="chat-send-btn" id="chat-send" title="Send message">
              <i class="fas fa-paper-plane"></i>
            </button>
          </div>
        </div>

        <!-- Chat Sidebar -->
        <div class="chat-sidebar">
          <div class="chat-sidebar-header">Quick Actions</div>
          <div class="chat-sidebar-content">
            <div class="chat-option" data-msg="What are your pricing plans?">
              <div class="chat-option-icon blue"><i class="fas fa-tag"></i></div>
              <div>
                <div class="chat-option-text">Pricing Plans</div>
                <div class="chat-option-desc">View our subscription options</div>
              </div>
            </div>
            <div class="chat-option" data-msg="I need help with my account">
              <div class="chat-option-icon green"><i class="fas fa-user-cog"></i></div>
              <div>
                <div class="chat-option-text">Account Help</div>
                <div class="chat-option-desc">Password, settings, profile</div>
              </div>
            </div>
            <div class="chat-option" data-msg="I have a technical issue">
              <div class="chat-option-icon amber"><i class="fas fa-wrench"></i></div>
              <div>
                <div class="chat-option-text">Technical Support</div>
                <div class="chat-option-desc">Report bugs and issues</div>
              </div>
            </div>
            <div class="chat-option" data-msg="I want to request a refund">
              <div class="chat-option-icon red"><i class="fas fa-undo"></i></div>
              <div>
                <div class="chat-option-text">Refund Request</div>
                <div class="chat-option-desc">Returns and cancellations</div>
              </div>
            </div>
            <div class="chat-option" data-msg="Please connect me with a human agent">
              <div class="chat-option-icon purple"><i class="fas fa-user-tie"></i></div>
              <div>
                <div class="chat-option-text">Human Agent</div>
                <div class="chat-option-desc">Transfer to live support</div>
              </div>
            </div>
          </div>
          <div class="chat-lang-selector">
            <label><i class="fas fa-globe"></i> Language</label>
            <select id="chat-language">
              <option value="en">🇺🇸 English</option>
              <option value="az">🇦🇿 Azerbaijani</option>
              <option value="tr">🇹🇷 Turkish</option>
              <option value="ru">🇷🇺 Russian</option>
              <option value="de">🇩🇪 German</option>
              <option value="fr">🇫🇷 French</option>
              <option value="es">🇪🇸 Spanish</option>
              <option value="ar">🇸🇦 Arabic</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderMessages() {
  const container = document.getElementById('chat-messages');
  if (!container) return;

  container.innerHTML = chatMessages.map(msg => `
    <div class="message ${msg.type}">
      <div class="message-avatar">
        <i class="fas ${msg.type === 'bot' ? 'fa-robot' : 'fa-user'}"></i>
      </div>
      <div>
        <div class="message-bubble">${formatMessage(msg.text)}</div>
        <div class="message-time">${msg.time}</div>
      </div>
    </div>
  `).join('');

  container.scrollTop = container.scrollHeight;
}

function formatMessage(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

function addMessage(type, text) {
  const msg = { id: Date.now(), type, text, time: getTimeNow() };
  chatMessages.push(msg);
  renderMessages();
}

function showTyping() {
  const container = document.getElementById('chat-messages');
  if (!container) return;
  const typing = document.createElement('div');
  typing.className = 'typing-indicator';
  typing.id = 'typing-indicator';
  typing.innerHTML = `
    <div class="message-avatar" style="background:linear-gradient(135deg,var(--primary-600),var(--primary-400));color:#fff;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:0.75rem;">
      <i class="fas fa-robot"></i>
    </div>
    <div class="typing-bubble">
      <span></span><span></span><span></span>
    </div>
  `;
  container.appendChild(typing);
  container.scrollTop = container.scrollHeight;
}

function hideTyping() {
  document.getElementById('typing-indicator')?.remove();
}

async function sendMessage(text) {
  if (!text.trim()) return;
  
  // Create a temporary user message and render immediately for responsiveness
  const tempUserMsg = { id: Date.now(), type: 'user', text, time: getTimeNow() };
  chatMessages.push(tempUserMsg);
  renderMessages();
  showTyping();

  try {
    const res = await apiFetch('/api/chats/message', {
      method: 'POST',
      body: JSON.stringify({ text })
    });
    const data = await res.json();
    hideTyping();
    
    // Replace the temp message with the actual stored user message and push the bot message
    chatMessages.pop();
    chatMessages.push(data.userMessage);
    chatMessages.push(data.botMessage);
    renderMessages();

    // Show rating after 5 messages
    if (chatMessages.length >= 6 && !document.querySelector('.chat-rating')) {
      showChatRating();
    }

    const user = getUser();
    const sent = await notifySupportViaWhatsApp({
      user,
      message: text,
      type: 'AI Chatbot',
    });
    if (sent) {
      showToast('Support message sent to WhatsApp', 'success');
    }
  } catch (err) {
    hideTyping();
    showToast('Failed to send message', 'error');
  }
}

function showChatRating() {
  const area = document.getElementById('chat-rating-area');
  if (!area) return;
  area.innerHTML = `
    <div class="chat-rating" style="margin:0 20px 0;">
      <span>Rate this conversation:</span>
      <div class="chat-rating-stars" id="chat-stars">
        <i class="fas fa-star" data-star="1"></i>
        <i class="fas fa-star" data-star="2"></i>
        <i class="fas fa-star" data-star="3"></i>
        <i class="fas fa-star" data-star="4"></i>
        <i class="fas fa-star" data-star="5"></i>
      </div>
    </div>
  `;

  document.getElementById('chat-stars')?.addEventListener('click', (e) => {
    const star = e.target.closest('[data-star]');
    if (!star) return;
    const rating = parseInt(star.dataset.star);
    document.querySelectorAll('#chat-stars i').forEach((s, i) => {
      s.classList.toggle('active', i < rating);
    });
    showToast(`Thank you for your ${rating}-star rating! ⭐`, 'success');
  });
}

export async function initChatbot() {
  try {
    const res = await apiFetch('/api/chats');
    chatMessages = await res.json();
  } catch (err) {
    console.error('Failed to load chat history:', err);
    chatMessages = [
      { id: 1, type: 'bot', text: "Hello! 👋 Welcome to SupportAI. I'm your intelligent assistant. How can I help you today?", time: '10:00 AM' }
    ];
  }

  renderMessages();

  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send');
  const clearBtn = document.getElementById('chat-clear');
  const transferBtn = document.getElementById('chat-transfer');

  // Send message
  sendBtn?.addEventListener('click', () => {
    sendMessage(input.value);
    input.value = '';
  });

  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input.value);
      input.value = '';
    }
  });

  // Clear chat
  clearBtn?.addEventListener('click', async () => {
    try {
      const res = await apiFetch('/api/chats', { method: 'DELETE' });
      chatMessages = await res.json();
      renderMessages();
      showToast('Chat history cleared', 'success');
    } catch (err) {
      showToast('Failed to clear chat', 'error');
    }
  });

  // Transfer to agent
  transferBtn?.addEventListener('click', () => {
    sendMessage('Please connect me with a human agent');
  });

  // Quick action buttons
  document.querySelectorAll('.chat-option').forEach(opt => {
    opt.addEventListener('click', () => {
      const msg = opt.getAttribute('data-msg');
      if (msg) {
        input.value = msg;
        sendMessage(msg);
        input.value = '';
      }
    });
  });

  // Attach file
  document.getElementById('chat-attach')?.addEventListener('click', () => {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*,.pdf,.doc,.docx,.txt';
    fileInput.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        addMessage('user', `📎 Attached file: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
        showTyping();
        setTimeout(() => {
          hideTyping();
          addMessage('bot', `I've received your file "${file.name}". Let me analyze it... ✅\n\nThe file has been attached to your conversation. Is there anything specific you'd like me to help with regarding this file?`);
        }, 1500);
      }
    };
    fileInput.click();
  });

  // Language change
  document.getElementById('chat-language')?.addEventListener('change', (e) => {
    const langNames = { en: 'English', az: 'Azerbaijani', tr: 'Turkish', ru: 'Russian', de: 'German', fr: 'French', es: 'Spanish', ar: 'Arabic' };
    const lang = e.target.value;
    showToast(`Language switched to ${langNames[lang]}`, 'info');
    
    const greetings = {
      en: "I've switched to English. How can I help you?",
      az: "Azərbaycan dilinə keçdim. Sizə necə kömək edə bilərəm?",
      tr: "Türkçe'ye geçtim. Size nasıl yardımcı olabilirim?",
      ru: "Я переключился на русский. Чем могу помочь?",
      de: "Ich habe auf Deutsch gewechselt. Wie kann ich Ihnen helfen?",
      fr: "Je suis passé en français. Comment puis-je vous aider?",
      es: "He cambiado al español. ¿Cómo puedo ayudarte?",
      ar: "لقد تحولت إلى اللغة العربية. كيف يمكنني مساعدتك؟",
    };

    setTimeout(() => {
      addMessage('bot', greetings[lang] || greetings.en);
    }, 500);
  });

  input?.focus();
}
