import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, setCsrfToken } from '../lib/api';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<{ admin: { email: string }; csrfToken?: string }>('/admin/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      if (result.csrfToken) setCsrfToken(result.csrfToken);
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="type-display text-3xl">Admin login</h1>
      <form onSubmit={handleSubmit} className="mt-8 grid gap-4">
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" className="rounded border border-sand px-3 py-2" />
        <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Password" className="rounded border border-sand px-3 py-2" />
        {error && <p className="text-red-700">{error}</p>}
        <button type="submit" disabled={loading} className="rounded bg-charcoal px-4 py-2 text-warm-white disabled:opacity-50">
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
