'use client';

import { useState, useEffect, useRef } from 'react';
import { documents as docsApi, Document } from '@/lib/api';

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);

  const loadDocs = async () => {
    try {
      const res = await docsApi.list();
      setDocs(res.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents');
    }
  };

  useEffect(() => { loadDocs(); }, []);

  useEffect(() => {
    const hasProcessing = docs.some(d => d.status === 'processing');
    if (!hasProcessing) return;
    const interval = setInterval(loadDocs, 3000);
    return () => clearInterval(interval);
  }, [docs]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      await docsApi.upload(file);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replacingId) return;
    setUploading(true);
    setError('');
    try {
      await docsApi.replace(replacingId, file);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Replace failed');
    } finally {
      setUploading(false);
      setReplacingId(null);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await docsApi.delete(id);
      setDocs(prev => prev.filter(d => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      processing: 'bg-amber-500/15 text-amber-900',
      ready: 'bg-emerald-500/15 text-emerald-900',
      error: 'bg-red-500/15 text-red-900',
      empty: 'bg-gray-500/15 text-gray-900',
    };
    return (
      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] || styles.error}`}>
        {status === 'processing' && <span className="mr-1.5 h-2 w-2 animate-pulse rounded-full bg-amber-500" />}
        {status}
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-[#2d2419]">Your Documents</h2>
        <label className={`btn-accent cursor-pointer rounded-xl px-5 py-2.5 text-sm font-medium ${uploading ? 'opacity-50' : ''}`}>
          {uploading ? 'Uploading...' : 'Upload PDF'}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={handleUpload}
            disabled={uploading}
          />
        </label>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-800 backdrop-blur-sm">{error}</div>
      )}

      <input
        ref={replaceInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleReplace}
      />

      {docs.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <svg className="mx-auto h-14 w-14 text-[#8b6f47]/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
          </svg>
          <h3 className="mt-4 text-lg font-semibold text-[#2d2419]">No documents yet</h3>
          <p className="mt-1 text-sm text-[#5a4a35]">Upload a PDF to start chatting with your documents.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {docs.map(doc => (
            <div key={doc.id} className="glass group flex items-center justify-between rounded-2xl p-4 transition-all hover:bg-white/35">
              <div className="flex items-center gap-4 flex-1 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8b6f47]/15">
                  <svg className="h-6 w-6 text-[#8b6f47]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-medium text-[#2d2419]">{doc.original_name}</h3>
                  <div className="mt-0.5 flex items-center gap-3 text-sm text-[#5a4a35]">
                    <span>{formatSize(doc.file_size)}</span>
                    {doc.page_count > 0 && <span>{doc.page_count} pages</span>}
                    {statusBadge(doc.status)}
                  </div>
                </div>
              </div>
              <div className="ml-4 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  onClick={() => { setReplacingId(doc.id); replaceInputRef.current?.click(); }}
                  className="rounded-xl px-3 py-1.5 text-sm font-medium text-[#8b6f47] transition-colors hover:bg-[#8b6f47]/10"
                >
                  Replace
                </button>
                <button
                  onClick={() => handleDelete(doc.id, doc.original_name)}
                  className="rounded-xl px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-500/10"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
