import { motion } from "framer-motion";
import { Coins, UserCircle, FileDown, Cpu } from "lucide-react";

const features = [
  {
    icon: Coins,
    title: "Smart Credit Management",
    description: "Track your credit usage in real-time with intelligent allocation and rollover options.",
    gradient: "from-accent/20 to-accent/5",
  },
  {
    icon: UserCircle,
    title: "Business Profile System",
    description: "Create detailed business profiles that AI tools use to personalize every output.",
    gradient: "from-agent/20 to-agent/5",
  },
  {
    icon: FileDown,
    title: "Downloadable Reports",
    description: "Export your AI-generated content and data in CSV, JSON, or PDF formats instantly.",
    gradient: "from-success/20 to-success/5",
  },
  {
    icon: Cpu,
    title: "AI-Powered Automation",
    description: "Set up workflows that automatically generate content on a recurring schedule.",
    gradient: "from-primary/10 to-primary/5",
  },
];

const FeaturesSection = () => {
  return (
    <section id="features" className="py-24 scroll-mt-20 relative">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/5 rounded-full blur-3xl" />
      </div>

      <div className="container mx-auto px-4 lg:px-8 relative">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground mb-4 tracking-tight">Built for Scale</h2>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Everything you need to run AI-powered operations at enterprise scale.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 32, rotateX: 10 }}
              whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              whileHover={{ y: -8, transition: { duration: 0.2 } }}
              className="bg-card rounded-3xl border border-border/50 p-7 card-shadow hover:card-shadow-hover transition-shadow duration-300 text-center group relative overflow-hidden"
            >
              <div className={`absolute inset-0 bg-gradient-to-b ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-3xl`} />
              <div className="relative">
                <motion.div
                  whileHover={{ scale: 1.1, rotate: 5 }}
                  className="w-14 h-14 rounded-2xl bg-accent/10 flex items-center justify-center mx-auto mb-5"
                >
                  <feature.icon className="w-7 h-7 text-accent" />
                </motion.div>
                <h3 className="font-bold text-foreground mb-2 text-base">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
