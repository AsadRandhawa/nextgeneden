import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit, Trash2, MoreHorizontal } from 'lucide-react';
import { deleteUser, getAllUsers, updateUser } from '../../services/api';
import AddUserModal from './AddUserModal';
import EditUserModal from './EditUserModal';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import { toast } from 'react-toastify';

// Remove mock data - use real API data only

const UsersTab = ({ searchTerm, setSearchTerm }) => {
  const [users, setUsers] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await getAllUsers();
      setUsers(data.users || []);
    } catch (err) {
      setError('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleEditUser = async (updatedUser) => {
    try {
      await updateUser(updatedUser.id, updatedUser);
      await fetchUsers(); // Refresh the list
      setShowEditModal(false);
      setSelectedUser(null);
      
      // Show success toast
      toast.success('User updated successfully!', {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    } catch (err) {
      setError('Failed to update user');
      
      // Show error toast
      toast.error('Failed to update user. Please try again.', {
        position: "top-right",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    }
  };

  const handleDeleteUser = async (userId) => {
    setDeleteLoading(true);
    try {
      await deleteUser(userId);
      await fetchUsers(); // Refresh the list
      setShowDeleteModal(false);
      setSelectedUser(null);
      
      // Show success toast
      toast.success('User deleted successfully!', {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    } catch (err) {
      setError('Failed to delete user');
      
      // Show error toast
      toast.error('Failed to delete user. Please try again.', {
        position: "top-right",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleAddUser = (newUser) => {
    setUsers(prevUsers => [newUser, ...prevUsers]);
    setShowAddModal(false);
      toast.success(
      <div>
        <div className="font-medium">User created successfully!</div>
        <div className="text-sm mt-1">
          Access Code: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{newUser.accessCode}</span>
        </div>

      </div>,
      {
        position: "top-right",
        autoClose: 8000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      }
    );
  };

  const openDeleteModal = (user) => {
    setSelectedUser(user);
    setShowDeleteModal(true);
  };

  const openEditModal = (user) => {
    setSelectedUser(user);
    setShowEditModal(true);
  };

  // Filter users based on search term
  const filteredUsers = users?.filter(user =>
    user.name?.toLowerCase().includes(searchTerm?.toLowerCase() || '') ||
    user.country?.toLowerCase().includes(searchTerm?.toLowerCase() || '') ||
    user.accessType?.toLowerCase().includes(searchTerm?.toLowerCase() || '')
  ) || [];

  // Utility functions for status colors
  const getAccessTypeColor = (type) => {
    switch (type) {
      case 'Admin': return 'text-purple-600 bg-purple-50 border-purple-100';
      case 'Super': return 'text-green-600 bg-green-50 border-green-100';
      case 'Power': return 'text-blue-600 bg-blue-50 border-blue-100';
      case 'Standard': return 'text-gray-600 bg-gray-50 border-gray-100';
      default: return 'text-gray-600 bg-gray-50 border-gray-100';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Active': return 'text-green-600 bg-green-50 border-green-100';
      case 'Inactive': return 'text-red-600 bg-red-50 border-red-100';
      case 'Gen limited': return 'text-orange-600 bg-orange-50 border-orange-100';
      case 'Removed': return 'text-gray-600 bg-gray-50 border-gray-100';
      default: return 'text-gray-600 bg-gray-50 border-gray-100';
    }
  };

  // Determine the display status considering generation limits
  const getDisplayStatus = (u) => {
    const isAdmin = u?.adminFlag === '1' || u?.adminFlag === 1 || u?.isAdmin;
    if (isAdmin) {
      // Admins should not show as Inactive due to limits
      return u?.status === 'Removed' ? 'Removed' : 'Active';
    }
    // Treat missing/invalid gen limit as default 100 per day
    let genLimitNum = Number(u?.genLimit);
    if (!Number.isFinite(genLimitNum) || genLimitNum <= 0) {
      genLimitNum = 100;
    }
    const todayGensNum = Number(u?.todayGens);
    if (Number.isFinite(genLimitNum) && Number.isFinite(todayGensNum) && todayGensNum >= genLimitNum) {
      return 'Inactive';
    }
    if (u?.status === 'Gen limited') return 'Inactive';
    return u?.status || 'Inactive';
  };

  // Detect bootstrap super admin using env var; prevent editing that user
  const isSuperAdmin = (u) => {
    try {
      const envCode = (import.meta?.env?.VITE_ADMIN_ACCESS_CODE || process.env?.VITE_ADMIN_ACCESS_CODE || '').trim();
      // If backend provided current code, match; otherwise fallback to adminFlag + hardcoded id 1 check when present
      if (envCode && typeof u?.userPin === 'string') {
        return u.userPin === envCode;
      }
    } catch (_) {}
    // Always treat user id 1 as Super Admin when available
    if (String(u?.id) === '1') return true;
    return false;
  };

  const getCountryColor = (country) => {
    const colors = ['text-blue-500', 'text-green-500', 'text-purple-500', 'text-orange-500'];
    const index = country?.charCodeAt(0) % colors.length;
    return colors[index] || 'text-blue-500';
  };

  // Derive flagged videos count across varying backend field names
  const getFlaggedCount = (u) => {
    try {
      if (Array.isArray(u?.admin_flags)) return u.admin_flags.length;
      const candidateKeys = [
        'adminFlagCount',
        'flaggedCount',
        'flag_count',
        'flags',
        'flagged_videos',
        'flaggedVideos',
        'flaggedVideosCount',
        'flagged'
      ];
      for (const key of candidateKeys) {
        const val = u && u[key];
        const num = Number(val);
        if (Number.isFinite(num) && num >= 0) return num;
      }
    } catch (_) {}
    return 0;
  };

  // Derive author initials from user fields, avoiding hard-coded defaults
  const deriveAuthorInitials = (u) => {
    const provided = (u.author_initials || u.author || '').trim();
    const name = (u.name || '').trim();
    if (name) {
      const parts = name.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
      if (parts.length === 1) {
        const first = parts[0];
        return (first.slice(0, 2)).toUpperCase();
      }
    }
    // Fallback to provided initials if name missing
    return (provided || '--').toUpperCase();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading users...</div>
      </div>
    );
  }

  return (  
    <div className="min-h-screen bg-gray-50">
      {/* Main Content */}
      <div className="max-w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 sm:mb-8">
          <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 mb-4 sm:mb-0">User Management</h1>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search"
                value={searchTerm || ''}
                onChange={(e) => setSearchTerm && setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 w-full sm:w-64 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-transparent text-sm bg-white placeholder-gray-400"
              />
            </div>
            <button 
              onClick={() => setShowAddModal(true)}
              className="bg-gray-500 text-white px-4 py-2 rounded-xl flex items-center justify-center gap-2 hover:bg-black text-sm font-medium transition-colors"
            >
              <Plus size={16} />
              Add
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {/* Responsive Table Container */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          {/* Responsive Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-max">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">RANK</th>
                  <th className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">NAME</th>
                  <th className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">COUNTRY</th>
                  <th className="hidden sm:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">DATE ADDED</th>
                  <th className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">AUTHOR</th>
                  <th className="hidden md:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">ACCESS TYPE</th>
                  <th className="hidden lg:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">IMAGE MODEL</th>
                  <th className="hidden lg:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">VIDEO MODEL</th>
                  <th className="hidden xl:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">SYSTEM PROMPTS</th>
                  <th className="hidden md:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">GEN LIMIT</th>
                  <th className="hidden sm:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">TODAY GEN</th>
                  {/* <th className="hidden lg:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">7 DAYS</th> */}
                  <th className="hidden xl:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">TOTAL</th>
                  <th className="hidden xl:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">ADMIN FLAGS</th>
                  <th className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">STATUS</th>
                  <th className="hidden lg:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">USER PIN</th>
                  <th className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="15" className="px-6 py-12 text-center text-gray-500">
                      {searchTerm ? 'No users found matching your search.' : 'No users found.'}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-900">{user.rank}</td>
                      <td className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm font-medium text-gray-900">
                        <div className="flex flex-col">
                          <span className="font-medium">{user.name}</span>
                          <span className="text-xs text-gray-500 lg:hidden">{user.email}</span>
                        </div>
                      </td>
                      <td className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm">
                        <span className={`font-medium ${getCountryColor(user.country)}`}>{user.country}</span>
                      </td>
                      <td className="hidden sm:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">{user.dateAdded}</td>
                      <td className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-900">{deriveAuthorInitials(user)}</td>
                      <td className="hidden md:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm">
                        <span className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-full text-xs font-medium border ${getAccessTypeColor(user.accessType)}`}>
                          {user.accessType}
                        </span>
                      </td>
                      <td className="hidden lg:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">{user.imageModel}</td>
                      <td className="hidden lg:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">{user.videoModel}</td>
                      <td className="hidden xl:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-700">
                        {typeof user.systemPromptCreatedCount === 'number' || typeof user.systemPromptDuplicatedCount === 'number' ? (
                          <span className="font-medium">Created: {user.systemPromptCreatedCount || 0} • Duplicated: {user.systemPromptDuplicatedCount || 0}</span>
                        ) : (
                          <span className="text-gray-500">{user.systemPrompt || '-'}</span>
                        )}
                      </td>
                      <td className="hidden md:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">
                        {user.adminFlag === "1" || user.adminFlag === 1 || user.isAdmin ? (
                          <span className="text-green-600 font-medium">Unlimited</span>
                        ) : (
                          (() => {
                            const limitNum = Number(user.genLimit);
                            const display = Number.isFinite(limitNum) && limitNum > 0 ? String(limitNum) : '100';
                            return `${display} p/day`;
                          })()
                        )}
                      </td>
                      <td className="hidden sm:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">{user.todayGens ? user.todayGens : '0'}</td>
                      {/* <td className="hidden lg:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">{Number.isFinite(user.weekGens) ? user.weekGens : '-'}</td> */}
                      <td className="hidden xl:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">{user.totalGens || '-'}</td>
                      {/* Admin flags column shows count */}
                      <td className="hidden xl:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-700 font-medium">{getFlaggedCount(user)}</td>
                      <td className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm">
                        <span className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(getDisplayStatus(user))}`}>
                          {getDisplayStatus(user)}
                        </span>
                      </td>
                      <td className="hidden lg:table-cell px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 font-mono">{user.userPin}</td>
                      <td className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">
                        <div className="flex items-center gap-1 sm:gap-2">
                          {!isSuperAdmin(user) && (
                            <button
                              onClick={() => openEditModal(user)}
                              className="text-indigo-600 hover:text-indigo-900 transition-colors p-1 rounded"
                              title="Edit user"
                            >
                              <Edit size={14} className="sm:w-4 sm:h-4" />
                            </button>
                          )}
                          {/* <button
                            onClick={() => openDeleteModal(user)}
                            className="text-red-600 hover:text-red-900 transition-colors p-1 rounded"
                            title="Delete user"
                          >
                            <Trash2 size={14} className="sm:w-4 sm:h-4" />
                          </button> */}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showAddModal && (
        <AddUserModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddUser}
        />
      )}

      {showEditModal && selectedUser && (
        <EditUserModal
          user={selectedUser}
          onClose={() => {
            setShowEditModal(false);
            setSelectedUser(null);
          }}
          onSave={handleEditUser}
        />
      )}

      {showDeleteModal && selectedUser && (
        <DeleteConfirmationModal
          user={selectedUser}
          onClose={() => {
            setShowDeleteModal(false);
            setSelectedUser(null);
          }}
          onConfirm={() => handleDeleteUser(selectedUser.id)}
          loading={deleteLoading}
        />
      )}
    </div>
  );
};

export default UsersTab;