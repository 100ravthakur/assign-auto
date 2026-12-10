const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(body.error || `HTTP ${res.status}`);
  }

  return res.json();
}

// Auth
export const auth = {
  signup: (data: { email: string; password: string; name: string }) =>
    request<{ user: User; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  login: (data: { email: string; password: string }) =>
    request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  me: () => request<{ user: User }>('/api/auth/me'),
};

// Documents
export const documents = {
  list: () => request<{ documents: Document[] }>('/api/documents'),
  upload: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<{ document: Document }>('/api/documents/upload', {
      method: 'POST',
      body: formData,
    });
  },
  replace: (id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<{ message: string }>(`/api/documents/${id}`, {
      method: 'PUT',
      body: formData,
    });
  },
  delete: (id: string) =>
    request<{ message: string }>(`/api/documents/${id}`, { method: 'DELETE' }),
};

// Chat
export const chat = {
  listConversations: () =>
    request<{ conversations: Conversation[] }>('/api/chat/conversations'),
  createConversation: (title?: string) =>
    request<{ conversation: Conversation }>('/api/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  deleteConversation: (id: string) =>
    request<{ message: string }>(`/api/chat/conversations/${id}`, { method: 'DELETE' }),
  getMessages: (conversationId: string) =>
    request<{ messages: Message[] }>(`/api/chat/conversations/${conversationId}/messages`),
  sendMessage: (conversationId: string, content: string) =>
    request<{ message: Message }>(`/api/chat/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
};

// Types
export interface User {
  id: string;
  email: string;
  name: string;
  created_at?: string;
}

export interface Document {
  id: string;
  original_name: string;
  file_size: number;
  page_count: number;
  status: 'processing' | 'ready' | 'error' | 'empty';
  uploaded_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface Source {
  document: string;
  page: number;
  excerpt: string;
  similarity: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  created_at: string;
}
