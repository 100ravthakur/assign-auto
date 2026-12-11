'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function SignupPage() {
  const { signup } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      await signup(email, password, name);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight text-[#2d2419]">DocChat</h1>
          <p className="mt-2 text-[#5a4a35]">Create an account to get started</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-strong space-y-5 rounded-2xl p-8">
          {error && (
            <div className="rounded-xl bg-red-500/10 p-3 text-sm text-red-800 backdrop-blur-sm">{error}</div>
          )}

          <div>
            <label htmlFor="name" className="block text-sm font-medium text-[#3d2e1c]">Name</label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              className="glass-input mt-1 block w-full rounded-xl px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#3d2e1c]">Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="glass-input mt-1 block w-full rounded-xl px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[#3d2e1c]">Password</label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="glass-input mt-1 block w-full rounded-xl px-4 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-accent w-full rounded-xl px-4 py-2.5 text-sm font-medium"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>

          <p className="text-center text-sm text-[#5a4a35]">
            Already have an account?{' '}
            <Link href="/login" className="font-medium text-[#8b6f47] hover:text-[#6d5636]">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
