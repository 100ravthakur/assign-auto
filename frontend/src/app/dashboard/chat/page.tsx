'use client';

import { useState, useEffect, useRef } from 'react';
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
      // Refresh conversation list to get updated titles
      chatApi.listConversations().then(r => setConversations(r.conversations));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="flex w-64 flex-col border-r bg-white">
        <div className="p-3">
          <button
            onClick={handleNewChat}
            className="w-full rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + New Chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.map(conv => (
            <div
              key={conv.id}
              className={`group flex cursor-pointer items-center gap-2 px-3 py-2.5 text-sm hover:bg-gray-100 ${activeConv === conv.id ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}`}
              onClick={() => setActiveConv(conv.id)}
            >
              <span className="flex-1 truncate">{conv.title}</span>
              <button
                onClick={e => { e.stopPropagation(); handleDeleteConv(conv.id); }}
                className="hidden text-gray-400 hover:text-red-600 group-hover:block"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex flex-1 flex-col">
        {error && (
          <div className="border-b bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-gray-500">
              <svg className="mb-4 h-16 w-16 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900">Ask anything about your documents</h3>
              <p className="mt-1 max-w-sm text-sm">Upload documents first, then ask questions here. Answers include citations showing where the information came from.</p>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white shadow-sm ring-1 ring-gray-200'}`}>
                    <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 border-t border-gray-100 pt-3">
                        <p className="mb-1.5 text-xs font-medium text-gray-500">Sources:</p>
                        <div className="space-y-1.5">
                          {msg.sources.map((src, i) => (
                            <div key={i} className="rounded-lg bg-gray-50 p-2 text-xs">
                              <span className="font-medium text-gray-700">{src.document}</span>
                              <span className="text-gray-500"> — Page {src.page}</span>
                              <p className="mt-0.5 text-gray-500 line-clamp-2">{src.excerpt}</p>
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
                  <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-gray-200">
                    <div className="flex items-center gap-1.5">
                      <div className="h-2 w-2 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: '0ms' }} />
                      <div className="h-2 w-2 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: '150ms' }} />
                      <div className="h-2 w-2 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input */}
        <form onSubmit={handleSend} className="border-t bg-white p-4">
          <div className="mx-auto flex max-w-3xl gap-3">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask a question about your documents..."
              className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
