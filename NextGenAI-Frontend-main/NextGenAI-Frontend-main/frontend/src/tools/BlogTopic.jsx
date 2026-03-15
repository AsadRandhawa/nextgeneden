import { useState } from 'react';
import { FileText } from 'lucide-react';
import { generateBlogTopics } from '../api/tools';
import { useToolGenerator } from '../hooks/useToolGenerator';
import { useAutoResize } from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import ToolOutput from '../components/ToolOutput';
import GenerateButton from '../components/GenerateButton';

const TEXTAREA_CLASS = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

export default function BlogTopicGenerator({ userCredits, onCreditsUpdate }) {
  const [niche, setNiche] = useState('');
  const [audience, setAudience] = useState('');
  const [goal, setGoal] = useState('');
  const [themes, setThemes] = useState('');

  const { output, loading, error, generate, validate } = useToolGenerator({
    apiCall: generateBlogTopics,
    toolName: 'blog topics',
    responseKey: 'blog_topics',
    onCreditsUpdate,
    userCredits,
  });

  const autoResize = useAutoResize();

  const handleGenerate = async () => {
    const data = { niche, audience, goal };
    if (!validate(data, ['niche', 'audience', 'goal'])) return;

    await generate({
      niche: niche.trim(),
      audience: audience.trim(),
      goal: goal.trim(),
      themes: themes.trim() || null,
    });
  };

  return (
    <div className="space-y-5">
      <FormAlert message={error} variant="error" />

      <div className="space-y-3">
        {/* Niche/Industry */}
        <div className="space-y-1.5">
          <label htmlFor="blog-niche" className="block text-xs font-medium text-slate-700">
            Niche or website topic<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="blog-niche"
            value={niche}
            onChange={(e) => {
              setNiche(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. finance, marketing, skincare"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={2000}
          />
        </div>

        {/* Target Audience */}
        <div className="space-y-1.5">
          <label htmlFor="blog-audience" className="block text-xs font-medium text-slate-700">
            Target audience<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="blog-audience"
            value={audience}
            onChange={(e) => {
              setAudience(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="Target audience (role, level, problems)"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>

        {/* Content Goal */}
        <div className="space-y-1.5">
          <label htmlFor="blog-goal" className="block text-xs font-medium text-slate-700">
            Content goal<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="blog-goal"
            value={goal}
            onChange={(e) => {
              setGoal(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. rank for keywords, generate leads, build authority"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>

        {/* Specific Themes/Topics (Optional) */}
        <div className="space-y-1.5">
          <label htmlFor="blog-themes" className="block text-xs font-medium text-slate-700">
            Themes or angles <span className="text-slate-400">(optional)</span>
          </label>
          <textarea
            id="blog-themes"
            value={themes}
            onChange={(e) => {
              setThemes(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="Specific themes or topics (optional)"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={1000}
          />
        </div>
      </div>

      <GenerateButton
        onClick={handleGenerate}
        loading={loading}
        icon={FileText}
        label="Generate Blog Topics"
        loadingLabel="Generating..."
      />

      <ToolOutput content={output} />
    </div>
  );
}
