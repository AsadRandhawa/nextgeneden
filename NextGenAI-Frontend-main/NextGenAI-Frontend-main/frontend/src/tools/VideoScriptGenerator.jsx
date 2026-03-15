import { useState, useEffect } from 'react';
import { Loader2, Clapperboard, Crown, FileText, Film, Music2, Hash, Lightbulb, Plus, Edit2, Trash2, Download } from 'lucide-react';
import { generateVideoScript, createVideoScriptProfile, listVideoScriptProfiles, updateVideoScriptProfile, deleteVideoScriptProfile } from '../api/tools';
import CopyButton from '../components/CopyButton';
import useToolGenerator from '../hooks/useToolGenerator';
import useAutoResize from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import GenerateButton from '../components/GenerateButton';

export default function VideoScriptGenerator({ onCreditsUpdate, userPlan }) {
  const videoTypeOptions = [
    'Short-Form (TikTok, YouTube Shorts, Instagram Reels)',
    'Long-Form (YouTube Video)',
    'Hook Generator Only'
  ];

  const videoStyleOptions = ['Educational', 'Entertaining', 'Promotional', 'Storytelling', 'Tutorial', 'Review', 'Vlog'];

  // Profile Management State
  const [profiles, setProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState(null);
  const [showNewProfileForm, setShowNewProfileForm] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState(null);
  const [loadingProfiles, setLoadingProfiles] = useState(false);

  // Form State
  const [form, setForm] = useState({
    profile_name: '',
    video_type: videoTypeOptions[0],
    topic: '',
    video_style: videoStyleOptions[0],
    target_audience: '',
    video_length: '60 seconds',
    key_points: '',
    tone: '',
    call_to_action: '',
    brand_name: '',
    additional_notes: ''
  });

  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  const autoResize = useAutoResize();

  const { loading, error, setError, generate } = useToolGenerator({
    apiCall: generateVideoScript,
    toolName: 'Video Script',
    responseKey: 'script',
    onCreditsUpdate,
  });

  // Load profiles on component mount
  useEffect(() => {
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    setLoadingProfiles(true);
    try {
      const response = await listVideoScriptProfiles();

      // Handle different response formats
      let profileList = [];
      if (Array.isArray(response)) {
        profileList = response;
      } else if (response && response.data && Array.isArray(response.data)) {
        profileList = response.data;
      } else if (response && typeof response === 'object') {
        profileList = [response];
      }

      setProfiles(profileList);

      // Auto-select first profile if available
      if (profileList.length > 0) {
        setSelectedProfileId(profileList[0].id);
      } else {
        setSelectedProfileId(null);
      }
    } catch (err) {
      const errorMessage = err.message || 'Unable to load your profiles';
      setError(`Could not load profiles. ${errorMessage}. Please refresh the page.`);
      setProfiles([]);
      setSelectedProfileId(null);
    } finally {
      setLoadingProfiles(false);
    }
  };

  const resetForm = () => {
    setForm({
      profile_name: '',
      video_type: videoTypeOptions[0],
      topic: '',
      video_style: videoStyleOptions[0],
      target_audience: '',
      video_length: '60 seconds',
      key_points: '',
      tone: '',
      call_to_action: '',
      brand_name: '',
      additional_notes: ''
    });
    setEditingProfileId(null);
    setShowNewProfileForm(false);
    setResult(null);
  };

  const populateFormFromProfile = (profile) => {
    setForm({
      profile_name: profile.profile_name || '',
      video_type: profile.video_type || videoTypeOptions[0],
      topic: profile.topic || '',
      video_style: profile.video_style || videoStyleOptions[0],
      target_audience: profile.target_audience || '',
      video_length: profile.video_length || '60 seconds',
      key_points: profile.key_points ? profile.key_points.join('\n') : '',
      tone: profile.tone || '',
      call_to_action: profile.call_to_action || '',
      brand_name: profile.brand_name || '',
      additional_notes: profile.additional_notes || ''
    });
  };

  const startEditProfile = (profile) => {
    setEditingProfileId(profile.id);
    populateFormFromProfile(profile);
    setShowNewProfileForm(true);
  };

  const saveProfile = async () => {
    // Validation
    if (!form.profile_name.trim()) {
      setError('⚠️ Profile name is required. Please enter a name for this profile.');
      return;
    }
    if (!form.topic.trim()) {
      setError('⚠️ Topic is required. Please enter what your video is about.');
      return;
    }
    if (form.topic.trim().length > 200) {
      setError('⚠️ Topic is too long. Please keep it under 200 characters.');
      return;
    }
    if (!form.target_audience.trim()) {
      setError('⚠️ Target audience is required. Please describe who your video is for.');
      return;
    }
    if (form.target_audience.trim().length > 300) {
      setError('⚠️ Target audience description is too long. Please keep it under 300 characters.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      const keyPointsArray = form.key_points
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10);

      const payload = {
        profile_name: form.profile_name.trim(),
        video_type: form.video_type,
        topic: form.topic.trim(),
        video_style: form.video_style,
        target_audience: form.target_audience.trim(),
        video_length: form.video_length?.trim() || undefined,
        key_points: keyPointsArray.length > 0 ? keyPointsArray : undefined,
        tone: form.tone?.trim() || undefined,
        call_to_action: form.call_to_action?.trim() || undefined,
        brand_name: form.brand_name?.trim() || undefined,
        additional_notes: form.additional_notes?.trim() || undefined,
      };

      if (editingProfileId) {
        // Update existing profile
        await updateVideoScriptProfile(editingProfileId, payload);
      } else {
        // Create new profile
        await createVideoScriptProfile(payload);
      }

      // Reload profiles
      await loadProfiles();
      resetForm();
      setError('');
    } catch (err) {
      let errorMessage = 'Unable to save your profile. Please try again.';
      if (err.message) {
        if (err.message.includes('duplicate') || err.message.includes('already exists')) {
          errorMessage = '⚠️ A profile with this name already exists. Please use a different name.';
        } else if (err.statusText === 'Serialization Error') {
          errorMessage = '⚠️ Invalid characters in your input. Please check your text and remove any special symbols.';
        } else {
          errorMessage = `Unable to save profile: ${err.message}`;
        }
      }
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const deleteProfile = async (profileId) => {
    if (!window.confirm('Are you sure you want to delete this profile?')) return;

    setSaving(true);
    try {
      await deleteVideoScriptProfile(profileId);
      await loadProfiles();
      setError('');
    } catch (err) {
      const errorMessage = err.message || 'Unable to delete this profile';
      setError(`Could not delete profile. ${errorMessage}. Please try again.`);
    } finally {
      setSaving(false);
    }
  }

  const handleGenerateScript = async () => {
    if (!selectedProfileId) {
      setError('⚠️ No profile selected. Please select an existing profile or create a new one first.');
      return;
    }

    const response = await generate({ business_id: selectedProfileId });
    if (response) {
      setResult(response);
    }
  };

  // Export script to text file
  const exportScript = () => {
    if (!result) return;

    const content = `VIDEO SCRIPT: ${result.topic}
Profile: ${result.profile_name}
Type: ${result.video_type}
Duration: ${result.estimated_duration}

=== HOOK (3-5 SECONDS) ===
${result.hook}

=== FULL SCRIPT ===
${result.script}

=== VISUAL SUGGESTIONS ===
${result.visual_suggestions.map((s, i) => `${i + 1}. ${s}`).join('\n')}

=== MUSIC MOOD ===
${result.music_mood}

=== HASHTAGS ===
${result.hashtags.join(' ')}

=== POSTING TIPS ===
${result.posting_tips.map((t, i) => `${i + 1}. ${t}`).join('\n')}
`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `video-script-${Date.now()}.txt`;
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
            <h3 className="text-lg font-bold text-white mb-1">Premium Video Script Generator</h3>
            <p className="text-sm text-purple-100 leading-relaxed">
              Create platform-optimized scripts with hooks, visuals, music, and hashtags. Costs 3 credits per generation.
            </p>
          </div>
        </div>
      </div>

      {/* Error Message */}
      <FormAlert message={error} />

      {/* Profile Selection & Management */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Select Profile</h3>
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
            {/* Dropdown for Profile Selection */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Choose a profile to generate script</label>
              <select
                value={selectedProfileId || ''}
                onChange={(e) => setSelectedProfileId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              >
                <option value="">-- Select a Profile --</option>
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.profile_name} - {profile.topic}
                  </option>
                ))}
              </select>
            </div>

            {/* Selected Profile Details */}
            {selectedProfileId && profiles.find(p => p.id === selectedProfileId) && (
              <div className="p-4 rounded-lg bg-purple-50 border border-purple-200">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-purple-900">
                      {profiles.find(p => p.id === selectedProfileId).profile_name}
                    </p>
                    <p className="text-xs text-purple-700 mt-1">
                      {profiles.find(p => p.id === selectedProfileId).topic}
                    </p>
                    <p className="text-xs text-purple-600 mt-1">
                      {profiles.find(p => p.id === selectedProfileId).video_type}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                    <button
                      onClick={() => startEditProfile(profiles.find(p => p.id === selectedProfileId))}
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

      {/* Result Section */}
      {result && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl border border-purple-200 p-5 shadow-sm">
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-xs font-medium text-purple-600 uppercase tracking-wide">Generated Script</p>
                <h2 className="text-base font-semibold text-slate-900 mt-1">{result.topic}</h2>
              </div>
              <button
                onClick={exportScript}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
            </div>
          </div>

          {/* Hook Section */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clapperboard className="w-5 h-5 text-purple-600" />
                <h2 className="text-base font-semibold text-slate-900">Hook</h2>
                <span className="text-xs text-slate-500 font-medium">(0:00-0:03)</span>
              </div>
              <CopyButton text={result.hook} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{result.hook}</p>
          </div>

          {/* Full Script Section */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">Full Script</h2>
              </div>
              <CopyButton text={result.script} />
            </div>
            <div className="bg-slate-50 rounded-lg p-4 max-h-96 overflow-y-auto">
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-mono">{result.script}</p>
            </div>
          </div>

          {/* Visual Suggestions */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Film className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">Visual Suggestions</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2">
              {(result.visual_suggestions || []).map((v, i) => (
                <li key={i} className="text-sm text-slate-700">{v}</li>
              ))}
            </ul>
          </div>

          {/* Music Mood */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Music2 className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-semibold text-slate-900">Music Mood</h2>
            </div>
            <p className="text-sm text-slate-700">{result.music_mood}</p>
          </div>

          {/* Hashtags */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Hash className="w-5 h-5 text-purple-600" />
                <h2 className="text-base font-semibold text-slate-900">Hashtags</h2>
              </div>
              <CopyButton text={result.hashtags.join(' ')} />
            </div>
            <div className="flex flex-wrap gap-2">
              {(result.hashtags || []).map((h, i) => (
                <span key={i} className="px-2.5 py-1 rounded-lg bg-purple-100 text-purple-700 text-xs font-medium">
                  {h}
                </span>
              ))}
            </div>
          </div>

          {/* Posting Tips */}
          <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-200 p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-semibold text-slate-900">Posting Tips</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2">
              {(result.posting_tips || []).map((t, i) => (
                <li key={i} className="text-sm text-slate-700">{t}</li>
              ))}
            </ul>
          </div>

          {/* Duration and Credits */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-lg bg-indigo-50 border border-indigo-200">
              <p className="text-xs font-medium text-indigo-600 uppercase tracking-wide">Duration</p>
              <p className="text-base font-semibold text-indigo-900 mt-1">{result.estimated_duration}</p>
            </div>
            {result.remaining !== null && (
              <div className="p-4 rounded-lg bg-purple-50 border border-purple-200">
                <p className="text-xs font-medium text-purple-600 uppercase tracking-wide">Credits Remaining</p>
                <p className="text-base font-semibold text-purple-900 mt-1">{result.remaining}</p>
              </div>
            )}
          </div>

          <button
            onClick={() => setResult(null)}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-all"
          >
            Generate Another Script
          </button>
        </div>
      )}

      {/* Profile Form Modal */}
      {showNewProfileForm && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingProfileId ? 'Edit Profile' : 'Create New Profile'}
            </h3>
            <button
              onClick={resetForm}
              className="text-slate-500 hover:text-slate-700"
            >
              ✕
            </button>
          </div>

          <div className="space-y-4">
            {/* Profile Name */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Profile Name<span className="text-rose-500">*</span></label>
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
                <label className="block text-xs font-medium text-slate-700">Video Type<span className="text-rose-500">*</span></label>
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
                <label className="block text-xs font-medium text-slate-700">Video Style<span className="text-rose-500">*</span></label>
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
              <label className="block text-xs font-medium text-slate-700">Topic/Title<span className="text-rose-500">*</span></label>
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
              <label className="block text-xs font-medium text-slate-700">Target Audience<span className="text-rose-500">*</span></label>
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

      {/* Generate Script Button */}
      {!showNewProfileForm && !result && profiles.length > 0 && (
        <GenerateButton
          onClick={handleGenerateScript}
          loading={loading}
          disabled={!selectedProfileId}
          icon={Clapperboard}
          label="Generate Video Script"
          loadingLabel="Generating Your Script..."
        />
      )}
    </div>
  );
}
