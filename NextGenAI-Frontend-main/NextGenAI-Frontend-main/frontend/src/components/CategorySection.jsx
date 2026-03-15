import { motion } from "framer-motion";
import { Button } from "../components/ui/button";
import { Coins, Star, Wand2, Briefcase, Bot, ArrowRight, Sparkles } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { getCurrentUser } from "../api/auth";

// Images for content/business tools (Unsplash - stable URLs)
const CONTENT_IMAGES = {
  "AI Image and Video Generator": "https://images.unsplash.com/photo-1716637644831-e046c73be197?q=80&w=1974&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D", // Added a cool 3D abstract image for Eden
  "Social Media Caption Generator": "https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=400&q=80",
  "Hashtag Generator": "https://images.unsplash.com/photo-1611162616305-c69b3fa7fbe0?w=400&q=80",
  "Content Ideas Generator": "https://images.unsplash.com/photo-1557804506-669a67965ba0?w=400&q=80",
  "Blog Topic & SEO Keywords": "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=400&q=80",
  "30-Day Content Calendar": "https://images.unsplash.com/photo-1506784365847-bbad939e9335?w=400&q=80",
};
const BUSINESS_IMAGES = {
  "Email Reply Assistant": "https://images.unsplash.com/photo-1557200134-90327ee9fafa?w=400&q=80",
  "Product Description Generator": "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400&q=80",
  "Real Estate Listing Generator": "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=400&q=80",
  "Market Research Generator": "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&q=80",
  "YouTube & TikTok Script Generator": "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=400&q=80",
};

const contentTools = [
  // Added Eden right at the top so it's the first card they see!
  { name: "AI Image and Video Generator", description: "Generate high-fidelity videos and images using our advanced AI models.", credits: 10, emoji: "🎨", image: CONTENT_IMAGES["AI Image and Video Generator"] },
  { name: "Social Media Caption Generator", description: "Create engaging captions for any social platform in seconds.", credits: 2, emoji: "📱", image: CONTENT_IMAGES["Social Media Caption Generator"] },
  { name: "Hashtag Generator", description: "Get trending, niche-specific hashtags to boost visibility.", credits: 2, emoji: "#️⃣", image: CONTENT_IMAGES["Hashtag Generator"] },
  { name: "Content Ideas Generator", description: "Never run out of fresh content ideas for your audience.", credits: 2, emoji: "💡", image: CONTENT_IMAGES["Content Ideas Generator"] },
  { name: "Blog Topic & SEO Keywords", description: "Generate blog topics with high-ranking SEO keywords.", credits: 2, emoji: "📝", image: CONTENT_IMAGES["Blog Topic & SEO Keywords"] },
  { name: "30-Day Content Calendar", description: "Plan a full month of content across all channels.", credits: 3, premium: true, emoji: "📅", image: CONTENT_IMAGES["30-Day Content Calendar"] },
];

const businessTools = [
  { name: "Email Reply Assistant", description: "Craft professional email responses instantly.", credits: 2, emoji: "✉️", image: BUSINESS_IMAGES["Email Reply Assistant"] },
  { name: "Product Description Generator", description: "Write compelling product descriptions that convert.", credits: 3, premium: true, emoji: "🏷️", image: BUSINESS_IMAGES["Product Description Generator"] },
  { name: "Real Estate Listing Generator", description: "Create professional real estate listings effortlessly.", credits: 3, premium: true, emoji: "🏠", image: BUSINESS_IMAGES["Real Estate Listing Generator"] },
  { name: "Market Research Generator", description: "Generate comprehensive market research reports.", credits: 3, premium: true, emoji: "📊", image: BUSINESS_IMAGES["Market Research Generator"] },
  { name: "YouTube & TikTok Script Generator", description: "Write viral video scripts with hooks and CTAs.", credits: 3, premium: true, emoji: "🎬", image: BUSINESS_IMAGES["YouTube & TikTok Script Generator"] },
];

// Agent images from public/assets (filenames match exactly)
const agentImage = (filename) => `/assets/${encodeURIComponent(filename)}`;

