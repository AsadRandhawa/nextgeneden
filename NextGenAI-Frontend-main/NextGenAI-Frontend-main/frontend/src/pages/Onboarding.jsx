import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, TrendingUp, Clapperboard, ArrowRight, X, CheckCircle2, AlertCircle, Package, Home } from 'lucide-react';
import BusinessProfileForm from '../components/BusinessProfileForm';
import MarketResearchBusinessForm from '../components/MarketResearchBusinessForm';
import VideoScriptProfileForm from '../components/VideoScriptProfileForm';
import ProductDescriptionForm from '../components/ProductDescriptionForm';
import RealEstateListingForm from '../components/RealEstateListingForm';
import { createSocialCalendarBusiness, createMarketResearchBusiness, createVideoScriptProfile, createProductDescriptionBusiness, createRealEstateListingProfile } from '../api/tools';
import { safeStringify } from '../utils/safeJSON';
import logger from '../utils/logger';

export default function Onboarding() {
  const navigate = useNavigate();
  const [selectedTool, setSelectedTool] = useState(null);
  const [completedTools, setCompletedTools] = useState([]);

  // Check if user has already completed onboarding
  useEffect(() => {
    const onboardingCompleted = localStorage.getItem('onboardingCompleted');
    if (onboardingCompleted === 'true') {
      navigate('/dashboard', { replace: true });
    }
  }, [navigate]);

  // Form states for premium tools only
  const [contentCalendarForm, setContentCalendarForm] = useState({
    businessName: '',
    businessNiche: '',
    goal: '',
    tone: 'Professional',
    platforms: ['Instagram'],
    targetAudience: '',
    month: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
    businessWebsite: '',
    linkedinUrl: '',
    instagramUrl: '',
  });

  const [marketResearchForm, setMarketResearchForm] = useState({
    business_name: '',
    industry: '',
    research_type: 'Competitor Analysis',
    target_market: '',
    business_description: '',
    key_competitors: '',
    specific_questions: '',
    time_frame: '',
    geographic_focus: '',
    budget_range: ''
  });

  const [videoScriptForm, setVideoScriptForm] = useState({
    profile_name: '',
    video_type: 'Short-Form (TikTok, YouTube Shorts, Instagram Reels)',
    topic: '',
    video_style: 'Educational',
    target_audience: '',
    video_length: '60 seconds',
    key_points: '',
    tone: '',
    call_to_action: '',
    brand_name: '',
    additional_notes: ''
  });

  const [productDescriptionForm, setProductDescriptionForm] = useState({
    business_name: '',
    product_category: '',
    target_audience: '',
    tone: 'Professional and persuasive',
    brand_name: '',
    price_range: '',
    seo_keywords: ''
  });

  const [realEstateForm, setRealEstateForm] = useState({
    profile_name: '',
    property_type: 'Single Family Home',
    address: '',
    bedrooms: 3,
    bathrooms: 2,
    square_feet: 2000,
    price: '',
    key_features: '',
    tone: 'Luxury',
    lot_size: '',
    year_built: '',
    parking: '',
    neighborhood_highlights: '',
    special_features: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Only show premium/paid tools in onboarding
  const tools = [
    {
      id: 'content-calendar',
      name: '30-Day Content Calendar',
      description: 'Generate a complete social media calendar',
      icon: CalendarDays,
      color: 'from-purple-500 to-indigo-600',
      isPremium: true,
    },
    {
      id: 'market-research',
      name: 'Market Research',
      description: 'Analyze your market and competitors',
      icon: TrendingUp,
      color: 'from-emerald-500 to-teal-600',
      isPremium: true,
    },
    {
      id: 'video-script',
      name: 'Video Script Generator',
      description: 'Create engaging video scripts',
      icon: Clapperboard,
      color: 'from-rose-500 to-pink-600',
      isPremium: true,
    },
    {
      id: 'product-description',
      name: 'Product Description Generator',
      description: 'Create SEO-optimized product descriptions',
      icon: Package,
      color: 'from-blue-500 to-cyan-600',
      isPremium: true,
    },
    {
      id: 'real-estate',
      name: 'Real Estate Listing',
      description: 'Generate compelling property listings',
      icon: Home,
      color: 'from-amber-500 to-orange-600',
      isPremium: true,
    },
  ];

  const handleSkip = () => {
    localStorage.setItem('onboardingCompleted', 'true');
    navigate('/dashboard');
  };

  const handleToolSelect = (toolId) => {
    setSelectedTool(toolId);
  };

  const handleFormSave = async (toolId) => {
    setLoading(true);
    setError('');
    
    try {
      // Save based on tool type
      switch (toolId) {
        case 'content-calendar':
          // Validate required fields
          if (!contentCalendarForm.businessName.trim()) {
            setError('Please enter your business name');
            return;
          }
          if (!contentCalendarForm.businessNiche.trim()) {
            setError('Please enter your business niche');
            return;
          }
          if (!contentCalendarForm.goal.trim()) {
            setError('Please enter your content goal');
            return;
          }
          
          await createSocialCalendarBusiness({
            business_name: contentCalendarForm.businessName.trim(),
            business_niche: contentCalendarForm.businessNiche.trim(),
            goal: contentCalendarForm.goal.trim(),
            tone: contentCalendarForm.tone,
            platforms: contentCalendarForm.platforms,
            target_audience: contentCalendarForm.targetAudience.trim() || undefined,
            month: contentCalendarForm.month || undefined,
            business_website: contentCalendarForm.businessWebsite.trim() || undefined,
            linkedin_url: contentCalendarForm.linkedinUrl.trim() || undefined,
            instagram_url: contentCalendarForm.instagramUrl.trim() || undefined,
          });
          break;

        case 'market-research':
          // Validate required fields
          if (!marketResearchForm.business_name.trim()) {
            setError('Please enter your business name');
            return;
          }
          if (!marketResearchForm.industry.trim()) {
            setError('Please enter your industry');
            return;
          }
          if (!marketResearchForm.target_market.trim()) {
            setError('Please enter your target market');
            return;
          }

          const competitorsArray = marketResearchForm.key_competitors
            ? marketResearchForm.key_competitors
                .split(/\n|,/)
                .map((c) => c.trim())
                .filter(Boolean)
            : [];

          await createMarketResearchBusiness({
            business_name: marketResearchForm.business_name.trim(),
            industry: marketResearchForm.industry.trim(),
            research_type: marketResearchForm.research_type,
            target_market: marketResearchForm.target_market.trim(),
            business_description: marketResearchForm.business_description?.trim() || undefined,
            key_competitors: competitorsArray.length > 0 ? competitorsArray : undefined,
            specific_questions: marketResearchForm.specific_questions?.trim() || undefined,
            time_frame: marketResearchForm.time_frame?.trim() || undefined,
            geographic_focus: marketResearchForm.geographic_focus?.trim() || undefined,
            budget_range: marketResearchForm.budget_range?.trim() || undefined,
          });
          break;

        case 'video-script':
          // Validate required fields
          if (!videoScriptForm.profile_name.trim()) {
            setError('Please enter a profile name');
            return;
          }
          if (!videoScriptForm.topic.trim()) {
            setError('Please enter a topic');
            return;
          }
          if (!videoScriptForm.target_audience.trim()) {
            setError('Please describe your target audience');
            return;
          }

          const keyPointsArray = videoScriptForm.key_points
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 10);

          await createVideoScriptProfile({
            profile_name: videoScriptForm.profile_name.trim(),
            video_type: videoScriptForm.video_type,
            topic: videoScriptForm.topic.trim(),
            video_style: videoScriptForm.video_style,
            target_audience: videoScriptForm.target_audience.trim(),
            video_length: videoScriptForm.video_length?.trim() || undefined,
            key_points: keyPointsArray.length > 0 ? keyPointsArray : undefined,
            tone: videoScriptForm.tone?.trim() || undefined,
            call_to_action: videoScriptForm.call_to_action?.trim() || undefined,
            brand_name: videoScriptForm.brand_name?.trim() || undefined,
            additional_notes: videoScriptForm.additional_notes?.trim() || undefined,
          });
          break;

        case 'product-description':
          // Validate required fields
          if (!productDescriptionForm.business_name.trim()) {
            setError('Please enter your business name');
            return;
          }
          if (!productDescriptionForm.product_category.trim()) {
            setError('Please enter your product category');
            return;
          }
          if (!productDescriptionForm.target_audience.trim()) {
            setError('Please enter your target audience');
            return;
          }

          const seoKeywordsArray = productDescriptionForm.seo_keywords
            ? productDescriptionForm.seo_keywords
                .split(',')
                .map((k) => k.trim())
                .filter(Boolean)
            : [];

          if (seoKeywordsArray.length > 10) {
            setError('Maximum 10 SEO keywords allowed');
            return;
          }

          await createProductDescriptionBusiness({
            business_name: productDescriptionForm.business_name.trim(),
            product_category: productDescriptionForm.product_category.trim(),
            target_audience: productDescriptionForm.target_audience.trim(),
            tone: productDescriptionForm.tone,
            brand_name: productDescriptionForm.brand_name?.trim() || undefined,
            price_range: productDescriptionForm.price_range?.trim() || undefined,
            seo_keywords: seoKeywordsArray.length > 0 ? seoKeywordsArray : undefined
          });
          break;

        case 'real-estate':
          // Validate required fields
          if (!realEstateForm.profile_name.trim()) {
            setError('Please enter a profile name');
            return;
          }
          if (!realEstateForm.address.trim()) {
            setError('Please enter a property address');
            return;
          }
          if (!realEstateForm.price.trim()) {
            setError('Please enter the listing price');
            return;
          }

          const keyFeatures = realEstateForm.key_features
            .split('\n')
            .map((f) => f.trim())
            .filter((f) => f.length > 0);

          if (keyFeatures.length === 0 || keyFeatures.length > 15) {
            setError('Please enter 1-15 key features');
            return;
          }

          await createRealEstateListingProfile({
            profile_name: realEstateForm.profile_name.trim(),
            property_type: realEstateForm.property_type,
            address: realEstateForm.address.trim(),
            bedrooms: Number(realEstateForm.bedrooms),
            bathrooms: Number(realEstateForm.bathrooms),
            square_feet: Number(realEstateForm.square_feet),
            price: realEstateForm.price.trim(),
            key_features: keyFeatures,
            tone: realEstateForm.tone,
            lot_size: realEstateForm.lot_size?.trim() || undefined,
            year_built: realEstateForm.year_built ? Number(realEstateForm.year_built) : undefined,
            parking: realEstateForm.parking?.trim() || undefined,
            neighborhood_highlights: realEstateForm.neighborhood_highlights?.trim() || undefined,
            special_features: realEstateForm.special_features?.trim() || undefined,
          });
          break;

        default:
          break;
      }

      // Mark as completed
      if (!completedTools.includes(toolId)) {
        setCompletedTools([...completedTools, toolId]);
      }
      setSelectedTool(null);
      setError('');
    } catch (error) {
      logger.error('Error saving form:', error);
      
      // Handle different error formats
      let errorMessage = 'Failed to save. Please try again.';
      
      // Handle FastAPI validation errors (from client.js error structure)
      if (error.data?.detail) {
        if (Array.isArray(error.data.detail)) {
          // Validation errors array
          errorMessage = error.data.detail
            .map((err) => err.msg || safeStringify(err, 'Validation error'))
            .join(', ');
        } else if (typeof error.data.detail === 'string') {
          // String error message
          errorMessage = error.data.detail;
        } else if (typeof error.data.detail === 'object') {
          // Object error - safely stringify it
          errorMessage = safeStringify(error.data.detail, 'An error occurred');
        }
      } else if (error.message && typeof error.message === 'string') {
        errorMessage = error.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleFormCancel = () => {
    setSelectedTool(null);
  };

  const renderForm = () => {
    switch (selectedTool) {
      case 'content-calendar':
        return (
          <BusinessProfileForm
            businessName={contentCalendarForm.businessName}
            setBusinessName={(val) => setContentCalendarForm({ ...contentCalendarForm, businessName: val })}
            businessNiche={contentCalendarForm.businessNiche}
            setBusinessNiche={(val) => setContentCalendarForm({ ...contentCalendarForm, businessNiche: val })}
            goal={contentCalendarForm.goal}
            setGoal={(val) => setContentCalendarForm({ ...contentCalendarForm, goal: val })}
            tone={contentCalendarForm.tone}
            setTone={(val) => setContentCalendarForm({ ...contentCalendarForm, tone: val })}
            platforms={contentCalendarForm.platforms}
            setPlatforms={(val) => {
              if (typeof val === 'function') {
                setContentCalendarForm({ ...contentCalendarForm, platforms: val(contentCalendarForm.platforms) });
              } else {
                setContentCalendarForm({ ...contentCalendarForm, platforms: val });
              }
            }}
            targetAudience={contentCalendarForm.targetAudience}
            setTargetAudience={(val) => setContentCalendarForm({ ...contentCalendarForm, targetAudience: val })}
            month={contentCalendarForm.month}
            setMonth={(val) => setContentCalendarForm({ ...contentCalendarForm, month: val })}
            businessWebsite={contentCalendarForm.businessWebsite}
            setBusinessWebsite={(val) => setContentCalendarForm({ ...contentCalendarForm, businessWebsite: val })}
            linkedinUrl={contentCalendarForm.linkedinUrl}
            setLinkedinUrl={(val) => setContentCalendarForm({ ...contentCalendarForm, linkedinUrl: val })}
            instagramUrl={contentCalendarForm.instagramUrl}
            setInstagramUrl={(val) => setContentCalendarForm({ ...contentCalendarForm, instagramUrl: val })}
            loading={loading}
            editingBusinessId={null}
            onSave={() => handleFormSave('content-calendar')}
            onCancel={handleFormCancel}
          />
        );

      case 'market-research':
        return (
          <MarketResearchBusinessForm
            form={marketResearchForm}
            setForm={setMarketResearchForm}
            loading={loading}
            editingBusinessId={null}
            onSave={() => handleFormSave('market-research')}
            onCancel={handleFormCancel}
          />
        );

      case 'video-script':
        return (
          <VideoScriptProfileForm
            form={videoScriptForm}
            setForm={setVideoScriptForm}
            loading={loading}
            editingProfileId={null}
            onSave={() => handleFormSave('video-script')}
            onCancel={handleFormCancel}
          />
        );

      case 'product-description':
        return (
          <ProductDescriptionForm
            formData={productDescriptionForm}
            setFormData={setProductDescriptionForm}
            loading={loading}
            onSave={() => handleFormSave('product-description')}
          />
        );

      case 'real-estate':
        return (
          <RealEstateListingForm
            formData={realEstateForm}
            setFormData={setRealEstateForm}
            loading={loading}
            onSave={() => handleFormSave('real-estate')}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl text-white shadow-lg mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-3">
            Welcome to NxtGen AI Tools!
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">
            Let's set up your premium tools to get started. You can skip this and explore later.
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-rose-50 rounded-xl border border-rose-200 shadow-sm">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-rose-900">Error</p>
                <p className="text-sm text-rose-700">{error}</p>
              </div>
              <button
                onClick={() => setError('')}
                className="text-rose-400 hover:text-rose-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Progress */}
        {completedTools.length > 0 && (
          <div className="mb-6 p-4 bg-white rounded-xl border border-emerald-200 shadow-sm">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <p className="text-sm font-medium text-slate-700">
                {completedTools.length} tool{completedTools.length > 1 ? 's' : ''} configured! 
                {completedTools.length < 5 && " Keep going or skip to dashboard."}
              </p>
            </div>
          </div>
        )}

        {/* Form View */}
        {selectedTool ? (
          <div className="max-w-3xl mx-auto">
            {renderForm()}
          </div>
        ) : (
          <>
            {/* Tools Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
              {tools.map((tool) => {
                const Icon = tool.icon;
                const isCompleted = completedTools.includes(tool.id);
                
                return (
                  <button
                    key={tool.id}
                    onClick={() => handleToolSelect(tool.id)}
                    className="relative group bg-white rounded-xl border border-slate-200 p-6 hover:border-indigo-300 hover:shadow-lg transition-all text-left"
                  >
                    {isCompleted && (
                      <div className="absolute top-3 right-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      </div>
                    )}
                    
                    <div className={`inline-flex items-center justify-center w-12 h-12 bg-gradient-to-br ${tool.color} rounded-xl text-white mb-4 group-hover:scale-110 transition-transform`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    
                    <h3 className="text-base font-semibold text-slate-900 mb-2">
                      {tool.name}
                    </h3>
                    
                    <p className="text-sm text-slate-600 mb-4">
                      {tool.description}
                    </p>
                    
                    <div className="flex items-center gap-2 text-sm font-medium text-indigo-600 group-hover:text-indigo-700">
                      {isCompleted ? 'Reconfigure' : 'Set up now'}
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <button
                onClick={handleSkip}
                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl border-2 border-slate-300 bg-white text-slate-700 text-base font-semibold hover:bg-slate-50 transition-all"
              >
                Skip for now
                <X className="w-5 h-5" />
              </button>
              
              {completedTools.length > 0 && (
                <button
                  onClick={handleSkip}
                  className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-base font-semibold hover:from-indigo-700 hover:to-purple-700 shadow-lg hover:shadow-xl transition-all"
                >
                  Go to Dashboard
                  <ArrowRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
