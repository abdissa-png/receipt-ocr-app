'use client';

import { useState, useEffect, useRef } from 'react';
import { graphqlClient, subscriptionClient } from '@/lib/graphql';
import { UPLOAD_RECEIPT_MUTATION, RECEIPT_COMPLETED_SUBSCRIPTION } from '@/lib/queries';
import { ReceiptUploadResponse, ReceiptType } from '@/types/graphql';
import ProtectedRoute from '@/components/ProtectedRoute';
import Navigation from '@/components/Navigation';

export default function UploadPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResponse, setUploadResponse] = useState<ReceiptUploadResponse | null>(null);
  const [completedReceipt, setCompletedReceipt] = useState<ReceiptType | null>(null);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Subscribe to receipt completion events
    let subscription: any;

    const setupSubscription = async () => {
      try {
        subscription = subscriptionClient.subscribe(RECEIPT_COMPLETED_SUBSCRIPTION);
        
        for await (const result of subscription) {
          if (result.data?.receiptCompleted) {
            setCompletedReceipt(result.data.receiptCompleted);
          }
        }
      } catch (error) {
        console.error('Subscription error:', error);
      }
    };

    setupSubscription();

    return () => {
      if (subscription) {
        subscription.return?.();
      }
    };
  }, []);

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      setError('File size must be less than 10MB');
      return;
    }

    setSelectedFile(file);
    setError('');
    setUploadResponse(null);
    setCompletedReceipt(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError('');

    try {
      // Check if user is authenticated
      const token = localStorage.getItem('accessToken');
      if (!token) {
        throw new Error('Not authenticated. Please log in first.');
      }

      console.log('Starting upload for file:', selectedFile.name);
      console.log('Using token:', token ? 'Yes' : 'No');
      
      const data = await graphqlClient.uploadFile<{ uploadReceipt: ReceiptUploadResponse }>(
        UPLOAD_RECEIPT_MUTATION,
        selectedFile
      );

      console.log('Upload successful:', data);
      setUploadResponse(data.uploadReceipt);
    } catch (err: any) {
      console.error('Upload failed:', err);
      if (err.message.includes('401') || err.message.includes('Unauthorized')) {
        setError('Authentication failed. Please log in again.');
      } else {
        setError(`Upload failed: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50">
        <Navigation />
        
        <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
          <div className="bg-white shadow rounded-lg p-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-6">
              Upload Receipt
            </h1>

            {/* File Upload Area */}
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center ${
                dragOver
                  ? 'border-blue-400 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              {selectedFile ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-center">
                    <img
                      src={URL.createObjectURL(selectedFile)}
                      alt="Selected receipt"
                      className="max-h-64 rounded-lg shadow-md"
                    />
                  </div>
                  <p className="text-sm text-gray-600">
                    Selected: {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                  <div className="flex justify-center space-x-4">
                    <button
                      onClick={handleUpload}
                      disabled={uploading}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md font-medium disabled:opacity-50"
                    >
                      {uploading ? 'Uploading...' : 'Upload Receipt'}
                    </button>
                    <button
                      onClick={() => {
                        setSelectedFile(null);
                        setUploadResponse(null);
                        setCompletedReceipt(null);
                      }}
                      className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded-md font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    stroke="currentColor"
                    fill="none"
                    viewBox="0 0 48 48"
                  >
                    <path
                      d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div>
                    <p className="text-lg text-gray-600">
                      Drop your receipt image here, or{' '}
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="text-blue-600 hover:text-blue-500 font-medium"
                      >
                        browse
                      </button>
                    </p>
                    <p className="text-sm text-gray-500 mt-2">
                      Supports PNG, JPG, JPEG up to 10MB
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const files = e.target.files;
                      if (files && files.length > 0) {
                        handleFileSelect(files[0]);
                      }
                    }}
                    className="hidden"
                  />
                </div>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="mt-4 rounded-md bg-red-50 p-4">
                <div className="text-sm text-red-800">{error}</div>
              </div>
            )}

            {/* Upload Response */}
            {uploadResponse && (
              <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="text-lg font-medium text-blue-900 mb-2">
                  Upload Successful!
                </h3>
                <div className="text-sm text-blue-800">
                  <p><strong>Job ID:</strong> {uploadResponse.jobId}</p>
                  <p><strong>Status:</strong> {uploadResponse.status}</p>
                  <p><strong>Message:</strong> {uploadResponse.message}</p>
                </div>
                <div className="mt-3 text-sm text-blue-700">
                  <p>🔄 Your receipt is being processed. You will see the results below when complete.</p>
                </div>
              </div>
            )}

            {/* Completed Receipt */}
            {completedReceipt && (
              <div className="mt-6 bg-green-50 border border-green-200 rounded-lg p-6">
                <h3 className="text-lg font-medium text-green-900 mb-4">
                  ✅ Processing Complete!
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Receipt Details</h4>
                    <div className="space-y-2 text-sm text-gray-600">
                      {completedReceipt.storeName && (
                        <p><strong>Store:</strong> {completedReceipt.storeName}</p>
                      )}
                      {completedReceipt.date && (
                        <p><strong>Date:</strong> {new Date(completedReceipt.date).toLocaleDateString()}</p>
                      )}
                      {completedReceipt.total && (
                        <p><strong>Total:</strong> {completedReceipt.currency} {completedReceipt.total.toFixed(2)}</p>
                      )}
                      {completedReceipt.confidence && (
                        <p><strong>Confidence:</strong> {(completedReceipt.confidence * 100).toFixed(1)}%</p>
                      )}
                    </div>
                  </div>
                  
                  {completedReceipt.items.length > 0 && (
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">Items</h4>
                      <div className="space-y-1 text-sm max-h-32 overflow-y-auto">
                        {completedReceipt.items.map((item, index) => (
                          <div key={item.id || index} className="flex justify-between text-gray-600">
                            <span>{item.name} (x{item.quantity})</span>
                            <span>{completedReceipt.currency} {(item.unitPrice * item.quantity).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
