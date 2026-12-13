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
        const href = l.href.startsWith('/') && !l.href.startsWith('//')
          ? l.href.slice(1)
          : l.href;
        a.href = new URL(href, document.baseURI).href;
        a.textContent = l.label;
        linkRow.appendChild(a);
      });
      msg.appendChild(linkRow);
    }

    messagesEl.appendChild(msg);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return msg;
  }

  function getOfflineAnswer(question) {
    const text = question.toLowerCase();
    const info = window.PATHIYARA_DATA && window.PATHIYARA_DATA.SHOWROOM_INFO;
    const phone = info ? info.phone : '+91 91885 49337';
    const contactLink = { label: 'Contact Us', href: './contact.html' };

    if (/address|location|where|phone|call|contact/.test(text)) {
      return {
        reply: `Our showrooms are at ${info ? info.urakamAddress : 'Urakam, Thrissur'} and ${info ? info.perumbillisseryAddress : 'Perumbillissery, Thrissur'}. Call us at ${phone}.`,
        links: [contactLink],
      };
    }
    if (/video|tour|mockup|reel|watch/.test(text)) {
      return {
        reply: 'Browse the showroom tours, product demonstrations, bathroom projects, and tile showcases on our videos page.',
        links: [{ label: 'Showroom Videos', href: './videos.html' }],
      };
    }
    if (/catalog|brochure|pdf/.test(text)) {
      return {
        reply: 'Our catalogue library includes 12 brand catalogues for tiles, bathware, and kitchen systems.',
        links: [{ label: 'Browse Catalogues', href: './catalogues.html' }],
      };
    }
    if (/gst|tax|emi|finance/.test(text)) {
      return {
        reply: `Our GSTIN is ${info ? info.gstin : '32BZCPS0826G1ZM'}. Bajaj Finserv EMI options are available; contact the showroom for current terms.`,
        links: [contactLink],
      };
    }
    if (/kitchen|sink|hob|chimney/.test(text)) {
      return {
        reply: 'Our kitchen range includes Faber and Franke sinks and kitchen systems. Contact the showroom for current models and availability.',
        links: [{ label: 'Bathware & Kitchen Sinks', href: './bathware.html' }, contactLink],
      };
    }
    if (/bath|shower|epoxy|grout|tile|floor|wall/.test(text)) {
      return {
        reply: 'For wet areas, consider low-porosity vitrified tiles with an anti-skid or matte finish, and use suitable grout for the installation. Our team can help choose for your space.',
        links: [{ label: 'Tile Buying Guide', href: './spaces.html' }, contactLink],
      };
    }
    return {
      reply: `I can help with showroom locations, videos, catalogues, kitchen systems, and tile guidance. For a tailored answer, call us at ${phone}.`,
      links: [contactLink],
    };
  }

  async function sendQuestion(question) {
    const text = question.trim();
    if (!text) return;
    appendMessage(text, 'user');
    history.push({ role: 'user', text });
    input.value = '';

    const typingEl = appendMessage(
      'Connecting to the showroom assistant… The free service may take up to a minute to wake up.',
      'bot'
    );
    typingEl.style.opacity = '0.65';

    try {
      const localHosts = ['localhost', '127.0.0.1'];
      const localPreview = window.location.protocol === 'file:'
        || localHosts.includes(window.location.hostname);
      const endpoint = window.PATHIYARA_CHAT_API_URL
        || (localPreview
          ? 'http://127.0.0.1:8000/api/chat'
          : new URL('./api/chat', document.baseURI).href);
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 90000);
      let res;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: text, history: history.slice(0, -1).slice(-6) }),
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeout);
      }
      const data = await res.json();
      typingEl.remove();
      if (!res.ok) throw new Error(data.detail || 'Assistant unavailable.');
      if (typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error('Assistant returned an empty reply.');
      }
      const links = Array.isArray(data.links)
        ? data.links.filter((link) => (
          link
          && typeof link.label === 'string'
          && typeof link.href === 'string'
        ))
        : [];
      const reply = data.mode === 'showroom-ai'
        ? `Quick showroom answer (Gemini is temporarily unavailable): ${data.reply}`
        : data.reply;
      appendMessage(reply, 'bot', links);
      history.push({ role: 'assistant', text: data.reply });
    } catch (error) {
      console.error('Showroom assistant request failed.', error);
      typingEl.remove();
      const offlineAnswer = getOfflineAnswer(text);
      appendMessage(`Quick answer (offline): ${offlineAnswer.reply}`, 'bot', offlineAnswer.links);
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
