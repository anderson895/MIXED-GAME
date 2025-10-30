import { useQuery } from '@tanstack/react-query';
import { api } from '../../context/AuthContext.jsx';
import DataTable from '../../components/ui/DataTable';

const GamesManagement = () => {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-games'],
    queryFn: async () => {
      const res = await api.get('/admin/games');
      return res.data.games;
    }
  });

  const toggleGame = async (gameId) => {
    await api.put(`/admin/games/${gameId}/toggle`);
    refetch();
  };

  const columns = [
    {
      key: 'game',
      header: 'Game',
      render: (value, item) => (
        <div>
          <div className="font-medium text-gray-900">{item.displayName}</div>
          <div className="text-xs text-gray-500">{item.name}</div>
  </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (value) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          value === 'Active' 
            ? 'bg-green-100 text-green-700' 
            : 'bg-red-100 text-red-700'
        }`}>
          {value}
        </span>
      ),
    },
    { key: 'matches', header: 'Matches' },
    { key: 'players', header: 'Players' },
    {
      key: 'actions',
      header: 'Actions',
      render: (value, item) => (
        <button 
          className="px-3 py-1 bg-primary-50 hover:bg-primary-100 text-primary-700 rounded-lg text-xs font-medium transition-colors"
          onClick={(e) => { e.stopPropagation(); toggleGame(item.id); }}
        >
          {item.isActive ? 'Deactivate' : 'Activate'}
        </button>
      ),
    },
  ];

  const formattedData = data?.map(game => ({
    ...game,
    status: game.isActive ? 'Active' : 'Inactive',
    matches: game._count?.matches || 0,
    players: game._count?.gameStats || 0,
  })) || [];

  return (
    <DataTable
      title="Games Management"
      columns={columns}
      data={formattedData}
      isLoading={isLoading}
      emptyMessage="No games found"
      actions={
        <button className="btn-primary text-sm py-2 px-4" onClick={() => refetch()}>
          Refresh
        </button>
      }
    />
);
};

export default GamesManagement;

