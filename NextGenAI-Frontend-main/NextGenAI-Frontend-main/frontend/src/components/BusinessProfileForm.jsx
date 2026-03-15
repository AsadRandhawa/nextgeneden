import { Loader2, Plus } from 'lucide-react';

export default function BusinessProfileForm({
  businessName,
  setBusinessName,
  businessNiche,
  setBusinessNiche,
  goal,
  setGoal,
  tone,
  setTone,
  platforms,
  setPlatforms,
  targetAudience,
  setTargetAudience,
  month,
  setMonth,
  businessWebsite,
  setBusinessWebsite,
  linkedinUrl,
  setLinkedinUrl,
  instagramUrl,
  setInstagramUrl,
  loading,
  editingBusinessId,
  onSave,
  onCancel,
  platformOptions = ['Instagram', 'Facebook', 'LinkedIn', 'X (Twitter)', 'TikTok', 'YouTube'],
  toneOptions = ['Professional', 'Casual', 'Inspirational', 'Educational', 'Entertaining', 'Professional but friendly']
}) {
  const autoResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';
  };

  const togglePlatform = (platform) => {
    setPlatforms(prev =>
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">
          {editingBusinessId ? 'Edit Business Profile' : 'Create Business Profile'}
        </h3>
        <button onClick={onCancel} className="text-slate-500 hover:text-slate-700">✕</button>
      </div>

      <div className="space-y-4">
        {/* Business Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Business Name<span className="text-rose-500">*</span>
          </label>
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
          <label className="block text-xs font-medium text-slate-700">
            Business Niche<span className="text-rose-500">*</span>
          </label>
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
          <label className="block text-xs font-medium text-slate-700">
            Goal<span className="text-rose-500">*</span>
          </label>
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
          <label className="block text-xs font-medium text-slate-700">
            Content Tone<span className="text-rose-500">*</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {toneOptions.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  tone === t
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
          <label className="block text-xs font-medium text-slate-700">
            Platforms <span className="text-rose-500">*</span>
          </label>
          <p className="text-xs text-slate-500">Select at least one platform</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {platformOptions.map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => togglePlatform(plat)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  platforms.includes(plat)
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
            onClick={onSave}
            disabled={loading}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-medium shadow-sm hover:from-purple-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
          >
            {loading ? <Loader2 className="animate-spin w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingBusinessId ? 'Update Profile' : 'Create Profile'}
          </button>
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
