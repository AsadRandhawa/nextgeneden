import { useState, useEffect } from 'react';
import { Loader2, CalendarDays, Crown, Download, FileText, FileSpreadsheet, Plus, Edit2, Trash2 } from 'lucide-react';
import { createSocialCalendarBusiness, listSocialCalendarBusinesses, updateSocialCalendarBusiness, deleteSocialCalendarBusiness, generate30DayCalendar } from '../api/tools';
import useToolGenerator from '../hooks/useToolGenerator';
import useAutoResize from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import GenerateButton from '../components/GenerateButton';

export default function ContentCalendar30Day({ onCreditsUpdate, userPlan }) {
  // Business Profiles State
  const [businesses, setBusinesses] = useState([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState(null);
  const [showNewBusinessForm, setShowNewBusinessForm] = useState(false);
  const [editingBusinessId, setEditingBusinessId] = useState(null);

  // Form State
  const [businessName, setBusinessName] = useState('');
  const [businessNiche, setBusinessNiche] = useState('');
  const [goal, setGoal] = useState('');
  const [tone, setTone] = useState('Professional');
  const [platforms, setPlatforms] = useState(['Instagram']);
  const [targetAudience, setTargetAudience] = useState('');
  const [month, setMonth] = useState(new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }));
  const [businessWebsite, setBusinessWebsite] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');

  const [saving, setSaving] = useState(false);
  const [loadingBusinesses, setLoadingBusinesses] = useState(false);
  const [downloadedFiles, setDownloadedFiles] = useState(null);

  const autoResize = useAutoResize();

  const { loading, error, setError, generate } = useToolGenerator({
    apiCall: (payload) => generate30DayCalendar(payload.business_id),
    toolName: 'Content Calendar',
    responseKey: 'calendar',
    onCreditsUpdate,
  });

  const platformOptions = ['Instagram', 'Facebook', 'LinkedIn', 'X (Twitter)', 'TikTok', 'YouTube'];
  const toneOptions = ['Professional', 'Casual', 'Inspirational', 'Educational', 'Entertaining', 'Professional but friendly'];

  // Load businesses on component mount
  useEffect(() => {
    loadBusinesses();
  }, []);

  const loadBusinesses = async () => {
    setLoadingBusinesses(true);
    try {
      const response = await listSocialCalendarBusinesses();

      // Handle different response formats
      let businessList = [];
      if (Array.isArray(response)) {
        businessList = response;
      } else if (response && response.data && Array.isArray(response.data)) {
        businessList = response.data;
      } else if (response && typeof response === 'object') {
        businessList = [response];
      }

      setBusinesses(businessList);

      // Auto-select first business if available
      if (businessList.length > 0) {
        setSelectedBusinessId(businessList[0].id);
      } else {
        setSelectedBusinessId(null);
      }
    } catch (err) {
      const errorMessage = err.message || 'Unable to load your business profiles';
      setError(`Could not load business profiles. ${errorMessage}. Please refresh the page.`);
      setBusinesses([]);
      setSelectedBusinessId(null);
    } finally {
      setLoadingBusinesses(false);
    }
  };

  const resetForm = () => {
    setBusinessName('');
    setBusinessNiche('');
    setGoal('');
    setTone('Professional');
    setPlatforms(['Instagram']);
    setTargetAudience('');
    setMonth(new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }));
    setBusinessWebsite('');
    setLinkedinUrl('');
    setInstagramUrl('');
    setEditingBusinessId(null);
    setShowNewBusinessForm(false);
  };

  const populateFormFromBusiness = (business) => {
    setBusinessName(business.business_name);
    setBusinessNiche(business.business_niche);
    setGoal(business.goal);
    setTone(business.tone);
    setPlatforms(business.platforms);
    setTargetAudience(business.target_audience || '');
    setMonth(business.month || new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }));
    setBusinessWebsite(business.business_website || '');
    setLinkedinUrl(business.linkedin_url || '');
    setInstagramUrl(business.instagram_url || '');
  };

  const startEditBusiness = (business) => {
    setEditingBusinessId(business.id);
    populateFormFromBusiness(business);
    setShowNewBusinessForm(true);
  };

  const saveBusiness = async () => {
    // Validation
    if (!businessName.trim()) {
      setError('⚠️ Business name is required. Please enter your business name.');
      return;
    }
    if (!businessNiche.trim()) {
      setError('⚠️ Business niche is required. Please describe what your business does.');
      return;
    }
    if (!goal.trim()) {
      setError('⚠️ Content goal is required. Please specify what you want to achieve.');
      return;
    }
    if (!tone) {
      setError('⚠️ Content tone is required. Please select a tone for your content.');
      return;
    }
    if (platforms.length === 0) {
      setError('⚠️ At least one platform is required. Please select at least one social media platform.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      const payload = {
        business_name: businessName.trim(),
        business_niche: businessNiche.trim(),
        goal: goal.trim(),
        tone: tone,
        platforms: platforms,
        target_audience: targetAudience.trim() || undefined,
        month: month || undefined,
        business_website: businessWebsite.trim() || undefined,
        linkedin_url: linkedinUrl.trim() || undefined,
        instagram_url: instagramUrl.trim() || undefined,
      };

      if (editingBusinessId) {
        // Update existing business
        await updateSocialCalendarBusiness(editingBusinessId, payload);
      } else {
        // Create new business
        await createSocialCalendarBusiness(payload);
      }

      // Reload businesses
      await loadBusinesses();
      resetForm();
      setError('');
    } catch (err) {
      let errorMessage = 'Unable to save your business profile. Please try again.';
      if (err.message) {
        if (err.message.includes('duplicate') || err.message.includes('already exists')) {
          errorMessage = '⚠️ A business profile with this name already exists. Please use a different name.';
        } else if (err.statusText === 'Serialization Error') {
          errorMessage = '⚠️ Invalid characters in your input. Please check your text and remove any special symbols.';
        } else {
          errorMessage = `Unable to save business profile: ${err.message}`;
        }
      }
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const deleteBusiness = async (businessId) => {
    if (!window.confirm('Are you sure you want to delete this business profile?')) return;

    setSaving(true);
    try {
      await deleteSocialCalendarBusiness(businessId);
      await loadBusinesses();
      setError('');
    } catch (err) {
      const errorMessage = err.message || 'Unable to delete this business profile';
      setError(`Could not delete business profile. ${errorMessage}. Please try again.`);
    } finally {
      setSaving(false);
    }
  };

  const togglePlatform = (platform) => {
    setPlatforms(prev =>
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };

  // Convert Base64 to downloadable file
  const downloadBase64File = (base64String, filename, mimeType) => {
    try {
      const byteCharacters = atob(base64String);
      const byteNumbers = new Array(byteCharacters.length);

      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }

      const blob = new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    } catch {
      setError('⚠️ Unable to download the file. Please try again or contact support if the problem persists.');
    }
  };

  const generateCalendar = async () => {
    if (!selectedBusinessId) {
      setError('⚠️ No business profile selected. Please select an existing profile or create a new one first.');
      return;
    }

    setDownloadedFiles(null);
    const response = await generate({ business_id: selectedBusinessId });
    if (response) {
      setDownloadedFiles(response);
    }
  };

  return (
    <div className="space-y-6">
      {/* Premium Badge */}
      <div className="relative bg-gradient-to-br from-purple-600 via-purple-500 to-indigo-600 rounded-2xl p-6 shadow-lg overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2"></div>
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2"></div>
        <div className="relative flex items-start gap-4">
          <div className="inline-flex items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm p-3 ring-2 ring-white/30">
            <Crown className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-white mb-1">Premium Content Calendar</h3>
            <p className="text-sm text-purple-100 leading-relaxed">
              Generate a complete 30-day social media strategy with AI-powered insights. Costs 3 credits per generation.
            </p>
          </div>
        </div>
      </div>

      {/* Error Message */}
      <FormAlert message={error} />

      {/* Profile Selection & Management */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Select Business Profile</h3>
          <button
            onClick={() => {
              resetForm();
              setShowNewBusinessForm(true);
            }}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-purple-100 text-purple-700 text-xs font-medium rounded-lg hover:bg-purple-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Profile
          </button>
        </div>

        {loadingBusinesses ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 text-purple-600 animate-spin" />
          </div>
        ) : businesses.length > 0 ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Choose a business profile</label>
              <select
                value={selectedBusinessId || ''}
                onChange={(e) => {
                  setSelectedBusinessId(e.target.value);
                  setDownloadedFiles(null);
                  setShowNewBusinessForm(false);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                <option value="">-- Select a Profile --</option>
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.business_name} - {business.business_niche}
                  </option>
                ))}
              </select>
            </div>

            {selectedBusinessId && businesses.find((b) => b.id === selectedBusinessId) && (
              <div className="p-4 rounded-lg bg-purple-50 border border-purple-200">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-purple-900">
                      {businesses.find((b) => b.id === selectedBusinessId).business_name}
                    </p>
                    <p className="text-xs text-purple-700 mt-1">
                      {businesses.find((b) => b.id === selectedBusinessId).business_niche}
                    </p>
                    <p className="text-xs text-purple-600 mt-1">
                      Tone: {businesses.find((b) => b.id === selectedBusinessId).tone}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                    <button
                      onClick={() => startEditBusiness(businesses.find((b) => b.id === selectedBusinessId))}
                      className="p-1.5 hover:bg-purple-200 rounded-lg transition-colors"
                      title="Edit profile"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-purple-700" />
                    </button>
                    <button
                      onClick={() => deleteBusiness(selectedBusinessId)}
                      className="p-1.5 hover:bg-rose-100 rounded-lg transition-colors"
                      title="Delete profile"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-600 text-center py-8">No profiles yet. Create one to get started!</p>
        )}
      </div>

      {/* Business Form - New or Edit */}
      {showNewBusinessForm && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">{editingBusinessId ? 'Edit Business Profile' : 'Create Business Profile'}</h3>
            <button onClick={resetForm} className="text-slate-500 hover:text-slate-700">✕</button>
          </div>

          <div className="space-y-4">
            {/* Business Name */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Business Name<span className="text-rose-500">*</span></label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. FitFlow Yoga Studio"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            {/* Business Niche */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Business Niche<span className="text-rose-500">*</span></label>
              <textarea
                value={businessNiche}
                onChange={(e) => {
                  setBusinessNiche(e.target.value);
                  autoResize(e);
                }}
                onInput={autoResize}
                placeholder="e.g. fitness coaching, digital marketing, SaaS, e-commerce"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={1}
              />
            </div>

            {/* Goal */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Goal<span className="text-rose-500">*</span></label>
              <textarea
                value={goal}
                onChange={(e) => {
                  setGoal(e.target.value);
                  autoResize(e);
                }}
                onInput={autoResize}
                placeholder="e.g. increase engagement by 50%, generate leads, build authority"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={1}
              />
            </div>

            {/* Tone */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Content Tone<span className="text-rose-500">*</span></label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {toneOptions.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${tone === t
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Platforms */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Platforms <span className="text-rose-500">*</span></label>
              <p className="text-xs text-slate-500">Select at least one platform</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {platformOptions.map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => togglePlatform(plat)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${platforms.includes(plat)
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                  >
                    {plat}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Audience */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Target Audience</label>
              <textarea
                value={targetAudience}
                onChange={(e) => {
                  setTargetAudience(e.target.value);
                  autoResize(e);
                }}
                onInput={autoResize}
                placeholder="e.g. busy professionals aged 25-45, small business owners"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={1}
              />
            </div>

            {/* Month */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Month</label>
              <input
                type="text"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                placeholder="e.g. January 2026"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            {/* Business Social Links */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Social Links</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="url"
                  value={businessWebsite}
                  onChange={(e) => setBusinessWebsite(e.target.value)}
                  placeholder="Website URL"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
                <input
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="LinkedIn URL"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
                <input
                  type="url"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="Instagram URL"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={saveBusiness}
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-medium shadow-sm hover:from-purple-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
              >
                {saving ? <Loader2 className="animate-spin w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {editingBusinessId ? 'Update Profile' : 'Create Profile'}
              </button>
              <button
                onClick={resetForm}
                disabled={saving}
                className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Generate Calendar Button */}
      {!showNewBusinessForm && businesses.length > 0 && (
        <div className="bg-white rounded-xl shadow-md border border-slate-200 p-6">
          <GenerateButton
            onClick={generateCalendar}
            loading={loading}
            disabled={!selectedBusinessId}
            icon={CalendarDays}
            label="Generate 30-Day Content Calendar"
            loadingLabel="Generating Your Calendar..."
          />
          <p className="text-xs text-center text-slate-600 mt-3">
            ⚡ This will use <strong>3 credits</strong> from your account
          </p>
        </div>
      )}

      {/* Download Section */}
      {downloadedFiles && (
        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl shadow-lg border-2 border-emerald-200 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 backdrop-blur-sm rounded-full p-2">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Calendar Generated Successfully!</h3>
                <p className="text-sm text-emerald-100 mt-0.5">Your 30-day content calendar is ready to download</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* PDF Download */}
              <button
                onClick={() =>
                  downloadBase64File(
                    downloadedFiles.pdf_downloadable,
                    'social-calendar.pdf',
                    'application/pdf'
                  )
                }
                className="flex items-center justify-center gap-3 px-6 py-4 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white text-sm font-bold hover:from-red-700 hover:to-rose-700 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all shadow-md hover:shadow-lg transform hover:scale-[1.02]"
              >
                <FileText className="w-5 h-5" />
                Download PDF Calendar
              </button>

              {/* Excel Download */}
              <button
                onClick={() =>
                  downloadBase64File(
                    downloadedFiles.excel_downloadable,
                    'social-calendar.xlsx',
                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                  )
                }
                className="flex items-center justify-center gap-3 px-6 py-4 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 text-white text-sm font-bold hover:from-green-700 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-all shadow-md hover:shadow-lg transform hover:scale-[1.02]"
              >
                <FileSpreadsheet className="w-5 h-5" />
                Download Excel Spreadsheet
              </button>
            </div>

            {/* Credits Info */}
            {downloadedFiles.remaining !== null && (
              <div className="bg-white rounded-xl p-4 border border-emerald-200 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-700">💳 Credits Remaining:</span>
                  <span className="text-lg font-bold text-purple-600">{downloadedFiles.remaining}</span>
                </div>
              </div>
            )}

            {/* Info Box */}
            <div className="bg-white rounded-xl p-4 border border-emerald-200">
              <p className="text-sm text-slate-700">
                <span className="font-bold text-emerald-600">💡 Pro Tip:</span> Download as PDF for easy sharing with your team, or use Excel for advanced customization and editing in Google Sheets or Microsoft Excel.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}