import React, { createContext, useContext, useState, useEffect } from 'react';
import { getSystemPrompts } from '../services/videoService';

const VideoSessionContext = createContext();

export const useVideoSession = () => {
  const context = useContext(VideoSessionContext);
  if (!context) {
    throw new Error('useVideoSession must be used within a VideoSessionProvider');
  }
  return context;
};

export const VideoSessionProvider = ({ children }) => {
  // Video model selection state
  const [selectedVideoModel, setSelectedVideoModel] = useState('none');
  
  // LLM selection state
  const [selectedLLMs, setSelectedLLMs] = useState([]);
  
  // System prompt state
  const [systemPrompt, setSystemPrompt] = useState('');
  const [selectedSystemPromptName, setSelectedSystemPromptName] = useState('Google Best Practices');
  const [selectedSystemPromptId, setSelectedSystemPromptId] = useState(null);
  
  // Prompt state
  const [userPrompt, setUserPrompt] = useState('');
  const [refinedPrompts, setRefinedPrompts] = useState({});
  const [selectedPromptsForGeneration, setSelectedPromptsForGeneration] = useState(new Set());
  
  // Reference images state
  const [referenceImages, setReferenceImages] = useState([]);
  const [selectedReferenceImage, setSelectedReferenceImage] = useState(null);
  
  // Generation state
  const [hasRefinedOnce, setHasRefinedOnce] = useState(false);
  const [excludedPrompts, setExcludedPrompts] = useState(new Set());
  const [failedPrompts, setFailedPrompts] = useState(new Set());
  
  // UI state
  const [openDropdowns, setOpenDropdowns] = useState(new Set());
  const [dropdownSelections, setDropdownSelections] = useState({
    0: "none",
    1: "none", 
    2: "none",
    3: "none",
    4: "none",
  });

  // Assign default system prompt on mount
  useEffect(() => {
    // Only assign default system prompt, don't clear session
    assignDefaultSystemPrompt();
  }, []);

  // Function to assign the top-rated system prompt as default
  const assignDefaultSystemPrompt = async () => {
    try {
      const response = await getSystemPrompts();
      if (response.success && response.prompts && response.prompts.length > 0) {
        // Always pick the highest-ranked by Wilson, then by usage/name as tiebreakers
        const sorted = [...response.prompts].sort((a, b) => {
          const aw = Number(a?.wilson_lower_bound || 0);
          const bw = Number(b?.wilson_lower_bound || 0);
          if (bw !== aw) return bw - aw;
          const au = Number(a?.total_uses || a?.trials || 0);
          const bu = Number(b?.total_uses || b?.trials || 0);
          if (bu !== au) return bu - au;
          return String(a?.name || '').localeCompare(String(b?.name || ''));
        });

        // Prefer any explicitly marked default only if it's also top-ranked
        const topRatedPrompt = sorted[0] || response.prompts[0];

        setSystemPrompt(topRatedPrompt?.content || '');
        setSelectedSystemPromptName(topRatedPrompt?.name || '');
        setSelectedSystemPromptId(topRatedPrompt?.id ?? null);
      } else {
        // If no prompts available, use fallback
        assignFallbackSystemPrompt();
      }
    } catch (error) {
      console.error('Error assigning default system prompt:', error);
      // Fallback to hardcoded default if API fails
      assignFallbackSystemPrompt();
    }
  };

  // Fallback system prompt when API fails or no prompts available
  const assignFallbackSystemPrompt = () => {
    const fallbackPrompt = `You are an expert video prompt engineer specializing in AI video generation. Your task is to enhance and refine user prompts to create better video generation prompts for AI video models like Runway, Pika Labs, and similar services.

IMPORTANT: You are NOT creating images or videos. You are ONLY enhancing text prompts that will be used by AI video generation models.

Your goal is to:
1. Expand and enrich the user's video description
2. Add cinematic details, camera movements, and visual elements
3. Include technical specifications for video generation
4. Maintain the original intent while making it more detailed and actionable

Guidelines for enhancement:
- Add specific camera movements (pan, zoom, tilt, tracking shots, etc.)
- Include lighting details (golden hour, dramatic lighting, soft lighting, etc.)
- Specify visual style and mood (cinematic, documentary, artistic, etc.)
- Add environmental details (weather, time of day, atmosphere)
- Include character actions and movements if applicable
- Specify color grading and visual effects
- Add sound/music suggestions if relevant
- Keep the enhanced prompt under 500 words

Example transformation:
Input: "a cat running in fields"
Output: "A majestic orange tabby cat sprinting gracefully through a vast, sun-drenched meadow. The camera follows the cat with a smooth tracking shot at eye level, capturing every detail of its fluid movement. Golden hour lighting bathes the scene in warm, cinematic tones, with long shadows stretching across the lush green grass. Wildflowers in vibrant purples, yellows, and whites sway gently in the breeze, creating a dynamic foreground. The cat's fur glistens in the sunlight as it leaps over tufts of grass, its tail held high with excitement. In the background, rolling hills fade into a soft-focus horizon under a clear blue sky dotted with fluffy white clouds. The overall mood is joyful and free-spirited, with a color palette of warm earth tones and natural greens. Cinematic 16:9 aspect ratio, 4K resolution, smooth motion blur, shallow depth of field focusing on the cat."

Remember: Focus on creating detailed, cinematic video descriptions that AI video generation models can interpret and execute effectively.`;
    
    setSystemPrompt(fallbackPrompt);
    setSelectedSystemPromptName('Default Video Refinement');
  };

  // Note: State is not persisted to localStorage - it clears on page reload

  // Clear session function
  const clearSession = () => {
    setSelectedVideoModel('none');
    setSelectedLLMs([]);
    setSystemPrompt('');
    setSelectedSystemPromptName('Google Best Practices');
    setUserPrompt('');
    setRefinedPrompts({});
    setSelectedPromptsForGeneration(new Set());
    setReferenceImages([]);
    setSelectedReferenceImage(null);
    setHasRefinedOnce(false);
    setExcludedPrompts(new Set());
    setFailedPrompts(new Set());
    setOpenDropdowns(new Set());
    setDropdownSelections({
      0: "none",
      1: "none",
      2: "none",
      3: "none",
      4: "none",
    });
  };

  // Force reload state function - useful for fixing glitched states
  const forceReloadState = () => {
    // Clear and reset all state
    clearSession();
    
    // Force a small delay to ensure state updates are processed
    setTimeout(() => {
      // This will trigger a re-render and ensure clean state
      setSelectedVideoModel('none');
    }, 10);
  };

  const value = {
    // Video model state
    selectedVideoModel,
    setSelectedVideoModel,
    
    // LLM state
    selectedLLMs,
    setSelectedLLMs,
    
    // System prompt state
    systemPrompt,
    setSystemPrompt,
    selectedSystemPromptName,
    setSelectedSystemPromptName,
    selectedSystemPromptId,
    setSelectedSystemPromptId,
    
    // Prompt state
    userPrompt,
    setUserPrompt,
    refinedPrompts,
    setRefinedPrompts,
    selectedPromptsForGeneration,
    setSelectedPromptsForGeneration,
    
    // Reference images state
    referenceImages,
    setReferenceImages,
    selectedReferenceImage,
    setSelectedReferenceImage,
    
    // Generation state
    hasRefinedOnce,
    setHasRefinedOnce,
    excludedPrompts,
    setExcludedPrompts,
    failedPrompts,
    setFailedPrompts,
    
    // UI state
    openDropdowns,
    setOpenDropdowns,
    dropdownSelections,
    setDropdownSelections,
    
    // Actions
    clearSession,
    forceReloadState,
    assignDefaultSystemPrompt,
  };

  return (
    <VideoSessionContext.Provider value={value}>
      {children}
    </VideoSessionContext.Provider>
  );
};
