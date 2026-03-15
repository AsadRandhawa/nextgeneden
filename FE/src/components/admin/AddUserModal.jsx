import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { createUser } from '../../services/api';
import { getVideoModels } from '../../services/videoService';
import { imageService } from '../../services/imageService';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from 'react-toastify';

const AddUserModal = ({ onClose, onAdd }) => {
  const { user } = useAuth();
  
  // Generate admin initials from the logged-in user's name
  const getAdminInitials = () => {
    if (!user || !user.name) return 'AD';
    const nameParts = user.name.split(' ');
    if (nameParts.length >= 2) {
      return (nameParts[0][0] + nameParts[1][0]).toUpperCase();
    }
    return user.name.substring(0, 2).toUpperCase();
  };

  const [formData, setFormData] = useState({
    name: '',
    author: '', // Will be set via useEffect
    email: '',
    country: 'South Africa',
    accessType: 'Standard',
    imageModel: 'All',
    videoModel: 'All',
    systemPrompt: 'Yes',
    genLimit: '100',
    genLimitPeriod: 'per Day',
    adminFlag: '0',
    status: 'Active',
    phoneCountryCode: '+27',
    phoneNumber: '011 123 4567',
    discordUsername: '',
    // Allowlist defaults: select All by default for image/video
    allowedImageModels: ['All'],
    allowedVideoModels: ['All']
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [generatedData, setGeneratedData] = useState(null);
  const [videoModels, setVideoModels] = useState([]);
  const [imageModels, setImageModels] = useState([]);
  const [systemPrompts, setSystemPrompts] = useState([]);
  const [isOpenDropdown, setIsOpenDropdown] = useState({ image: false, video: false, system: false });

  // Update author field when user data is available
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        author: getAdminInitials()
      }));
    }
  }, [user]);

  // Load dynamic model lists
  useEffect(() => {
    const loadModels = async () => {
      try {
        const vm = await getVideoModels();
        if (vm?.success) {
          const list = Array.isArray(vm.models) ? vm.models : Object.values(vm.models || {}).map(m => m.name || m.id || '');
          setVideoModels(['All', ...list.filter(Boolean)]);
          setFormData(prev => ({ ...prev, allowedVideoModels: Array.isArray(prev.allowedVideoModels) && prev.allowedVideoModels.length > 0 ? prev.allowedVideoModels : ['All'] }));
        }
      } catch (_) {}
      try {
        const im = await imageService.getModels();
        if (im?.models) {
          const list = Array.isArray(im.models) ? im.models : Object.values(im.models || {}).map(m => m.name || m.id || '');
          setImageModels(['All', ...list.filter(Boolean)]);
          setFormData(prev => ({ ...prev, allowedImageModels: Array.isArray(prev.allowedImageModels) && prev.allowedImageModels.length > 0 ? prev.allowedImageModels : ['All'] }));
        }
      } catch (_) {}
      try {
        const resp = await (await import('../../services/dataExportService')).default.getFilterOptions();
        const prompts = resp?.data?.systemPrompts || [];
        setSystemPrompts(prompts);
      } catch (_) {}
    };
    loadModels();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const data = await createUser(formData);
      
      setSuccess(true);
      setGeneratedData({
        user: data.user,
        accessCode: data.accessCode,
        token: data.token
      });
      
      // Add the new user to the users list
      if (onAdd) {
        onAdd(data.user);
      }
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to create user. Please try again.';
      setError(errorMessage);
      
      // Show error toast notification
      toast.error(errorMessage, {
        position: "top-right",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => {
      const next = { ...prev, [field]: value };
      // If access type toggles to Admin, ensure adminFlag is set to '1'
      if (field === 'accessType') {
        next.adminFlag = value === 'Admin' ? '1' : '0';
        // Admins have unlimited generations; clear gen limit inputs
        if (value === 'Admin') {
          next.genLimit = '';
          next.genLimitPeriod = 'per Day';
        } else {
          // When switching from Admin -> Standard, immediately restore a sensible default
          if (!prev.genLimit || String(prev.genLimit).trim() === '') {
            next.genLimit = '100';
          }
          if (!prev.genLimitPeriod || String(prev.genLimitPeriod).trim() === '') {
            next.genLimitPeriod = 'per Day';
          }
        }
      }
      return next;
    });
  };

  if (success && generatedData) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">User Created Successfully!</h3>
            <button 
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <X size={20} />
            </button>
          </div>
          
          <div className="p-4 sm:p-6 space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-md p-4">
              <h4 className="text-green-800 font-medium mb-2">User Details:</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-sm">
                <div>
                  <span className="font-medium">Name:</span> {generatedData.user.name}
                </div>
                <div>
                  <span className="font-medium">Email:</span> {generatedData.user.email}
                </div>
                <div>
                  <span className="font-medium">Access Code:</span> 
                  <span className="bg-gray-100 px-2 py-1 rounded ml-2 font-mono text-xs sm:text-sm">
                    {generatedData.accessCode}
                  </span>
                </div>

              </div>
            </div>
            
            <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
              <h4 className="text-blue-800 font-medium mb-2">Important Information:</h4>
              <p className="text-blue-700 text-sm">
                Please save this information securely. The access code is required for the user to log in.
              </p>
            </div>
            
            <div className="flex justify-end">
              <button 
                onClick={onClose}
                className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Add New User</h3>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-4">
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Name *
              </label>
              <input 
                type="text" 
                required
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Name Surname"
              />
            </div>
            
            {/* Author */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Author *
              </label>
              <input 
                type="text" 
                required
                value={formData.author}
                readOnly
                className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed text-sm"
                placeholder="Admin initials"
              />
            </div>
            
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email *
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="name@email.com"
              />
          </div>
  
            {/* Country */}
          <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Country
              </label>
            <select 
              value={formData.country}
              onChange={(e) => handleInputChange('country', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            >
              <option value="South Africa">South Africa</option>
                <option value="USA">USA</option>
                <option value="UK">UK</option>
                <option value="Canada">Canada</option>
                <option value="Australia">Australia</option>
                <option value="Germany">Germany</option>
                <option value="France">France</option>
                <option value="Other">Other</option>
            </select>
          </div>
  
            {/* Access Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Access Type
              </label>
              <select 
                value={formData.accessType}
                onChange={(e) => handleInputChange('accessType', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="Standard">Standard</option>
                <option value="Power">Power</option>
                <option value="Super">Super</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            
            {/* Allowed Image Models (multi-select) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Allowed Image Models
              </label>
              <div className="relative">
                <button type="button" onClick={() => setIsOpenDropdown(p => ({...p, image: !p.image}))} className="w-full p-3 border border-gray-300 rounded-lg text-left text-sm bg-white">{Array.isArray(formData.allowedImageModels) && formData.allowedImageModels.length > 0 ? `${formData.allowedImageModels.length} selected` : 'Select models'}</button>
                {isOpenDropdown.image && (
                  <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg max-h-56 overflow-auto p-2">
                    {imageModels.map(m => (
                      <label key={m} className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded">
                        <input type="checkbox" checked={Array.isArray(formData.allowedImageModels) && formData.allowedImageModels.includes(m)} onChange={(e) => {
                          const prev = Array.isArray(formData.allowedImageModels) ? formData.allowedImageModels : [];
                          const next = e.target.checked ? [...prev, m] : prev.filter(x => x !== m);
                          handleInputChange('allowedImageModels', next);
                        }} />
                        <span className="text-sm text-gray-700">{m}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              </div>
            
            {/* Allowed Video Models (multi-select) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Allowed Video Models
              </label>
              <div className="relative">
                <button type="button" onClick={() => setIsOpenDropdown(p => ({...p, video: !p.video}))} className="w-full p-3 border border-gray-300 rounded-lg text-left text-sm bg-white">{Array.isArray(formData.allowedVideoModels) && formData.allowedVideoModels.length > 0 ? `${formData.allowedVideoModels.length} selected` : 'Select models'}</button>
                {isOpenDropdown.video && (
                  <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg max-h-56 overflow-auto p-2">
                    {videoModels.map(m => (
                      <label key={m} className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded">
                        <input type="checkbox" checked={Array.isArray(formData.allowedVideoModels) && formData.allowedVideoModels.includes(m)} onChange={(e) => {
                          const prev = Array.isArray(formData.allowedVideoModels) ? formData.allowedVideoModels : [];
                          const next = e.target.checked ? [...prev, m] : prev.filter(x => x !== m);
                          handleInputChange('allowedVideoModels', next);
                        }} />
                        <span className="text-sm text-gray-700">{m}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
            
            {/* Allowed System Prompts (multi-select) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Allowed System Prompts
              </label>
              <div className="relative">
                <button type="button" onClick={() => setIsOpenDropdown(p => ({...p, system: !p.system}))} className="w-full p-3 border border-gray-300 rounded-lg text-left text-sm bg-white">{Array.isArray(formData.allowedSystemPrompts) && formData.allowedSystemPrompts.length > 0 ? `${formData.allowedSystemPrompts.length} selected` : 'Select system prompts'}</button>
                {isOpenDropdown.system && (
                  <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg max-h-56 overflow-auto p-2">
                    {systemPrompts.map(p => (
                      <label key={p} className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded">
                        <input type="checkbox" checked={Array.isArray(formData.allowedSystemPrompts) && formData.allowedSystemPrompts.includes(p)} onChange={(e) => {
                          const prev = Array.isArray(formData.allowedSystemPrompts) ? formData.allowedSystemPrompts : [];
                          const next = e.target.checked ? [...prev, p] : prev.filter(x => x !== p);
                          handleInputChange('allowedSystemPrompts', next);
                        }} />
                        <span className="text-sm text-gray-700">{p}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
            
            {/* Gen Limit - hidden for Admin (admins are unlimited) */}
            {formData.accessType !== 'Admin' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Generation Limit
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={formData.genLimit}
                    onChange={(e) => handleInputChange('genLimit', e.target.value)}
                    className="flex-1 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    placeholder="100"
                  />
                  <select
                    value={formData.genLimitPeriod}
                    onChange={(e) => handleInputChange('genLimitPeriod', e.target.value)}
                    className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  >
                    <option value="per Day">per Day</option>
                    <option value="per Week">per Week</option>
                  </select>
                </div>
              </div>
            )}
  
            {/* Admin Flag removed from creation modal; flag count is computed from videos */}
            
            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Set Status as
              </label>
              <select 
                value={formData.status}
                onChange={(e) => handleInputChange('status', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Gen limited">Gen limited</option>
                <option value="Removed">Removed</option>
              </select>
            </div>
          </div>
  
          {/* Additional Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            {/* Phone Number */}
          <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Phone Number
              </label>
              <div className="flex gap-2">
                <select
                  value={formData.phoneCountryCode}
                  onChange={(e) => handleInputChange('phoneCountryCode', e.target.value)}
                  className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                >
                  <option value="+27">+27</option>
                  <option value="+1">+1</option>
                  <option value="+44">+44</option>
                  <option value="+61">+61</option>
                  <option value="+49">+49</option>
                  <option value="+33">+33</option>
                </select>
                <input 
                    type="tel" 
                    value={formData.phoneNumber}
                    onChange={(e) => handleInputChange('phoneNumber', e.target.value)}
                className="flex-1 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="011 123 4567"
                  />
              </div>
          </div>
  
            {/* Discord Username */}
          <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Discord Username
              </label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={formData.discordUsername}
                  onChange={(e) => handleInputChange('discordUsername', e.target.value)}
                  className="flex-1 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  placeholder="Discord User Name"
                />
                <button 
                  type="button"
                  className="px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
                  </svg>
                  Open Discord
                </button>
              </div>
            </div>
          </div>
  
          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={loading}
              className={`px-6 py-2 text-white rounded-lg transition-colors text-sm font-medium ${
                loading 
                  ? 'bg-gray-400 cursor-not-allowed' 
                  : 'bg-black hover:bg-gray-800'
              }`}
            >
              {loading ? 'Creating...' : 'Go'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddUserModal;