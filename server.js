import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'supportai_secret_key_2026';
const DEFAULT_SUPPORT_PHONE = '994503094773';

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function isValidPhone(phone) {
  const digits = normalizePhone(phone);
  return digits.length >= 7 && digits.length <= 15;
}

function isSuperAdmin(role) {
  return role === 'super_admin';
}

function isStaff(role) {
  return role === 'admin' || role === 'super_admin';
}

async function getSupportPhone() {
  const users = await readDataFile(USERS_FILE);
  const superAdmin = users.find(u => u.role === 'super_admin' && u.phone);
  if (superAdmin?.phone) return normalizePhone(superAdmin.phone);
  const admin = users.find(u => u.role === 'admin' && u.phone);
  if (admin?.phone) return normalizePhone(admin.phone);
  const anyWithPhone = users.find(u => u.phone);
  if (anyWithPhone?.phone) return normalizePhone(anyWithPhone.phone);
  return DEFAULT_SUPPORT_PHONE;
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || null,
    role: user.role
  };
}

app.use(cors());
app.use(express.json());

// Serve static frontend files from root folder
app.use(express.static('.'));

// Vercel: writable data in /tmp (repo data/ is read-only)
const REPO_DATA_DIR = path.resolve('data');
const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'supportai-data')
  : REPO_DATA_DIR;
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const TICKETS_FILE = path.join(DATA_DIR, 'tickets.json');
const FAQ_FILE = path.join(DATA_DIR, 'faq.json');
const CHATS_FILE = path.join(DATA_DIR, 'chats.json');

// Helper to load file
async function readDataFile(filePath, defaultData = []) {
  try {
    if (!existsSync(filePath)) {
      return defaultData;
    }
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error(`Error reading ${filePath}:`, error);
    return defaultData;
  }
}

// Helper to save file
async function writeDataFile(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

// Initialize Database from seed.json
async function initDb() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const seedPath = path.join(REPO_DATA_DIR, 'seed.json');

    if (!existsSync(USERS_FILE)) {
      if (existsSync(path.join(REPO_DATA_DIR, 'users.json'))) {
        console.log('Copying bundled data files to writable storage...');
        for (const file of ['users.json', 'tickets.json', 'faq.json', 'chats.json']) {
          const src = path.join(REPO_DATA_DIR, file);
          const dest = path.join(DATA_DIR, file);
          if (existsSync(src) && !existsSync(dest)) {
            await fs.copyFile(src, dest);
          }
        }
        return;
      }

      if (existsSync(seedPath)) {
        console.log('Database files missing. Initializing from seed.json...');
        const seedRaw = await fs.readFile(seedPath, 'utf-8');
        const seed = JSON.parse(seedRaw);

        const hashedUsers = [];
        for (const u of seed.users) {
          const salt = await bcrypt.genSalt(10);
          const hashedPassword = await bcrypt.hash(u.password, salt);
          hashedUsers.push({ ...u, password: hashedPassword });
        }

        await writeDataFile(USERS_FILE, hashedUsers);
        await writeDataFile(TICKETS_FILE, seed.tickets);
        await writeDataFile(FAQ_FILE, seed.faq);
        await writeDataFile(CHATS_FILE, []);
        console.log('Database successfully initialized.');
      } else {
        console.log('No seed.json found; starting with empty database.');
        await writeDataFile(USERS_FILE, []);
        await writeDataFile(TICKETS_FILE, []);
        await writeDataFile(FAQ_FILE, []);
        await writeDataFile(CHATS_FILE, []);
      }
    }
  } catch (error) {
    console.error('Database initialization failed:', error);
    throw error;
  }
}

const dbReady = initDb();
app.use((req, res, next) => {
  dbReady.then(() => next()).catch(() => {
    res.status(503).json({ message: 'Database is not ready. Try again in a moment.' });
  });
});

// Authenticate Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Token is invalid or expired' });
    }
    req.user = user;
    next();
  });
}

