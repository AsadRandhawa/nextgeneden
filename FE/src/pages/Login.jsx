import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // 1. Read the URL parameters
    const params = new URLSearchParams(location.search);
    const token = params.get('auth_token');

    // 2. If we got a token from NextGenAI, save it in Eden's storage
    if (token) {
      localStorage.setItem('token', token);
      // Optional: mock user data if Eden's UI crashes without a user object
      localStorage.setItem('user', JSON.stringify({ name: "NextGen User" }));
    }

    // 3. Auto-redirect to the tools
    navigate('/tabs');
  }, [navigate, location]);

  return null;
};

export default Login;