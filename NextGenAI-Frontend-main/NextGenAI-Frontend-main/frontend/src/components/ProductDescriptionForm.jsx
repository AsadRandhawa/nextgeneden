import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';

export default function ProductDescriptionForm({ formData, setFormData, onSave, loading }) {
  const toneOptions = [
    'Professional and persuasive',
    'Casual and friendly',
    'Luxury and premium',
    'Technical and detailed'
  ];

  const autoResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';
  };

  const handleChange = (field, value) => {
    if (typeof setFormData === 'function') {
      setFormData({ ...formData, [field]: value });
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Business Name<span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={formData?.business_name || ''}
          onChange={(e) => handleChange('business_name', e.target.value)}
          placeholder="e.g. TechGadgets Co."
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Product Category<span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={formData?.product_category || ''}
          onChange={(e) => handleChange('product_category', e.target.value)}
          placeholder="e.g. Electronics - Audio"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Target Audience<span className="text-rose-500">*</span>
        </label>
        <textarea
          value={formData?.target_audience || ''}
          onChange={(e) => {
            handleChange('target_audience', e.target.value);
            autoResize(e);
          }}
          onInput={autoResize}
          placeholder="e.g. Tech professionals and music enthusiasts"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          rows={2}
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Writing Tone<span className="text-rose-500">*</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          {toneOptions.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleChange('tone', t)}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                formData?.tone === t
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">Brand Name</label>
        <input
          type="text"
          value={formData?.brand_name || ''}
          onChange={(e) => handleChange('brand_name', e.target.value)}
          placeholder="e.g. AudioTech Pro"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">Price Range</label>
        <input
          type="text"
          value={formData?.price_range || ''}
          onChange={(e) => handleChange('price_range', e.target.value)}
          placeholder="e.g. $50-$200"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          SEO Keywords (comma-separated, max 10)
        </label>
        <textarea
          value={formData?.seo_keywords || ''}
          onChange={(e) => {
            handleChange('seo_keywords', e.target.value);
            autoResize(e);
          }}
          onInput={autoResize}
          placeholder="wireless headphones, noise cancelling, bluetooth, premium audio"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          rows={2}
        />
      </div>

      {onSave && (
        <button
          onClick={onSave}
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-medium shadow-sm hover:from-purple-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
        >
          {loading ? <Loader2 className="animate-spin w-4 h-4" /> : <Plus className="w-4 h-4" />}
          Save Profile
        </button>
      )}
    </div>
  );
}
