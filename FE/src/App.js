import logo from './logo.svg';
import './index.css';
import { useState } from 'react';
import { ThemeProvider } from './contexts/ThemeContext'; 
import { AuthProvider } from './contexts/AuthContext';
import { ImageSessionProvider } from './contexts/ImageSessionContext';
import Header from './components/common/Header'; 
import ImageTab from './components/tabs/ImageTab';
import VideoTab from './components/tabs/VideoTab';
import ReviewTab from './components/tabs/ReviewTab';
import { Routes, Route, useNavigate } from 'react-router-dom';
import Login from './pages/Login';
import AdminPanel from './pages/Adminpages/AdminPanel';
import UserManager from './pages/Adminpages/UserManager';
import SystemPromptsPage from './pages/Adminpages/SystemPromptsPage';
import AdminGeneratePage from './pages/Adminpages/AdminGeneratePage';
import Dashboard from './pages/Dashboard';
import ProtectedRoute from './components/common/ProtectedRoute';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';


const App = () => {
  const navigate = useNavigate();

  return (
    <AuthProvider>
      <ThemeProvider>
        <ImageSessionProvider>
          <main>
          <Routes>
            <Route
              path="/"
              element={
                <Login
                  onLogin={() => {
                    navigate('/tabs');
                  }}
                />
              }
            />
            <Route
              path="/tabs"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route 
              path="/admin" 
              element={
                <ProtectedRoute requireAdmin={true}>
                  <UserManager />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin-panel" 
              element={
                <ProtectedRoute requireAdmin={true}>
                  <AdminPanel />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/system-prompts" 
              element={
                <ProtectedRoute requireAdmin={true}>
                  <SystemPromptsPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin-generate" 
              element={
                <ProtectedRoute requireAdmin={true}>
                  <AdminGeneratePage />
                </ProtectedRoute>
              } 
            />
          </Routes>
          <ToastContainer
            position="top-right"
            autoClose={5000}
            hideProgressBar={false}
            newestOnTop={false}
            closeOnClick
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
          />
        </main>
        </ImageSessionProvider>
      </ThemeProvider>
    </AuthProvider>
  );
};

export default App;