// Super Admin only middleware
function requireSuperAdmin(req, res, next) {
  if (req.user && isSuperAdmin(req.user.role)) {
    next();
  } else {
    res.status(403).json({ message: 'Super Admin access required' });
  }
}

// --- AUTH API ---

// Support WhatsApp number (admin's phone from registration)
app.get('/api/support/whatsapp', async (req, res) => {
  const phone = await getSupportPhone();
  res.json({ phone });
});

// Register
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password || !phone) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  if (!isValidPhone(phone)) {
    return res.status(400).json({ message: 'Enter a valid WhatsApp number (7–15 digits)' });
  }

  const users = await readDataFile(USERS_FILE);
  if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(400).json({ message: 'Email already registered' });
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);
  const normalizedPhone = normalizePhone(phone);

  const newUser = {
    id: 'u-' + (users.length + 1),
    name,
    email: email.toLowerCase(),
    password: hashedPassword,
    phone: normalizedPhone,
    role: 'user'
  };

  users.push(newUser);
  try {
    await writeDataFile(USERS_FILE, users);
  } catch (error) {
    console.error('Register save failed:', error);
    return res.status(503).json({
      message: 'Could not save account on server storage. Redeploy with API enabled or use Render/Railway.',
    });
  }

  const token = jwt.sign(
    { id: newUser.id, name: newUser.name, email: newUser.email, phone: newUser.phone, role: newUser.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.status(201).json({
    token,
    user: publicUser(newUser)
  });
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  const users = await readDataFile(USERS_FILE);
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

  if (!user) {
    return res.status(400).json({ message: 'Invalid email or password' });
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) {
    return res.status(400).json({ message: 'Invalid email or password' });
  }

  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email, phone: user.phone || null, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: publicUser(user)
  });
});

