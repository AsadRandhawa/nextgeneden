import { createContext, useContext, useState, useCallback } from 'react';
import api from '../api/client';
import { TOOLS_CONFIG } from '../config/toolsConfig';
import logger from '../utils/logger';

const ChatContext = createContext();

export const useChat = () => useContext(ChatContext);

export const ChatProvider = ({ children }) => {
    const [agentsState, setAgentsState] = useState({});

    const getAgentState = useCallback((agentId) => {
        return agentsState[agentId] || { messages: [], isLoading: false };
    }, [agentsState]);

    const initializeAgent = useCallback((agentId) => {
        setAgentsState(prev => {
            if (prev[agentId]) return prev; // Already initialized

            const agentConfig = TOOLS_CONFIG[agentId];
            const introMessage = agentConfig?.introMessage || 'Hello! How can I help you today?';

            return {
                ...prev,
                [agentId]: {
                    messages: [{ role: 'assistant', content: introMessage, isWelcome: true }],
                    isLoading: false
                }
            };
        });
    }, []);

    const sendMessage = useCallback(async (agentId, message) => {
        // Optimistic update: Add user message and set loading
        setAgentsState(prev => {
            const currentState = prev[agentId] || { messages: [] };
            return {
                ...prev,
                [agentId]: {
                    ...currentState,
                    messages: [...currentState.messages, { role: 'user', content: message }],
                    isLoading: true
                }
            };
        });

        try {
            // Set a timeout for the client-side request to handle long hangs gracefully
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout

            const response = await api.post('/api/chat', {
                message,
                agent_id: agentId
            }, { signal: controller.signal });

            clearTimeout(timeoutId);

            let content = '';
            let isError = false;

            if (response.status === 'completed' || response.status === 'clarifying') {
                content = response.content || response.clarification_message || "No response content.";
            } else if (response.status === 'timeout') {
                // Use the fallback message from backend if available, otherwise use a friendly default
                content = response.content || "The agent is taking longer than expected to respond. This can happen with complex requests or slow connections. Please try a shorter message.";
                isError = true;
            } else {
                content = response.error_message || "I encountered an unexpected issue while processing your request. Please try again in a moment.";
                isError = true;
            }

            setAgentsState(prev => {
                const currentState = prev[agentId];
                return {
                    ...prev,
                    [agentId]: {
                        ...currentState,
                        messages: [...currentState.messages, { role: 'assistant', content, isError }],
                        isLoading: false
                    }
                };
            });

            return response;

        } catch (error) {
            logger.error('Chat error:', error);
            let errorMsg = "I'm having trouble connecting to the AI agent. Please check your internet connection and try again.";

            // User friendly error handling
            if (error.name === 'AbortError') {
                errorMsg = "The request timed out because the agent took too long to respond. This might be due to a complex task or a slow internet connection. Please try a simpler request.";
            } else if (error.status === 401) {
                errorMsg = "Your session has expired. Please log in again to continue.";
            } else if (error.status === 403) {
                errorMsg = "Not enough credits for this agent. Please upgrade your plan or add credits to continue.";
            } else if (error.status === 429) {
                errorMsg = "Too many requests! Please wait a few seconds before sending another message.";
            } else if (error.status >= 500) {
                errorMsg = "Our AI servers are currently experiencing high load or a temporary issue. Please try again in a minute.";
            } else if (error.status === 0 || error.message?.includes('fetch') || error.message?.includes('Network')) {
                errorMsg = "Unable to reach the server. Please verify that you are connected to the internet.";
            } else if (error.message) {
                errorMsg = error.message;
            }

            setAgentsState(prev => {
                const currentState = prev[agentId];
                return {
                    ...prev,
                    [agentId]: {
                        ...currentState,
                        messages: [...currentState.messages, { role: 'assistant', content: errorMsg, isError: true }],
                        isLoading: false
                    }
                };
            });

            return null;
        }
    }, []);

    const clearHistory = useCallback((agentId) => {
        setAgentsState(prev => {
            const newState = { ...prev };
            delete newState[agentId];
            return newState;
        });
        // Re-initialization will happen in the component useEffect if it's mounted
    }, []);

    return (
        <ChatContext.Provider value={{ getAgentState, sendMessage, initializeAgent, clearHistory }}>
            {children}
        </ChatContext.Provider>
    );
};
