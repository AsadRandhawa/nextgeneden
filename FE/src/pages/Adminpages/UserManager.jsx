import React, { useState, useEffect, useRef } from "react";
import {
  Users,
  BarChart3,
  Eye,
  MoreVertical,
  LogOut,
  Menu,
  X,
  Video,
} from "lucide-react";
import UsersTab from "../../components/admin/UsersTab";
import VideoViewerTab from "../../components/admin/VideoViewerTab";
import DataExporterTab from "../../components/admin/DataExporterTab";
import SystemPromptsTab from "../../components/admin/SystemPromptsTab";
import { useNavigate } from "react-router-dom";
import SmoothTabSwitch from "../../components/common/SmoothTabSwitch";
import { useAuth } from "../../contexts/AuthContext";
import Logo from "../../assets/Svgs/Logo";
import UserAvatar from "../../components/common/UserAvatar";

const UserManager = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("users");
  const [users, setUsers] = useState([]);
  const [accessCodes, setAccessCodes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const mobileMenuRef = useRef(null);
  const hamburgerRef = useRef(null);

  // Generate Access Code states
  const [userId, setUserId] = useState("");
  const [generatedCode, setGeneratedCode] = useState("");
  const [error, setError] = useState("");

  // Close mobile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showMobileMenu && 
          mobileMenuRef.current && 
          !mobileMenuRef.current.contains(event.target) &&
          hamburgerRef.current &&
          !hamburgerRef.current.contains(event.target)) {
        setShowMobileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMobileMenu]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showDropdown && !event.target.closest('.dropdown-container')) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDropdown]);

  const renderTabContent = () => {
    switch (activeTab) {
      case "users":
        return <UsersTab searchTerm={searchTerm} setSearchTerm={setSearchTerm} />;
      case "data-exporter":
        return <DataExporterTab />;
      case "video-viewer":
        return <VideoViewerTab />;
      default:
        return <UsersTab searchTerm={searchTerm} setSearchTerm={setSearchTerm} />;
    }
  };
  
  const tabs = [
    { id: "users", label: "User Management" },
    { id: "data-exporter", label: "Data Exporter" },
    { id: "video-viewer", label: "Video Viewer" },
  ];

  const isVideoViewer = activeTab === "video-viewer";

  const handleLogout = async () => {
    setShowDropdown(false);
    setShowMobileMenu(false);
    await logout();
    navigate('/'); 
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setShowMobileMenu(false);
  };

  return (
    <div
      className={`min-h-screen ${
        activeTab === "video-viewer" ? "bg-black" : "bg-gray-50"
      }`}
    >
      {/* Header */}
      <div
        className={`${
          activeTab === "video-viewer"
            ? "bg-[#111] border-gray-800"
            : "bg-white border-gray-200"
        } border-b`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4 relative">
            {/* Logo - Left Side */}
            <div className={`text-xl font-light tracking-wider ${
              isVideoViewer ? "text-white" : "text-gray-900"
            }`}>
              <Logo />
            </div>

            {/* Desktop Navigation - Hidden on mobile */}
            <nav className="hidden md:flex items-center justify-center flex-1">
              <SmoothTabSwitch
                tabs={tabs}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                isDarkMode={isVideoViewer}
              />
            </nav>

            {/* Desktop User Menu - Hidden on mobile */}
            <div className="hidden md:flex items-center space-x-2 sm:space-x-4">
              {/* Generate Video Button */}
              <button
                onClick={() => navigate('/admin-generate')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all duration-300 text-sm font-medium ${
                  isVideoViewer
                    ? 'bg-gray-800 border-gray-700 text-white hover:bg-gray-700'
                    : 'bg-white border-gray-300 text-gray-900 hover:bg-gray-50'
                }`}
                title="Access Video & Image Generation"
              >
                <Video size={16} />
                Generate Video
              </button>
              
              <UserAvatar size="md" showTooltip={true} className={`${isVideoViewer ? 'bg-gray-600' : 'bg-indigo-500'} text-white`} />
              <div className="relative dropdown-container">
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  className={`p-2 rounded-full transition-colors duration-300 ${
                    isVideoViewer 
                      ? "hover:bg-gray-800" 
                      : "hover:bg-gray-100"
                  }`}
                >
                  <MoreVertical
                    size={16}
                    className={isVideoViewer ? "text-gray-400" : "text-gray-600"}
                  />
                </button>

                {/* Dropdown Menu */}
                {showDropdown && (
                  <div className={`absolute right-0 mt-2 w-48 rounded-md shadow-lg py-1 border z-50 ${
                    isVideoViewer 
                      ? "bg-gray-800 border-gray-700" 
                      : "bg-white border-gray-200"
                  }`}>
                    <button
                      onClick={() => {
                        navigate('/admin/system-prompts');
                        setShowDropdown(false);
                      }}
                      className={`flex items-center gap-2 px-4 py-2 text-sm w-full transition-colors ${
                        isVideoViewer
                          ? "text-gray-300 hover:bg-gray-700"
                          : "text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      <Users size={16} />
                      System Prompts
                    </button>
                    <button
                      onClick={handleLogout}
                      className={`flex items-center gap-2 px-4 py-2 text-sm w-full transition-colors ${
                        isVideoViewer
                          ? "text-gray-300 hover:bg-gray-700"
                          : "text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      <LogOut size={16} />
                      Log Out
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Menu Button */}
              <div className="md:hidden flex items-center gap-2">
              {/* User Avatar - Mobile */}
              <UserAvatar size="sm" showTooltip={true} className={`${isVideoViewer ? 'bg-gray-600' : 'bg-indigo-500'} text-white`} />
              
              {/* Hamburger Menu */}
              <button
                ref={hamburgerRef}
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className={`p-2 rounded-full transition-colors duration-300 ${
                  isVideoViewer 
                    ? "text-white hover:bg-gray-800" 
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {showMobileMenu ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Menu */}
          {showMobileMenu && (
            <div 
              ref={mobileMenuRef}
              className={`md:hidden border-t ${
                isVideoViewer 
                  ? "border-gray-800" 
                  : "border-gray-200"
              } py-4`}
            >
              {/* Mobile Navigation Tabs */}
              <nav className="mb-4">
                <SmoothTabSwitch
                  tabs={tabs}
                  activeTab={activeTab}
                  setActiveTab={handleTabChange}
                  isDarkMode={isVideoViewer}
                  isMobile={true}
                />
              </nav>
              
              {/* Mobile Generate Video Button */}
              <div className="mb-4">
                <button
                  onClick={() => {
                    navigate('/admin-generate');
                    setShowMobileMenu(false);
                  }}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border transition-all duration-300 text-sm font-medium ${
                    isVideoViewer
                      ? 'bg-gray-800 border-gray-700 text-white hover:bg-gray-700'
                      : 'bg-white border-gray-300 text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <Video size={16} />
                  Generate Video
                </button>
              </div>
              
              {/* Mobile User Menu */}
              <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-3">
                  <UserAvatar size="sm" showTooltip={true} className={`${isVideoViewer ? 'bg-gray-600' : 'bg-indigo-500'} text-white`} />
                  <div className="text-sm">
                    <p className={`font-medium ${
                      isVideoViewer 
                        ? "text-white" 
                        : "text-gray-900"
                    }`}>
                      {user?.name || 'Admin'}
                    </p>
                    <p className={`text-xs ${
                      isVideoViewer 
                        ? "text-gray-400" 
                        : "text-gray-500"
                    }`}>
                      Admin User
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {/* <button
                    onClick={() => {
                      navigate('/admin/system-prompts');
                      setShowMobileMenu(false);
                    }}
                    className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                      isVideoViewer
                        ? "text-gray-300 hover:bg-gray-800"
                        : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    <Users size={16} />
                    System Prompts
                  </button> */}
                  <button
                    onClick={handleLogout}
                    className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                      isVideoViewer
                        ? "text-gray-300 hover:bg-gray-800"
                        : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    <LogOut size={16} />
                    Log Out
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {renderTabContent()}
      </div>
    </div>
  );
};

export default UserManager;