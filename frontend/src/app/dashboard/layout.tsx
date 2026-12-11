'use client';

import { useAuth } from '@/lib/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Link from 'next/link';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#8b6f47] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="glass-strong mx-4 mt-4 flex items-center justify-between rounded-2xl px-6 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#8b6f47] text-sm font-bold text-white">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <Link href="/dashboard" className="text-xl font-bold text-[#2d2419]">DocChat</Link>
        </div>
        <div className="flex items-center gap-1">
          <Link href="/dashboard" className="rounded-xl px-4 py-2 text-sm font-medium text-[#3d2e1c] transition-colors hover:bg-white/30">Documents</Link>
          <Link href="/dashboard/chat" className="rounded-xl px-4 py-2 text-sm font-medium text-[#3d2e1c] transition-colors hover:bg-white/30">Chat</Link>
          <span className="ml-2 text-sm text-[#5a4a35]">{user.name}</span>
          <button onClick={logout} className="ml-2 rounded-xl px-3 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-500/10">Sign out</button>
        </div>
      </header>
      <main className="flex-1 overflow-hidden p-4">{children}</main>
    </div>
  );
}
