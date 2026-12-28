import React, { useEffect, useRef, useState } from 'react';
import { Bot, X, Minus, Maximize2, Send, Sparkles } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';

const QUICK_PROMPTS = [
  'Why is Water critical?',
  'Show latest cost estimates',
  'List detected anomalies',
  'Check dataset update status',
  'Explain resource dependencies',
];

export default function FloatingAIAssistant() {
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [status, setStatus] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I am your ResourceTwin AI Assistant. I answer strictly using live records from resourcetwin_db (predictions, danger thresholds, alerts, cost estimates, anomalies & dataset sources). Ask me anything!',
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    if (open && !status) {
      api
        .get('/assistant/status')
        .then((res) => setStatus(res.data))
        .catch(() => setStatus({ mode: 'grounded_data_engine', provider: 'grounded_data_engine' }));
    }
  }, [open, status]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, minimized]);

  const sendQuestion = async (rawText) => {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setSending(true);
    try {
      const res = await api.post('/assistant/chat', { question: text });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.data.reply,
          provider: res.data.provider,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Unable to query assistant service: ${getApiErrorMessage(err)}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {open && (
        <div
          className={`ai-panel ${minimized ? 'minimized' : ''}`}
          role="dialog"
          aria-label="ResourceTwin AI Assistant"
        >
          <div className="ai-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>ResourceTwin AI</div>
                <div style={{ fontSize: 10.5, opacity: 0.88 }}>
                  {status?.api_key_configured
                    ? `Connected: ${status.provider?.toUpperCase()}`
                    : 'Grounded MySQL Engine'}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                aria-label={minimized ? 'Restore chat' : 'Minimize chat'}
                onClick={() => setMinimized((m) => !m)}
                style={{
                  border: 'none',
                  background: 'rgba(255,255,255,0.16)',
                  color: '#FFFFFF',
                  borderRadius: 6,
                  width: 26,
                  height: 26,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                {minimized ? <Maximize2 size={13} /> : <Minus size={13} />}
              </button>
              <button
                type="button"
                aria-label="Close AI Assistant"
                onClick={() => {
                  setOpen(false);
                  setMinimized(false);
                }}
                style={{
                  border: 'none',
                  background: 'rgba(255,255,255,0.16)',
                  color: '#FFFFFF',
                  borderRadius: 6,
                  width: 26,
                  height: 26,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {!minimized && (
            <>
              <div className="ai-messages">
                {messages.map((m, i) => (
                  <div key={i} className={`ai-msg ${m.role}`}>
                    {m.text.replace(/\*\*/g, '')}
                  </div>
                ))}
                {sending && (
                  <div className="ai-msg assistant" style={{ opacity: 0.75 }}>
                    Querying live database records...
                  </div>
                )}
                <div ref={endRef} />
              </div>

              <div className="ai-quick-row">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ai-quick-chip"
                    onClick={() => sendQuestion(q)}
                    disabled={sending}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                className="ai-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion();
                }}
              >
                <input
                  className="input"
                  style={{ flex: 1, height: 34, fontSize: 12.5 }}
                  placeholder="Ask about predictions, danger alerts, costs..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ height: 34, padding: '0 12px' }}
                  disabled={sending || !input.trim()}
                  aria-label="Send message"
                >
                  <Send size={14} />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        className="ai-fab"
        onClick={() => {
          setOpen((prev) => !prev);
          setMinimized(false);
        }}
        aria-label="Open ResourceTwin AI Assistant"
        title="ResourceTwin AI Assistant"
      >
        {open ? <X size={24} /> : <Bot size={26} />}
      </button>
    </>
  );
}