// Me (Check Session)
app.get('/api/auth/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// --- TICKETS API ---

// Get tickets (Admins get all, Users get theirs)
app.get('/api/tickets', authenticateToken, async (req, res) => {
  const tickets = await readDataFile(TICKETS_FILE);
  if (isStaff(req.user.role)) {
    res.json(tickets);
  } else {
    const userTickets = tickets.filter(t => t.email.toLowerCase() === req.user.email.toLowerCase());
    res.json(userTickets);
  }
});

// Create a ticket
app.post('/api/tickets', authenticateToken, async (req, res) => {
  const { subject, description, category, priority } = req.body;
  if (!subject || !description || !category || !priority) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  const tickets = await readDataFile(TICKETS_FILE);
  
  // Calculate next ticket ID number
  let maxId = 1000;
  tickets.forEach(t => {
    const match = t.id.match(/TKT-(\d+)/);
    if (match) {
      const num = parseInt(match[1]);
      if (num > maxId) maxId = num;
    }
  });
  const newId = `TKT-${maxId + 1}`;
  const now = new Date();

  const newTicket = {
    id: newId,
    subject,
    description,
    category,
    priority,
    status: 'open',
    customer: req.user.name,
    email: req.user.email,
    created: now.toISOString(),
    updated: now.toISOString(),
    history: [
      { action: 'Ticket created', time: now.toLocaleString(), icon: 'fa-plus', color: 'info' }
    ]
  };

  tickets.unshift(newTicket);
  await writeDataFile(TICKETS_FILE, tickets);
  res.status(201).json(newTicket);
});

// Update ticket status
app.put('/api/tickets/:id/status', authenticateToken, async (req, res) => {
  const { status, action } = req.body;
  const tickets = await readDataFile(TICKETS_FILE);
  const ticketIndex = tickets.findIndex(t => t.id === req.params.id);

  if (ticketIndex === -1) {
    return res.status(404).json({ message: 'Ticket not found' });
  }

  const ticket = tickets[ticketIndex];

  // Users can close their own tickets, admins can do anything
  if (!isStaff(req.user.role) && req.user.email.toLowerCase() !== ticket.email.toLowerCase()) {
    return res.status(403).json({ message: 'Unauthorized status update' });
  }

  const now = new Date();
  ticket.status = status;
  ticket.updated = now.toISOString();
  
  let historyIcon = 'fa-spinner';
  let historyColor = 'warning';
  if (status === 'solved') {
    historyIcon = 'fa-check';
    historyColor = 'success';
  } else if (status === 'closed') {
    historyIcon = 'fa-times-circle';
    historyColor = 'error';
  }

  ticket.history.push({
    action: action || `Status changed to ${status}`,
    time: now.toLocaleString(),
    icon: historyIcon,
    color: historyColor
  });

  tickets[ticketIndex] = ticket;
  await writeDataFile(TICKETS_FILE, tickets);

  res.json(ticket);
});

// --- FAQ API ---

// Get all FAQs
app.get('/api/faqs', async (req, res) => {
  const faqs = await readDataFile(FAQ_FILE);
  res.json(faqs);
});

// Create FAQ (Admin only)
app.post('/api/faqs', authenticateToken, requireSuperAdmin, async (req, res) => {
  const { category, question, answer } = req.body;
  if (!category || !question || !answer) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  const faqs = await readDataFile(FAQ_FILE);
  const maxId = faqs.reduce((max, f) => f.id > max ? f.id : max, 0);

  const newFaq = {
    id: maxId + 1,
    category,
    question,
    answer
  };

  faqs.push(newFaq);
  await writeDataFile(FAQ_FILE, faqs);
  res.status(201).json(newFaq);
});

// Edit FAQ (Admin only)
app.put('/api/faqs/:id', authenticateToken, requireSuperAdmin, async (req, res) => {
  const { category, question, answer } = req.body;
  const faqs = await readDataFile(FAQ_FILE);
  const id = parseInt(req.params.id);
  const idx = faqs.findIndex(f => f.id === id);

  if (idx === -1) {
    return res.status(404).json({ message: 'FAQ not found' });
  }

  faqs[idx] = { id, category, question, answer };
  await writeDataFile(FAQ_FILE, faqs);
  res.json(faqs[idx]);
});

// Delete FAQ (Admin only)
app.delete('/api/faqs/:id', authenticateToken, requireSuperAdmin, async (req, res) => {
  const faqs = await readDataFile(FAQ_FILE);
  const id = parseInt(req.params.id);
  const filtered = faqs.filter(f => f.id !== id);

  if (faqs.length === filtered.length) {
    return res.status(404).json({ message: 'FAQ not found' });
  }

  await writeDataFile(FAQ_FILE, filtered);
  res.json({ message: 'FAQ deleted successfully' });
});

// --- CHATBOT API ---

// Responses dictionary from chatbot.js
const botResponses = {
  greetings: ['hello', 'hi', 'hey', 'merhaba', 'salam', 'good morning', 'good evening'],
  pricing: ['price', 'pricing', 'cost', 'plan', 'subscription', 'payment', 'qiymət'],
  account: ['account', 'password', 'login', 'register', 'sign up', 'hesab'],
  support: ['help', 'problem', 'issue', 'bug', 'error', 'broken', 'kömək', 'problem'],
  refund: ['refund', 'money back', 'cancel', 'return', 'geri qaytarma'],
  agent: ['human', 'agent', 'person', 'real person', 'transfer', 'operator'],
};

const botReplies = {
  greetings: [
    "Hello there! 😊 How can I assist you today?",
    "Hi! Welcome to SupportAI. I'm ready to help!",
    "Hey! Great to have you here. What can I do for you?"
  ],
  pricing: [
    "We offer three flexible pricing plans:\n\n🟢 **Starter** — $29/month (up to 500 chats)\n🔵 **Professional** — $79/month (unlimited chats + analytics)\n🟣 **Enterprise** — Custom pricing (dedicated support)\n\nWould you like to learn more about any specific plan?",
  ],
  account: [
    "I can help with account-related issues! Here are some common actions:\n\n• Reset your password via Settings > Security\n• Update profile info in Account Settings\n• Enable 2FA for extra security\n\nWhat specifically do you need help with?",
  ],
  support: [
    "I'm sorry to hear you're experiencing an issue. Let me help you resolve it! Could you please:\n\n1. Describe the problem in detail\n2. When did it start?\n3. Any error messages?\n\nOr I can create a support ticket for you right away. Would you like that?",
  ],
  refund: [
    "I understand you'd like to request a refund. Our refund policy covers:\n\n✅ Full refund within 30 days\n✅ Pro-rated refund after 30 days\n\nTo process your refund, I'll need your order number. You can also create a ticket at the Ticket System page for faster processing.",
  ],
  agent: [
    "Of course! I'll transfer you to a human agent right away. 🔄\n\nPlease hold on while I connect you...\n\n*Estimated wait time: 2-3 minutes*\n\nIn the meantime, is there anything else I can prepare for the agent?",
  ],
  default: [
    "Thank you for your message! I'm processing your request. Here are some things I can help with:\n\n• Product information & pricing\n• Account management\n• Technical support\n• Refund requests\n• Connect with a human agent\n\nCould you tell me more about what you need?",
    "I understand! Let me look into that for you. While I process this, feel free to browse our Smart FAQ section for instant answers, or I can create a support ticket for you.",
    "Great question! Based on our knowledge base, I'd recommend checking our FAQ section for detailed guides. Would you like me to help with anything specific?"
  ],
};

function getBotReply(text) {
  const lower = text.toLowerCase();
  for (const [category, keywords] of Object.entries(botResponses)) {
    if (keywords.some(k => lower.includes(k))) {
      const replies = botReplies[category];
      return replies[Math.floor(Math.random() * replies.length)];
    }
  }
  const defaults = botReplies.default;
  return defaults[Math.floor(Math.random() * defaults.length)];
}

// Get user chats
app.get('/api/chats', authenticateToken, async (req, res) => {
  const chats = await readDataFile(CHATS_FILE);
  const userChat = chats.find(c => c.userId === req.user.id);
  if (userChat) {
    res.json(userChat.messages);
  } else {
    const defaultMessages = [
      { id: 1, type: 'bot', text: `Hello! 👋 Welcome to SupportAI. I'm your intelligent assistant. How can I help you today, ${req.user.name}?`, time: '10:00 AM' },
      { id: 2, type: 'bot', text: 'You can ask me about our products, get help with your account, report issues, or request a human agent at any time.', time: '10:00 AM' }
    ];
    res.json(defaultMessages);
  }
});

// Post a message and get response
app.post('/api/chats/message', authenticateToken, async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ message: 'Message text is required' });
  }

  const chats = await readDataFile(CHATS_FILE);
  let userChatIndex = chats.findIndex(c => c.userId === req.user.id);

  if (userChatIndex === -1) {
    chats.push({
      userId: req.user.id,
      messages: [
        { id: 1, type: 'bot', text: `Hello! 👋 Welcome to SupportAI. I'm your intelligent assistant. How can I help you today, ${req.user.name}?`, time: '10:00 AM' },
        { id: 2, type: 'bot', text: 'You can ask me about our products, get help with your account, report issues, or request a human agent at any time.', time: '10:00 AM' }
      ]
    });
    userChatIndex = chats.length - 1;
  }

  const userChat = chats[userChatIndex];
  const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  
  // User message
  const userMsgId = userChat.messages.length + 1;
  const userMsg = { id: userMsgId, type: 'user', text, time };
  userChat.messages.push(userMsg);

  // Bot response
  const botMsgId = userMsgId + 1;
  const botReplyText = getBotReply(text);
  const botMsg = { id: botMsgId, type: 'bot', text: botReplyText, time };
  userChat.messages.push(botMsg);

  chats[userChatIndex] = userChat;
  await writeDataFile(CHATS_FILE, chats);

  res.json({ userMessage: userMsg, botMessage: botMsg });
});

