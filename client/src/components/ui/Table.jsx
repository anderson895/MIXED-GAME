/* eslint-disable no-unused-vars */
import { motion } from 'framer-motion';

/**
 * Reusable Table Component
 * @param {Array} columns - Array of column definitions { key, header, accessor? }
 * @param {Array} data - Array of data objects
 * @param {ReactNode} renderCell - Optional custom cell renderer function
 * @param {string} className - Additional CSS classes
 * @param {boolean} isLoading - Loading state
 * @param {ReactNode} emptyMessage - Message to show when no data
 * @param {boolean} striped - Whether to apply alternating row colors
 * @param {boolean} hover - Whether to apply hover effects
 */
const Table = ({
  columns = [],
  data = [],
  renderCell = null,
  className = '',
  isLoading = false,
  emptyMessage = 'No data available',
  striped = true,
  hover = true,
  onRowClick = null,
}) => {
  // Default cell renderer
  const renderDefaultCell = (item, column) => {
    const value = typeof column.accessor === 'function' 
      ? column.accessor(item) 
      : item[column.key];
    
    return column.render ? column.render(value, item) : value;
  };

  const getCellValue = (item, column) => {
    if (renderCell) {
      return renderCell(item, column);
    }
    return renderDefaultCell(item, column);
  };

  const tableVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
      },
    },
  };

  const rowVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0 },
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
        <span className="ml-3 text-gray-600">Loading...</span>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="py-12 text-center text-gray-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <motion.div
      className={`overflow-hidden rounded-lg ${className}`}
      variants={tableVariants}
      initial="hidden"
      animate="visible"
    >
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gradient-to-r from-primary-50 to-secondary-50">
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column.key || index}
                  className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider"
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data.map((item, rowIndex) => (
              <motion.tr
                key={item.id || rowIndex}
                variants={rowVariants}
                className={`
                  transition-all duration-200
                  ${striped && rowIndex % 2 !== 0 ? 'bg-gray-50' : ''}
                  ${hover ? 'hover:bg-primary-50 cursor-pointer' : ''}
                  ${onRowClick ? 'cursor-pointer' : ''}
                `}
                onClick={() => onRowClick && onRowClick(item)}
                whileHover={{ scale: hover ? 1.01 : 1 }}
                whileTap={{ scale: 0.99 }}
              >
                {columns.map((column, colIndex) => (
                  <td
                    key={column.key || colIndex}
                    className="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
                  >
                    {getCellValue(item, column)}
                  </td>
                ))}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
};

export default Table;


