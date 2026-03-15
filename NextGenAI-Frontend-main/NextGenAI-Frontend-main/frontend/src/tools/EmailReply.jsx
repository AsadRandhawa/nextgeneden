import { useState } from 'react';
import { Mail } from 'lucide-react';
import { generateEmailReply } from '../api/tools';
import { useToolGenerator } from '../hooks/useToolGenerator';
import { useAutoResize } from '../hooks/useAutoResize';
import FormAlert from '../components/FormAlert';
import ToolOutput from '../components/ToolOutput';
import GenerateButton from '../components/GenerateButton';

const TEXTAREA_CLASS = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

export default function EmailReplyGenerator({ userCredits, onCreditsUpdate }) {
  const [emailText, setEmailText] = useState('');
  const [tone, setTone] = useState('');
  const [goal, setGoal] = useState('');
  const [points, setPoints] = useState('');
  const [urgency, setUrgency] = useState('');

  const { output, loading, error, generate, validate } = useToolGenerator({
    apiCall: generateEmailReply,
    toolName: 'email reply',
    responseKey: 'email_replies',
    onCreditsUpdate,
    userCredits,
  });

  const autoResize = useAutoResize();

  const handleGenerate = async () => {
    const data = { emailText, tone, goal };
    if (!validate(data, ['emailText', 'tone', 'goal'])) return;

    await generate({
      emailContent: emailText.trim(),
      tone: tone.trim(),
      goal: goal.trim(),
      points: points.trim() || null,
      urgency: urgency.trim() || null,
    });
  };

  return (
    <div className="space-y-5">
      <FormAlert message={error} variant="error" />

      <div className="space-y-3">
        {/* Email Text */}
        <div className="space-y-1.5">
          <label htmlFor="email-text" className="block text-xs font-medium text-slate-700">
            Email you received<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="email-text"
            value={emailText}
            onChange={(e) => {
              setEmailText(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="Paste the email or key points"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={2000}
          />
        </div>

        {/* Desired Tone */}
        <div className="space-y-1.5">
          <label htmlFor="email-tone" className="block text-xs font-medium text-slate-700">
            Desired tone<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="email-tone"
            value={tone}
            onChange={(e) => {
              setTone(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. professional, friendly, formal, casual"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>

        {/* Response Goal */}
        <div className="space-y-1.5">
          <label htmlFor="email-goal" className="block text-xs font-medium text-slate-700">
            Response goal<span className="text-rose-500">*</span>
          </label>
          <textarea
            id="email-goal"
            value={goal}
            onChange={(e) => {
              setGoal(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. accept, decline, request info, follow up"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>

        {/* Specific Points */}
        <div className="space-y-1.5">
          <label htmlFor="email-points" className="block text-xs font-medium text-slate-700">
            Points to include <span className="text-slate-400">(optional)</span>
          </label>
          <textarea
            id="email-points"
            value={points}
            onChange={(e) => {
              setPoints(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="Points to include (optional)"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={1000}
          />
        </div>

        {/* Urgency Level */}
        <div className="space-y-1.5">
          <label htmlFor="email-urgency" className="block text-xs font-medium text-slate-700">
            Urgency level <span className="text-slate-400">(optional)</span>
          </label>
          <textarea
            id="email-urgency"
            value={urgency}
            onChange={(e) => {
              setUrgency(e.target.value);
              autoResize(e);
            }}
            onInput={autoResize}
            placeholder="e.g. urgent, normal, no rush (optional)"
            className={TEXTAREA_CLASS}
            rows={1}
            maxLength={500}
          />
        </div>
      </div>

      <GenerateButton
        onClick={handleGenerate}
        loading={loading}
        icon={Mail}
        label="Generate Email Reply"
        loadingLabel="Generating..."
      />

      <ToolOutput content={output} />
    </div>
  );
}
