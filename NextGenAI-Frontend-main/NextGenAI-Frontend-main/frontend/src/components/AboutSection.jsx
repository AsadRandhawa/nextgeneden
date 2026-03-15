import { motion } from "framer-motion";
import { Store, Sparkles, Target, Zap, TrendingUp, Users, Globe, Award } from "lucide-react";

const highlights = [
  {
    icon: Store,
    title: "The Amazon of AI",
    description: "A single destination to discover, deploy, and measure proven AI solutions.",
    color: "from-accent/20 to-accent/5",
  },
  {
    icon: Target,
    title: "Production-Ready",
    description: "Transform AI from fragmented hype into trusted, production-ready tools that deliver real outcomes.",
    color: "from-agent/20 to-agent/5",
  },
  {
    icon: Zap,
    title: "Zero Friction",
    description: "Deploy AI without technical barriers. We handle the complexity so you can focus on results.",
    color: "from-success/20 to-success/5",
  },
  {
    icon: Sparkles,
    title: "Built to Scale",
    description: "Supporting both in-house and third-party AI products with centralized infrastructure.",
    color: "from-primary/10 to-primary/5",
  },
];

const stats = [
  { icon: TrendingUp, value: "10x", label: "Faster Deployment" },
  { icon: Users, value: "1000+", label: "Active Users" },
  { icon: Globe, value: "50+", label: "AI Tools" },
  { icon: Award, value: "99.9%", label: "Uptime" },
];

