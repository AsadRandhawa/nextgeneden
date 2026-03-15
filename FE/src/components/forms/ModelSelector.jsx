import React, { useState } from 'react';
import { ChevronDown, Check, Sparkles } from 'lucide-react';
import { FAL_AI_MODELS } from '../../services/imageService';

const ModelSelector = ({ 
  selectedModel, 
  onModelChange, 
  title = 'Select Model',
  showDescription = true,
  className = '',
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleModelSelect = (modelKey) => {
    onModelChange(modelKey);
    setIsOpen(false);
  };

  const selectedModelInfo = selectedModel ? FAL_AI_MODELS[selectedModel] : null;

  return (
    <div className={`relative ${className}`}>
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 transition-colors duration-300">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-gray-900 dark:text-white">{title}</h3>
          <button 
            onClick={() => !disabled && setIsOpen(!isOpen)}
            className={`text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-300 ${
              disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
            }`}
            disabled={disabled}
          >
            <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
        
        <div 
          className={`min-h-32 bg-gray-50 dark:bg-gray-700 rounded border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center transition-colors duration-300 ${
            selectedModel ? 'border-solid border-indigo-300 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : ''
          }`}
        >
          {selectedModelInfo ? (
            <div className="text-center p-2">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedModelInfo.name}
                </span>
              </div>
              {showDescription && (
                <p className="text-xs text-gray-600 dark:text-gray-400 px-2">
                  {selectedModelInfo.description}
                </p>
              )}
              <div className="mt-2">
                <span className="inline-block px-2 py-1 text-xs bg-indigo-100 dark:bg-indigo-800 text-indigo-700 dark:text-indigo-300 rounded-full">
                  {selectedModelInfo.category}
                </span>
              </div>
            </div>
          ) : (
            <span className="text-gray-500 dark:text-gray-400 text-sm text-center px-2">
              {disabled ? 'Model selection disabled' : 'Select Model'}
            </span>
          )}
        </div>
      </div>

      {/* Dropdown */}
      {isOpen && !disabled && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-lg max-h-64 overflow-y-auto">
          <div className="p-2">
            {Object.entries(FAL_AI_MODELS).map(([modelKey, model]) => (
              <button
                key={modelKey}
                onClick={() => handleModelSelect(modelKey)}
                className={`w-full text-left p-3 rounded-lg transition-colors duration-300 hover:bg-gray-100 dark:hover:bg-gray-700 ${
                  selectedModel === modelKey ? 'bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {model.name}
                      </span>
                      {selectedModel === modelKey && (
                        <Check className="w-4 h-4 text-indigo-500" />
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                      {model.description}
                    </p>
                    <span className="inline-block px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full">
                      {model.category}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

export default ModelSelector;