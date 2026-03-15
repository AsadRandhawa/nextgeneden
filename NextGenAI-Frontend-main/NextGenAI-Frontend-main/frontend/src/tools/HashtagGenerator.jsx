import { useState } from 'react';
import { Hash } from 'lucide-react';
import { generateHashtags as generateHashtagsAPI } from '../api/tools';
import { useToolGenerator } from '../hooks/useToolGenerator';
import { useAutoResize } from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import ToolOutput from '../components/ToolOutput';
import GenerateButton from '../components/GenerateButton';

const TEXTAREA_CLASS = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';
const SELECT_CLASS = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

export default function HashtagGenerator({ userCredits, onCreditsUpdate }) {
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState('Instagram');
  const [accountSize, setAccountSize] = useState('0-10k');
  const [audience, setAudience] = useState('');

  const { output, loading, error, generate, validate } = useToolGenerator({
    apiCall: generateHashtagsAPI,
    toolName: 'hashtags',
    responseKey: 'hashtags',
    onCreditsUpdate,
    userCredits,
  });

  const autoResize = useAutoResize();

  const handleGenerate = async () => {
    const data = { topic, platform, accountSize };
    if (!validate(data, ['topic', 'platform', 'accountSize'])) return;

    await generate({
      topic: topic.trim(),
      platform,
      accountSize,
      audience: audience.trim() || 'general audience',
    });
  };

  return (
    <div className="space-y-5">
      <FormAlert message={error} variant="error" />

      <div className="space-y-3">
        {/* Post Topic/Niche */}
        <div className="space-y-1.5">
          <label htmlFor="hashtag-topic" className="block text-xs font-medium text-slate-700">
            Post topic or niche<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="hashtag-topic"
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. coffee shop, fitness, fashion, tech"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={2000}
          />
        </div>

        {/* Platform Dropdown */}
        <div className="space-y-1.5">
          <label htmlFor="hashtag-platform" className="block text-xs font-medium text-slate-700">
            Platform<span className="text-rose-500">*</span>
          </label>
          <select
            id="hashtag-platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className={SELECT_CLASS}
          >
            <option>Instagram</option>
            <option>TikTok</option>
            <option>LinkedIn</option>
            <option>Twitter/X</option>
            <option>YouTube</option>
            <option>Pinterest</option>
          </select>
        </div>

        {/* Account Size Dropdown */}
        <div className="space-y-1.5">
          <label htmlFor="hashtag-account-size" className="block text-xs font-medium text-slate-700">
            Account size<span className="text-rose-500">*</span>
          </label>
          <select
            id="hashtag-account-size"
            value={accountSize}
            onChange={(e) => setAccountSize(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="0-10k">Small: &lt;10K</option>
            <option value="10k-50k">Medium: 10K–50K</option>
            <option value="50k-100k">Large: 50K–100K</option>
            <option value="100k+">Very Large: 100K+</option>
          </select>
        </div>

        {/* Target Audience */}
        <div className="space-y-1.5">
          <label htmlFor="hashtag-audience" className="block text-xs font-medium text-slate-700">
            Target audience <span className="text-slate-400"></span>
          </label>
          <textarea
            id="hashtag-audience"
            value={audience}
            onChange={(e) => {
              setAudience(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="Target audience"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>
      </div>

      <GenerateButton
        onClick={handleGenerate}
        loading={loading}
        icon={Hash}
        label="Generate Hashtags"
        loadingLabel="Generating..."
      />

      <ToolOutput content={output} />
    </div>
  );
}
