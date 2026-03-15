import React, { useState, useEffect, useRef } from "react";
import {
  Users,
  MoreVertical,
  LogOut,
  Menu,
  X,
  ArrowLeft,
} from "lucide-react";
import SystemPromptsTab from "../../components/admin/SystemPromptsTab";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import Logo from "../../assets/Svgs/Logo";

const SystemPromptsPage = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const mobileMenuRef = useRef(null);
  const hamburgerRef = useRef(null);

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

  const handleLogout = async () => {
    setShowDropdown(false);
    setShowMobileMenu(false);
    await logout();
    navigate('/'); 
  };

  const handleBackToAdmin = () => {
    navigate('/admin');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4 relative">
            {/* Back Button and Logo - Left Side */}
            <div className="flex items-center gap-4">
              <button
                onClick={handleBackToAdmin}
                className="flex items-center p-2 gap-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                <ArrowLeft size={20} />
                {/* <span className="text-sm font-medium">Back to Admin</span> */}
              </button>
              <div className="text-xl font-light tracking-wider text-gray-900">
                <Logo />
              </div>
            </div>

            {/* Desktop User Menu - Hidden on mobile */}
            <div className="hidden md:flex items-center space-x-2 sm:space-x-4">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-sm font-medium bg-indigo-500 text-white">
                DW
              </div>
              <div className="relative dropdown-container">
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="p-2 rounded-full transition-colors duration-300 hover:bg-gray-100"
                >
                  <MoreVertical
                    size={16}
                    className="text-gray-600"
                  />
                </button>

                {/* Dropdown Menu */}
                {showDropdown && (
                  <div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg py-1 border z-50 bg-white border-gray-200">
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2 px-4 py-2 text-sm w-full transition-colors text-gray-700 hover:bg-gray-100"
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
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium bg-indigo-500 text-white">
                DW
              </div>
              
              {/* Hamburger Menu */}
              <button
                ref={hamburgerRef}
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className="p-2 rounded-full transition-colors duration-300 text-gray-600 hover:bg-gray-100"
              >
                {showMobileMenu ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Menu */}
          {showMobileMenu && (
            <div 
              ref={mobileMenuRef}
              className="md:hidden border-t border-gray-200 py-4"
            >
              {/* Mobile User Menu */}
              <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium bg-indigo-500 text-white">
                    DW
                  </div>
                  <div className="text-sm">
                    <p className="font-medium text-gray-900">
                      Derek White
                    </p>
                    <p className="text-xs text-gray-500">
                      Admin User
                    </p>
                  </div>
                </div>
                
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors text-gray-700 hover:bg-gray-100"
                >
                  <LogOut size={16} />
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Page Title */}
      {/* <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-3">
            <Users className="h-8 w-8 text-indigo-600" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">System Prompts Management</h1>
              <p className="text-sm text-gray-600 mt-1">Manage and configure system prompts for AI video generation</p>
            </div>
          </div>
        </div>
      </div> */}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <SystemPromptsTab />
      </div>
    </div>
  );
};

export default SystemPromptsPage;
