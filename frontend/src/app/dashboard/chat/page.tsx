'use client';

import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { chat as chatApi, Conversation, Message } from '@/lib/api';

export default function ChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatApi.listConversations().then(res => setConversations(res.conversations));
  }, []);

  useEffect(() => {
    if (activeConv) {
      chatApi.getMessages(activeConv).then(res => setMessages(res.messages));
    } else {
      setMessages([]);
    }
  }, [activeConv]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleNewChat = async () => {
    try {
      const res = await chatApi.createConversation();
      setConversations(prev => [res.conversation, ...prev]);
      setActiveConv(res.conversation.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create chat');
    }
  };

  const handleDeleteConv = async (id: string) => {
    try {
      await chatApi.deleteConversation(id);
      setConversations(prev => prev.filter(c => c.id !== id));
      if (activeConv === id) {
        setActiveConv(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete chat');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;

    let convId = activeConv;
    if (!convId) {
      const res = await chatApi.createConversation();
      setConversations(prev => [res.conversation, ...prev]);
      convId = res.conversation.id;
      setActiveConv(convId);
    }

    const userMsg: Message = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: input,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setSending(true);
    setError('');

    try {
      const res = await chatApi.sendMessage(convId, userMsg.content);
      setMessages(prev => [...prev, res.message]);
      chatApi.listConversations().then(r => setConversations(r.conversations));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full gap-4">
      {/* Sidebar */}
      <div className="glass flex w-64 shrink-0 flex-col rounded-2xl">
        <div className="p-3">
          <button
            onClick={handleNewChat}
            className="btn-accent w-full rounded-xl px-3 py-2.5 text-sm font-medium"
          >
            + New Chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-2">
          {conversations.map(conv => (
            <div
              key={conv.id}
              className={`group flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-all ${activeConv === conv.id ? 'bg-white/40 text-[#2d2419] font-medium' : 'text-[#3d2e1c] hover:bg-white/20'}`}
              onClick={() => setActiveConv(conv.id)}
            >
              <span className="flex-1 truncate">{conv.title}</span>
              <button
                onClick={e => { e.stopPropagation(); handleDeleteConv(conv.id); }}
                className="hidden rounded-lg p-0.5 text-[#8b6f47]/50 hover:text-red-700 group-hover:block"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div className="glass flex flex-1 flex-col rounded-2xl">
        {error && (
          <div className="mx-4 mt-3 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-800">{error}</div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#8b6f47]/10">
                <svg className="h-8 w-8 text-[#8b6f47]/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#2d2419]">Ask anything about your documents</h3>
              <p className="mt-1 max-w-sm text-sm text-[#5a4a35]">Upload documents first, then ask questions here. Answers include citations showing where the information came from.</p>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-4">
              {messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${msg.role === 'user' ? 'btn-accent' : 'glass-strong'}`}>
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                    ) : (
                      <div className="prose prose-sm max-w-none text-sm text-[#2d2419] prose-headings:text-[#2d2419] prose-headings:font-semibold prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-strong:text-[#2d2419] prose-code:text-[#5a4a35] prose-code:bg-white/30 prose-code:rounded prose-code:px-1 prose-pre:bg-white/20 prose-pre:rounded-xl">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    )}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 border-t border-[#8b6f47]/10 pt-3">
                        <p className="mb-1.5 text-xs font-semibold text-[#5a4a35]">Sources:</p>
                        <div className="space-y-1.5">
                          {msg.sources.map((src, i) => (
                            <div key={i} className="rounded-xl bg-white/30 p-2.5 text-xs backdrop-blur-sm">
                              <span className="font-medium text-[#2d2419]">{src.document}</span>
                              <span className="text-[#5a4a35]"> — Page {src.page}</span>
                              <p className="mt-0.5 text-[#5a4a35] line-clamp-2">{src.excerpt}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div className="glass-strong rounded-2xl px-5 py-4">
                    <div className="flex items-center gap-1.5">
                      <div className="h-2 w-2 animate-bounce rounded-full bg-[#8b6f47]" style={{ animationDelay: '0ms' }} />
                      <div className="h-2 w-2 animate-bounce rounded-full bg-[#8b6f47]" style={{ animationDelay: '150ms' }} />
                      <div className="h-2 w-2 animate-bounce rounded-full bg-[#8b6f47]" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input */}
        <form onSubmit={handleSend} className="border-t border-white/20 p-4">
          <div className="mx-auto flex max-w-3xl gap-3">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask a question about your documents..."
              className="glass-input flex-1 rounded-xl px-4 py-2.5 text-sm"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="btn-accent rounded-xl px-5 py-2.5 text-sm font-medium"
            >
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