const agents = [
  { name: "Virtual Assistant", description: "Your AI-powered personal assistant for daily tasks.", featured: true, emoji: "🤖", image: agentImage("Virtual Assistant.png") },
  { name: "SEO Specialist", description: "Optimize your content for search engine rankings.", featured: true, emoji: "🔍", image: agentImage("SEO Specialist.png") },
  { name: "Personal Growth Coach", description: "AI coaching for personal and professional growth.", featured: true, emoji: "🚀", image: agentImage("Personal Growth Coach.png") },
  { name: "Sales Strategist", description: "Develop winning sales strategies and pitches.", emoji: "📈", image: agentImage("Sales Strategist.png") },
  { name: "Email Marketer", description: "Create high-converting email campaigns.", emoji: "📧", image: agentImage("Email Marketer.png") },
  { name: "Ecommerce Specialist", description: "Optimize your online store performance.", emoji: "🛒", image: agentImage("Ecommerce Specialist.png") },
  { name: "Copywriter", description: "Generate persuasive copy for any medium.", emoji: "✍️", image: agentImage("Copywriter.png") },
  { name: "Social Media Manager", description: "Plan and manage your social media presence.", emoji: "📣", image: agentImage("Social Media Manager.png") },
  { name: "Customer Support Assistant", description: "Handle customer inquiries professionally.", emoji: "🎧", image: agentImage("Customer Support Assistant.png") },
  { name: "Data Analyst", description: "Turn raw data into actionable insights.", emoji: "📉", image: agentImage("Data Analyst.png") },
  { name: "Recruiter", description: "Streamline hiring with AI-powered recruitment.", emoji: "👤", image: agentImage("Recruiter.png") },
  { name: "Business Strategist", description: "Get strategic advice for business growth.", emoji: "🎯", image: agentImage("Business Strategist.png") },
];

const fadeUp = {
  hidden: { opacity: 0, y: 32, scale: 0.96 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.5, delay: i * 0.06, ease: "easeOut" },
  }),
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.06 },
  },
};

const ToolCard = ({ tool, index, onStart, isBusy, isChecking }) => (
  <motion.div
    custom={index}
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, margin: "-30px" }}
    variants={fadeUp}
    whileHover={{ y: -6, transition: { duration: 0.2 } }}
    className="bg-card rounded-2xl border border-border/50 overflow-hidden card-shadow hover:card-shadow-hover transition-shadow duration-300 flex flex-col group relative"
  >
    <div className="absolute inset-0 bg-gradient-to-br from-accent/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl pointer-events-none z-10" />
    {/* Image on top */}
    <div className="relative w-full h-44 sm:h-48 bg-secondary overflow-hidden rounded-t-2xl">
      <img
        src={tool.image}
        alt=""
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
      />
      {tool.premium && (
        <motion.span
          whileHover={{ scale: 1.1 }}
          className="absolute top-3 right-3 inline-flex items-center gap-1.5 bg-premium/90 text-white px-2.5 py-1 rounded-full text-xs font-semibold shrink-0"
        >
          <Star className="w-3.5 h-3.5" /> Premium
        </motion.span>
      )}
    </div>
    <div className="relative p-6 flex flex-col flex-1">
      <h4 className="font-semibold text-foreground text-base leading-tight mb-2">{tool.name}</h4>
      <p className="text-muted-foreground text-sm mb-5 flex-1 leading-relaxed">{tool.description}</p>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground bg-secondary px-3 py-1.5 rounded-full">
          <Coins className="w-4 h-4 text-accent" /> {tool.credits} Credits
        </span>
        <Button size="sm" className="rounded-xl text-sm h-9 px-4 group-hover:shadow-md transition-shadow" onClick={onStart} disabled={isBusy}>
          {isChecking ? "Checking..." : <>Use Tool <ArrowRight className="w-4 h-4 ml-1" /></>}
        </Button>
      </div>
    </div>
  </motion.div>
);

