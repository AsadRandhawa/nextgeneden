import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { updateUser } from '../../services/api';
import { getVideoModels } from '../../services/videoService';
import { imageService } from '../../services/imageService';

const EditUserModal = ({ user, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    ...user
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [videoModels, setVideoModels] = useState([]);
  const [imageModels, setImageModels] = useState([]);
  const [systemPrompts, setSystemPrompts] = useState([]);
  const [isOpenDropdown, setIsOpenDropdown] = useState({ image: false, video: false, system: false });

  useEffect(() => {
    setFormData(user);
  }, [user]);

  useEffect(() => {
    const loadLists = async () => {
      try {
        const vm = await getVideoModels();
        if (vm?.success) {
          const list = Array.isArray(vm.models) ? vm.models : Object.values(vm.models || {}).map(m => m.name || m.id || '');
          setVideoModels(['All', ...list.filter(Boolean)]);
        }
      } catch (_) {}
      try {
        const im = await imageService.getModels();
        if (im?.models) {
          const list = Array.isArray(im.models) ? im.models : Object.values(im.models || {}).map(m => m.name || m.id || '');
          setImageModels(['All', ...list.filter(Boolean)]);
        }
      } catch (_) {}
      try {
        const resp = await (await import('../../services/dataExportService')).default.getFilterOptions();
        const prompts = resp?.data?.systemPrompts || [];
        setSystemPrompts(prompts);
      } catch (_) {}
    };
    loadLists();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Remove userPin from formData for security reasons
      const { userPin, ...updateData } = formData;
      
      // Debug: Check if token exists
      const token = localStorage.getItem('token');      
      // Use the API service which handles authentication automatically
      const data = await updateUser(user.id, updateData);
      
      if (data.success) {
        onSave(formData); // Pass the complete formData to maintain UI state
        onClose();
      } else {
        setError(data.error || 'Failed to update user');
      }
    } catch (err) {
      console.error('Edit user error:', err);
      setError('Failed to update user. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => {
      const next = { ...prev, [field]: value };
      if (field === 'accessType') {
        // Keep admin flag and gen limit in sync with access type
        next.adminFlag = value === 'Admin' ? '1' : '0';
        if (value === 'Admin') {
          next.genLimit = '';
        } else {
          if (!prev.genLimit || String(prev.genLimit).trim() === '') {
            next.genLimit = '100';
          }
        }
      }
      return next;
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Edit User</h3>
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
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Name *</label>
              <input 
                type="text" 
                value={formData.name || ''}
                onChange={(e) => handleInputChange('name', e.target.value)}
                required
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Enter full name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email *</label>
              <input 
                type="email" 
                value={formData.email || ''}
                onChange={(e) => handleInputChange('email', e.target.value)}
                required
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Enter email address"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Author *</label>
              <input 
                type="text" 
                value={formData.author || ''}
                onChange={(e) => handleInputChange('author', e.target.value)}
                required
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Enter author initials"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Country</label>
              <select 
                value={formData.country || ''}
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Access Type</label>
              <select 
                value={formData.accessType || ''}
                onChange={(e) => handleInputChange('accessType', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="Standard">Standard</option>
                <option value="Power">Power</option>
                <option value="Super">Super</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <select 
                value={formData.status || ''}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Allowed Image Models</label>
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
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Allowed Video Models</label>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Allowed System Prompts</label>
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
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Generation Limit</label>
              {formData.adminFlag === "1" || formData.adminFlag === 1 || formData.isAdmin || formData.accessType === 'Admin' ? (
                <div className="w-full p-3 bg-green-50 border border-green-300 rounded-lg text-sm text-green-700 font-medium">
                  Unlimited (Admin User)
                </div>
              ) : (
                <input
                  type="number"
                  value={formData.genLimit || ''}
                  onChange={(e) => handleInputChange('genLimit', e.target.value)}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  placeholder="100"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">User PIN</label>
              <input
                type="text"
                value={formData.userPin || ''}
                disabled
                className="w-full p-3 border border-gray-200 rounded-lg bg-gray-50 text-gray-500 text-sm font-mono cursor-not-allowed"
                placeholder="User PIN cannot be edited"
              />
              <p className="text-xs text-gray-500 mt-1">User PIN cannot be modified for security reasons</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                <input 
                type="tel"
                value={formData.phoneNumber || ''}
                onChange={(e) => handleInputChange('phoneNumber', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Enter phone number"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Discord Username</label>
                <input 
                type="text"
                value={formData.discordUsername || ''}
                onChange={(e) => handleInputChange('discordUsername', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Enter Discord username"
              />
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
              className={`px-4 py-2 text-white rounded-lg transition-colors text-sm ${
                loading 
                  ? 'bg-gray-400 cursor-not-allowed' 
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditUserModal;