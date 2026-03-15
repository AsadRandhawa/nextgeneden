import { useState, useEffect } from 'react';
import { Loader2, Package, Crown, Image as ImageIcon, Target, PenTool, Tag, DollarSign, Sparkles, CheckCircle2, TrendingUp, Plus, Edit2, Trash2, Download } from 'lucide-react';
import { generateProductDescription, createProductDescriptionBusiness, listProductDescriptionBusinesses, updateProductDescriptionBusiness, deleteProductDescriptionBusiness } from '../api/tools';
import CopyButton from '../components/CopyButton';
import useToolGenerator from '../hooks/useToolGenerator';
import useAutoResize from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import GenerateButton from '../components/GenerateButton';

export default function ProductDescriptionGenerator({ onCreditsUpdate, userPlan }) {
  // Business profile management state
  const [businesses, setBusinesses] = useState([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState(null);
  const [showNewBusinessForm, setShowNewBusinessForm] = useState(false);
  const [editingBusinessId, setEditingBusinessId] = useState(null);
  const [loadingBusinesses, setLoadingBusinesses] = useState(false);

  // Business form state
  const [form, setForm] = useState({
    business_name: '',
    product_category: '',
    target_audience: '',
    tone: 'Professional and persuasive',
    brand_name: '',
    price_range: '',
    seo_keywords: ''
  });

  // Product form state
  const [productForm, setProductForm] = useState({
    product_name: '',
    key_features: ''
  });

  const [images, setImages] = useState([]);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  const autoResize = useAutoResize();

  const { loading, error, setError, generate } = useToolGenerator({
    apiCall: generateProductDescription,
    toolName: 'Product Description',
    responseKey: 'product_name',
    onCreditsUpdate,
  });

  const toneOptions = [
    'Professional and persuasive',
    'Casual and friendly',
    'Luxury and premium',
    'Technical and detailed'
  ];

  useEffect(() => {
    loadBusinesses();
  }, []);

  const loadBusinesses = async () => {
    setLoadingBusinesses(true);
    try {
      const response = await listProductDescriptionBusinesses();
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
      product_category: '',
      target_audience: '',
      tone: 'Professional and persuasive',
      brand_name: '',
      price_range: '',
      seo_keywords: ''
    });
    setEditingBusinessId(null);
    setShowNewBusinessForm(false);
  };

  const populateFormFromBusiness = (business) => {
    setForm({
      business_name: business.business_name || '',
      product_category: business.product_category || '',
      target_audience: business.target_audience || '',
      tone: business.tone || 'Professional and persuasive',
      brand_name: business.brand_name || '',
      price_range: business.price_range || '',
      seo_keywords: business.seo_keywords ? (Array.isArray(business.seo_keywords) ? business.seo_keywords.join(', ') : business.seo_keywords) : ''
    });
  };

  const startEditBusiness = (business) => {
    setEditingBusinessId(business.id);
    populateFormFromBusiness(business);
    setShowNewBusinessForm(true);
  };

  const saveBusiness = async () => {
    if (!form.business_name.trim()) {
      setError('⚠️ Business name is required. Please enter your business name.');
      return;
    }
    if (!form.product_category.trim()) {
      setError('⚠️ Product category is required. Please specify what type of products you sell.');
      return;
    }
    if (!form.target_audience.trim()) {
      setError('⚠️ Target audience is required. Please describe who your customers are.');
      return;
    }

    const seoKeywordsArray = form.seo_keywords
      ? form.seo_keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
      : [];

    if (seoKeywordsArray.length > 10) {
      setError('⚠️ Too many SEO keywords. Please use a maximum of 10 keywords.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      const payload = {
        business_name: form.business_name.trim(),
        product_category: form.product_category.trim(),
        target_audience: form.target_audience.trim(),
        tone: form.tone,
        brand_name: form.brand_name?.trim() || undefined,
        price_range: form.price_range?.trim() || undefined,
        seo_keywords: seoKeywordsArray.length > 0 ? seoKeywordsArray : undefined
      };

      if (editingBusinessId) {
        await updateProductDescriptionBusiness(editingBusinessId, payload);
      } else {
        await createProductDescriptionBusiness(payload);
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
      await deleteProductDescriptionBusiness(businessId);
      await loadBusinesses();
      setError('');
    } catch (err) {
      const errorMessage = err.message || 'Unable to delete this business profile';
      setError(`Could not delete business profile. ${errorMessage}. Please try again.`);
    } finally {
      setSaving(false);
    }
  }

  // Validate image
  const validateImage = (file) => {
    const MAX_SIZE = 5 * 1024 * 1024; // 5MB
    const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new Error(`Invalid format: ${file.type}. Only JPEG, PNG, WebP allowed.`);
    }

    if (file.size > MAX_SIZE) {
      throw new Error(`${file.name} is too large: ${(file.size / 1024 / 1024).toFixed(2)}MB. Max 5MB.`);
    }
  };

  // Handle image upload
  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []);
    try {
      setError('');

      if (files.length > 10) {
        throw new Error('Maximum 10 images allowed');
      }

      files.forEach(validateImage);

      const totalSize = files.reduce((sum, file) => sum + file.size, 0);
      const MAX_TOTAL_SIZE = 20 * 1024 * 1024; // 20MB
      if (totalSize > MAX_TOTAL_SIZE) {
        throw new Error(
          `Total size too large: ${(totalSize / 1024 / 1024).toFixed(2)}MB. Max 20MB.`
        );
      }

      setImages(files);
    } catch (err) {
      setError(err.message);
      setImages([]);
    }
  };

  // Convert image to base64
  const convertToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = reader.result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
    });
  };

  const handleGenerate = async () => {
    if (!selectedBusinessId) {
      setError('⚠️ No business profile selected. Please select an existing profile or create a new one first.');
      return;
    }

    if (!productForm.product_name.trim()) {
      setError('⚠️ Product name is required. Please enter the name of your product.');
      return;
    }

    const keyFeatures = productForm.key_features
      .split('\n')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);

    if (keyFeatures.length === 0) {
      setError('Please enter at least one feature');
      return;
    }

    let base64Images = [];
    try {
      base64Images = images.length > 0 ? await Promise.all(images.map(convertToBase64)) : [];
    } catch {
      setError('Failed to process images. Please try again.');
      return;
    }

    const response = await generate({
      business_id: selectedBusinessId,
      product_name: productForm.product_name.trim(),
      key_features: keyFeatures,
      product_images: base64Images.length > 0 ? base64Images : undefined
    });

    if (response) {
      setResult(response);
    }
  };

  const handleClearResults = () => {
    setResult(null);
    setProductForm({ product_name: '', key_features: '' });
    setImages([]);
  };

  const exportToCSV = () => {
    if (!result) return;
    const row = [
      `"${result.product_name}"`,
      `"${result.short_description.replace(/"/g, '""')}"`,
      `"${result.long_description.replace(/"/g, '""')}"`,
      `"${result.seo_title}"`,
      `"${result.seo_meta_description}"`,
      `"${result.suggested_keywords.join('; ')}"`
    ].join(',');

    const csv = `Product Name,Short Description,Long Description,SEO Title,SEO Meta Description,Keywords\n${row}`;
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `product-description-${Date.now()}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  }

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
            <h3 className="text-lg font-bold text-white mb-1">Premium Product Description Generator</h3>
            <p className="text-sm text-purple-100 leading-relaxed">
              Create reusable business profiles and generate SEO-optimized product descriptions. Costs 3 credits per generation.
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
                  setProductForm({ product_name: '', key_features: '' });
                  setImages([]);
                  setResult(null);
                  setShowNewBusinessForm(false);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                <option value="">-- Select a Profile --</option>
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.business_name} - {business.product_category}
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
                      {businesses.find((b) => b.id === selectedBusinessId).product_category}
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

      {/* Business Profile Form */}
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
                placeholder="e.g. TechAudio Store"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Product Category<span className="text-rose-500">*</span></label>
              <input
                type="text"
                value={form.product_category}
                onChange={(e) => setForm({ ...form, product_category: e.target.value })}
                placeholder="e.g. Electronics - Audio"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Target Audience<span className="text-rose-500">*</span></label>
              <textarea
                value={form.target_audience}
                onChange={(e) => { setForm({ ...form, target_audience: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                placeholder="e.g. Tech professionals and music enthusiasts"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Writing Tone<span className="text-rose-500">*</span></label>
              <div className="grid grid-cols-2 gap-2">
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

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Brand Name</label>
              <input
                type="text"
                value={form.brand_name}
                onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                placeholder="e.g. AudioTech Pro"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Price Range</label>
              <input
                type="text"
                value={form.price_range}
                onChange={(e) => setForm({ ...form, price_range: e.target.value })}
                placeholder="e.g. $50-$200"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">SEO Keywords (comma-separated, max 10)</label>
              <textarea
                value={form.seo_keywords}
                onChange={(e) => { setForm({ ...form, seo_keywords: e.target.value }); autoResize(e); }}
                onInput={autoResize}
                placeholder="wireless headphones, noise cancelling, bluetooth, premium audio"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                rows={2}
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

      {/* Results Display */}
      {result && (
        <div className="space-y-5">
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-500 rounded-xl">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-green-900">Description Generated Successfully!</h3>
                <p className="text-sm text-green-700">Your SEO-optimized product description is ready</p>
              </div>
              <button
                onClick={exportToCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-green-200 text-green-700 text-xs font-medium rounded-lg hover:bg-green-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
            </div>
          </div>

          {result.remaining !== null && (
            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-amber-100 rounded-lg">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                  </div>
                  <span className="text-sm font-medium text-slate-700">Credits Remaining</span>
                </div>
                <span className="text-lg font-bold text-purple-600">{result.remaining}</span>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-100 rounded-lg">
                  <TrendingUp className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">SEO Title</h3>
              </div>
              <CopyButton text={result.seo_title} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-lg p-3">{result.seo_title}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-purple-100 rounded-lg">
                  <Tag className="w-4 h-4 text-purple-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Meta Description</h3>
              </div>
              <CopyButton text={result.seo_meta_description} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-lg p-3">{result.seo_meta_description}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-indigo-100 rounded-lg">
                  <Package className="w-4 h-4 text-indigo-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Short Description</h3>
              </div>
              <CopyButton text={result.short_description} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-lg p-3">{result.short_description}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-green-100 rounded-lg">
                  <PenTool className="w-4 h-4 text-green-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Long Description</h3>
              </div>
              <CopyButton text={result.long_description} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 rounded-lg p-3">{result.long_description}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 bg-pink-100 rounded-lg">
                <Tag className="w-4 h-4 text-pink-600" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Suggested Keywords</h3>
              <span className="ml-auto text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded-full">
                {result.suggested_keywords.length} keywords
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {result.suggested_keywords.map((keyword, idx) => (
                <span key={idx} className="bg-gradient-to-r from-purple-100 to-pink-100 text-purple-900 px-3 py-2 rounded-lg text-xs font-semibold">
                  {keyword}
                </span>
              ))}
            </div>
          </div>

          <button
            onClick={handleClearResults}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-all"
          >
            Generate Another Description
          </button>
        </div>
      )}

      {/* Product Generation Form */}
      {!result && selectedBusinessId && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-200">
            <div className="p-1.5 bg-blue-100 rounded-lg">
              <Package className="w-4 h-4 text-blue-600" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Product Information</h3>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Product Name<span className="text-rose-500">*</span></label>
            <input
              type="text"
              value={productForm.product_name}
              onChange={(e) => setProductForm({ ...productForm, product_name: e.target.value })}
              placeholder="e.g. Wireless Bluetooth Headphones Pro Max"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Key Features<span className="text-rose-500">*</span></label>
            <p className="text-xs text-slate-500">Enter one feature per line (1-15 features)</p>
            <textarea
              value={productForm.key_features}
              onChange={(e) => { setProductForm({ ...productForm, key_features: e.target.value }); autoResize(e); }}
              onInput={autoResize}
              placeholder="Active noise cancellation&#10;40-hour battery life&#10;Bluetooth 5.3&#10;Premium comfort ear cushions"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              rows={4}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Product Images (max 10, 5MB each)</label>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleImageUpload}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-purple-50 file:text-purple-700"
            />
            {images.length > 0 && (
              <span className="text-xs text-purple-700 bg-purple-50 px-2 py-1 rounded-md inline-block">
                {images.length} image{images.length !== 1 ? 's' : ''} selected
              </span>
            )}
          </div>

          <GenerateButton
            onClick={handleGenerate}
            loading={loading}
            disabled={!productForm.product_name.trim()}
            icon={Sparkles}
            label="Generate Description (3 Credits)"
            loadingLabel="Generating Description..."
          />
        </div>
      )}
    </div>
  );
}
