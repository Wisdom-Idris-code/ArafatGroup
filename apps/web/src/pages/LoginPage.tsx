import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Button, Container } from '../components/ui';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { reload } = useCart();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      await reload();
      navigate('/cart');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Container as="main" width="narrow" className="py-14">
      <p className="eyebrow text-bronze-ink">Customer account</p>
      <h1 className="type-display mt-2 text-4xl">Sign in</h1>
      <p className="mt-3 text-muted">Your guest bag will be moved into your account after sign in.</p>
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 grid gap-4 rounded-[var(--radius-md)] border border-sand bg-warm-white p-6">
        <label className="grid gap-1 text-sm">
          <span>Email</span>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded border border-sand px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm">
          <span>Password</span>
          <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded border border-sand px-3 py-2" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <Button type="submit" loading={loading} fullWidth>Sign in</Button>
        <p className="text-sm text-muted">
          New here? <Link to="/register" className="underline underline-offset-4">Create an account</Link>
        </p>
      </form>
    </Container>
  );
}
