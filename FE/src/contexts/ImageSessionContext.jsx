import React, { createContext, useContext, useState, useEffect } from 'react';

const ImageSessionContext = createContext();

export const useImageSession = () => {
  const context = useContext(ImageSessionContext);
  if (!context) {
    throw new Error('useImageSession must be used within an ImageSessionProvider');
  }
  return context;
};

export const ImageSessionProvider = ({ children }) => {
  const [imageResults, setImageResults] = useState({});
  const [currentPrompt, setCurrentPrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState('none');
  const [uploadedImage, setUploadedImage] = useState(null);
  const [selectedVersions, setSelectedVersions] = useState({}); 

  const updateSelectedVersions = (versions) => { 
    setSelectedVersions(versions);
  };

  // Note: State is not persisted to localStorage - it clears on page reload

  const updateImageResults = (results) => {
    setImageResults(results);
  };

  const updateCurrentPrompt = (prompt) => {
    setCurrentPrompt(prompt);
  };

  const updateSelectedModel = (model) => {
    setSelectedModel(model);
  };

  const updateUploadedImage = (image) => {
    setUploadedImage(image);
  };

  const clearSession = () => {
    setImageResults({});
    setCurrentPrompt('');
    setSelectedModel('none');
    setUploadedImage(null);
    setSelectedVersions({});
  };

  const value = {
    imageResults,
    currentPrompt,
    selectedModel,
    uploadedImage,
    selectedVersions,
    updateImageResults,
    updateCurrentPrompt,
    updateSelectedModel,
    updateUploadedImage,
    updateSelectedVersions,
    clearSession,
  };

  return (
    <ImageSessionContext.Provider value={value}>
      {children}
    </ImageSessionContext.Provider>
  );
};
