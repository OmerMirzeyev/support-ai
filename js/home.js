import { getUser } from './auth.js';
import { isSuperAdmin } from './roles.js';
import { buildWhatsAppUrl, SUPPORT_PHONE } from './whatsapp.js';


export function renderHome() {
  return `
    <div class="home-page fade-in">
      <!-- Hero Section -->
      <section class="hero">
        <div class="hero-content">
          <div class="hero-badge">
            <i class="fas fa-sparkles"></i>
            Powered by Advanced AI
          </div>
          <h1>AI-Powered Customer Support Platform</h1>
          <p>Transform your customer communication with intelligent AI solutions. Deliver faster responses, smarter insights, and exceptional customer experiences — all in one unified platform.</p>
          <div class="hero-actions">
            <a href="#/chatbot" class="btn btn-primary btn-lg">
              <i class="fas fa-rocket"></i> Get Started
            </a>
            <a href="#/analyzer" class="btn btn-outline btn-lg">
              <i class="fas fa-play-circle"></i> Try Demo
            </a>
          </div>
        </div>
        <div class="hero-decoration">
          <div class="hero-illustration">🤖</div>
        </div>
      </section>

      <!-- Stats Section -->
      <section class="stats-grid">
        <div class="stat-card slide-up">
          <div class="stat-icon blue">
            <i class="fas fa-headset"></i>
          </div>
          <div>
            <div class="stat-value counter" data-target="24" data-suffix="/7">24/7</div>
            <div class="stat-label">AI Support Available</div>
            <div class="stat-change up"><i class="fas fa-arrow-up"></i> Always On</div>
          </div>
        </div>
        <div class="stat-card slide-up" style="animation-delay: 0.1s">
          <div class="stat-icon green">
            <i class="fas fa-bolt"></i>
          </div>
          <div>
            <div class="stat-value"><span class="counter" data-target="95">0</span>%</div>
            <div class="stat-label">Faster Response Rate</div>
            <div class="stat-change up"><i class="fas fa-arrow-up"></i> +12% this month</div>
          </div>
        </div>
        <div class="stat-card slide-up" style="animation-delay: 0.2s">
          <div class="stat-icon amber">
            <i class="fas fa-star"></i>
          </div>
          <div>
            <div class="stat-value"><span class="counter" data-target="98">0</span>%</div>
            <div class="stat-label">Customer Satisfaction</div>
            <div class="stat-change up"><i class="fas fa-arrow-up"></i> +5% this month</div>
          </div>
        </div>
      </section>

      <!-- Features Section -->
      <section>
        <div class="section-header">
          <h2>Platform Features</h2>
          <p>Everything you need to deliver world-class customer support</p>
        </div>
        <div class="features-grid">
          <a href="#/chatbot" class="feature-card">
            <div class="feature-icon"><i class="fas fa-robot"></i></div>
            <h3>AI Chatbot</h3>
            <p>Real-time intelligent chat with automatic responses, multi-language support, and seamless human agent transfer.</p>
          </a>
          <a href="#/faq" class="feature-card">
            <div class="feature-icon"><i class="fas fa-circle-question"></i></div>
            <h3>Smart FAQ</h3>
            <p>AI-generated suggested answers with smart search and category filtering for instant self-service support.</p>
          </a>
          <a href="#/analyzer" class="feature-card">
            <div class="feature-icon"><i class="fas fa-magnifying-glass-chart"></i></div>
            <h3>Complaint Analyzer</h3>
            <p>Advanced AI sentiment analysis, complaint categorization, and priority level detection with visual insights.</p>
          </a>
          <a href="#/tickets" class="feature-card">
            <div class="feature-icon"><i class="fas fa-ticket"></i></div>
            <h3>Ticket System</h3>
            <p>Full-featured support ticket management with status tracking, history, and priority assignment.</p>
          </a>
          <a href="#/dashboard" class="feature-card" id="home-feature-dashboard">
            <div class="feature-icon"><i class="fas fa-chart-pie"></i></div>
            <h3>Analytics Dashboard</h3>
            <p>Comprehensive analytics with real-time charts, performance metrics, and customer satisfaction tracking.</p>
          </a>
          <a href="${buildWhatsAppUrl(SUPPORT_PHONE, 'Hello SupportAI Team!')}" target="_blank" rel="noopener" class="feature-card" id="home-whatsapp-card">
            <div class="feature-icon"><i class="fab fa-whatsapp"></i></div>
            <h3>WhatsApp Integration</h3>
            <p>Direct WhatsApp assistant integration for omni-channel customer communication and support.</p>
          </a>
        </div>
      </section>
    </div>
  `;
}

export function initHome() {
  // Hide dashboard card for non-admin users
  const user = getUser();
  const dashCard = document.getElementById('home-feature-dashboard');
  if (dashCard) {
    if (user && isSuperAdmin(user.role)) {
      dashCard.style.display = 'flex';
    } else {
      dashCard.style.display = 'none';
    }
  }

  // Animate counters
  const counters = document.querySelectorAll('.counter');
  counters.forEach(counter => {
    const target = parseInt(counter.getAttribute('data-target'));
    const suffix = counter.getAttribute('data-suffix') || '';
    if (isNaN(target)) return;
    
    let current = 0;
    const increment = target / 60;
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        current = target;
        clearInterval(timer);
      }
      counter.textContent = Math.floor(current) + suffix;
    }, 20);
  });

  // Add staggered animation to feature cards
  const cards = document.querySelectorAll('.feature-card');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, index) => {
      if (entry.isIntersecting) {
        entry.target.style.animation = `slideUp 0.5s var(--ease-out) ${index * 0.08}s forwards`;
        entry.target.style.opacity = '0';
        setTimeout(() => { entry.target.style.opacity = ''; }, index * 80 + 500);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  cards.forEach(card => observer.observe(card));
}
