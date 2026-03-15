import { useEffect, useState } from 'react';
import {
  Loader2,
  Home,
  Crown,
  MapPin,
  DollarSign,
  Maximize2,
  Bed,
  Droplet,
  Sparkles,
  FileText,
  Building2,
  Plus,
  Edit2,
  Trash2,
} from 'lucide-react';
import {
  createRealEstateListingProfile,
  listRealEstateListingProfiles,
  updateRealEstateListingProfile,
  deleteRealEstateListingProfile,
  generateRealEstateListing,
} from '../api/tools';
import CopyButton from '../components/CopyButton';
import useToolGenerator from '../hooks/useToolGenerator';
import useAutoResize from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import GenerateButton from '../components/GenerateButton';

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

export default function RealEstateListing({ onCreditsUpdate, userPlan }) {
  // Profile management state
  const [profiles, setProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState(null);
  const [showNewProfileForm, setShowNewProfileForm] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState(null);
  const [loadingProfiles, setLoadingProfiles] = useState(false);

  // Form state
  const [form, setForm] = useState({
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
    special_features: '',
  });

  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  const autoResize = useAutoResize();

  const { loading, error, setError, generate } = useToolGenerator({
    apiCall: generateRealEstateListing,
    toolName: 'Real Estate Listing',
    responseKey: 'headline',
    onCreditsUpdate,
  });

  useEffect(() => {
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    setLoadingProfiles(true);
    try {
      const response = await listRealEstateListingProfiles();
      let profileList = [];
      if (Array.isArray(response)) {
        profileList = response;
      } else if (response && response.data && Array.isArray(response.data)) {
        profileList = response.data;
      } else if (response && typeof response === 'object') {
        profileList = [response];
      }
      setProfiles(profileList);
      if (profileList.length > 0) {
        setSelectedProfileId(profileList[0].id);
      } else {
        setSelectedProfileId(null);
      }
    } catch (err) {
      const errorMessage = err.message || 'Unable to load your listing profiles';
      setError(`Could not load listing profiles. ${errorMessage}. Please refresh the page.`);
      setProfiles([]);
      setSelectedProfileId(null);
    } finally {
      setLoadingProfiles(false);
    }
  };

  const resetForm = () => {
    setForm({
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
      special_features: '',
    });
    setEditingProfileId(null);
    setShowNewProfileForm(false);
  };

  const populateFormFromProfile = (profile) => {
    setForm({
      profile_name: profile.profile_name || '',
      property_type: profile.property_type || 'Single Family Home',
      address: profile.address || '',
      bedrooms: profile.bedrooms ?? 3,
      bathrooms: profile.bathrooms ?? 2,
      square_feet: profile.square_feet ?? 2000,
      price: profile.price || '',
      key_features: Array.isArray(profile.key_features) ? profile.key_features.join('\n') : '',
      tone: profile.tone || 'Luxury',
      lot_size: profile.lot_size || '',
      year_built: profile.year_built || '',
      parking: profile.parking || '',
      neighborhood_highlights: profile.neighborhood_highlights || '',
      special_features: profile.special_features || '',
    });
  };

  const startEditProfile = (profile) => {
    setEditingProfileId(profile.id);
    populateFormFromProfile(profile);
    setShowNewProfileForm(true);
  };

  const saveProfile = async () => {
    if (!form.profile_name.trim()) {
      setError('⚠️ Profile name is required. Please enter a name for this listing profile.');
      return;
    }
    if (!form.address.trim()) {
      setError('⚠️ Property address is required. Please enter the property address.');
      return;
    }
    if (!form.price.trim()) {
      setError('⚠️ Listing price is required. Please enter the property price.');
      return;
    }

    const keyFeatures = form.key_features
      .split('\n')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);

    if (keyFeatures.length === 0 || keyFeatures.length > 15) {
      setError('⚠️ Please enter between 1 and 15 key features for the property.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      const payload = {
        profile_name: form.profile_name.trim(),
        property_type: form.property_type,
        address: form.address.trim(),
        bedrooms: Number(form.bedrooms),
        bathrooms: Number(form.bathrooms),
        square_feet: Number(form.square_feet),
        price: form.price.trim(),
        key_features: keyFeatures,
        tone: form.tone,
        lot_size: form.lot_size?.trim() || undefined,
        year_built: form.year_built ? Number(form.year_built) : undefined,
        parking: form.parking?.trim() || undefined,
        neighborhood_highlights: form.neighborhood_highlights?.trim() || undefined,
        special_features: form.special_features?.trim() || undefined,
      };

      if (editingProfileId) {
        await updateRealEstateListingProfile(editingProfileId, payload);
      } else {
        await createRealEstateListingProfile(payload);
      }

      await loadProfiles();
      resetForm();
      setError('');
    } catch (err) {
      let errorMessage = 'Unable to save your listing profile. Please try again.';
      if (err.message) {
        if (err.message.includes('duplicate') || err.message.includes('already exists')) {
          errorMessage = '⚠️ A profile with this name already exists. Please use a different name.';
        } else if (err.statusText === 'Serialization Error') {
          errorMessage = '⚠️ Invalid characters in your input. Please check your text and remove any special symbols.';
        } else {
          errorMessage = `Unable to save listing profile: ${err.message}`;
        }
      }
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const deleteProfile = async (profileId) => {
    if (!window.confirm('Are you sure you want to delete this listing profile?')) return;

    setSaving(true);
    try {
      await deleteRealEstateListingProfile(profileId);
      await loadProfiles();
      setError('');
    } catch (err) {
      const errorMessage = err.message || 'Unable to delete this listing profile';
      setError(`Could not delete listing profile. ${errorMessage}. Please try again.`);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedProfileId) {
      setError('⚠️ No profile selected. Please select an existing listing profile or create a new one first.');
      return;
    }

    const response = await generate({ listing_id: selectedProfileId });
    if (response) {
      setResult(response);
    }
  };

  const handleClearResults = () => {
    setResult(null);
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
            <h3 className="text-lg font-bold text-white mb-1">Premium Real Estate Listing Generator</h3>
            <p className="text-sm text-purple-100 leading-relaxed">
              Create reusable listing profiles and generate professional property descriptions. Costs 3 credits per generation.
            </p>
          </div>
        </div>
      </div>

      {/* Error Message */}
      <FormAlert message={error} />

      {/* Profile Selection & Management */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Select Listing Profile</h3>
          <button
            onClick={() => {
              resetForm();
              setShowNewProfileForm(true);
            }}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-purple-100 text-purple-700 text-xs font-medium rounded-lg hover:bg-purple-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Profile
          </button>
        </div>

        {loadingProfiles ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 text-purple-600 animate-spin" />
          </div>
        ) : profiles.length > 0 ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Choose a listing profile</label>
              <select
                value={selectedProfileId || ''}
                onChange={(e) => {
                  setSelectedProfileId(e.target.value);
                  setResult(null);
                  setShowNewProfileForm(false);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                <option value="">-- Select a Profile --</option>
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.profile_name} - {profile.address}
                  </option>
                ))}
              </select>
            </div>

            {selectedProfileId && profiles.find((p) => p.id === selectedProfileId) && (
              <div className="p-4 rounded-lg bg-purple-50 border border-purple-200">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-purple-900">
                      {profiles.find((p) => p.id === selectedProfileId).profile_name}
                    </p>
                    <p className="text-xs text-purple-700 mt-1">
                      {profiles.find((p) => p.id === selectedProfileId).address}
                    </p>
                    <p className="text-xs text-purple-600 mt-1">
                      Tone: {profiles.find((p) => p.id === selectedProfileId).tone}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                    <button
                      onClick={() => startEditProfile(profiles.find((p) => p.id === selectedProfileId))}
                      className="p-1.5 hover:bg-purple-200 rounded-lg transition-colors"
                      title="Edit profile"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-purple-700" />
                    </button>
                    <button
                      onClick={() => deleteProfile(selectedProfileId)}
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

      {/* Results Display */}
      {result && (
        <div className="space-y-4">
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">Property Details</h2>
              </div>
              <CopyButton text={result.property_address} />
            </div>
            <p className="text-sm text-slate-700 font-medium">{result.property_address}</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                <h2 className="text-base font-semibold text-slate-900">Headline</h2>
              </div>
              <CopyButton text={result.headline} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{result.headline}</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">Short Description</h2>
              </div>
              <CopyButton text={result.short_description} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{result.short_description}</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-slate-600" />
                <h2 className="text-base font-semibold text-slate-900">Full Listing</h2>
              </div>
              <CopyButton text={result.full_listing} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{result.full_listing}</p>
          </div>

          <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-semibold text-slate-900">Key Selling Points</h2>
              </div>
              <CopyButton text={result.key_selling_points.join('\n')} />
            </div>
            <ul className="space-y-2">
              {result.key_selling_points.map((point, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-semibold flex-shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <span className="text-sm text-slate-700 leading-relaxed">{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-gradient-to-br from-rose-50 to-pink-50 rounded-xl border border-rose-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-rose-600" />
                <h2 className="text-base font-semibold text-slate-900">Call to Action</h2>
              </div>
              <CopyButton text={result.call_to_action} />
            </div>
            <p className="text-sm text-slate-700 italic leading-relaxed">{result.call_to_action}</p>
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
            Generate Another Listing
          </button>
        </div>
      )}

      {/* Profile Form */}
      {showNewProfileForm && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">{editingProfileId ? 'Edit Listing Profile' : 'Create Listing Profile'}</h3>
            <button onClick={resetForm} className="text-slate-500 hover:text-slate-700">✕</button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Profile Name<span className="text-rose-500">*</span></label>
              <input
                type="text"
                value={form.profile_name}
                onChange={(e) => setForm({ ...form, profile_name: e.target.value })}
                placeholder="e.g. Ocean View Luxury Home"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Property Type<span className="text-rose-500">*</span></label>
              <select
                value={form.property_type}
                onChange={(e) => setForm({ ...form, property_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                {propertyTypes.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Full Property Address<span className="text-rose-500">*</span></label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="e.g. 123 Ocean View Drive, Miami, FL 33139"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Bedrooms<span className="text-rose-500">*</span></label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={form.bedrooms}
                  onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Bathrooms<span className="text-rose-500">*</span></label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  step="0.5"
                  value={form.bathrooms}
                  onChange={(e) => setForm({ ...form, bathrooms: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Sq Ft<span className="text-rose-500">*</span></label>
                <input
                  type="number"
                  min="100"
                  max="50000"
                  value={form.square_feet}
                  onChange={(e) => setForm({ ...form, square_feet: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Listing Price<span className="text-rose-500">*</span></label>
              <input
                type="text"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="e.g. $850,000"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Key Features<span className="text-rose-500">*</span></label>
              <p className="text-xs text-slate-500">Enter one feature per line (1-15 features)</p>
              <textarea
                value={form.key_features}
                onChange={(e) => { setForm({ ...form, key_features: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                placeholder="Panoramic ocean views&#10;Gourmet chef's kitchen&#10;Smart home automation&#10;Walk-in closets"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={4}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Listing Tone<span className="text-rose-500">*</span></label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {toneOptions.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForm({ ...form, tone: t })}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${form.tone === t
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Lot Size</label>
                <input
                  type="text"
                  value={form.lot_size}
                  onChange={(e) => setForm({ ...form, lot_size: e.target.value })}
                  placeholder="e.g. 0.5 acres"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Year Built</label>
                <input
                  type="number"
                  min="1800"
                  max="2030"
                  value={form.year_built}
                  onChange={(e) => setForm({ ...form, year_built: e.target.value })}
                  placeholder="e.g. 2020"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Parking Details</label>
              <input
                type="text"
                value={form.parking}
                onChange={(e) => setForm({ ...form, parking: e.target.value })}
                placeholder="e.g. 3-car garage"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Neighborhood Highlights</label>
              <textarea
                value={form.neighborhood_highlights}
                onChange={(e) => { setForm({ ...form, neighborhood_highlights: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                placeholder="Gated community, top-rated schools, private beach access"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Special Features/Renovations</label>
              <textarea
                value={form.special_features}
                onChange={(e) => { setForm({ ...form, special_features: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                placeholder="Recently renovated, Tesla charger installed, smart irrigation system"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={2}
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={saveProfile}
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-medium shadow-sm hover:from-purple-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
              >
                {saving ? <Loader2 className="animate-spin w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {editingProfileId ? 'Update Profile' : 'Create Profile'}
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
      {!showNewProfileForm && !result && profiles.length > 0 && (
        <GenerateButton
          onClick={handleGenerate}
          loading={loading}
          disabled={!selectedProfileId}
          icon={Sparkles}
          label="Generate Real Estate Listing (3 Credits)"
          loadingLabel="Generating Listing..."
        />
      )}
    </div>
  );
}
