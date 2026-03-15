import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext'; 

const EdenGenerator = () => {
  const [isLoading, setIsLoading] = useState(true);
  
  // Grab the current credits AND the optimistic update function from NextGen
  const { userCredits, updateCredits } = useAuth();

  // Grab the real token from your NextGenAI login session
  const token = localStorage.getItem('access_token') || localStorage.getItem('token') || '';
  
  // Define the Base URL
  const baseUrl = import.meta.env?.VITE_EDEN_URL || 'http://localhost:3002';
  
  // Construct the secure URL with the token
  const iframeUrl = `${baseUrl}/?embedded=true&auth_token=${token}`;

  // This listens for the highly specific object from Eden
  useEffect(() => {
    const handleMessage = (event) => {
      // Check if it's our specific object message
      if (event.data && event.data.type === 'EDEN_GENERATION_SUCCESS') {
        const cost = event.data.cost || 10;
        console.log(`🖼️ NextGen heard Eden! Instantly deducting ${cost} credits visually...`);
        
        // If credits is a number, subtract it immediately on the UI!
        if (typeof userCredits === 'number') {
          updateCredits(userCredits - cost);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [userCredits, updateCredits]); // Depend on userCredits so math is always accurate

  return (
    <div className="relative w-full h-[calc(100vh-120px)] min-h-[700px] rounded-2xl overflow-hidden border border-border shadow-sm bg-card flex flex-col">
      
      {/* Sleek Top Bar */}
      <div className="h-10 bg-secondary/50 border-b border-border flex items-center justify-center px-4 shrink-0">
        <span className="text-xs font-bold text-foreground uppercase tracking-widest">
          AI Image and Video Generator
        </span>
      </div>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 top-10 flex flex-col items-center justify-center bg-card z-10">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-4" />
          <p className="text-sm text-muted-foreground font-medium animate-pulse">
            Initializing Studio Environment...
          </p>
        </div>
      )}

      {/* Embedded Studio */}
      <iframe 
        src={iframeUrl}
        className="w-full flex-1 border-0"
        title="AI Image and Video Generator"
        onLoad={() => setIsLoading(false)}
        allow="clipboard-write; clipboard-read; camera; microphone" 
      />
    </div>
  );
};

export default EdenGenerator;