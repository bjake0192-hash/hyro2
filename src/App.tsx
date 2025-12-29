import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LocaleProvider } from './contexts/LocaleContext';
import { VatProvider } from './contexts/VatContext';
import { router } from './routes';

function App() {
  return (
    <AuthProvider>
      <LocaleProvider>
        <VatProvider>
          <RouterProvider router={router} />
        </VatProvider>
      </LocaleProvider>
    </AuthProvider>
  );
}

export default App;

