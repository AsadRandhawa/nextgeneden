import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, User, Bot, Loader2, AlertCircle, Sparkles, Lightbulb } from 'lucide-react';
import api from '../api/client';
import logger from '../utils/logger';
import { sanitizeInput } from '../utils/sanitize';
import { useChat } from '../context/ChatContext';
import { TOOLS_CONFIG } from '../config/toolsConfig';

const AgentChat = ({ agentId, userCredits, onCreditsUpdate }) => {
    const { getAgentState, sendMessage, initializeAgent } = useChat();
    const { messages, isLoading } = getAgentState(agentId);

    const [input, setInput] = useState('');
    const [agentInfo, setAgentInfo] = useState(null);
    const messagesEndRef = useRef(null);

    const agentConfig = TOOLS_CONFIG[agentId];
    const guideMessage = agentConfig?.guideMessage;

    const fetchAgentInfo = useCallback(async () => {
        try {
            const info = await api.get(`/api/agents/${agentId}`);
            setAgentInfo(info);
        } catch (error) {
            logger.error('Failed to fetch agent info:', error);
            setAgentInfo({
                name: agentId.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                description: 'AI Agent - Ready to help'
            });
        }
    }, [agentId]);

    useEffect(() => {
        fetchAgentInfo();
        initializeAgent(agentId);
    }, [agentId, initializeAgent, fetchAgentInfo]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, agentId]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage = sanitizeInput(input.trim());
        if (!userMessage) return;
        setInput('');

        const response = await sendMessage(agentId, userMessage);

        if (onCreditsUpdate && response?.remaining !== undefined) {
            onCreditsUpdate(response.remaining);
        }
    };

    const _handleSuggestionClick = (suggestion) => {
        setInput(suggestion);
    };

    // Extract suggestions from guideMessage if possible, otherwise just show the text
    // Assuming guideMessage is like "Try asking: 'A', 'B', or 'C'"
    // We can just display the guide message as a helpful tip.

    return (
        <div className="flex flex-col h-[calc(100vh-140px)] bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            {/* Header */}
            <div className="bg-slate-50 border-b border-slate-200 p-4 flex items-center gap-3">
                <div className="bg-indigo-100 p-2 rounded-lg">
                    <Bot className="w-6 h-6 text-indigo-600" />
                </div>
                <div>
                    <h2 className="font-bold text-slate-800">
                        {agentInfo?.name || 'Loading Agent...'}
                    </h2>
                    <p className="text-xs text-slate-500">
                        {agentInfo?.description || 'AI Assistant'}
                    </p>
                </div>
                {userCredits !== null && userCredits !== 'unlimited' && (
                    <div className="ml-auto text-xs text-slate-500">
                        {/* Optional credit display context if needed later */}
                    </div>
                )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-slate-50/30">
                {messages.map((msg, idx) => (
                    <div
                        key={idx}
                        className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                    >
                        <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'user' ? 'bg-indigo-600' : 'bg-emerald-600'
                                }`}
                        >
                            {msg.role === 'user' ? (
                                <User className="w-5 h-5 text-white" />
                            ) : (
                                <Bot className="w-5 h-5 text-white" />
                            )}
                        </div>

                        <div
                            className={`max-w-[80%] rounded-2xl px-5 py-3.5 shadow-sm ${msg.role === 'user'
                                ? 'bg-indigo-600 text-white rounded-tr-none'
                                : msg.isError
                                    ? 'bg-red-50 text-red-800 border border-red-100 rounded-tl-none'
                                    : 'bg-white border border-slate-100 text-slate-700 rounded-tl-none'
                                }`}
                        >
                            <div className="prose prose-sm max-w-none break-words whitespace-pre-wrap">
                                {msg.content}
                            </div>
                        </div>
                    </div>
                ))}

                {/* Guide Message / Suggestions - Show only if few messages or explicitly helpful */}
                {messages.length <= 1 && guideMessage && (
                    <div className="flex justify-center my-4">
                        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 max-w-md text-center">
                            <div className="flex items-center justify-center gap-2 text-indigo-700 font-medium mb-1">
                                <Lightbulb className="w-4 h-4" />
                                <span>Need inspiration?</span>
                            </div>
                            <p className="text-sm text-indigo-600">
                                {guideMessage}
                            </p>
                        </div>
                    </div>
                )}

                {isLoading && (
                    <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center flex-shrink-0">
                            <Loader2 className="w-5 h-5 text-white animate-spin" />
                        </div>
                        <div className="bg-white border border-slate-100 rounded-2xl rounded-tl-none px-5 py-3.5 shadow-sm text-slate-500 text-sm italic">
                            Thinking...
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleSend} className="p-4 bg-white border-t border-slate-200">
                <div className="relative flex items-center gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={isLoading}
                        placeholder="Type your message..."
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <button
                        type="submit"
                        disabled={!input.trim() || isLoading}
                        className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white p-3 rounded-xl transition-all shadow-sm flex-shrink-0"
                    >
                        {isLoading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Send className="w-5 h-5" />
                        )}
                    </button>
                </div>
                <p className="text-[10px] text-center text-slate-400 mt-2">
                    AI agents can make mistakes. Please verify important information.
                </p>
            </form>
        </div>
    );
};

export default AgentChat;