const AboutSection = () => {
  return (
    <section id="about" className="py-32 scroll-mt-20 relative overflow-hidden bg-gradient-to-b from-background via-accent/5 to-background">
      {/* Enhanced animated background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3],
            x: [0, 50, 0],
            y: [0, -30, 0]
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/4 left-[5%] w-[500px] h-[500px] bg-accent/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ 
            scale: [1, 1.3, 1],
            opacity: [0.2, 0.4, 0.2],
            x: [0, -60, 0],
            y: [0, 40, 0]
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-1/4 right-[5%] w-[600px] h-[600px] bg-agent/15 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ 
            scale: [1, 1.1, 1],
            opacity: [0.1, 0.3, 0.1]
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-accent/10 rounded-full blur-3xl"
        />
        
        {/* Floating particles */}
        {[...Array(8)].map((_, i) => (
          <motion.div
            key={i}
            animate={{
              y: [0, -100, 0],
              x: [0, Math.sin(i) * 50, 0],
              opacity: [0, 0.6, 0],
            }}
            transition={{
              duration: 10 + i * 2,
              repeat: Infinity,
              delay: i * 1.5,
              ease: "easeInOut"
            }}
            className="absolute w-1 h-1 bg-accent rounded-full"
            style={{
              left: `${10 + i * 12}%`,
              top: `${20 + (i % 3) * 30}%`,
            }}
          />
        ))}
      </div>

      <div className="container mx-auto px-4 lg:px-8 relative">
        {/* Main heading with enhanced animation */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-20"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, type: "spring", stiffness: 100 }}
            className="inline-block mb-6"
          >
            <span className="px-5 py-2.5 rounded-full bg-gradient-to-r from-accent/20 to-accent/10 text-accent text-sm font-semibold border border-accent/30 shadow-lg shadow-accent/20 backdrop-blur-sm">
              About NXTGENAI
            </span>
          </motion.div>
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground mb-6 tracking-tight leading-tight"
          >
            The Central Marketplace for <br />
            <span className="gradient-text relative">
              Practical Artificial Intelligence
              <motion.div
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: 0.5 }}
                className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-accent/50 via-accent to-accent/50 rounded-full"
              />
            </span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="text-lg text-muted-foreground max-w-2xl mx-auto"
          >
            Transforming AI from hype to reality — one solution at a time
          </motion.p>
        </motion.div>

        {/* Stats bar */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="max-w-5xl mx-auto mb-20"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.3 + i * 0.1 }}
                whileHover={{ scale: 1.05, y: -4 }}
                className="bg-card/50 backdrop-blur-sm rounded-2xl border border-accent/20 p-6 text-center group hover:bg-card/80 transition-all duration-300 hover:border-accent/40"
              >
                <motion.div
                  whileHover={{ rotate: 360 }}
                  transition={{ duration: 0.6 }}
                  className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center mx-auto mb-3 group-hover:bg-accent/20"
                >
                  <stat.icon className="w-5 h-5 text-accent" />
                </motion.div>
                <div className="text-2xl md:text-3xl font-bold text-foreground mb-1">{stat.value}</div>
                <div className="text-xs md:text-sm text-muted-foreground font-medium">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Mission statement with enhanced design */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="max-w-4xl mx-auto mb-20"
        >
          <div className="relative">
            {/* Decorative corner elements */}
            <div className="absolute -top-4 -left-4 w-20 h-20 border-t-2 border-l-2 border-accent/30 rounded-tl-3xl" />
            <div className="absolute -bottom-4 -right-4 w-20 h-20 border-b-2 border-r-2 border-accent/30 rounded-br-3xl" />
            
            <div className="bg-gradient-to-br from-card/80 via-card/60 to-card/80 backdrop-blur-xl rounded-3xl border border-border/50 p-10 md:p-14 card-shadow-lg relative overflow-hidden">
              {/* Inner glow effect */}
              <div className="absolute inset-0 bg-gradient-to-br from-accent/5 via-transparent to-agent/5 rounded-3xl" />
              
              <div className="relative z-10">
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, delay: 0.4 }}
                  className="w-16 h-1 bg-gradient-to-r from-accent to-transparent rounded-full mb-8"
                />
                
                <p className="text-lg md:text-xl text-muted-foreground leading-relaxed mb-6">
                  We exist to make AI <span className="text-foreground font-semibold bg-accent/10 px-2 py-0.5 rounded">usable, accessible, and economically valuable</span> by transforming it from a fragmented, hype-driven concept into a trusted ecosystem of production-ready tools, agents, automations, and digital workers that deliver real outcomes.
                </p>
                <p className="text-lg md:text-xl text-muted-foreground leading-relaxed mb-8">
                  Most AI platforms today are either too technical, too generic, or too fragmented to drive meaningful return on investment. <span className="text-foreground font-semibold bg-accent/10 px-2 py-0.5 rounded">NXTGENAI solves this</span> by acting as the operating layer for AI adoption — standardizing discovery, deployment, and governance so businesses and individuals can use AI to do real work, not just experiment.
                </p>
                
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.6 }}
                  className="pt-8 border-t border-border/50 relative"
                >
                  <div className="absolute left-0 right-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent" />
                  <Sparkles className="w-8 h-8 text-accent mx-auto mb-4" />
                  <p className="text-xl md:text-2xl font-bold text-foreground text-center italic leading-relaxed">
                    "AI should work for people — not the other way around."
                  </p>
                </motion.div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Highlight cards with enhanced design */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mb-20"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {highlights.map((highlight, i) => (
              <motion.div
                key={highlight.title}
                initial={{ opacity: 0, y: 40, rotateY: -10 }}
                whileInView={{ opacity: 1, y: 0, rotateY: 0 }}
                viewport={{ once: true }}
                transition={{ 
                  duration: 0.6, 
                  delay: 0.4 + i * 0.1,
                  type: "spring",
                  stiffness: 100
                }}
                whileHover={{ 
                  y: -12, 
                  scale: 1.02,
                  transition: { duration: 0.3 } 
                }}
                className="bg-card/80 backdrop-blur-sm rounded-3xl border border-border/50 p-7 card-shadow hover:card-shadow-lg transition-all duration-300 group relative overflow-hidden"
              >
                {/* Gradient overlay on hover */}
                <div className={`absolute inset-0 bg-gradient-to-br ${highlight.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-3xl`} />
                
                <div className="relative z-10">
                  <motion.div
                    whileHover={{ scale: 1.15, rotate: 10 }}
                    transition={{ type: "spring", stiffness: 300 }}
                    className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent/20 to-accent/5 flex items-center justify-center mb-5 group-hover:from-accent/30 group-hover:to-accent/10 transition-all duration-300 shadow-lg group-hover:shadow-accent/20"
                  >
                    <highlight.icon className="w-7 h-7 text-accent" />
                  </motion.div>
                  <h3 className="font-bold text-foreground mb-3 text-base group-hover:text-accent transition-colors duration-300">{highlight.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{highlight.description}</p>
                </div>
                
                {/* Decorative corner accent */}
                <div className="absolute bottom-0 right-0 w-20 h-20 bg-gradient-to-tl from-accent/10 to-transparent rounded-tl-full opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Vision statement with enhanced design */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="max-w-4xl mx-auto text-center"
        >
          <div className="relative">
            {/* Glowing effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-accent/20 via-accent/30 to-agent/20 rounded-[2rem] blur-2xl opacity-30" />
            
            <div className="relative bg-gradient-to-br from-card/90 via-card/80 to-card/90 backdrop-blur-xl rounded-[2rem] border border-accent/30 p-10 md:p-14 shadow-2xl">
              {/* Animated border gradient */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-[2rem] opacity-50"
                style={{
                  background: "conic-gradient(from 0deg, transparent, hsl(187 85% 65% / 0.3), transparent, hsl(187 85% 65% / 0.3), transparent)",
                }}
              />
              
              <div className="relative z-10">
                <motion.div
                  initial={{ scale: 0 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.6, type: "spring" }}
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent/20 to-accent/5 flex items-center justify-center mx-auto mb-6 shadow-lg shadow-accent/20"
                >
                  <Globe className="w-8 h-8 text-accent" />
                </motion.div>
                
                <h3 className="text-2xl md:text-4xl font-bold text-foreground mb-6 leading-tight">
                  The Infrastructure Layer for <span className="gradient-text">Tomorrow</span>
                </h3>
                <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-2xl mx-auto">
                  As AI adoption accelerates, we are positioning NXTGENAI as the infrastructure layer powering the next generation of digital labor and AI-driven productivity. We're marketplace-first and built to scale — supporting quality, standards, and ownership through centralized infrastructure.
                </p>
                
                {/* Decorative dots */}
                <div className="flex justify-center items-center gap-2 mt-8">
                  <div className="w-2 h-2 rounded-full bg-accent" />
                  <div className="w-2 h-2 rounded-full bg-accent/60" />
                  <div className="w-2 h-2 rounded-full bg-accent/30" />
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default AboutSection;

