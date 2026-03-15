import { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { generateContentIdeas } from '../api/tools';
import { useToolGenerator } from '../hooks/useToolGenerator';
import { useAutoResize } from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import ToolOutput from '../components/ToolOutput';
import GenerateButton from '../components/GenerateButton';

const TEXTAREA_CLASS = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';
const SELECT_CLASS = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

export default function ContentIdeasGenerator({ userCredits, onCreditsUpdate }) {
  const [niche, setNiche] = useState('');
  const [platform, setPlatform] = useState('TikTok');
  const [audience, setAudience] = useState('');
  const [goal, setGoal] = useState('');

  const { output, loading, error, generate, validate } = useToolGenerator({
    apiCall: generateContentIdeas,
    toolName: 'content ideas',
    responseKey: 'content_ideas',
    onCreditsUpdate,
    userCredits,
  });

  const autoResize = useAutoResize();

  const handleGenerate = async () => {
    const data = { niche, platform, audience, goal };
    if (!validate(data, ['niche', 'platform', 'audience', 'goal'])) return;

    await generate({
      niche: niche.trim(),
      platforms: platform,
      audience: audience.trim(),
      goal: goal.trim(),
    });
  };

  return (
    <div className="space-y-5">
      <FormAlert message={error} variant="error" />

      <div className="space-y-3">
        {/* Niche/Industry */}
        <div className="space-y-1.5">
          <label htmlFor="content-niche" className="block text-xs font-medium text-slate-700">
            Niche or industry<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="content-niche"
            value={niche}
            onChange={(e) => {
              setNiche(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. fashion, fitness, SaaS, tech"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={2000}
          />
        </div>

        {/* Platform Dropdown */}
        <div className="space-y-1.5">
          <label htmlFor="content-platform" className="block text-xs font-medium text-slate-700">
            Primary platform<span className="text-rose-500">*</span>
          </label>
          <select
            id="content-platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className={SELECT_CLASS}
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
          <label htmlFor="content-audience" className="block text-xs font-medium text-slate-700">
            Target audience<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="content-audience"
            value={audience}
            onChange={(e) => {
              setAudience(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. busy moms, entrepreneurs, students"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>

        {/* Primary Content Goal */}
        <div className="space-y-1.5">
          <label htmlFor="content-goal" className="block text-xs font-medium text-slate-700">
            Primary content goal<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="content-goal"
            value={goal}
            onChange={(e) => {
              setGoal(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. grow followers, drive sales, build authority"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>
      </div>

      <GenerateButton
        onClick={handleGenerate}
        loading={loading}
        icon={Lightbulb}
        label="Generate Content Ideas"
        loadingLabel="Generating..."
      />

      <ToolOutput content={output} />
    </div>
  );
}
