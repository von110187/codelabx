import React, { useState, useRef, useEffect, useMemo } from 'react';
import { escHtml, renderMarkdown, safeGet, safeSet } from '../../../shared/utils';
import { sendSuggest } from '../api/suggestApi';
import { fetchTutorialSlugs } from '../../tutorials/api/tutorialsApi';

function TypingIndicator() {
  return (
    <div className="msg ai">
      <div className="msg-avatar">AI</div>
      <div className="msg-bubble">
        <div className="typing">
          <span /><span /><span />
        </div>
      </div>
    </div>
  );
}

function Message({ role, content, isMarkdown, onOpenTutorial }) {
  const bubbleRef = useRef(null);

  // Track whether window.marked has loaded. marked is injected via a CDN
  // script tag, so it may not be available immediately on first render.
  // Polling lets useMemo re-run once it arrives without blocking the component.
  const [markedReady, setMarkedReady] = useState(() => typeof window.marked !== 'undefined');
  useEffect(() => {
    if (markedReady) return;
    const id = setInterval(() => {
      if (typeof window.marked !== 'undefined') {
        setMarkedReady(true);
        clearInterval(id);
      }
    }, 100);
    return () => clearInterval(id);
  }, [markedReady]);

  // Render AI markdown messages. [tutorial:slug] tokens are replaced with
  // opaque placeholders BEFORE marked runs so marked cannot misinterpret
  // them as link syntax. Placeholders are then swapped for styled buttons
  // in the same pass, guaranteeing consistent output regardless of when
  // marked finishes loading. markedReady is a dependency so this re-runs
  // once marked becomes available after the initial render.
  const renderedMarkdown = useMemo(() => {
    if (!isMarkdown) return null;

    const slugMap = [];
    const sanitized = content.replace(
      /\[tutorial:([^\]]+)\]/g,
      (_, slug) => {
        const idx = slugMap.length;
        slugMap.push(slug);
        return `XXTUTREFXX${idx}XXTUTREFXX`;
      }
    );

    const html = renderMarkdown(sanitized);

    return html.replace(/XXTUTREFXX(\d+)XXTUTREFXX/g, (_, idx) => {
      const slug = slugMap[Number(idx)] || idx;
      return (
        `<button class="ai-tutorial-link" data-slug="${slug}" title="Open tutorial">` +
        `<svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" style="vertical-align:-1px;margin-right:3px">` +
        `<path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>` +
        `</svg>${slug}</button>`
      );
    });
  }, [content, isMarkdown, markedReady]);

  // Inject interactive elements into rendered HTML after each render:
  // - Click handlers for [tutorial:slug] buttons
  // - Copy buttons on every <pre> code block
  // These can't be done declaratively because the HTML is set via innerHTML.
  useEffect(() => {
    if (!isMarkdown || !bubbleRef.current || renderedMarkdown === null) return;

    bubbleRef.current.innerHTML = renderedMarkdown;

    bubbleRef.current.querySelectorAll('.ai-tutorial-link').forEach(btn => {
      btn.addEventListener('click', () => onOpenTutorial?.(btn.dataset.slug));
    });

    bubbleRef.current.querySelectorAll('pre').forEach(pre => {
      pre.style.position = 'relative';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'msg-code-copy';
      copyBtn.title     = 'Copy code';
      copyBtn.innerHTML =
        `<svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">` +
        `<rect x="9" y="9" width="13" height="13" rx="2"/>` +
        `<path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>` +
        `</svg>Copy`;

      copyBtn.addEventListener('click', () => {
        const code = pre.querySelector('code')?.innerText ?? pre.innerText;
        navigator.clipboard.writeText(code).then(() => {
          copyBtn.classList.add('copied');
          copyBtn.innerHTML =
            `<svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">` +
            `<polyline points="20 6 9 17 4 12"/>` +
            `</svg>Copied!`;
          setTimeout(() => {
            copyBtn.classList.remove('copied');
            copyBtn.innerHTML =
              `<svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">` +
              `<rect x="9" y="9" width="13" height="13" rx="2"/>` +
              `<path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>` +
              `</svg>Copy`;
          }, 2000);
        });
      });

      pre.appendChild(copyBtn);
    });
  }, [renderedMarkdown, isMarkdown, onOpenTutorial]);

  return (
    <div className={`msg ${role}`}>
      <div className="msg-avatar">{role === 'user' ? 'You' : 'AI'}</div>
      {isMarkdown ? (
        <div ref={bubbleRef} className="msg-bubble md-content" />
      ) : (
        <div className="msg-bubble">{content}</div>
      )}
    </div>
  );
}

