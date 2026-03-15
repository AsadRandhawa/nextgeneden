/**
 * @deprecated This file is unused dead code (not imported anywhere).
 * It can be safely deleted.
 */
import CaptionGenerator from '../tools/CaptionGenerator';

export default function ToolsView({ userCredits, onCreditsUpdate, userPlan }) {
  return <CaptionGenerator userCredits={userCredits} onCreditsUpdate={onCreditsUpdate} userPlan={userPlan} />;
}
