import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Button, Container } from '../components/ui';

export default function AccountPage() {
  const { customer, loading, logout } = useAuth();
  const { reload } = useCart();
  const navigate = useNavigate();

  if (loading) {
    return <Container as="main" width="narrow" className="py-14">Loading account…</Container>;
  }

  if (!customer) {
    return (
      <Container as="main" width="narrow" className="py-14">
        <h1 className="type-display text-4xl">Account</h1>
        <p className="mt-4 text-muted">Sign in to view your account.</p>
        <Link to="/login" className="mt-6 inline-block"><Button>Sign in</Button></Link>
      </Container>
    );
  }

  return (
    <Container as="main" width="narrow" className="py-14">
      <p className="eyebrow text-bronze-ink">Customer account</p>
      <h1 className="type-display mt-2 text-4xl">
        {[customer.firstName, customer.lastName].filter(Boolean).join(' ') || 'Your account'}
      </h1>
      <dl className="mt-6 grid gap-2 rounded-[var(--radius-md)] border border-sand bg-warm-white p-6 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Email</dt>
          <dd>{customer.email}</dd>
        </div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/cart"><Button variant="secondary">View bag</Button></Link>
        <Button
          variant="secondary"
          onClick={() => {
            void logout().then(async () => {
              await reload();
              navigate('/');
            });
          }}
        >
          Sign out
        </Button>
      </div>
    </Container>
  );
}
