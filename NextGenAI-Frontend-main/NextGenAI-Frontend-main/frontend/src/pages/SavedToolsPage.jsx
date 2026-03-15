import React, { useState, useMemo } from 'react';
import { Heart, Trash2, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { TOOLS_CONFIG } from '../config/toolsConfig';

const SavedToolsPage = () => {
  const navigate = useNavigate();
  const [savedTools, setSavedTools] = useState([
    'caption',
    'ideas',
    'seo_specialist',
    'realEstate'
  ]);

  const tools = useMemo(() => {
    return savedTools
      .map(id => TOOLS_CONFIG[id])
      .filter(tool => tool);
  }, [savedTools]);

  const handleRemove = (toolId) => {
    setSavedTools(saved => saved.filter(id => id !== toolId));
  };

  const ToolCard = ({ tool }) => {
    const Icon = tool.icon;
    const accessColor = {
      'Free': 'bg-blue-100 text-blue-700',
      'Premium': 'bg-amber-100 text-amber-700',
      'Paid': 'bg-purple-100 text-purple-700',
      'Enterprise': 'bg-red-100 text-red-700'
    }[tool.accessLevel] || 'bg-slate-100 text-slate-700';

    return (
      <div className="bg-white rounded-lg border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="bg-gradient-to-br from-indigo-100 to-purple-100 rounded-lg p-3">
            <Icon className="w-6 h-6 text-indigo-600" />
          </div>
          <button
            onClick={() => handleRemove(tool.id)}
            className="p-2 hover:bg-red-50 text-red-600 rounded-lg transition-colors"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>

        <h3 className="font-bold text-slate-900 mb-1">{tool.title}</h3>
        <p className="text-sm text-slate-600 mb-4 line-clamp-2">{tool.description}</p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded">
              {tool.category}
            </span>
            <span className={`text-xs ${accessColor} px-2 py-1 rounded font-semibold`}>
              {tool.accessLevel}
            </span>
          </div>
          <button
            onClick={() => navigate(`/marketplace/tools/${tool.id}`)}
            className="text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-red-100 rounded-lg p-3">
              <Heart className="w-6 h-6 text-red-600 fill-red-600" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-900">Saved Tools</h1>
              <p className="text-slate-600 mt-1">Your collection of favorite tools</p>
            </div>
          </div>
        </div>

        {/* Saved Tools Grid */}
        {tools.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tools.map(tool => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 bg-white rounded-lg border border-slate-200">
            <Heart className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No Saved Tools Yet</h3>
            <p className="text-slate-600 mb-6">Start saving your favorite tools for quick access</p>
            <button
              onClick={() => navigate('/marketplace/tools')}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors"
            >
              Browse Tools <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SavedToolsPage;
