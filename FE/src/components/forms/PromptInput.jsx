import React, { useState, useRef } from 'react';
import { Plus, Upload, X } from 'lucide-react';

const PromptInput = ({
  value = '',
  onChange,
  placeholder = 'Describe what you want to generate...',
  onImageUpload,
  showImageUpload = false,
  maxLength = 1000,
  className = '',
  disabled = false,
  autoFocus = false
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);
  const fileInputRef = useRef(null);

  const handlePromptChange = (e) => {
    const newValue = e.target.value;
    if (newValue.length <= maxLength) {
      onChange(newValue);
    }
  };

  const handleImageUpload = (file) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageData = e.target.result;
        setUploadedImage({
          file,
          preview: imageData,
          name: file.name
        });
        if (onImageUpload) {
          onImageUpload(imageData, file);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      handleImageUpload(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleImageUpload(files[0]);
    }
  };

  const removeImage = () => {
    setUploadedImage(null);
    if (onImageUpload) {
      onImageUpload(null, null);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Prompt Input */}
      <div className="relative">
        <textarea
          value={value}
          onChange={handlePromptChange}
          placeholder={placeholder}
          disabled={disabled}
          autoFocus={autoFocus}
          className="w-full p-4 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-300 resize-none"
          rows={4}
          maxLength={maxLength}
        />
        <div className="absolute bottom-2 right-2 text-xs text-gray-400">
          {value.length}/{maxLength}
        </div>
      </div>

      {/* Image Upload Section */}
      {showImageUpload && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-gray-500" />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Upload reference image (optional)
            </span>
          </div>
          
          {!uploadedImage ? (
            <div
              className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors duration-300 cursor-pointer ${
                isDragOver
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                  : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={triggerFileInput}
            >
              <Plus className="w-8 h-8 mx-auto mb-2 text-gray-400" />
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Drag and drop an image here, or click to select
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                Supports JPG, PNG, WebP (max 10MB)
              </p>
            </div>
          ) : (
            <div className="relative">
              <img
                src={uploadedImage.preview}
                alt="Reference"
                className="w-full h-32 object-cover rounded-lg border border-gray-300 dark:border-gray-600"
              />
              <button
                onClick={removeImage}
                className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors duration-300"
              >
                <X className="w-4 h-4" />
              </button>
              <p className="text-xs text-gray-500 mt-1 truncate">
                {uploadedImage.name}
              </p>
            </div>
          )}
          
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      )}
    </div>
  );
};

export default PromptInput;