const AgentCard = ({ agent, index, onStart, isBusy, isChecking }) => (
  <motion.div
    custom={index}
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, margin: "-30px" }}
    variants={fadeUp}
    whileHover={{ y: -6, transition: { duration: 0.2 } }}
    className={`bg-card rounded-2xl overflow-hidden card-shadow hover:card-shadow-hover transition-shadow duration-300 flex flex-col group relative ${
      agent.featured ? "border-2 border-agent/30 ring-1 ring-agent/5" : "border border-border/50"
    }`}
  >
    {agent.featured && (
      <div className="absolute top-0 right-0 w-20 h-20 bg-agent/5 rounded-bl-full pointer-events-none z-10" />
    )}
    {/* Image on top */}
    <div className="relative w-full h-44 sm:h-52 bg-agent/10 overflow-hidden rounded-t-2xl">
      <img
        src={agent.image}
        alt=""
        className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
      />
      {agent.featured && (
        <motion.span
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute top-3 right-3 inline-flex items-center gap-1.5 bg-accent/90 text-white px-2.5 py-1 rounded-full text-xs font-semibold"
        >
          <Star className="w-3.5 h-3.5" /> Featured
        </motion.span>
      )}
    </div>
    <div className="relative p-6 flex flex-col flex-1">
      <div className="mb-2">
        <h4 className="font-semibold text-foreground text-base">{agent.name}</h4>
        <span className="text-sm text-agent font-medium">AI Agent</span>
      </div>
      <p className="text-muted-foreground text-sm mb-5 flex-1 leading-relaxed">{agent.description}</p>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground bg-secondary px-3 py-1.5 rounded-full">
          <Coins className="w-4 h-4 text-accent" /> 5 Credits / session
        </span>
        <Button size="sm" variant="outline" className="rounded-xl text-sm h-9 px-4 border-agent/30 text-agent hover:bg-agent/5" onClick={onStart} disabled={isBusy}>
          {isChecking ? "Checking..." : "Start Session"}
        </Button>
      </div>
    </div>
  </motion.div>
);

const SectionHeader = ({ icon: Icon, title, subtitle, id }) => (
  <div id={id} className="text-center mb-14 scroll-mt-24">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    >
      <motion.div
        initial={{ scale: 0.9 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true }}
        className="inline-flex items-center gap-2 bg-primary/5 text-primary px-5 py-2 rounded-full text-sm font-medium mb-5 border border-primary/10"
      >
        <Icon className="w-4 h-4" />
        {title}
      </motion.div>
      <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground mb-4 tracking-tight">{title}</h2>
      <p className="text-muted-foreground text-lg max-w-2xl mx-auto">{subtitle}</p>
    </motion.div>
  </div>
);

const HorizontalSlider = ({ children }) => {
  const ref = useRef(null);
  return (
    <div className="relative">
      <div
        ref={ref}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 scrollbar-hide md:grid md:grid-cols-3 lg:grid-cols-4 md:overflow-visible"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {children}
      </div>
    </div>
  );
};

