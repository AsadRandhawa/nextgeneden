import React, { createContext, useContext, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const RouteThemeContext = createContext();

export const useRouteTheme = () => {
  const context = useContext(RouteThemeContext);
  if (!context) {
    throw new Error('useRouteTheme must be used within RouteThemeProvider');
  }
  return context;
};

export const RouteThemeProvider = ({ children }) => {
  const [forceDarkMode, setForceDarkMode] = useState(false);
  const [currentSection, setCurrentSection] = useState('');
  const location = useLocation();

  // Sections that should be in dark mode
  const darkModeSections = [
    'review',
    'video',
    'admin-video-viewer'
  ];

  useEffect(() => {
    // Check if current route should be in dark mode
    const path = location.pathname;
    const isAdminVideoViewer = path.includes('/admin') && (path.includes('video-viewer') || path.includes('admin-panel'));
    const isReviewTab = path.includes('/tabs') && window.location.hash === '#review';
    const isVideoTab = path.includes('/tabs') && (window.location.hash === '#video' || !window.location.hash);
    
    let shouldBeDark = false;
    let section = '';

    if (isAdminVideoViewer) {
      shouldBeDark = true;
      section = 'admin-video-viewer';
    } else if (isReviewTab) {
      shouldBeDark = true;
      section = 'review';
    } else if (isVideoTab) {
      shouldBeDark = true;
      section = 'video';
    }

    setForceDarkMode(shouldBeDark);
    setCurrentSection(section);
  }, [location]);

  const value = {
    forceDarkMode,
    currentSection,
    isDarkMode: forceDarkMode
  };

  return (
    <RouteThemeContext.Provider value={value}>
      <div className={forceDarkMode ? 'dark' : ''}>
        {children}
      </div>
    </RouteThemeContext.Provider>
  );
}; 