// Clear chats
app.delete('/api/chats', authenticateToken, async (req, res) => {
  const chats = await readDataFile(CHATS_FILE);
  const userChatIndex = chats.findIndex(c => c.userId === req.user.id);
  if (userChatIndex !== -1) {
    chats[userChatIndex].messages = [
      { id: 1, type: 'bot', text: 'Chat cleared. How can I help you today? 😊', time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) }
    ];
    await writeDataFile(CHATS_FILE, chats);
    return res.json(chats[userChatIndex].messages);
  }
  res.json([]);
});

// --- SENTIMENT ANALYZER API ---

app.post('/api/analyze', authenticateToken, (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ message: 'Text to analyze is required' });
  }

  const lower = text.toLowerCase();
  
  // Negative indicators
  const negativeWords = ['terrible', 'awful', 'horrible', 'worst', 'hate', 'unacceptable', 'fraud', 'never', 'refund', 'angry', 'furious', 'disgusting', 'scam', 'broken', 'crashed', 'bug', 'error', 'complaint', 'charged twice', 'no response', 'waiting'];
  // Positive indicators
  const positiveWords = ['love', 'great', 'excellent', 'amazing', 'fantastic', 'wonderful', 'best', 'satisfied', 'happy', 'recommend', 'outstanding', 'perfect', 'exceeded', 'fast', 'good'];
  // Neutral indicators
  const neutralWords = ['okay', 'ok', 'fine', 'average', 'decent', 'normal', 'slightly', 'overall'];

  let negScore = 0, posScore = 0, neuScore = 0;
  negativeWords.forEach(w => { if (lower.includes(w)) negScore += 15; });
  positiveWords.forEach(w => { if (lower.includes(w)) posScore += 15; });
  neutralWords.forEach(w => { if (lower.includes(w)) neuScore += 10; });

  const total = Math.max(negScore + posScore + neuScore, 1);
  let negative = Math.round((negScore / total) * 100);
  let positive = Math.round((posScore / total) * 100);
  let neutral = 100 - negative - positive;
  if (neutral < 0) { neutral = 5; positive = 100 - negative - neutral; }

  let sentiment = 'Neutral';
  let sentimentColor = 'neutral';
  if (negative > positive && negative > neutral) { sentiment = 'Negative'; sentimentColor = 'negative'; }
  else if (positive > negative && positive > neutral) { sentiment = 'Positive'; sentimentColor = 'positive'; }

  // Detect category
  const categories = [];
  if (/order|delivery|shipping|package|wait/.test(lower)) categories.push('Delivery & Shipping');
  if (/product|quality|defect|broken|damage/.test(lower)) categories.push('Product Quality');
  if (/account|login|password|charged|billing|payment|refund|price/.test(lower)) categories.push('Billing & Payments');
  if (/app|crash|bug|error|software|feature|setting/.test(lower)) categories.push('Technical Issues');
  if (/service|support|response|agent|waiting|contact/.test(lower)) categories.push('Customer Service');
  if (/return|exchange|cancel|refund/.test(lower)) categories.push('Returns & Refunds');
  if (categories.length === 0) categories.push('General Inquiry');

  // Detect priority
  const highIndicators = ['fraud', 'immediately', 'unacceptable', 'never', 'charged twice', 'scam', 'legal', 'lawsuit', 'consumer protection', 'urgent'];
  const mediumIndicators = ['waiting', 'not working', 'crash', 'bug', 'problem', 'issue', 'damaged', 'wrong', 'error', 'disappointed'];
  
  let highScore = 0, medScore = 0;
  highIndicators.forEach(w => { if (lower.includes(w)) highScore++; });
  mediumIndicators.forEach(w => { if (lower.includes(w)) medScore++; });

  const exclamationCount = (text.match(/!/g) || []).length;
  const capsRatio = (text.match(/[A-Z]/g) || []).length / text.length;
  if (exclamationCount >= 2 || capsRatio > 0.3) highScore += 2;

  let priority = { level: 'Low', class: 'low', score: Math.max(10, 30 - medScore * 5) };
  if (highScore >= 2) {
    priority = { level: 'High', class: 'high', score: Math.min(95, 70 + highScore * 5) };
  } else if (medScore >= 2 || highScore === 1) {
    priority = { level: 'Medium', class: 'medium', score: Math.min(70, 40 + medScore * 5) };
  }

  res.json({
    sentiment: { sentiment, sentimentColor, positive, negative, neutral },
    categories,
    priority,
    wordCount: text.split(/\s+/).length,
    characterCount: text.length
  });
});

