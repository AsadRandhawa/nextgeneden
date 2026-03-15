import { Loader2, Plus } from 'lucide-react';

export default function MarketResearchBusinessForm({
  form,
  setForm,
  loading,
  editingBusinessId,
  onSave,
  onCancel,
  researchTypes = [
    'Competitor Analysis',
    'SWOT Analysis',
    'Audience Persona',
    'Market Trends',
    'Full Market Research Report'
  ]
}) {
  const autoResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';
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
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Business Name<span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.business_name}
            onChange={(e) => setForm({ ...form, business_name: e.target.value })}
            placeholder="e.g. TechStart AI Solutions"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Industry/Sector<span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.industry}
            onChange={(e) => setForm({ ...form, industry: e.target.value })}
            placeholder="e.g. Artificial Intelligence SaaS"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Research Type<span className="text-rose-500">*</span>
          </label>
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
          <label className="block text-xs font-medium text-slate-700">
            Target Market<span className="text-rose-500">*</span>
          </label>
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
