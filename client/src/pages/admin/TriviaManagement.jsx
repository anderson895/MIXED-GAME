import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../context/AuthContext.jsx';
import DataTable from '../../components/ui/DataTable';

const TriviaManagement = () => {
  const [form, setForm] = useState({ gameId: '', question: '', answer: '', options: ['', ''], difficulty: 'EASY' });
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-trivia'],
    queryFn: async () => {
      const res = await api.get('/admin/trivia');
      return res.data;
    }
  });

  const addOption = () => setForm({ ...form, options: [...form.options, ''] });
  const updateOption = (i, val) => {
    const opts = [...form.options];
    opts[i] = val;
    setForm({ ...form, options: opts });
  };
  const createTrivia = async (e) => {
    e.preventDefault();
    await api.post('/admin/trivia', form);
    setForm({ gameId: '', question: '', answer: '', options: ['', ''], difficulty: 'EASY' });
    refetch();
  };
  const toggleTrivia = async (id) => {
    await api.put(`/admin/trivia/${id}/toggle`);
    refetch();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Create Trivia</h2>
        </div>
        <form onSubmit={createTrivia} className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <input className="input-field" placeholder="Game ID" value={form.gameId} onChange={(e)=>setForm({ ...form, gameId: e.target.value })} required />
          <select className="input-field" value={form.difficulty} onChange={(e)=>setForm({ ...form, difficulty: e.target.value })}>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
          <div className="md:col-span-2">
            <input className="input-field" placeholder="Question" value={form.question} onChange={(e)=>setForm({ ...form, question: e.target.value })} required />
          </div>
          <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-2">
            {form.options.map((opt, i)=> (
              <input key={i} className="input-field" placeholder={`Option ${i+1}`} value={opt} onChange={(e)=>updateOption(i, e.target.value)} required />
            ))}
          </div>
          <div className="md:col-span-2">
            <input className="input-field" placeholder="Correct Answer" value={form.answer} onChange={(e)=>setForm({ ...form, answer: e.target.value })} required />
          </div>
          <div className="md:col-span-2 flex justify-between">
            <button className="btn-outline" type="button" onClick={addOption}>Add Option</button>
            <button className="btn-primary" type="submit">Create Trivia</button>
          </div>
        </form>
      </div>

      {data?.trivia && (
        <DataTable
          title="Trivia List"
          columns={[
            { key: 'question', header: 'Question' },
            { 
              key: 'game', 
              header: 'Game',
              render: (value, item) => item.game?.displayName || '-',
            },
            {
              key: 'difficulty',
              header: 'Difficulty',
              render: (value) => (
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  value === 'EASY' ? 'bg-green-100 text-green-700' :
                  value === 'MEDIUM' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {value}
                </span>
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
            {
              key: 'actions',
              header: 'Actions',
              render: (value, item) => (
                <button 
                  className="px-3 py-1 bg-primary-50 hover:bg-primary-100 text-primary-700 rounded-lg text-xs font-medium transition-colors"
                  onClick={(e) => { e.stopPropagation(); toggleTrivia(item.id); }}
                >
                  {item.isActive ? 'Deactivate' : 'Activate'}
                </button>
              ),
            },
          ]}
          data={data.trivia.map(t => ({
            ...t,
            status: t.isActive ? 'Active' : 'Inactive',
          }))}
          isLoading={isLoading}
          emptyMessage="No trivia found"
          actions={
            <button className="btn-primary text-sm py-2 px-4" onClick={() => refetch()}>
              Refresh
            </button>
          }
        />
      )}
    </div>
  );
};

export default TriviaManagement;