function AiAssistant({ reviewId, getCode, chatHistory = [], onCollapsedChange, onOpenTutorial }) {
  const safeChatHistory = Array.isArray(chatHistory) ? chatHistory : [];

  // Stable numeric IDs for message list keys. Using array index as key would
  // cause React to reuse DOM nodes incorrectly when messages are appended.
  const msgIdRef = useRef(0);
  const makeMsg  = (role, content, isMarkdown) => ({
    id: ++msgIdRef.current,
    role,
    content,
    isMarkdown,
  });

  const buildMessages = (history) => [
    makeMsg('ai', 'Hi! I can explain any change, concept, or error. Ask me anything about the code — I always see what\'s in the editor.', false),
    ...history.map(m => makeMsg(
      m.role === 'user' ? 'user' : 'ai',
      m.message,
      m.role === 'assistant',
    )),
  ];

  // AiAssistant is keyed on aiKey in EditorPage so it fully remounts for
  // each review with chatHistory already populated — no useEffect sync needed.
  const [messages,      setMessages]      = useState(() => buildMessages(safeChatHistory));
  const [input,         setInput]         = useState('');
  const [typing,        setTyping]        = useState(false);
  const [collapsed,     setCollapsed]     = useState(() => safeGet('ai_assistant_collapsed') !== 'false');
  const [tutorialSlugs, setTutorialSlugs] = useState([]);

  // Fetch available tutorial slugs once for AI context injection.
  // Non-blocking — the AI still works without them; it just can't link tutorials.
  useEffect(() => {
    fetchTutorialSlugs().then(setTutorialSlugs).catch(() => {});
  }, []);

  // Notify EditorPage so it can hide/show the drag handle above the panel
  useEffect(() => {
    onCollapsedChange?.(collapsed);
    safeSet('ai_assistant_collapsed', String(collapsed));
  }, [collapsed, onCollapsedChange]);

  // Restore the panel height when expanding. If the user previously dragged
  // the panel to a custom height, use that; otherwise default to 280px.
  useEffect(() => {
    const el = document.getElementById('aiAssistant');
    if (!el) return;
    if (collapsed) {
      el.style.height = '';
    } else {
      const current = parseFloat(el.style.height) || 48;
      el.style.height = (current > 48 ? current : 280) + 'px';
    }
  }, [collapsed]);

  const messagesRef = useRef(null);
  const inputRef    = useRef(null);

  // Auto-scroll to the latest message whenever messages or the typing
  // indicator changes.
  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages, typing]);

  const requestIdRef = useRef(0);
  const isMounted    = useRef(true);
  useEffect(() => {
    // Re-affirm on every effect run so React StrictMode's double-invoke
    // (cleanup → re-run) does not leave isMounted permanently false in dev.
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  async function sendMessage() {
    const question = input.trim();
    if (!question) return;

    const code = getCode ? getCode() : null;
    const id   = ++requestIdRef.current;

    setInput('');
    if (inputRef.current) inputRef.current.style.height = 'auto';

    setMessages(prev => [...prev, makeMsg('user', question, false)]);
    setTyping(true);

    const data = await sendSuggest({ question, code, review_id: reviewId, tutorial_slugs: tutorialSlugs });

    // Discard stale responses if another message was sent before this one resolved
    if (id !== requestIdRef.current) return;
    if (!isMounted.current) return;

    try {
      if (data.error) {
        setMessages(prev => [...prev, makeMsg('ai', `Error: ${data.error}`, false)]);
      } else {
        const answer = data.answer || 'No response returned.';
        setMessages(prev => [...prev, makeMsg('ai', answer, true)]);
      }
    } finally {
      if (isMounted.current) setTyping(false);
    }
  }

  function handleKeyDown(e) {
    // Enter sends; Shift+Enter inserts a newline
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function handleInput(e) {
    // Auto-grow the textarea up to 100px, then scroll
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px';
  }

  return (
    <>
      <div className={`ai-assistant${collapsed ? ' ai-collapsed' : ''}`} id="aiAssistant">
        <div
          className="ai-header"
          onClick={() => setCollapsed(c => !c)}
          style={{ cursor: 'pointer' }}
          title="Click to collapse/expand"
        >
          <div className="ai-dot" />
          <span className="ai-label">AI Assistant</span>
          <span className="ai-model">claude-sonnet</span>
          <svg
            id="aiCollapseIcon"
            width="14" height="14" fill="none" viewBox="0 0 24 24"
            stroke="currentColor" strokeWidth="2.5"
            style={{
              marginLeft: '6px',
              color: 'var(--text3)',
              transition: 'transform 0.2s',
              flexShrink: 0,
              transform: collapsed ? 'rotate(180deg)' : 'none',
            }}
          >
            <polyline points="18 15 12 9 6 15" />
          </svg>
        </div>

        <div className="ai-messages" ref={messagesRef}>
          {messages.map((msg) => (
            <Message
              key={msg.id}
              role={msg.role}
              content={msg.content}
              isMarkdown={msg.isMarkdown}
              onOpenTutorial={onOpenTutorial}
            />
          ))}
          {typing && <TypingIndicator />}
        </div>

        <div className="ai-input-wrap">
          <div className="ai-input-row">
            <textarea
              ref={inputRef}
              className="ai-input"
              placeholder="Ask about the code…"
              rows={1}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onInput={handleInput}
            />
            <button className="ai-send" onClick={sendMessage}>
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
          <div className="ai-hint">Enter to send · Shift+Enter for new line</div>
        </div>
      </div>
    </>
  );
}

export default React.memo(AiAssistant);
