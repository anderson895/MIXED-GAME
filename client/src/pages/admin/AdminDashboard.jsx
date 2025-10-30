import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { 
  BarChart3, 
  Users, 
  Gamepad2, 
  Trophy,
  Settings,
  Shield,
  Activity,
} from 'lucide-react';
import { api } from '../../context/AuthContext.jsx';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

// Import admin section components
import DashboardOverview from './DashboardOverview';
import UsersManagement from './UsersManagement';
import GamesManagement from './GamesManagement';
import TriviaManagement from './TriviaManagement';
import SettingsPanel from './SettingsPanel';

const AdminDashboard = () => {
  const location = useLocation();

  // Fetch dashboard statistics
  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => {
      const response = await api.get('/admin/dashboard');
      return response.data;
    }
  });

  const navigation = [
    { id: 'dashboard', name: 'Dashboard', icon: BarChart3, href: '/admin' },
    { id: 'users', name: 'Users', icon: Users, href: '/admin/users' },
    { id: 'games', name: 'Games', icon: Gamepad2, href: '/admin/games' },
    { id: 'trivia', name: 'Trivia', icon: Trophy, href: '/admin/trivia' },
    { id: 'settings', name: 'Settings', icon: Settings, href: '/admin/settings' },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4">
            <div className="flex items-center space-x-4">
              <div className="w-10 h-10 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-lg flex items-center justify-center">
                <Shield className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
                <p className="text-gray-600">Manage Sari-Saring Laro platform</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Activity className="h-5 w-5 text-green-500" />
              <span className="text-sm text-gray-600">System Online</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar */}
          <div className="w-full lg:w-64">
            <nav className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
              <ul className="space-y-2">
                {navigation.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.href;
                  return (
                    <li key={item.id}>
                      <Link
                        to={item.href}
                        className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200 ${
                          isActive
                            ? 'bg-primary-50 text-primary-600 border border-primary-200'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{item.name}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Main Content */}
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<DashboardOverview data={dashboardData} />} />
              <Route path="/users" element={<UsersManagement />} />
              <Route path="/games" element={<GamesManagement />} />
              <Route path="/trivia" element={<TriviaManagement />} />
              <Route path="/settings" element={<SettingsPanel />} />
            </Routes>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
