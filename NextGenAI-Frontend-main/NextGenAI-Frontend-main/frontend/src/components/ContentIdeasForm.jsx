import { Loader2, Lightbulb } from 'lucide-react';

export default function ContentIdeasForm({
  niche,
  setNiche,
  platform,
  setPlatform,
  audience,
  setAudience,
  goal,
  setGoal,
  loading,
  onGenerate
}) {
  const autoResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';
  };

  return (
    <div className="space-y-3">
      {/* Niche/Industry */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Niche or industry<span className="text-rose-500">*</span>
        </label>
        <textarea
          value={niche}
          onChange={(e) => {
            setNiche(e.target.value);
            autoResize(e);
          }}
          onInput={autoResize}
          placeholder="e.g. fashion, fitness, SaaS, tech"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          rows={1}
        />
      </div>

      {/* Platform Dropdown */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Primary platform<span className="text-rose-500">*</span>
        </label>
        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        >
          <option>TikTok</option>
          <option>Instagram</option>
          <option>YouTube</option>
          <option>Blog</option>
          <option>LinkedIn</option>
          <option>Facebook</option>
          <option>Twitter/X</option>
        </select>
      </div>

      {/* Target Audience */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Target audience<span className="text-rose-500">*</span>
        </label>
        <textarea
          value={audience}
          onChange={(e) => {
            setAudience(e.target.value);
            autoResize(e);
          }}
          onInput={autoResize}
          placeholder="e.g. busy moms, entrepreneurs, students"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          rows={1}
        />
      </div>

      {/* Primary Content Goal */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Primary content goal<span className="text-rose-500">*</span>
        </label>
        <textarea
          value={goal}
          onChange={(e) => {
            setGoal(e.target.value);
            autoResize(e);
          }}
          onInput={autoResize}
          placeholder="e.g. grow followers, drive sales, build authority"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          rows={1}
        />
      </div>

      {/* Generate Button */}
      <button
        onClick={onGenerate}
        disabled={loading}
        className="inline-flex w-full h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? <Loader2 className="animate-spin w-4 h-4" /> : <Lightbulb className="w-4 h-4" />}
        {loading ? 'Generating...' : 'Generate Content Ideas'}
      </button>
    </div>
  );
}
