import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../context/AuthContext.jsx';
import DataTable from '../../components/ui/DataTable';

const UsersManagement = () => {
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-users', page, limit, search, status],
    queryFn: async () => {
      const params = new URLSearchParams({ page, limit, search, status });
      const res = await api.get(`/admin/users?${params.toString()}`);
      return res.data;
    }
  });

  const toggleUser = async (user) => {
    await api.put(`/admin/users/${user.id}/status`, { isActive: !user.isActive });
    refetch();
  };

  const toggleAdmin = async (user) => {
    await api.put(`/admin/users/${user.id}/status`, { isActive: user.isActive, isAdmin: !user.isAdmin });
    refetch();
  };

  const columns = [
    {
      key: 'user',
      header: 'User',
      render: (value, item) => (
        <div className="flex items-center gap-2">
          {item.avatar ? (
            <img src={item.avatar} className="w-8 h-8 rounded-full" alt={item.username} />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gray-200" />
          )}
          <span className="font-medium text-gray-900">{item.username}</span>
        </div>
      ),
    },
    { key: 'email', header: 'Email' },
    { key: 'level', header: 'Level' },
    { key: 'xp', header: 'XP' },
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
    {
      key: 'role',
      header: 'Role',
      render: (value) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          value === 'Admin' 
            ? 'bg-purple-100 text-purple-700' 
            : 'bg-gray-100 text-gray-700'
        }`}>
          {value}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (value, item) => (
        <div className="flex gap-2">
          <button 
            className="px-3 py-1 bg-primary-50 hover:bg-primary-100 text-primary-700 rounded-lg text-xs font-medium transition-colors"
            onClick={(e) => { e.stopPropagation(); toggleUser(item); }}
          >
            {item.isActive ? 'Deactivate' : 'Activate'}
          </button>
          <button 
            className="px-3 py-1 bg-secondary-50 hover:bg-secondary-100 text-secondary-700 rounded-lg text-xs font-medium transition-colors"
            onClick={(e) => { e.stopPropagation(); toggleAdmin(item); }}
          >
            {item.isAdmin ? 'Revoke Admin' : 'Make Admin'}
          </button>
        </div>
      ),
    },
  ];

  const formattedData = data?.users?.map(user => ({
    ...user,
    status: user.isActive ? 'Active' : 'Inactive',
    role: user.isAdmin ? 'Admin' : 'User',
  })) || [];

  return (
    <DataTable
      title="Users Management"
      columns={columns}
      data={formattedData}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search users..."
      isLoading={isLoading}
      emptyMessage="No users found"
      pagination={data?.pagination ? {
        page: data.pagination.page,
        limit: data.pagination.limit,
        total: data.pagination.total,
        pages: data.pagination.pages,
      } : null}
      onPageChange={setPage}
      filters={
        <select 
          value={status} 
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-colors"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      }
      actions={
        <button className="btn-primary text-sm py-2 px-4">
          Refresh
        </button>
      }
    />
  );
};

export default UsersManagement;

