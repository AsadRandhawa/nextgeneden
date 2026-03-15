import { Loader2, Plus } from 'lucide-react';

export default function VideoScriptProfileForm({
  form,
  setForm,
  loading,
  editingProfileId,
  onSave,
  onCancel,
  videoTypeOptions = [
    'Short-Form (TikTok, YouTube Shorts, Instagram Reels)',
    'Long-Form (YouTube Video)',
    'Hook Generator Only'
  ],
  videoStyleOptions = ['Educational', 'Entertaining', 'Promotional', 'Storytelling', 'Tutorial', 'Review', 'Vlog']
}) {
  const autoResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">
          {editingProfileId ? 'Edit Profile' : 'Create New Profile'}
        </h3>
        <button onClick={onCancel} className="text-slate-500 hover:text-slate-700">✕</button>
      </div>

      <div className="space-y-4">
        {/* Profile Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Profile Name<span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.profile_name}
            onChange={(e) => setForm({ ...form, profile_name: e.target.value })}
            placeholder="e.g. Tech Tutorials - Daily Series"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Video Type */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Video Type<span className="text-rose-500">*</span>
            </label>
            <select
              value={form.video_type}
              onChange={(e) => setForm({ ...form, video_type: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            >
              {videoTypeOptions.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>

          {/* Video Style */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Video Style<span className="text-rose-500">*</span>
            </label>
            <select
              value={form.video_style}
              onChange={(e) => setForm({ ...form, video_style: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            >
              {videoStyleOptions.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Topic */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Topic/Title<span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
            placeholder="e.g. 5 AI Tools That Will Change Your Life"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>

        {/* Target Audience */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Target Audience<span className="text-rose-500">*</span>
          </label>
          <textarea
            value={form.target_audience}
            onChange={(e) => { setForm({ ...form, target_audience: e.target.value }); autoResize(e); }}
            onInput={autoResize}
            placeholder="e.g. Tech-savvy professionals aged 25-40"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            rows={1}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Target Duration */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Target Duration</label>
            <input
              type="text"
              value={form.video_length}
              onChange={(e) => setForm({ ...form, video_length: e.target.value })}
              placeholder="e.g. 60 seconds"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            />
          </div>

          {/* Tone/Energy */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Tone/Energy</label>
            <input
              type="text"
              value={form.tone}
              onChange={(e) => setForm({ ...form, tone: e.target.value })}
              placeholder="e.g. Energetic and friendly"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            />
          </div>
        </div>

        {/* Key Points */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">Key Points (1 per line, max 10)</label>
          <textarea
            value={form.key_points}
            onChange={(e) => { setForm({ ...form, key_points: e.target.value }); autoResize(e); }}
            onInput={autoResize}
            placeholder={"ChatGPT for content creation\nMidjourney for design\nNotion AI for organization"}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            rows={2}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Call to Action */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Call to Action</label>
            <input
              type="text"
              value={form.call_to_action}
              onChange={(e) => setForm({ ...form, call_to_action: e.target.value })}
              placeholder="e.g. Subscribe for daily tips!"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            />
          </div>

          {/* Brand Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Brand/Channel Name</label>
            <input
              type="text"
              value={form.brand_name}
              onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
              placeholder="e.g. Tech Insider Daily"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            />
          </div>
        </div>

        {/* Additional Notes */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">Additional Notes</label>
          <textarea
            value={form.additional_notes}
            onChange={(e) => { setForm({ ...form, additional_notes: e.target.value }); autoResize(e); }}
            onInput={autoResize}
            placeholder="Any special instructions or preferences"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            rows={2}
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            onClick={onSave}
            disabled={loading}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-medium shadow-sm hover:from-purple-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
          >
            {loading ? <Loader2 className="animate-spin w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingProfileId ? 'Update Profile' : 'Create Profile'}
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
