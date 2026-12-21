import { Route, Routes } from 'react-router-dom';
import { BRAND } from '@arafat/shared';

// Placeholder shell only. The homepage is built in Phase 4.
export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <main style={{ padding: '4rem', textAlign: 'center' }}>
            <h1>{BRAND.name}</h1>
            <p>Project foundation ready.</p>
          </main>
        }
      />
    </Routes>
  );
}
