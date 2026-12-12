/**
 * Pathiyara Tiles & Sanitaries — Separate AI Showroom Assistant
 * Multi-turn conversational assistant backed by POST /api/chat.
 */
const QUICK_PROMPTS = [
  'Suggest tiles for my bathroom',
  'Kitchen sinks & hobs',
  'Showroom address & phone',
  'Bajaj Finserv EMI & GSTIN',
  'Watch showroom videos',
];

function createChatbotUI() {
  const history = [];
  const wrapper = document.createElement('div');
  wrapper.className = 'chatbot-widget';
  wrapper.innerHTML = `
    <button
      type="button"
      class="chatbot-fab"
      id="chatbotToggle"
      aria-label="Open Pathiyara AI Showroom Assistant"
      aria-expanded="false"
      aria-controls="chatbotPanel"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      <span>Pathiyara AI</span>
    </button>

    <section
      class="chatbot-panel"
      id="chatbotPanel"
      role="dialog"
      aria-label="Pathiyara AI Showroom Assistant"
      hidden
    >
      <header class="chatbot-header">
        <div>
          <strong>Pathiyara AI Consultant</strong>
          <span>Tiles · Marbles · Sanitaries · Sinks</span>
        </div>
        <button type="button" class="chatbot-close" id="chatbotClose" aria-label="Close assistant">&times;</button>
      </header>

      <div class="chatbot-messages" id="chatbotMessages" aria-live="polite">
        <div class="chat-msg is-bot">
          <p>Welcome to <strong>Pathiyara Tiles &amp; Sanitaries</strong> (Since 2001). Ask me anything about tiles, marbles, sanitaryware, kitchen sinks, epoxy grouting, EMI options, or our Urakam &amp; Perumbillissery showrooms.</p>
        </div>
      </div>

      <div class="chatbot-chips" id="chatbotChips"></div>

      <form class="chatbot-form" id="chatbotForm">
        <input
          type="text"
          id="chatbotInput"
          placeholder="Ask about rooms, brands, videos, or pricing…"
          autocomplete="off"
          required
        />
        <button type="submit" class="btn btn-primary btn-sm">Send</button>
      </form>
    </section>
  `;

  document.body.appendChild(wrapper);

  const toggle = wrapper.querySelector('#chatbotToggle');
  const closeBtn = wrapper.querySelector('#chatbotClose');
  const panel = wrapper.querySelector('#chatbotPanel');
  const messagesEl = wrapper.querySelector('#chatbotMessages');
  const chipsEl = wrapper.querySelector('#chatbotChips');
  const form = wrapper.querySelector('#chatbotForm');
  const input = wrapper.querySelector('#chatbotInput');

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  }

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  closeBtn.addEventListener('click', () => setOpen(false));

  function appendMessage(text, sender, links = []) {
    const msg = document.createElement('div');
    msg.className = `chat-msg is-${sender}`;
    const p = document.createElement('p');
    p.textContent = text;
    msg.appendChild(p);

    if (links.length) {
      const linkRow = document.createElement('div');
      linkRow.className = 'chat-links';
      links.forEach((l) => {
        const a = document.createElement('a');
        a.href = l.href;
        a.textContent = l.label;
        linkRow.appendChild(a);
      });
      msg.appendChild(linkRow);
    }

    messagesEl.appendChild(msg);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return msg;
  }

  async function sendQuestion(question) {
    const text = question.trim();
    if (!text) return;
    appendMessage(text, 'user');
    history.push({ role: 'user', text });
    input.value = '';

    const typingEl = appendMessage('Thinking…', 'bot');
    typingEl.style.opacity = '0.65';

    try {
      const res = await fetch('./api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history: history.slice(-6) }),
      });
      const data = await res.json();
      typingEl.remove();
      if (!res.ok) throw new Error(data.detail || 'Assistant unavailable.');
      appendMessage(data.reply, 'bot', data.links || []);
      history.push({ role: 'assistant', text: data.reply });
    } catch {
      typingEl.remove();
      appendMessage(
        window.location.protocol === 'file:'
          ? 'The showroom assistant needs the site server. You can still browse the local videos and catalogues, or call +91 91885 49337.'
          : 'Unable to reach the assistant right now. Please call +91 91885 49337 or use our Contact Us page.',
        'bot',
        [{ label: 'Contact Us', href: './contact.html' }]
      );
    }
  }

  QUICK_PROMPTS.forEach((prompt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chat-chip';
    btn.textContent = prompt;
    btn.addEventListener('click', () => sendQuestion(prompt));
    chipsEl.appendChild(btn);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendQuestion(input.value);
  });
}

document.addEventListener('DOMContentLoaded', createChatbotUI);
