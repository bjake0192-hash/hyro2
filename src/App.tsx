import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LocaleProvider } from './contexts/LocaleContext';
import { VatProvider } from './contexts/VatContext';
import AppLayout from './layouts/AppLayout';
import Routes from './routes';
import PushNotificationHandler from './components/PushNotificationHandler';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LocaleProvider>
          <VatProvider>
            <AppLayout>
              <Routes />
              {/* Push Notification Handler - handles registration and token management */}
              <PushNotificationHandler />
            </AppLayout>
          </VatProvider>
        </LocaleProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

