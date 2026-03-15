import React from 'react';
import { useAuth } from '../../contexts/AuthContext';

// Utility function to generate initials from user name
const generateInitials = (name) => {
  if (!name) return 'U';
  
  const nameParts = name.trim().split(' ');
  if (nameParts.length === 1) {
    return nameParts[0].charAt(0).toUpperCase();
  } else {
    return (nameParts[0].charAt(0) + nameParts[nameParts.length - 1].charAt(0)).toUpperCase();
  }
};

const UserAvatar = ({ 
  size = 'md', 
  showTooltip = false, 
  className = '',
  user = null 
}) => {
  const { user: authUser } = useAuth();
  const currentUser = user || authUser;
  const initials = generateInitials(currentUser?.name);
  
  const sizeClasses = {
    sm: 'w-6 h-6 text-xs',
    md: 'w-8 h-8 text-sm',
    lg: 'w-10 h-10 text-base',
    xl: 'w-12 h-12 text-lg',
    '2xl': 'w-16 h-16 text-xl'
  };
  
  const sizeClass = sizeClasses[size] || sizeClasses.md;
  
  return (
    <div 
      className={`
        ${sizeClass} 
        bg-indigo-500 
        rounded-full 
        flex 
        items-center 
        justify-center 
        text-white 
        font-semibold 
        ${className}
      `}
      title={showTooltip ? currentUser?.name || 'User' : undefined}
    >
      {initials}
    </div>
  );
};

export default UserAvatar;
