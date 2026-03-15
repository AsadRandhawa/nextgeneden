import { useState, useEffect } from 'react';
import { Loader2, TrendingUp, Crown, Building2, DollarSign, Target, Users, Sparkles, Zap, CheckCircle2, Plus, Edit2, Trash2, Download } from 'lucide-react';
import { generateMarketResearch, createMarketResearchBusiness, listMarketResearchBusinesses, updateMarketResearchBusiness, deleteMarketResearchBusiness } from '../api/tools';
import CopyButton from '../components/CopyButton';
import useToolGenerator from '../hooks/useToolGenerator';
import useAutoResize from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import GenerateButton from '../components/GenerateButton';

export default function MarketResearch({ onCreditsUpdate, userPlan }) {
  const researchTypes = [
    'Competitor Analysis',
    'SWOT Analysis',
    'Audience Persona',
    'Market Trends',
    'Full Market Research Report'
  ];

  // Profile (business) management state
  const [businesses, setBusinesses] = useState([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState(null);
  const [showNewBusinessForm, setShowNewBusinessForm] = useState(false);
  const [editingBusinessId, setEditingBusinessId] = useState(null);
  const [loadingBusinesses, setLoadingBusinesses] = useState(false);

  // Form state
  const [form, setForm] = useState({
    business_name: '',
    industry: '',
    research_type: researchTypes[0],
    target_market: '',
    business_description: '',
    key_competitors: '',
    specific_questions: '',
    time_frame: '',
    geographic_focus: '',
    budget_range: ''
  });

  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  const autoResize = useAutoResize();

  const { loading, error, setError, generate } = useToolGenerator({
    apiCall: generateMarketResearch,
    toolName: 'Market Research',
    responseKey: 'executive_summary',
    onCreditsUpdate,
  });

  useEffect(() => {
    loadBusinesses();
  }, []);

  const loadBusinesses = async () => {
    setLoadingBusinesses(true);
    try {
      const response = await listMarketResearchBusinesses();

      let businessList = [];
      if (Array.isArray(response)) {
        businessList = response;
      } else if (response && response.data && Array.isArray(response.data)) {
        businessList = response.data;
      } else if (response && typeof response === 'object') {
        businessList = [response];
      }

      setBusinesses(businessList);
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
    setForm({
      business_name: '',
      industry: '',
      research_type: researchTypes[0],
      target_market: '',
      business_description: '',
      key_competitors: '',
      specific_questions: '',
      time_frame: '',
      geographic_focus: '',
      budget_range: ''
    });
    setEditingBusinessId(null);
    setShowNewBusinessForm(false);
    setResult(null);
  };

  const populateFormFromBusiness = (business) => {
    setForm({
      business_name: business.business_name || '',
      industry: business.industry || '',
      research_type: business.research_type || researchTypes[0],
      target_market: business.target_market || '',
      business_description: business.business_description || '',
      key_competitors: business.key_competitors ? business.key_competitors.join('\n') : '',
      specific_questions: business.specific_questions || '',
      time_frame: business.time_frame || '',
      geographic_focus: business.geographic_focus || '',
      budget_range: business.budget_range || ''
    });
  };

  const startEditBusiness = (business) => {
    setEditingBusinessId(business.id);
    populateFormFromBusiness(business);
    setShowNewBusinessForm(true);
  };

  const saveBusiness = async () => {
    // Validation
    if (!form.business_name.trim()) {
      setError('⚠️ Business name is required. Please enter your business name.');
      return;
    }
    if (!form.industry.trim()) {
      setError('⚠️ Industry/sector is required. Please specify your industry.');
      return;
    }
    if (!form.target_market.trim()) {
      setError('⚠️ Target market is required. Please describe your target market.');
      return;
    }

    // Parse competitors (by newline or comma), max 10
    const competitorsArray = form.key_competitors
      ? form.key_competitors
        .split(/\n|,/)
        .map((c) => c.trim())
        .filter(Boolean)
      : [];

    if (competitorsArray.length > 10) {
      setError('⚠️ Too many competitors. Please list a maximum of 10 competitors.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      const payload = {
        business_name: form.business_name.trim(),
        industry: form.industry.trim(),
        research_type: form.research_type,
        target_market: form.target_market.trim(),
        business_description: form.business_description?.trim() || undefined,
        key_competitors: competitorsArray.length > 0 ? competitorsArray : undefined,
        specific_questions: form.specific_questions?.trim() || undefined,
        time_frame: form.time_frame?.trim() || undefined,
        geographic_focus: form.geographic_focus?.trim() || undefined,
        budget_range: form.budget_range?.trim() || undefined,
      };

      if (editingBusinessId) {
        await updateMarketResearchBusiness(editingBusinessId, payload);
      } else {
        await createMarketResearchBusiness(payload);
      }

      await loadBusinesses();
      resetForm();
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
      await deleteMarketResearchBusiness(businessId);
      await loadBusinesses();
      setError('');
    } catch (err) {
      const errorMessage = err.message || 'Unable to delete this business profile';
      setError(`Could not delete business profile. ${errorMessage}. Please try again.`);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedBusinessId) {
      setError('⚠️ No business profile selected. Please select an existing profile or create a new one first.');
      return;
    }

    const response = await generate({ business_id: selectedBusinessId });
    if (response) {
      setResult(response);
    }
  };

  const handleClearResults = () => {
    setResult(null);
  };

  const exportReport = () => {
    if (!result) return;

    const reportText = `MARKET RESEARCH REPORT\n${result.business_name} - ${result.research_type}\n\nEXECUTIVE SUMMARY\n${result.executive_summary}\n\nKEY FINDINGS\n${result.key_findings.map((f, i) => `${i + 1}. ${f}`).join('\n')}\n\nDETAILED ANALYSIS\n${result.detailed_analysis}\n\nRECOMMENDATIONS\n${result.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n')}\n\nMETHODOLOGY\n${result.methodology_note}\n\nNEXT STEPS\n${result.next_steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n`;

    const blob = new Blob([reportText], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `market-research-${Date.now()}.txt`;
    a.click();
    window.URL.revokeObjectURL(url);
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
            <h3 className="text-lg font-bold text-white mb-1">Premium Market Research Generator</h3>
            <p className="text-sm text-purple-100 leading-relaxed">
              Create reusable business profiles and generate comprehensive market research reports. Costs 3 credits per generation.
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
                onChange={(e) => setSelectedBusinessId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                <option value="">-- Select a Profile --</option>
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.business_name} - {business.research_type}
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
                      {businesses.find((b) => b.id === selectedBusinessId).target_market}
                    </p>
                    <p className="text-xs text-purple-600 mt-1">
                      {businesses.find((b) => b.id === selectedBusinessId).research_type}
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

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">Research Summary</h2>
              </div>
              <button
                onClick={exportReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-start">
                <span className="text-sm font-medium text-slate-600">Business:</span>
                <span className="text-sm text-slate-900 font-semibold">{result.business_name}</span>
              </div>
              <div className="flex justify-between items-start">
                <span className="text-sm font-medium text-slate-600">Industry:</span>
                <span className="text-sm text-slate-900">{result.industry}</span>
              </div>
              <div className="flex justify-between items-start">
                <span className="text-sm font-medium text-slate-600">Research Type:</span>
                <span className="text-sm text-slate-900">{result.research_type}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                <h2 className="text-base font-semibold text-slate-900">Executive Summary</h2>
              </div>
              <CopyButton text={result.executive_summary} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{result.executive_summary}</p>
          </div>

          <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-semibold text-slate-900">Key Findings</h2>
              </div>
              <CopyButton text={result.key_findings.join('\n')} />
            </div>
            <ul className="space-y-2">
              {result.key_findings.map((finding, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-semibold flex-shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <span className="text-sm text-slate-700 leading-relaxed">{finding}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-slate-600" />
                <h2 className="text-base font-semibold text-slate-900">Detailed Analysis</h2>
              </div>

              <CopyButton text={result.detailed_analysis} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{result.detailed_analysis}</p>
          </div>

          <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border border-amber-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-600" />
                <h2 className="text-base font-semibold text-slate-900">Recommendations</h2>
              </div>
              <CopyButton text={result.recommendations.join('\n')} />
            </div>
            <ol className="space-y-3">
              {result.recommendations.map((rec, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-600 text-white text-xs font-semibold flex-shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <span className="text-sm text-slate-700 leading-relaxed">{rec}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-300 p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 className="w-5 h-5 text-slate-600" />
              <h2 className="text-base font-semibold text-slate-900">Methodology</h2>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{result.methodology_note}</p>
          </div>

          <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl border border-blue-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">Next Steps</h2>
              </div>
              <CopyButton text={result.next_steps.join('\n')} />
            </div>
            <ol className="space-y-3">
              {result.next_steps.map((step, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-semibold flex-shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <span className="text-sm text-slate-700 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {result.remaining !== null && (
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white text-xs font-bold">✓</span>
              <p className="text-xs text-indigo-700 font-medium">
                Generation successful! <strong>{result.remaining}</strong> credits remaining
              </p>
            </div>
          )}

          <button
            onClick={handleClearResults}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-all"
          >
            Generate Another Report
          </button>
        </div>
      )}

      {/* Profile Form */}
      {showNewBusinessForm && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">{editingBusinessId ? 'Edit Business Profile' : 'Create Business Profile'}</h3>
            <button onClick={resetForm} className="text-slate-500 hover:text-slate-700">✕</button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Business Name<span className="text-rose-500">*</span></label>
              <input
                type="text"
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                placeholder="e.g. TechStart AI Solutions"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Industry/Sector<span className="text-rose-500">*</span></label>
              <input
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="e.g. Artificial Intelligence SaaS"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Research Type<span className="text-rose-500">*</span></label>
              <select
                value={form.research_type}
                onChange={(e) => setForm({ ...form, research_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                {researchTypes.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Target Market<span className="text-rose-500">*</span></label>
              <textarea
                value={form.target_market}
                onChange={(e) => { setForm({ ...form, target_market: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                placeholder="e.g. SMBs in North America"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Business Description</label>
              <textarea
                value={form.business_description}
                onChange={(e) => { setForm({ ...form, business_description: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                placeholder="Brief overview of your business"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={3}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Key Competitors (one per line, max 10)</label>
              <textarea
                value={form.key_competitors}
                onChange={(e) => { setForm({ ...form, key_competitors: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                placeholder={"Intercom\nZendesk\nFreshdesk"}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Specific Questions (max 500 chars)</label>
              <textarea
                value={form.specific_questions}
                onChange={(e) => { setForm({ ...form, specific_questions: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                maxLength={500}
                placeholder="What pricing strategies are competitors using?"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Time Frame</label>
                <input
                  type="text"
                  value={form.time_frame}
                  onChange={(e) => setForm({ ...form, time_frame: e.target.value })}
                  placeholder="e.g. Q1 2026"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Geographic Focus</label>
                <input
                  type="text"
                  value={form.geographic_focus}
                  onChange={(e) => setForm({ ...form, geographic_focus: e.target.value })}
                  placeholder="e.g. North America"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Budget / Revenue Range</label>
              <input
                type="text"
                value={form.budget_range}
                onChange={(e) => setForm({ ...form, budget_range: e.target.value })}
                placeholder="e.g. $50K - $500K annual revenue"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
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

      {/* Generate Button */}
      {!showNewBusinessForm && !result && businesses.length > 0 && (
        <GenerateButton
          onClick={handleGenerate}
          loading={loading}
          disabled={!selectedBusinessId}
          icon={TrendingUp}
          label="Generate Market Research"
          loadingLabel="Generating Research..."
        />
      )}
    </div>
  );
}
