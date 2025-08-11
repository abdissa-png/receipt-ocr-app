'use client';

import { useState, useEffect } from 'react';
import { graphqlClient } from '@/lib/graphql';
import { GET_RECEIPTS_QUERY, DELETE_RECEIPT_MUTATION } from '@/lib/queries';
import { ReceiptConnection, ReceiptFilterInput, ReceiptSortInput, ReceiptStatus, ReceiptType } from '@/types/graphql';
import ProtectedRoute from '@/components/ProtectedRoute';
import Navigation from '@/components/Navigation';

export default function ReceiptsPage() {
  const [receipts, setReceipts] = useState<ReceiptConnection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filter states
  const [statusFilter, setStatusFilter] = useState<ReceiptStatus | ''>('');
  const [storeNameFilter, setStoreNameFilter] = useState('');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  
  // Sort states
  const [sortField, setSortField] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState('desc');

  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptType | null>(null);

  useEffect(() => {
    fetchReceipts();
  }, [currentPage, statusFilter, storeNameFilter, dateFromFilter, dateToFilter, sortField, sortDirection]);

  const fetchReceipts = async () => {
    setLoading(true);
    setError('');

    try {
      const filter: ReceiptFilterInput = {};
      if (statusFilter) filter.status = statusFilter;
      if (storeNameFilter) filter.storeName = storeNameFilter;
      if (dateFromFilter) filter.dateFrom = dateFromFilter;
      if (dateToFilter) filter.dateTo = dateToFilter;

      const sort: ReceiptSortInput = {
        field: sortField,
        direction: sortDirection,
      };

      const data = await graphqlClient.request<{ receipts: ReceiptConnection }>(
        GET_RECEIPTS_QUERY,
        {
          filter: Object.keys(filter).length > 0 ? filter : undefined,
          sort,
          page: currentPage,
          limit: pageSize,
        }
      );

      setReceipts(data.receipts);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch receipts');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteReceipt = async (receiptId: string) => {
    if (!confirm('Are you sure you want to delete this receipt?')) {
      return;
    }

    try {
      await graphqlClient.request(DELETE_RECEIPT_MUTATION, { id: receiptId });
      fetchReceipts(); // Refresh the list
    } catch (err: any) {
      setError(err.message || 'Failed to delete receipt');
    }
  };

  const getStatusBadgeColor = (status: ReceiptStatus) => {
    switch (status) {
      case ReceiptStatus.COMPLETED:
        return 'bg-green-100 text-green-800';
      case ReceiptStatus.PROCESSING:
        return 'bg-blue-100 text-blue-800';
      case ReceiptStatus.QUEUED:
        return 'bg-yellow-100 text-yellow-800';
      case ReceiptStatus.FAILED:
        return 'bg-red-100 text-red-800';
      case ReceiptStatus.CANCELLED:
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const clearFilters = () => {
    setStatusFilter('');
    setStoreNameFilter('');
    setDateFromFilter('');
    setDateToFilter('');
    setCurrentPage(1);
  };

  if (loading && !receipts) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gray-50">
          <Navigation />
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50">
        <Navigation />
        
        <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200">
              <h1 className="text-2xl font-bold text-gray-900">My Receipts</h1>
              
              {/* Filters */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as ReceiptStatus | '')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">All Statuses</option>
                    <option value={ReceiptStatus.QUEUED}>Queued</option>
                    <option value={ReceiptStatus.PROCESSING}>Processing</option>
                    <option value={ReceiptStatus.COMPLETED}>Completed</option>
                    <option value={ReceiptStatus.FAILED}>Failed</option>
                    <option value={ReceiptStatus.CANCELLED}>Cancelled</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Store Name
                  </label>
                  <input
                    type="text"
                    value={storeNameFilter}
                    onChange={(e) => setStoreNameFilter(e.target.value)}
                    placeholder="Filter by store name"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date From
                  </label>
                  <input
                    type="date"
                    value={dateFromFilter}
                    onChange={(e) => setDateFromFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date To
                  </label>
                  <input
                    type="date"
                    value={dateToFilter}
                    onChange={(e) => setDateToFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              
              <div className="mt-4 flex justify-between items-center">
                <button
                  onClick={clearFilters}
                  className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  Clear Filters
                </button>
                
                <div className="flex items-center space-x-4">
                  <label className="text-sm font-medium text-gray-700">Sort by:</label>
                  <select
                    value={sortField}
                    onChange={(e) => setSortField(e.target.value)}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm"
                  >
                    <option value="createdAt">Date Created</option>
                    <option value="date">Receipt Date</option>
                    <option value="total">Total Amount</option>
                    <option value="storeName">Store Name</option>
                  </select>
                  
                  <select
                    value={sortDirection}
                    onChange={(e) => setSortDirection(e.target.value)}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm"
                  >
                    <option value="desc">Descending</option>
                    <option value="asc">Ascending</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="px-6 py-4 bg-red-50 border-b border-red-200">
                <div className="text-sm text-red-800">{error}</div>
              </div>
            )}

            {/* Receipts List */}
            <div className="divide-y divide-gray-200">
              {receipts?.receipts.map((receipt) => (
                <div key={receipt.id} className="p-6 hover:bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-4">
                        <div className="flex-shrink-0">
                          {receipt.imageUrl && (
                            <img
                              src={`http://localhost:3000${receipt.imageUrl}`}
                              alt="Receipt"
                              className="h-16 w-16 object-cover rounded-lg cursor-pointer"
                              onClick={() => setSelectedReceipt(receipt)}
                            />
                          )}
                        </div>
                        
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <h3 className="text-lg font-medium text-gray-900">
                              {receipt.storeName || 'Unknown Store'}
                            </h3>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeColor(
                                receipt.status
                              )}`}
                            >
                              {receipt.status}
                            </span>
                          </div>
                          
                          <div className="mt-1 text-sm text-gray-600">
                            <p>
                              {receipt.date && `Date: ${new Date(receipt.date).toLocaleDateString()} • `}
                              {receipt.total && `Total: ${receipt.currency} ${receipt.total.toFixed(2)} • `}
                              Uploaded: {new Date(receipt.createdAt).toLocaleDateString()}
                            </p>
                            {receipt.errorMessage && (
                              <p className="text-red-600 mt-1">Error: {receipt.errorMessage}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setSelectedReceipt(receipt)}
                        className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                      >
                        View Details
                      </button>
                      <button
                        onClick={() => handleDeleteReceipt(receipt.id)}
                        className="text-red-600 hover:text-red-800 text-sm font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Empty State */}
            {receipts?.receipts.length === 0 && (
              <div className="text-center py-12">
                <svg
                  className="mx-auto h-12 w-12 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">No receipts found</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {statusFilter || storeNameFilter || dateFromFilter || dateToFilter
                    ? 'Try adjusting your filters or upload your first receipt.'
                    : 'Upload your first receipt to get started.'}
                </p>
              </div>
            )}

            {/* Pagination */}
            {receipts && receipts.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing {((receipts.currentPage - 1) * receipts.pageSize) + 1} to{' '}
                  {Math.min(receipts.currentPage * receipts.pageSize, receipts.totalCount)} of{' '}
                  {receipts.totalCount} results
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setCurrentPage(currentPage - 1)}
                    disabled={!receipts.hasPreviousPage}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  
                  <span className="text-sm text-gray-700">
                    Page {receipts.currentPage} of {receipts.totalPages}
                  </span>
                  
                  <button
                    onClick={() => setCurrentPage(currentPage + 1)}
                    disabled={!receipts.hasNextPage}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Receipt Detail Modal */}
        {selectedReceipt && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-gray-900">Receipt Details</h3>
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  {selectedReceipt.imageUrl && (
                    <img
                      src={`http://localhost:3000${selectedReceipt.imageUrl}`}
                      alt="Receipt"
                      className="w-full rounded-lg shadow-md"
                    />
                  )}
                </div>
                
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium text-gray-900">Receipt Information</h4>
                    <div className="mt-2 space-y-2 text-sm text-gray-600">
                      <p><strong>Store:</strong> {selectedReceipt.storeName || 'N/A'}</p>
                      <p><strong>Address:</strong> {selectedReceipt.storeAddress || 'N/A'}</p>
                      <p><strong>Date:</strong> {selectedReceipt.date ? new Date(selectedReceipt.date).toLocaleDateString() : 'N/A'}</p>
                      <p><strong>Total:</strong> {selectedReceipt.currency} {selectedReceipt.total?.toFixed(2) || 'N/A'}</p>
                      <p><strong>Status:</strong> {selectedReceipt.status}</p>
                      {selectedReceipt.confidence && (
                        <p><strong>Confidence:</strong> {(selectedReceipt.confidence * 100).toFixed(1)}%</p>
                      )}
                    </div>
                  </div>
                  
                  {selectedReceipt.items.length > 0 && (
                    <div>
                      <h4 className="font-medium text-gray-900">Items</h4>
                      <div className="mt-2 space-y-1 text-sm max-h-48 overflow-y-auto text-gray-600">
                        {selectedReceipt.items.map((item, index) => (
                          <div key={item.id || index} className="flex justify-between border-b pb-1">
                            <span>{item.name} (x{item.quantity})</span>
                            <span>{selectedReceipt.currency} {(item.unitPrice * item.quantity).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
