import React, { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart, Share2, Lock, Unlock, Star, Check, X } from 'lucide-react';
import { TOOLS_CONFIG } from '../config/toolsConfig';

const ToolDetailPage = () => {
  const { toolId } = useParams();
  const navigate = useNavigate();
  const [isSaved, setIsSaved] = useState(false);

  const tool = useMemo(() => TOOLS_CONFIG[toolId] || null, [toolId]);
  const relatedTools = useMemo(() => {
    if (!tool) return [];
    return Object.values(TOOLS_CONFIG)
      .filter(t => t.id !== tool.id && t.category === tool.category)
      .slice(0, 3);
  }, [tool]);

  if (!tool) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Tool not found</h1>
          <p className="text-slate-600 mb-4">The tool you're looking for doesn't exist.</p>
          <button
            onClick={() => navigate('/marketplace/tools')}
            className="text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-2 justify-center"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tools
          </button>
        </div>
      </div>
    );
  }

  const Icon = tool.icon;
  const accessColor = {
    'Free': 'bg-blue-100 text-blue-700 border-blue-300',
    'Premium': 'bg-amber-100 text-amber-700 border-amber-300',
    'Paid': 'bg-purple-100 text-purple-700 border-purple-300',
    'Enterprise': 'bg-red-100 text-red-700 border-red-300'
  }[tool.accessLevel] || 'bg-slate-100 text-slate-700 border-slate-300';

  const getAccessMessage = () => {
    switch (tool.accessLevel) {
      case 'Free':
        return 'Free access for all users';
      case 'Premium':
        return 'Requires premium subscription (Business plan or higher)';
      case 'Paid':
        return 'Available with credit-based payment';
      case 'Enterprise':
        return 'Custom pricing for enterprise customers';
      default:
        return 'Available tool';
    }
  };

  const getFeatures = () => {
    const features = [];
    if (tool.platforms) features.push(`${tool.platforms.length} platforms`);
    if (tool.tones) features.push(`${tool.tones.length} tone options`);
    if (tool.creditCost) features.push(`${tool.creditCost} credits per use`);
    if (tool.isPremium) features.push('Premium quality output');
    if (tool.isAgent) features.push('AI Agent capabilities');
    return features;
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Header Navigation */}
      <div className="sticky top-0 bg-white border-b border-slate-200 z-40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-semibold"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSaved(!isSaved)}
              className={`p-2 rounded-lg transition-colors ${
                isSaved
                  ? 'bg-red-100 text-red-600'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
              title="Save tool"
            >
              <Heart className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
            </button>
            <button className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors">
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Left Column - Tool Info */}
          <div className="lg:col-span-2 space-y-8">
            {/* Hero */}
            <div>
              <div className="flex items-start gap-6 mb-6">
                <div className="bg-gradient-to-br from-indigo-100 to-purple-100 rounded-2xl p-6 flex-shrink-0">
                  <Icon className="w-12 h-12 text-indigo-600" />
                </div>
                <div className="flex-1">
                  <h1 className="text-4xl font-bold text-slate-900 mb-2">{tool.title}</h1>
                  <p className="text-xl text-slate-600 mb-4">{tool.description}</p>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className={`${accessColor} border rounded-lg px-3 py-1 text-sm font-semibold`}>
                      {tool.accessLevel}
                    </span>
                    <span className="bg-slate-100 text-slate-700 px-3 py-1 rounded-lg text-sm font-semibold">
                      {tool.category}
                    </span>
                    {tool.featured && (
                      <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-lg text-sm font-semibold flex items-center gap-1">
                        <Star className="w-4 h-4 fill-current" /> Featured
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Key Features */}
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-4">Key Features</h2>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {getFeatures().map((feature, idx) => (
                  <li key={idx} className="flex items-center gap-3 text-slate-700">
                    <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Tool specific details */}
            {tool.platforms && (
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-3">Supported Platforms</h3>
                <div className="flex flex-wrap gap-2">
                  {tool.platforms.map(platform => (
                    <span key={platform} className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg text-sm font-medium">
                      {platform}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {tool.tones && (
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-3">Available Tones</h3>
                <div className="flex flex-wrap gap-2">
                  {tool.tones.map(tone => (
                    <span key={tone} className="bg-purple-50 text-purple-700 px-3 py-1 rounded-lg text-sm font-medium">
                      {tone}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {tool.videoTypes && (
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-3">Video Types</h3>
                <div className="flex flex-wrap gap-2">
                  {tool.videoTypes.map(type => (
                    <span key={type} className="bg-pink-50 text-pink-700 px-3 py-1 rounded-lg text-sm font-medium">
                      {type}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Industry Tags */}
            {tool.industry && (
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-3">Best For Industries</h3>
                <div className="flex flex-wrap gap-2">
                  {tool.industry.map(ind => (
                    <span key={ind} className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-lg text-sm font-medium">
                      {ind}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Related Tools */}
            {relatedTools.length > 0 && (
              <div className="pt-8 border-t border-slate-200">
                <h2 className="text-2xl font-bold text-slate-900 mb-4">Related Tools</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {relatedTools.map(relTool => {
                    const RelIcon = relTool.icon;
                    return (
                      <button
                        key={relTool.id}
                        onClick={() => navigate(`/marketplace/tools/${relTool.id}`)}
                        className="text-left bg-white rounded-lg border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all p-4 group"
                      >
                        <div className="bg-indigo-50 rounded-lg p-2 w-fit mb-3 group-hover:bg-indigo-100 transition-colors">
                          <RelIcon className="w-5 h-5 text-indigo-600" />
                        </div>
                        <h4 className="font-semibold text-slate-900 text-sm line-clamp-2">{relTool.title}</h4>
                        <p className="text-slate-600 text-xs mt-1">{relTool.category}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - CTA & Upgrade Section */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              {/* Access Status Card */}
              <div className={`${accessColor} border rounded-xl p-6 space-y-4`}>
                <div className="flex items-center gap-2">
                  {tool.accessLevel === 'Free' ? (
                    <Unlock className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                  <span className="font-semibold">{getAccessMessage()}</span>
                </div>

                {tool.creditCost && (
                  <div className="text-sm opacity-90">
                    💳 <span className="font-semibold">{tool.creditCost} credits</span> per usage
                  </div>
                )}
              </div>

              {/* CTA Buttons */}
              {tool.accessLevel === 'Free' ? (
                <button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-lg transition-colors">
                  Launch Tool
                </button>
              ) : (
                <>
                  <button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-lg transition-colors">
                    Upgrade to Access
                  </button>
                  <button className="w-full bg-white border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 font-bold py-3 px-4 rounded-lg transition-colors">
                    View Pricing
                  </button>
                </>
              )}

              {/* Subscription Plans Info */}
              <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                <h3 className="font-bold text-slate-900 mb-4">Available Plans</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">Starter Plan</div>
                      <div className="text-slate-600 text-xs">700 credits/month - $29/month</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">Business Plan</div>
                      <div className="text-slate-600 text-xs">2000 credits/month - $99/month</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">Enterprise Plan</div>
                      <div className="text-slate-600 text-xs">Custom credits - Custom pricing</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white border border-slate-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-slate-900">4.8★</div>
                  <div className="text-xs text-slate-600">User Rating</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-slate-900">12K+</div>
                  <div className="text-xs text-slate-600">Active Users</div>
                </div>
              </div>

              {/* Save Button */}
              <button
                onClick={() => setIsSaved(!isSaved)}
                className="w-full flex items-center justify-center gap-2 bg-white border-2 border-slate-200 hover:border-red-300 text-slate-700 hover:text-red-600 font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                <Heart className={`w-5 h-5 ${isSaved ? 'fill-current text-red-600' : ''}`} />
                {isSaved ? 'Saved' : 'Save Tool'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ToolDetailPage;