const CategorySection = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeActionId, setActiveActionId] = useState(null);
  const navigate = useNavigate();
  const isBusy = activeActionId !== null;

  const handleStart = async (actionId) => {
    if (isBusy) {
      return;
    }

    setActiveActionId(actionId);

    try {
      await getCurrentUser({ silent: true });
      navigate("/dashboard");
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        navigate("/login");
        return;
      }

      toast.error("Unable to verify session right now. Please try again.");
    } finally {
      setActiveActionId(null);
    }
  };

  useEffect(() => {
    const handler = (e) => {
      const q = e?.detail?.query ?? "";
      setSearchQuery(q);
    };
    window.addEventListener("nxtgen-search", handler);
    return () => window.removeEventListener("nxtgen-search", handler);
  }, []);

  const matchesQuery = (text) => {
    if (!searchQuery) return true;
    return (text ?? "").toLowerCase().includes(searchQuery.trim().toLowerCase());
  };

  const filteredContentTools = contentTools.filter(t => matchesQuery(t.name) || matchesQuery(t.description));
  const filteredBusinessTools = businessTools.filter(t => matchesQuery(t.name) || matchesQuery(t.description));
  const filteredAgents = agents.filter(a => matchesQuery(a.name) || matchesQuery(a.description));

  return (
    <>
      {/* Content Creation Tools */}
      <section id="tools" className="py-24 scroll-mt-20">
        <div className="container mx-auto px-4 lg:px-8">
          <SectionHeader
            icon={Wand2}
            title="Content Creation Tools"
            subtitle="Generate engaging content across all platforms with AI-powered tools."
            id="content-tools"
          />
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            {filteredContentTools.length > 0 ? (
              filteredContentTools.map((tool, i) => (
                <ToolCard
                  key={tool.name}
                  tool={tool}
                  index={i}
                  onStart={() => handleStart(`content-${tool.name}`)}
                  isBusy={isBusy}
                  isChecking={activeActionId === `content-${tool.name}`}
                />
              ))
            ) : (
              <div className="col-span-full text-center text-muted-foreground">No matching tools found.</div>
            )}
          </motion.div>
        </div>
      </section>

      {/* Business Tools */}
      <section className="py-24 gradient-surface relative">
        <div className="absolute inset-0 opacity-[0.02]" style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)',
          backgroundSize: '32px 32px'
        }} />
        <div className="container mx-auto px-4 lg:px-8 relative">
          <SectionHeader
            icon={Briefcase}
            title="Business Tools"
            subtitle="Streamline operations and boost productivity with AI business tools."
            id="business-tools"
          />
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            {filteredBusinessTools.length > 0 ? (
              filteredBusinessTools.map((tool, i) => (
                <ToolCard
                  key={tool.name}
                  tool={tool}
                  index={i}
                  onStart={() => handleStart(`business-${tool.name}`)}
                  isBusy={isBusy}
                  isChecking={activeActionId === `business-${tool.name}`}
                />
              ))
            ) : (
              <div className="col-span-full text-center text-muted-foreground">No matching business tools found.</div>
            )}
          </motion.div>
        </div>
      </section>

      {/* AI Agents */}
      <section id="agents" className="py-24 scroll-mt-20">
        <div className="container mx-auto px-4 lg:px-8">
          <SectionHeader
            icon={Bot}
            title="AI Agents"
            subtitle="Interact with specialized AI agents for in-depth, session-based assistance."
            id="ai-agents"
          />
          <HorizontalSlider>
            {filteredAgents.length > 0 ? (
              filteredAgents.map((agent, i) => (
                <div key={agent.name} className="min-w-[320px] sm:min-w-[340px] snap-start md:min-w-0">
                  <AgentCard
                    agent={agent}
                    index={i}
                    onStart={() => handleStart(`agent-${agent.name}`)}
                    isBusy={isBusy}
                    isChecking={activeActionId === `agent-${agent.name}`}
                  />
                </div>
              ))
            ) : (
              <div className="min-w-full text-center text-muted-foreground">No matching agents found.</div>
            )}
          </HorizontalSlider>

          {/* AI CV Strategy Agent - Special */}
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.97 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="mt-10 bg-card rounded-3xl border-2 border-accent/20 p-6 lg:p-10 card-shadow-lg relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 rounded-full blur-3xl" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-agent/5 rounded-full blur-3xl" />
            <div className="flex flex-col lg:flex-row items-center gap-8 relative">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <motion.div
                    animate={{ rotate: [0, 10, -10, 0] }}
                    transition={{ duration: 3, repeat: Infinity }}
                    className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-accent/20 shadow-lg flex-shrink-0"
                  >
                    <img src={agentImage("AI CV Strategy Agent.png")} alt="" className="w-full h-full object-cover" />
                  </motion.div>
                  <div>
                    <h3 className="text-xl font-bold text-foreground">AI CV Strategy Agent</h3>
                    <span className="text-sm text-accent font-medium">Special Tool • 5 Credits / session</span>
                  </div>
                </div>
                <p className="text-muted-foreground mb-6 leading-relaxed">
                  Get a comprehensive AI-powered CV analysis with personalized strategy recommendations.
                  Includes dashboard preview with skill gap analysis, career trajectory, and actionable improvement plans.
                </p>
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    variant="accent"
                    className="rounded-2xl px-8 shadow-lg"
                    onClick={() => handleStart("launch-agent")}
                    disabled={isBusy}
                  >
                    {activeActionId === "launch-agent" ? "Checking..." : <><Sparkles className="w-4 h-4 mr-2" /> Launch Agent</>}
                  </Button>
                </motion.div>
              </div>
              <div className="flex-1 w-full">
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                  className="bg-secondary rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">CV Score</span>
                    <span className="font-bold text-success text-lg">87/100</span>
                  </div>
                  <div className="w-full bg-border rounded-full h-3 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: "87%" }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 }}
                      className="bg-success rounded-full h-3"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    {[
                      { label: "Skills Match", value: "92%" },
                      { label: "Experience", value: "85%" },
                      { label: "Keywords", value: "78%" },
                    ].map((item, i) => (
                      <motion.div
                        key={item.label}
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.4 + i * 0.1 }}
                        className="bg-card rounded-xl p-3 text-center card-shadow"
                      >
                        <div className="text-lg font-bold text-foreground">{item.value}</div>
                        <div className="text-xs text-muted-foreground">{item.label}</div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </>
  );
};

export default CategorySection;