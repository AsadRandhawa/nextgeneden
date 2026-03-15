import React, { useState } from 'react';
import { Settings, ChevronDown, ChevronUp } from 'lucide-react';
import { IMAGE_SIZES, FAL_AI_MODELS } from '../../services/imageService';

const GenerationSettings = ({
  model,
  settings = {},
  onSettingsChange,
  className = '',
  disabled = false
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const modelInfo = model ? FAL_AI_MODELS[model] : null;
  const defaultSettings = modelInfo?.defaultSettings || {};

  const handleSettingChange = (key, value) => {
    const newSettings = {
      ...settings,
      [key]: value
    };
    onSettingsChange(newSettings);
  };

  const resetToDefaults = () => {
    onSettingsChange(defaultSettings);
  };

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 ${className}`}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        disabled={disabled}
        className={`w-full p-4 flex items-center justify-between text-left transition-colors duration-300 ${
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700'
        }`}
      >
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            Generation Settings
          </span>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-gray-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-500" />
        )}
      </button>

      {isExpanded && !disabled && (
        <div className="px-4 pb-4 space-y-4 border-t border-gray-200 dark:border-gray-700">
          {/* Image Size */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Image Size
            </label>
            <select
              value={settings.image_size || defaultSettings.image_size || '1024x1024'}
              onChange={(e) => handleSettingChange('image_size', e.target.value)}
              className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-300"
            >
              {IMAGE_SIZES.map((size) => (
                <option key={size.value} value={size.value}>
                  {size.label}
                </option>
              ))}
            </select>
          </div>

          {/* Guidance Scale */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Guidance Scale: {settings.guidance_scale || defaultSettings.guidance_scale || 7.5}
            </label>
            <input
              type="range"
              min="1"
              max="20"
              step="0.5"
              value={settings.guidance_scale || defaultSettings.guidance_scale || 7.5}
              onChange={(e) => handleSettingChange('guidance_scale', parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>1 (Creative)</span>
              <span>20 (Precise)</span>
            </div>
          </div>

          {/* Inference Steps */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Inference Steps: {settings.num_inference_steps || defaultSettings.num_inference_steps || 20}
            </label>
            <input
              type="range"
              min="1"
              max="50"
              step="1"
              value={settings.num_inference_steps || defaultSettings.num_inference_steps || 20}
              onChange={(e) => handleSettingChange('num_inference_steps', parseInt(e.target.value))}
              className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>1 (Fast)</span>
              <span>50 (Quality)</span>
            </div>
          </div>

          {/* Seed (optional) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Seed (optional)
            </label>
            <input
              type="number"
              placeholder="Random"
              value={settings.seed || ''}
              onChange={(e) => handleSettingChange('seed', e.target.value ? parseInt(e.target.value) : null)}
              className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-300"
            />
            <p className="text-xs text-gray-500 mt-1">
              Leave empty for random generation, or set a specific seed for reproducible results
            </p>
          </div>

          {/* Reset to Defaults */}
          <div className="pt-2">
            <button
              onClick={resetToDefaults}
              className="text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 transition-colors duration-300"
            >
              Reset to Defaults
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GenerationSettings;
