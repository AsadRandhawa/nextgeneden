import React from 'react';

const SmoothTabSwitch = ({ 
  tabs, 
  activeTab, 
  setActiveTab, 
  className = "",
  isDarkMode = false,
  isMobile = false
}) => {
  // Determine the active color based on the active tab
  const getActiveColor = () => {
    if (isDarkMode) {
      // For dark mode (Video Viewer and Review tabs)
      return 'bg-gray-600';
    } else {
      // For light mode (User Management, Data Exporter, Image, Video tabs)
      return 'bg-black';
    }
  };

  return (
    <div className={`flex items-center justify-center w-full ${className}`}>
      <div className={`
        relative flex rounded-full p-1 transition-all duration-300
        ${isDarkMode 
          ? 'bg-gray-800' 
          : 'bg-gray-200'
        }
        ${isMobile ? 'max-w-full w-full' : ''}
      `}>
        {/* Animated Background Slider */}
        <div
          className={`
            absolute top-1 bottom-1 rounded-full transition-all duration-300 ease-out
            ${getActiveColor()}
          `}
          style={{
            left: `${(tabs.findIndex(tab => tab.id === activeTab) / tabs.length) * 100}%`,
            width: `${100 / tabs.length}%`,
          }}
        />
        
        {/* Tab Buttons */}
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`
              relative z-10 py-2 text-sm font-medium rounded-full transition-all duration-300
              flex items-center justify-center min-w-0 flex-1
              ${isMobile ? 'px-2' : 'px-6'}
              ${activeTab === tab.id
                ? 'text-white'
                : isDarkMode 
                  ? 'text-gray-400 hover:text-white'
                  : 'text-gray-600 hover:text-gray-800'
              }
            `}
          >
            <span className="text-center whitespace-nowrap text-xs sm:text-sm truncate">
              {isMobile && tab.label.length > 12 
                ? tab.label.split(' ').map(word => word.charAt(0)).join('')
                : tab.label
              }
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default SmoothTabSwitch;
