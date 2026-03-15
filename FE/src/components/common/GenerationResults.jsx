import React, { useState } from 'react';
import { Download, RefreshCw, Trash2, ExternalLink, Copy, Check } from 'lucide-react';

const GenerationResults = ({
  results = [],
  onRegenerate,
  onDelete,
  isLoading = false,
  className = ''
}) => {
  const [copiedId, setCopiedId] = useState(null);

  const copyToClipboard = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  const downloadImage = async (url, filename) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename || 'generated-image.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Failed to download image:', error);
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  if (results.length === 0) {
    return (
      <div className={`text-center py-8 ${className}`}>
        <p className="text-gray-500 dark:text-gray-400">
          No results to display. Generate some images to see them here.
        </p>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white">
          Generation Results ({results.length})
        </h3>
        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <RefreshCw className="w-4 h-4 animate-spin" />
            Generating...
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {results.map((result, index) => (
          <div
            key={result.id || index}
            className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-300"
          >
            {/* Image */}
            <div className="relative aspect-square bg-gray-100 dark:bg-gray-700">
              {result.imageUrl ? (
                <img
                  src={result.imageUrl}
                  alt={`Generated image ${index + 1}`}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-8 h-8 border-2 border-gray-300 dark:border-gray-600 border-t-indigo-500 rounded-full animate-spin mx-auto mb-2"></div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Processing...</p>
                  </div>
                </div>
              )}
            </div>

            {/* Info */}
            <div className="p-4 space-y-3">
              {/* Model and Status */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {result.model || 'Unknown Model'}
                </span>
                <span className={`px-2 py-1 text-xs rounded-full ${
                  result.success 
                    ? 'bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300'
                    : 'bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300'
                }`}>
                  {result.success ? 'Success' : 'Failed'}
                </span>
              </div>

              {/* Prompt */}
              {result.metadata?.prompt && (
                <div>
                  <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                    {result.metadata.prompt}
                  </p>
                </div>
              )}

              {/* Timestamp */}
              {result.created_at && (
                <p className="text-xs text-gray-500 dark:text-gray-500">
                  {formatTimestamp(result.created_at)}
                </p>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                {result.imageUrl && (
                  <>
                    <button
                      onClick={() => downloadImage(result.imageUrl, `generated-image-${index + 1}.png`)}
                      className="p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors duration-300"
                      title="Download"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    
                    <button
                      onClick={() => window.open(result.imageUrl, '_blank')}
                      className="p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors duration-300"
                      title="Open in new tab"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => copyToClipboard(result.imageUrl, result.id || index)}
                      className="p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors duration-300"
                      title="Copy URL"
                    >
                      {copiedId === (result.id || index) ? (
                        <Check className="w-4 h-4 text-green-500" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </>
                )}

                {onRegenerate && (
                  <button
                    onClick={() => onRegenerate(result)}
                    className="p-1 text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors duration-300"
                    title="Regenerate"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                )}

                {onDelete && (
                  <button
                    onClick={() => onDelete(result)}
                    className="p-1 text-gray-500 hover:text-red-600 dark:hover:text-red-400 transition-colors duration-300 ml-auto"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default GenerationResults;
