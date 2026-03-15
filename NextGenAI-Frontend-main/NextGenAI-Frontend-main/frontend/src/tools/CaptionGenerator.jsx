import { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { generateCaption } from '../api/tools';
import useToolGenerator from '../hooks/useToolGenerator';
import useAutoResize from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import ToolOutput from '../components/ToolOutput';
import GenerateButton from '../components/GenerateButton';

const TEXTAREA_CLASS = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';
const SELECT_CLASS = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

export default function CaptionGenerator({ userCredits, onCreditsUpdate }) {
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState('Instagram');
  const [tone, setTone] = useState('');
  const [keywords, setKeywords] = useState('');
  const autoResize = useAutoResize();

  const { output, loading, error, generate, validate } = useToolGenerator({
    apiCall: generateCaption,
    toolName: 'Caption',
    responseKey: 'captions',
    onCreditsUpdate,
    userCredits,
  });

  const handleGenerate = () => {
    if (!validate({ topic, platform, tone }, ['topic', 'platform', 'tone'])) return;

    generate({
      topic: topic.trim(),
      platform,
      tone: tone.trim(),
      keywords: keywords.trim() || null,
    });
  };

  return (
    <div className="space-y-5">
      <FormAlert message={error} />

      <div className="space-y-3">
        <div className="space-y-1.5">
          <label htmlFor="caption-topic" className="block text-xs font-medium text-slate-700">
            Post topic<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="caption-topic"
            value={topic}
            onChange={(e) => { setTopic(e.target.value); autoResize(e); }}
            onInput={autoResize}
            placeholder="What are you posting about?"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={2000}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="caption-platform" className="block text-xs font-medium text-slate-700">
            Platform<span className="text-rose-500">*</span>
          </label>
          <select
            id="caption-platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className={SELECT_CLASS}
          >
            <option>Instagram</option>
            <option>Facebook</option>
            <option>LinkedIn</option>
            <option>Twitter/X</option>
            <option>TikTok</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="caption-tone" className="block text-xs font-medium text-slate-700">
            Tone & style<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="caption-tone"
            value={tone}
            onChange={(e) => { setTone(e.target.value); autoResize(e); }}
            onInput={autoResize}
            placeholder="e.g. friendly, casual, professional, funny"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="caption-keywords" className="block text-xs font-medium text-slate-700">
            Keywords, hashtags or call-to-action <span className="text-slate-400">(optional)</span>
          </label>
          <textarea
            id="caption-keywords"
            value={keywords}
            onChange={(e) => { setKeywords(e.target.value); autoResize(e); }}
            onInput={autoResize}
            placeholder="Keywords, hashtags or CTA (optional)"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={1000}
          />
        </div>
      </div>

      <GenerateButton
        onClick={handleGenerate}
        loading={loading}
        icon={MessageSquare}
        label="Generate Captions"
      />

      <ToolOutput content={output} />
    </div>
  );
}