// --- USERS API (Admin) ---

app.get('/api/users', authenticateToken, requireSuperAdmin, async (req, res) => {
  const users = await readDataFile(USERS_FILE);
  res.json(users.map(publicUser));
});

app.put('/api/users/:id', authenticateToken, requireSuperAdmin, async (req, res) => {
  const { name, email, phone, role, password } = req.body;
  const users = await readDataFile(USERS_FILE);
  const index = users.findIndex(u => u.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: 'User not found' });
  }

  const user = users[index];

  if (name !== undefined) {
    if (!String(name).trim()) {
      return res.status(400).json({ message: 'Name is required' });
    }
    user.name = String(name).trim();
  }

  if (email !== undefined) {
    const newEmail = String(email).trim().toLowerCase();
    if (!newEmail) {
      return res.status(400).json({ message: 'Email is required' });
    }
    if (users.some((u, i) => i !== index && u.email.toLowerCase() === newEmail)) {
      return res.status(400).json({ message: 'Email already in use' });
    }
    user.email = newEmail;
  }

  if (phone !== undefined) {
    const phoneStr = String(phone).trim();
    if (!phoneStr) {
      delete user.phone;
    } else if (!isValidPhone(phoneStr)) {
      return res.status(400).json({ message: 'Enter a valid phone number (7–15 digits)' });
    } else {
      user.phone = normalizePhone(phoneStr);
    }
  }

  if (role !== undefined) {
    if (!['admin', 'user', 'super_admin'].includes(role)) {
      return res.status(400).json({ message: 'Role must be user, admin, or super_admin' });
    }
    if (user.role === 'super_admin' && role !== 'super_admin') {
      const superCount = users.filter(u => u.role === 'super_admin').length;
      if (superCount <= 1) {
        return res.status(400).json({ message: 'Cannot remove the last Super Admin' });
      }
    }
    user.role = role;
  }

  if (password) {
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
  }

  users[index] = user;
  await writeDataFile(USERS_FILE, users);
  res.json(publicUser(user));
});

