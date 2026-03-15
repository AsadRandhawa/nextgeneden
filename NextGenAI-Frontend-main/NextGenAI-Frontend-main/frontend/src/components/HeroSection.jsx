import { Button } from "../components/ui/button";
import { Search, Coins, Sparkles, Zap, ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

const floatingWords = ["Content", "Marketing", "Business", "Growth", "SEO", "Sales"];

const HeroSection = () => {
  const [wordIndex, setWordIndex] = useState(0);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setWordIndex((i) => (i + 1) % floatingWords.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const doSearch = () => {
    const ev = new CustomEvent("nxtgen-search", { detail: { query } });
    window.dispatchEvent(ev);
    const el = document.getElementById("tools");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="gradient-hero relative overflow-hidden min-h-[85vh] flex items-center">
      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          animate={{ x: [0, 60, 0], y: [0, -40, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-20 left-[10%] w-72 h-72 bg-accent/10 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -50, 0], y: [0, 60, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-20 right-[10%] w-96 h-96 bg-agent/10 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ x: [0, 30, 0], y: [0, 30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary-foreground/5 rounded-full blur-3xl"
        />
      </div>

      {/* Grid pattern */}
      <div className="absolute inset-0 opacity-[0.04]" style={{
        backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
        backgroundSize: '40px 40px'
      }} />

      <div className="container mx-auto px-4 lg:px-8 py-20 lg:py-28 relative">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-5 py-2 mb-8 backdrop-blur-sm"
          >
            <motion.div
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
            >
              <Sparkles className="w-4 h-4 text-accent" />
            </motion.div>
            <span className="text-sm font-medium text-white/90">23+ AI Tools & Agents Available</span>
            <ArrowRight className="w-3 h-3 text-white/60" />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="text-4xl md:text-6xl lg:text-7xl font-extrabold text-white leading-[1.1] mb-6 tracking-tight"
          >
            <span className="whitespace-nowrap">
              Your AI-Powered{" "}
            </span>
            <span className="relative inline-flex min-w-[10ch] justify-start align-baseline whitespace-nowrap">
              <AnimatePresence mode="wait">
                <motion.span
                  key={wordIndex}
                  initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="inline-block text-left text-accent"
                >
                  {floatingWords[wordIndex]}
                </motion.span>
              </AnimatePresence>
            </span>
            <br />
            Marketplace
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-lg md:text-xl text-white/70 mb-12 max-w-2xl mx-auto leading-relaxed"
          >
            Access 23+ powerful AI tools and agents designed to automate content creation, business operations, marketing, and growth.
          </motion.p>

          {/* Search Bar */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="max-w-2xl mx-auto mb-10"
          >
            <div className="relative group">
              <div className="absolute -inset-1 bg-accent/20 rounded-2xl blur-lg opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="relative">
                    <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') doSearch(); }}
                      placeholder="Search AI tools, agents, and workflows..."
                      className="w-full h-14 pl-13 pr-36 rounded-2xl bg-card text-foreground placeholder:text-muted-foreground border-0 shadow-xl focus:outline-none focus:ring-2 focus:ring-accent text-base pl-14"
                    />
                    <Button variant="accent" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl shadow-md" onClick={() => doSearch()}>
                      Search
                    </Button>
              </div>
            </div>
          </motion.div>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12"
          >
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
              <Button variant="hero" size="lg" className="rounded-2xl text-base px-10 h-14 shadow-xl" onClick={() => window.open("https://nxtgenai-tools-production.up.railway.app/", "_blank")}>
                <Zap className="w-5 h-5 mr-2" />
                Explore Tools
              </Button>
            </motion.div>
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
              <Button variant="hero-accent" size="lg" className="rounded-2xl text-base px-10 h-14 shadow-xl" onClick={() => window.open("https://nxtgenai-tools-production.up.railway.app/", "_blank")}>
                <Sparkles className="w-5 h-5 mr-2" />
                View AI Agents
              </Button>
            </motion.div>
          </motion.div>

          {/* Credit Badge + Stats */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.65 }}
            className="flex flex-col items-center gap-4"
          >
            {/* <div className="flex items-center justify-center gap-6 text-white/50 text-sm">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-accent" />
                <span>120 Credits Available</span>
              </div>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline">No credit card required</span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline">Cancel anytime</span>
            </div> */}
            {/* Floating stats */}
            <div className="flex items-center gap-3">
              {["5,000+ Users", "23 AI Tools", "12 Agents"].map((stat, i) => (
                <motion.div
                  key={stat}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.8 + i * 0.1 }}
                  className="bg-white/10 backdrop-blur-sm px-3 py-1.5 rounded-full text-xs text-white/70 border border-white/10"
                >
                  {stat}
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Bottom gradient fade */}
      <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
    </section>
  );
};

export default HeroSection;
