import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';

export default function RealEstateListingForm({ formData, setFormData, onSave, loading }) {
  const propertyTypes = [
    'Single Family Home',
    'Condominium',
    'Townhouse',
    'Multi-Family',
    'Vacant Land',
    'Commercial',
    'Investment Property',
    'Luxury Estate',
    'Waterfront',
    'Country/Rural',
  ];

  const toneOptions = ['Luxury', 'Family Home', 'Investor', 'Coastal', 'Rural'];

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
          Profile Name<span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={formData?.profile_name || ''}
          onChange={(e) => handleChange('profile_name', e.target.value)}
          placeholder="e.g. Ocean View Luxury Home"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Property Type<span className="text-rose-500">*</span>
        </label>
        <select
          value={formData?.property_type || 'Single Family Home'}
          onChange={(e) => handleChange('property_type', e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        >
          {propertyTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Full Property Address<span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={formData?.address || ''}
          onChange={(e) => handleChange('address', e.target.value)}
          placeholder="e.g. 123 Ocean View Drive, Miami, FL 33139"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Bedrooms<span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min="0"
            max="20"
            value={formData?.bedrooms ?? 3}
            onChange={(e) => handleChange('bedrooms', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Bathrooms<span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min="0"
            max="20"
            step="0.5"
            value={formData?.bathrooms ?? 2}
            onChange={(e) => handleChange('bathrooms', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Sq Ft<span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min="100"
            max="50000"
            value={formData?.square_feet ?? 2000}
            onChange={(e) => handleChange('square_feet', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Listing Price<span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={formData?.price || ''}
          onChange={(e) => handleChange('price', e.target.value)}
          placeholder="e.g. $850,000"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Key Features<span className="text-rose-500">*</span> (one per line, 1-15)
        </label>
        <textarea
          value={formData?.key_features || ''}
          onChange={(e) => {
            handleChange('key_features', e.target.value);
            autoResize(e);
          }}
          onInput={autoResize}
          placeholder="Waterfront property&#10;Renovated kitchen&#10;Private dock&#10;Pool and spa"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          rows={4}
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          Tone<span className="text-rose-500">*</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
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
        <label className="block text-xs font-medium text-slate-700">Lot Size</label>
        <input
          type="text"
          value={formData?.lot_size || ''}
          onChange={(e) => handleChange('lot_size', e.target.value)}
          placeholder="e.g. 0.5 acres or 10,000 sq ft"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">Year Built</label>
          <input
            type="number"
            min="1800"
            max={new Date().getFullYear()}
            value={formData?.year_built || ''}
            onChange={(e) => handleChange('year_built', e.target.value)}
            placeholder="e.g. 2018"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">Parking</label>
          <input
            type="text"
            value={formData?.parking || ''}
            onChange={(e) => handleChange('parking', e.target.value)}
            placeholder="e.g. 2-car garage"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">Neighborhood Highlights</label>
        <textarea
          value={formData?.neighborhood_highlights || ''}
          onChange={(e) => {
            handleChange('neighborhood_highlights', e.target.value);
            autoResize(e);
          }}
          onInput={autoResize}
          placeholder="e.g. Top-rated schools, shopping centers, parks nearby"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          rows={2}
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">Special Features</label>
        <textarea
          value={formData?.special_features || ''}
          onChange={(e) => {
            handleChange('special_features', e.target.value);
            autoResize(e);
          }}
          onInput={autoResize}
          placeholder="e.g. Smart home automation, solar panels, wine cellar"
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