app.delete('/api/users/:id', authenticateToken, requireSuperAdmin, async (req, res) => {
  const users = await readDataFile(USERS_FILE);
  const index = users.findIndex(u => u.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: 'User not found' });
  }

  const user = users[index];

  if (user.id === req.user.id) {
    return res.status(400).json({ message: 'You cannot delete your own account' });
  }

  if (user.role === 'super_admin') {
    const superCount = users.filter(u => u.role === 'super_admin').length;
    if (superCount <= 1) {
      return res.status(400).json({ message: 'Cannot delete the last Super Admin' });
    }
  }

  users.splice(index, 1);
  await writeDataFile(USERS_FILE, users);

  const chats = await readDataFile(CHATS_FILE);
  const filteredChats = chats.filter(c => c.userId !== user.id);
  if (filteredChats.length !== chats.length) {
    await writeDataFile(CHATS_FILE, filteredChats);
  }

  res.json({ message: 'User deleted successfully' });
});

// --- DASHBOARD API ---

app.get('/api/dashboard/stats', authenticateToken, requireSuperAdmin, async (req, res) => {
  const tickets = await readDataFile(TICKETS_FILE);
  const users = await readDataFile(USERS_FILE);

  const activeComplaints = tickets.filter(t => t.status === 'open' || t.status === 'in-progress').length;
  const totalUsersCount = users.length;

  res.json({
    totalUsers: totalUsersCount,
    activeComplaints,
    avgResponseTime: 1.8,
    customerSatisfaction: 96,
    ticketsData: tickets
  });
});

// Start Server (local). Vercel uses api/index.js export.
export default app;

if (!process.env.VERCEL) {
  dbReady.then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  }).catch((err) => {
    console.error('Failed to start:', err);
    process.exit(1);
  });
}
