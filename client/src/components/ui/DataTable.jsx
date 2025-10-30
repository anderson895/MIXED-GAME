import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Filter } from 'lucide-react';
import Table from './Table';
import LoadingSpinner from './LoadingSpinner';

/**
 * Enhanced DataTable Component with search, filters, and pagination
 * @param {Array} columns - Column definitions
 * @param {Array} data - Data array
 * @param {Function} onSearchChange - Search handler
 * @param {Function} onFilterChange - Filter handler
 * @param {Object} pagination - Pagination object { page, limit, total, pages }
 * @param {Function} onPageChange - Page change handler
 * @param {ReactNode} filters - Custom filter components
 * @param {ReactNode} actions - Custom action buttons
 */
const DataTable = ({
  columns = [],
  data = [],
  title = '',
  searchValue = '',
  onSearchChange = null,
  searchPlaceholder = 'Search...',
  filters = null,
  pagination = null,
  onPageChange = null,
  actions = null,
  isLoading = false,
  emptyMessage = 'No data available',
  className = '',
  renderCell = null,
  onRowClick = null,
}) => {
  const [localSearch, setLocalSearch] = useState('');

  const handleSearch = (value) => {
    setLocalSearch(value);
    if (onSearchChange) {
      onSearchChange(value);
    }
  };

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden ${className}`}>
      {/* Header */}
      {(title || onSearchChange || filters || actions) && (
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Title */}
            {title && (
              <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
            )}
            
            {/* Right side controls */}
            <div className="flex flex-col sm:flex-row gap-3 flex-1 sm:justify-end">
              {/* Search */}
              {onSearchChange && (
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    value={searchValue || localSearch}
                    onChange={(e) => handleSearch(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-colors duration-200"
                  />
                </div>
              )}

              {/* Filters */}
              {filters && (
                <div className="flex items-center gap-2">
                  {filters}
                </div>
              )}

              {/* Actions */}
              {actions && (
                <div className="flex items-center gap-2">
                  {actions}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="p-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <Table
            columns={columns}
            data={data}
            renderCell={renderCell}
            emptyMessage={emptyMessage}
            onRowClick={onRowClick}
          />
        )}
      </div>

      {/* Pagination */}
      {pagination && onPageChange && (
        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
            {pagination.total} entries
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => onPageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center gap-1"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>
            
            <span className="px-4 py-2 text-sm text-gray-600">
              Page {pagination.page} of {pagination.pages || 1}
            </span>
            
            <button
              onClick={() => onPageChange(pagination.page + 1)}
              disabled={pagination.page >= (pagination.pages || 1)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center gap-1"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataTable;


