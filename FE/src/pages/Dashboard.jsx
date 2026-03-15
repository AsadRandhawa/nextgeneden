import React, { useState, useEffect } from 'react';
import ImageTab from '../components/tabs/ImageTab';
import VideoTab from '../components/tabs/VideoTab';
import ReviewTab from '../components/tabs/ReviewTab';
import Header from '../components/common/Header';
import Toast from '../components/common/Toast';
import { VideoSessionProvider, useVideoSession } from '../contexts/VideoSessionContext';
import { ImageSessionProvider } from '../contexts/ImageSessionContext';

const DashboardContent = () => {
  const [activeTab, setActiveTab] = useState('video');
  const [pendingVideoGenerations, setPendingVideoGenerations] = useState([]);
  const [toast, setToast] = useState({ message: '', type: 'info', isVisible: false });

  // Get video session state from context
  const {
    selectedVideoModel,
    setSelectedVideoModel,
    selectedPromptsForGeneration,
    setSelectedPromptsForGeneration,
    referenceImages,
    setReferenceImages,
    hasRefinedOnce,
    setHasRefinedOnce,
    selectedReferenceImage,
    setSelectedReferenceImage,
  } = useVideoSession();

  const handleImageSelected = (imageData) => {
    setSelectedReferenceImage(imageData);
  };

  const handleVideoModelChange = (modelKey) => {
    setSelectedVideoModel(modelKey);
  };

  const handleVideoGenerationStarted = (generationData) => {
    setPendingVideoGenerations(prev => {
      const newGenerations = [...prev, generationData];
      return newGenerations;
    });
  };

  const handleVideoGenerationCompleted = (generationId, generatedVideos) => {
    // Immediately remove completed generation from pending list to avoid duplicates
    setPendingVideoGenerations(prev => {
      const filtered = prev.filter(gen => gen.id !== generationId);
      return filtered;
    });
    
    // Show global toast notification for video completion
    setToast({
      message: `Video generated successfully`,
      type: 'success',
      isVisible: true
    });
  };

  const handleVideoGenerationFailed = (generationId, error) => {
    setPendingVideoGenerations(prev => 
      prev.map(gen => 
        gen.id === generationId 
          ? { 
              ...gen, 
              status: 'failed', 
              progress: 0,
              error: error
            }
          : gen
      )
    );
    
    // Show global toast notification for video generation failure
    setToast({
      message: `❌ Video generation failed. Please try again.`,
      type: 'error',
      isVisible: true
    });
    
    // Remove failed generation from pending list after a short delay
    setTimeout(() => {
      setPendingVideoGenerations(prev => 
        prev.filter(gen => gen.id !== generationId)
      );
    }, 5000); // 5 second delay to show error status
  };

  const handleVideoGenerationIdUpdated = (tempId, actualId) => {
    setPendingVideoGenerations(prev => 
      prev.map(gen => 
        gen.id === tempId
          ? { ...gen, id: actualId, isTemporary: false }
          : gen
      )
    );
  };

  const handleVideoGenerationProgressUpdate = (generationId, progress, status) => {
    setPendingVideoGenerations(prev => 
      prev.map(gen => 
        gen.id === generationId 
          ? { 
              ...gen, 
              status: status || gen.status,
              progress: progress !== undefined ? progress : gen.progress
            }
          : gen
      )
    );
    
    // Debug log to see if progress updates are being received
  };

  const handleShowToast = (toastData) => {
    setToast(toastData);
  };

  const renderActiveTab = () => {
    switch (activeTab) {
      case 'image':
        return (
          <ImageTab 
            onImageSelected={handleImageSelected}
            setActiveTab={setActiveTab}
          />
        );
      case 'video':
        return (
          <VideoTab 
            onVideoGenerationStarted={handleVideoGenerationStarted}
            onVideoGenerationIdUpdated={handleVideoGenerationIdUpdated}
            setActiveTab={setActiveTab}
            onShowToast={handleShowToast}
          />
        );
      case 'review':
        return (
          <ReviewTab 
            pendingGenerations={pendingVideoGenerations}
            onVideoGenerationCompleted={handleVideoGenerationCompleted}
            onVideoGenerationFailed={handleVideoGenerationFailed}
            onVideoGenerationProgressUpdate={handleVideoGenerationProgressUpdate}
            setActiveTab={setActiveTab}
          />
        );
      default:
        return <VideoTab />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header 
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
        selectedVideoModel={selectedVideoModel}
        onVideoModelChange={handleVideoModelChange}
        selectedPromptsForGeneration={selectedPromptsForGeneration}
        referenceImages={referenceImages}
        hasRefinedOnce={hasRefinedOnce}
      />
      <main className="flex-1">
        {renderActiveTab()}
      </main>
      
      {/* Toast Notification */}
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={() => setToast({ ...toast, isVisible: false })}
      />
    </div>
  );
};

const Dashboard = () => {
  return (
    <ImageSessionProvider>
      <VideoSessionProvider>
        <DashboardContent />
      </VideoSessionProvider>
    </ImageSessionProvider>
  );
};

export default Dashboard;
