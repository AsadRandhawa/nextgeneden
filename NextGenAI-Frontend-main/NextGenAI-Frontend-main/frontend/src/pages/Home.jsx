import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';

// Lazy-loaded tool components
const CaptionGenerator = lazy(() => import('../tools/CaptionGenerator'));
const HashtagGenerator = lazy(() => import('../tools/HashtagGenerator'));
const ContentIdeas = lazy(() => import('../tools/ContentIdeas'));
const BlogTopic = lazy(() => import('../tools/BlogTopic'));
const EmailReply = lazy(() => import('../tools/EmailReply'));
const ContentCalendar30Day = lazy(() => import('../tools/ContentCalendar30Day'));
const ProductDescriptionGenerator = lazy(() => import('../tools/ProductDescriptionGenerator'));
const RealEstateListing = lazy(() => import('../tools/RealEstateListing'));
const MarketResearch = lazy(() => import('../tools/MarketResearch'));
const VideoScriptGenerator = lazy(() => import('../tools/VideoScriptGenerator'));
const CVAgent = lazy(() => import('../tools/CVAgent'));
const AgentChat = lazy(() => import('../tools/AgentChat'));

// 1. ADD THIS LINE to load your new Eden component
const EdenGenerator = lazy(() => import('../tools/EdenGenerator')); 

// Inline loading fallback
const ToolLoading = () => (
  <div className="flex items-center justify-center py-16">
    <div className="flex flex-col items-center gap-3">
      <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
      <p className="text-sm text-slate-500">Loading tool...</p>
    </div>
  </div>
);

// Tool ID → component lookup
const TOOL_COMPONENTS = {
  cvAgent: CVAgent,
  caption: CaptionGenerator,
  hashtag: HashtagGenerator,
  ideas: ContentIdeas,
  blog: BlogTopic,
  email: EmailReply,
  calendar30: ContentCalendar30Day,
  productDescription: ProductDescriptionGenerator,
  realEstate: RealEstateListing,
  marketResearch: MarketResearch,
  videoScript: VideoScriptGenerator,
  // 2. ADD THIS LINE to link the ID to the component
  edenStudio: EdenGenerator, 
};

// Agent IDs
const AGENT_IDS = new Set([
  'virtual_assistant',
  'seo_specialist',
  'sales_strategist',
  'personal_growth_coach',
  'email_marketer',
  'ecommerce_specialist',
  'copywriter',
  'social_media_manager',
  'customer_support_assistant',
  'data_analyst',
  'recruiter',
  'business_strategist',
]);

const Home = ({ selectedTool, userCredits, onCreditsUpdate, userPlan }) => {
  const toolProps = { userCredits, onCreditsUpdate, userPlan };

  let ToolComponent;
  let extraProps = {};

  if (AGENT_IDS.has(selectedTool)) {
    ToolComponent = AgentChat;
    extraProps = { agentId: selectedTool };
  } else {
    ToolComponent = TOOL_COMPONENTS[selectedTool] || CaptionGenerator;
  }

  return (
    <Suspense fallback={<ToolLoading />}>
      <ToolComponent {...toolProps} {...extraProps} />
    </Suspense>
  );
};

export default Home;