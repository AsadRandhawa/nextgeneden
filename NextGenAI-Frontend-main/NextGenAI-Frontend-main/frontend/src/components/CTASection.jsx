import { motion } from "framer-motion";
import { Button } from "../components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";

const CTASection = () => {
  return (
    <section className="py-24 relative overflow-hidden">
      <div className="container mx-auto px-4 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative gradient-hero rounded-3xl p-10 lg:p-16 text-center overflow-hidden"
        >
          {/* Animated orbs */}
          <motion.div
            animate={{ x: [0, 40, 0], y: [0, -30, 0] }}
            transition={{ duration: 15, repeat: Infinity }}
            className="absolute top-10 left-10 w-64 h-64 bg-accent/15 rounded-full blur-3xl"
          />
          <motion.div
            animate={{ x: [0, -40, 0], y: [0, 30, 0] }}
            transition={{ duration: 18, repeat: Infinity }}
            className="absolute bottom-10 right-10 w-48 h-48 bg-agent/15 rounded-full blur-3xl"
          />

          <div className="relative max-w-2xl mx-auto">
            <motion.div
              initial={{ scale: 0.8 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              className="w-16 h-16 rounded-2xl gradient-accent flex items-center justify-center mx-auto mb-8 shadow-xl"
            >
              <Sparkles className="w-8 h-8 text-accent-foreground" />
            </motion.div>
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-white mb-5 tracking-tight">
              Ready to Supercharge Your Business?
            </h2>
            <p className="text-white/70 text-lg mb-10 max-w-lg mx-auto">
              Join 5,000+ creators and businesses using NxtGenAI Tools to automate and scale their operations.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
                <Button variant="hero-accent" size="lg" className="rounded-2xl text-base px-10 h-14 shadow-xl" onClick={() => window.open("https://nxtgenai-tools-production.up.railway.app/", "_blank")}>
                  Get Started Free
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
                <Button variant="hero" size="lg" className="rounded-2xl text-base px-10 h-14 border border-white/20 text-white dark:text-black hover:bg-white/10" onClick={() => window.open("https://nxtgenai-tools-production.up.railway.app/", "_blank")}>
                  View Pricing
                </Button>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default CTASection;
