'use client';

import { useState, useRef, useCallback } from 'react';
import { FiUpload, FiX } from 'react-icons/fi';

export interface CsvData {
  date: string;
  cell_ll_lat: string;
  cell_ll_lon: string;
  mmsi: string;
  hours: string;
  fishing_hours: string;
  nama_zona: string;
  luas_ha: string;
  [key: string]: string; // Index signature for dynamic property access
}

interface CsvUploaderProps {
  onDataUploaded: (data: CsvData[]) => void;
  className?: string;
}

export default function CsvUploader({ onDataUploaded, className = '' }: CsvUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    setFile(file);
    setFileName(file.name);
    setError(null);
  };

  const handleFileUpload = useCallback((file: File) => {
    setIsUploading(true);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim() !== '');
        
        if (lines.length < 2) {
          throw new Error('CSV file is empty or has no data rows');
        }

        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const data = lines.slice(1).map(line => {
          const values = line.split(',');
          return headers.reduce((obj: CsvData, header, index) => {
            obj[header] = values[index]?.trim() || '';
            return obj;
          }, {} as CsvData);
        });

        onDataUploaded(data);
      } catch (error) {
        console.error('Error parsing CSV:', error);
        setError('Error parsing CSV file. Please check the format and try again.');
      } finally {
        setIsUploading(false);
      }
    };

    reader.onerror = () => {
      console.error('Error reading file');
      setIsUploading(false);
      setError('Error reading file. Please try again.');
    };

    if (file) {
      reader.readAsText(file);
    } else {
      setIsUploading(false);
      setError('No file selected');
    }
  }, [onDataUploaded]);

  const handleProcessClick = () => {
    if (file) {
      handleFileUpload(file);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const clearFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFileName(null);
    setFile(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onDataUploaded([]);
  };

  return (
    <div className={className}>
      {!file ? (
        <div 
          className={`relative border-2 border-dashed ${isUploading ? 'border-blue-500' : 'border-gray-300'} rounded-lg p-6 text-center transition-colors cursor-pointer hover:bg-gray-50`}
          onClick={triggerFileInput}
        >
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".csv"
            onChange={handleFileChange}
          />
          <div className="space-y-2">
            <div className="flex justify-center">
              <FiUpload className="h-8 w-8 text-gray-400" />
            </div>
            <p className="text-sm text-gray-600">
              <span className="font-medium text-blue-600 hover:text-blue-500">Upload a file</span> or drag and drop
            </p>
            <p className="text-xs text-gray-500">CSV files only</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center min-w-0">
                <FiUpload className="h-5 w-5 text-gray-400 mr-2 flex-shrink-0" />
                <span className="text-sm font-medium text-gray-700 truncate" title={file.name}>
                  {file.name}
                </span>
              </div>
              <button 
                onClick={clearFile}
                className="text-gray-400 hover:text-red-500 p-1 -mr-1"
                title="Remove file"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>
          </div>
          
          <button
            type="button"
            onClick={handleProcessClick}
            disabled={isUploading}
            className={`w-full px-4 py-2 rounded-md text-white ${isUploading ? 'bg-blue-400' : 'bg-blue-600 hover:bg-blue-700'} transition-colors`}
          >
            {isUploading ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </span>
            ) : 'Process File'}
          </button>
        </div>
      )}
      
      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
