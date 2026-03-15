import React, { useState, useEffect } from 'react';
import ImageTab from '../../components/tabs/ImageTab';
import VideoTab from '../../components/tabs/VideoTab';
import ReviewTab from '../../components/tabs/ReviewTab';
import Toast from '../../components/common/Toast';
import Header from '../../components/common/Header';
import { VideoSessionProvider, useVideoSession } from '../../contexts/VideoSessionContext';
import { ImageSessionProvider } from '../../contexts/ImageSessionContext';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const AdminGenerateContent = () => {
  const [activeTab, setActiveTab] = useState('video');
  const [pendingVideoGenerations, setPendingVideoGenerations] = useState([]);
  const [toast, setToast] = useState({ message: '', type: 'info', isVisible: false });
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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
    setPendingVideoGenerations(prev => {
      const updated = prev.map(gen => 
        gen.id === generationId 
          ? { 
              ...gen, 
              status: 'completed', 
              progress: 100,
              generatedVideos: generatedVideos || []
            }
          : gen
      );
      return updated;
    });
    
    // Show global toast notification for video completion
    setToast({
      message: `Video generated successfully`,
      type: 'success',
      isVisible: true
    });
    
    // Remove completed generation from pending list after a short delay
    setTimeout(() => {
      setPendingVideoGenerations(prev => {
        const filtered = prev.filter(gen => gen.id !== generationId);
        return filtered;
      });
    }, 3000); // 3 second delay to show completion status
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
  };

  const handleShowToast = (toastData) => {
    setToast(toastData);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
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
      {/* Header with Video Model Selection */}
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

const AdminGeneratePage = () => {
  return (
    <ImageSessionProvider>
      <VideoSessionProvider>
        <AdminGenerateContent />
      </VideoSessionProvider>
    </ImageSessionProvider>
  );
};

export default AdminGeneratePage;
