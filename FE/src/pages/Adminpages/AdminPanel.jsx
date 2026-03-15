import React, { useState } from 'react';
import { generateAccessCode } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { LogOut, MoreVertical, Menu, X, Video } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Logo from '../../assets/Svgs/Logo';
import UserAvatar from '../../components/common/UserAvatar';

const AdminPanel = () => {
  const [userId, setUserId] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleGenerateCode = async () => {
    if (!userId.trim()) {
      setError('Please enter a user ID');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const data = await generateAccessCode(userId);
      if (data.success) {
        setGeneratedCode(data.accessCode);
        setError('');
      } else {
        setError(data.error || 'Failed to generate code');
      }
    } catch (err) {
      setError('Failed to generate access code');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setShowDropdown(false);
    setShowMobileMenu(false);
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4">
            {/* Logo */}
            <div className="text-2xl font-light text-gray-900 tracking-wider">
              <Logo />
            </div>
            
            {/* Desktop User Menu */}
            <div className="hidden md:flex items-center space-x-4">
              {/* Generate Video Button */}
              <button
                onClick={() => navigate('/admin-generate')}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-900 hover:bg-gray-50 rounded-lg transition-all duration-300 text-sm font-medium"
                title="Access Video & Image Generation"
              >
                <Video size={16} />
                Generate Video
              </button>
              
              <UserAvatar size="lg" showTooltip={true} />
              <div className="relative">
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors duration-300"
                >
                  <MoreVertical size={16} className="text-gray-600" />
                </button>
                
                {/* Dropdown Menu */}
                {showDropdown && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 border border-gray-200 z-50">
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full"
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
              <UserAvatar size="md" showTooltip={true} />
              
              {/* Hamburger Menu */}
              <button
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className="p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors duration-300"
              >
                {showMobileMenu ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Menu */}
          {showMobileMenu && (
            <div className="md:hidden border-t border-gray-200 py-4">
              {/* Mobile Generate Video Button */}
              <div className="mb-4">
                <button
                  onClick={() => {
                    navigate('/admin-generate');
                    setShowMobileMenu(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white border border-gray-300 text-gray-900 hover:bg-gray-50 rounded-lg transition-all duration-300 text-sm font-medium"
                >
                  <Video size={16} />
                  Generate Video
                </button>
              </div>
              
              {/* Mobile User Menu */}
              <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                <div className="flex items-center gap-3">
                  <UserAvatar size="md" showTooltip={true} />
                  <div className="text-sm">
                    <p className="font-medium text-gray-900">
                      Admin
                    </p>
                    <p className="text-xs text-gray-500">
                      Admin User
                    </p>
                  </div>
                </div>
                
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <LogOut size={16} />
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8">
        <div className="w-full max-w-md">
          {/* Title */}
          <div className="text-center mb-8">
            <h1 className="text-lg font-normal text-gray-600 tracking-wide">
              Generate Access Code
            </h1>
          </div>
          
          {/* Form */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
            <div className="space-y-6">
              {/* User ID Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  User ID
                </label>
                <input
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-400 focus:border-transparent transition-all duration-200 hover:border-gray-400"
                  placeholder="Enter user ID"
                />
              </div>

              {/* Generate Button */}
              <button
                onClick={handleGenerateCode}
                disabled={loading || !userId.trim()}
                className={`w-full px-6 py-3 text-white font-medium text-sm tracking-wide rounded-full focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 transition-all duration-200 ${
                  loading || !userId.trim() 
                    ? 'bg-gray-400 cursor-not-allowed' 
                    : 'bg-gray-900 hover:bg-gray-800'
                }`}
              >
                {loading ? 'Generating...' : 'Generate Code'}
              </button>

              {/* Success Message */}
              {generatedCode && (
                <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-green-800 text-sm font-medium mb-2">Generated Access Code:</p>
                  <p className="font-mono text-lg text-green-900 bg-green-100 p-3 rounded border">{generatedCode}</p>
                </div>
              )}

              {/* Error Message */}
              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-600 text-sm">{error}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;