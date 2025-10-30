import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { useState, useEffect } from 'react';

// Components
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import LoadingSpinner from './components/ui/LoadingSpinner';

// Pages
import HomePage from './pages/HomePage';
import GamesPage from './pages/GamesPage';
import GamePage from './pages/GamePage';
import ProfilePage from './pages/ProfilePage';
import LeaderboardPage from './pages/LeaderboardPage';
import SettingsPage from './pages/SettingsPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import AdminDashboard from './pages/admin/AdminDashboard';

// Context
import { useAuth, AuthProvider } from './context/AuthContext.jsx';
import { useSocket, SocketProvider } from './context/SocketContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// AppContent component that uses the hooks
function AppContent() {
  const { user, loading: authLoading } = useAuth();
  const { connected } = useSocket();
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-secondary-50">
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-gray-600">Loading Sari-Saring Laro...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <AppContentWithRouter user={user} isOnline={isOnline} connected={connected} />
    </Router>
  );
}

// Separate component inside Router to use useLocation
function AppContentWithRouter({ user, isOnline, connected }) {
  const location = useLocation();
  
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Online/Offline Status */}
      {!isOnline && (
        <div className="bg-yellow-500 text-white text-center py-2 px-4">
          <p className="text-sm">
            You're offline. Some features may be limited.
          </p>
        </div>
      )}

      {/* Socket Connection Status */}
      {!connected && isOnline && (
        <div className="bg-red-500 text-white text-center py-2 px-4">
          <p className="text-sm">
            Connection issues. Trying to reconnect...
          </p>
        </div>
      )}

      {/* Only show navbar and footer if not on admin pages */}
      {!location.pathname.startsWith('/admin') && <Navbar />}
      
      <main className="flex-1">
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/:gameId" element={<GamePage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/leaderboard/:gameId" element={<LeaderboardPage />} />
          
          {/* Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          
          {/* Protected Routes */}
          <Route 
            path="/profile" 
            element={
              user ? <ProfilePage /> : <LoginPage />
            } 
          />
          <Route 
            path="/profile/:userId" 
            element={<ProfilePage />} 
          />
          <Route 
            path="/settings" 
            element={
              user ? <SettingsPage /> : <LoginPage />
            } 
          />
          
          {/* Admin Routes */}
          <Route 
            path="/admin/*" 
            element={
              user?.isAdmin ? <AdminDashboard /> : <HomePage />
            } 
          />
        </Routes>
      </main>

      {/* Only show navbar and footer if not on admin pages */}
      {!location.pathname.startsWith('/admin') && <Footer />}
      
      {/* Toast Notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#10B981',
              secondary: '#fff',
            },
          },
          error: {
            duration: 5000,
            iconTheme: {
              primary: '#EF4444',
              secondary: '#fff',
            },
          },
        }}
      />
    </div>
  );
}

// Main App component with providers
function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <SocketProvider>
            <AppContent />
          </SocketProvider>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;