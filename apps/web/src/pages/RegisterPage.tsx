import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Button, Container } from '../components/ui';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { reload } = useCart();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register({
        email,
        password,
        ...(firstName ? { firstName } : {}),
        ...(lastName ? { lastName } : {}),
      });
      await reload();
      navigate('/cart');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Container as="main" width="narrow" className="py-14">
      <p className="eyebrow text-bronze-ink">Customer account</p>
      <h1 className="type-display mt-2 text-4xl">Create an account</h1>
      <p className="mt-3 text-muted">Keep your bag, delivery details and order history in one place.</p>
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 grid gap-4 rounded-[var(--radius-md)] border border-sand bg-warm-white p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span>First name (optional)</span>
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="rounded border border-sand px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm">
            <span>Last name (optional)</span>
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} className="rounded border border-sand px-3 py-2" />
          </label>
        </div>
        <label className="grid gap-1 text-sm">
          <span>Email</span>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded border border-sand px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm">
          <span>Password (at least 8 characters)</span>
          <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="rounded border border-sand px-3 py-2" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <Button type="submit" loading={loading} fullWidth>Create account</Button>
        <p className="text-sm text-muted">
          Already have an account? <Link to="/login" className="underline underline-offset-4">Sign in</Link>
        </p>
      </form>
      <p className="mt-4 text-xs text-muted">
        Password reset by email is not available yet because no email provider is connected.
      </p>
    </Container>
  );
}
