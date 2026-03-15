import { motion } from "framer-motion";
import { Coins, BarChart3, Bot, TrendingUp } from "lucide-react";

const DashboardPreview = () => {
  return (
    <section className="py-24 relative overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-accent/5 rounded-full blur-3xl" />
      </div>

      <div className="container mx-auto px-4 lg:px-8 relative">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground mb-4 tracking-tight">Your Command Center</h2>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Track usage, manage credits, and monitor AI agent sessions from a single dashboard.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.95 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="max-w-5xl mx-auto"
        >
          {/* Perspective wrapper */}
          <div className="relative" style={{ perspective: "1200px" }}>
            <motion.div
              initial={{ rotateX: 8 }}
              whileInView={{ rotateX: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="bg-card rounded-3xl border border-border/50 card-shadow-lg overflow-hidden"
            >
              {/* Dashboard header */}
              <div className="border-b border-border px-6 py-4 flex items-center justify-between bg-secondary/50">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-destructive/60" />
                  <div className="w-3 h-3 rounded-full bg-accent/60" />
                  <div className="w-3 h-3 rounded-full bg-success/60" />
                </div>
                <span className="text-xs text-muted-foreground font-mono">dashboard.nxtgenai.tools</span>
                <div />
              </div>

              <div className="p-6 lg:p-8">
                {/* Stats row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                  {[
                    { icon: Coins, label: "Credits Balance", value: "847", change: "+12%", color: "text-accent" },
                    { icon: BarChart3, label: "Tools Used", value: "156", change: "+8%", color: "text-primary" },
                    { icon: Bot, label: "Agent Sessions", value: "42", change: "+23%", color: "text-agent" },
                    { icon: TrendingUp, label: "Time Saved", value: "89h", change: "+15%", color: "text-success" },
                  ].map((stat, i) => (
                    <motion.div
                      key={stat.label}
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.3 + i * 0.1 }}
                      className="bg-secondary rounded-2xl p-4 hover:card-shadow transition-shadow duration-300"
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <stat.icon className={`w-4 h-4 ${stat.color}`} />
                        <span className="text-xs text-muted-foreground">{stat.label}</span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-foreground">{stat.value}</span>
                        <span className="text-xs text-success font-semibold bg-success/10 px-1.5 py-0.5 rounded-full">{stat.change}</span>
                      </div>
                    </motion.div>
                  ))}
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.5 }}
                    className="bg-secondary rounded-2xl p-6"
                  >
                    <h4 className="text-sm font-bold text-foreground mb-5">Credit Usage (7 days)</h4>
                    <div className="flex items-end gap-2 h-36">
                      {[40, 65, 55, 80, 70, 90, 60].map((h, i) => (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                          <motion.div
                            initial={{ height: 0 }}
                            whileInView={{ height: `${h}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.8, delay: 0.6 + i * 0.08, ease: "easeOut" }}
                            className="w-full gradient-accent rounded-lg"
                          />
                          <span className="text-[10px] text-muted-foreground font-medium">
                            {["M", "T", "W", "T", "F", "S", "S"][i]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                  
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.5 }}
                    className="bg-secondary rounded-2xl p-6"
                  >
                    <h4 className="text-sm font-bold text-foreground mb-5">Recent Activity</h4>
                    <div className="space-y-4">
                      {[
                        { tool: "Blog Topic Generator", time: "2 min ago", credits: 2, emoji: "📝" },
                        { tool: "SEO Specialist Agent", time: "1 hour ago", credits: 5, emoji: "🔍" },
                        { tool: "Email Reply Assistant", time: "3 hours ago", credits: 2, emoji: "✉️" },
                        { tool: "Content Calendar", time: "Yesterday", credits: 3, emoji: "📅" },
                      ].map((item, i) => (
                        <motion.div
                          key={item.tool}
                          initial={{ opacity: 0, x: 10 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: 0.6 + i * 0.1 }}
                          className="flex items-center justify-between py-1"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-base">{item.emoji}</span>
                            <div>
                              <p className="text-sm font-medium text-foreground">{item.tool}</p>
                              <p className="text-xs text-muted-foreground">{item.time}</p>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-accent bg-accent/10 px-2 py-0.5 rounded-full">-{item.credits} cr</span>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                </div>
              </div>
            </motion.div>

            {/* Reflection/glow effect */}
            <div className="absolute -bottom-4 left-4 right-4 h-8 bg-accent/10 rounded-3xl blur-2xl" />
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default DashboardPreview;
