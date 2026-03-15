import { motion } from "framer-motion";
import { Button } from "../components/ui/button";
import { Check, Sparkles, Zap, Crown } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { getCurrentUser } from "../api/auth";

const plans = [
  {
    name: "Starter",
    monthlyPrice: "$29",
    annualPrice: "$279",
    monthlyCost: 29,
    annualCost: 279,
    period: "/month",
    description: "Perfect for individuals getting started with AI tools.",
    credits: "100 Credits/mo",
    icon: Zap,
    features: [
      "Access to all basic tools",
      "100 monthly credits",
      "5 AI Agent sessions/mo",
      "Email support",
      "CSV exports",
      "Business Profile System",
    ],
    cta: "Get Started",
    popular: false,
  },
  {
    name: "Business",
    monthlyPrice: "$99",
    annualPrice: "$949",
    monthlyCost: 99,
    annualCost: 949,
    period: "/month",
    description: "Ideal for growing businesses and teams.",
    credits: "500 Credits/mo",
    icon: Sparkles,
    features: [
      "Access to all tools including Premium",
      "500 monthly credits",
      "Unlimited AI Agent sessions",
      "Priority support",
      "CSV & JSON exports",
      "Business Profile System",
      "API access",
      "Team collaboration (up to 5 users)",
    ],
    cta: "Start Business Plan",
    popular: true,
  },
  {
    name: "Enterprise",
    monthlyPrice: "Custom",
    annualPrice: "Custom",
    monthlyCost: 0,
    annualCost: 0,
    period: "",
    description: "For large teams and enterprises needing full access.",
    credits: "Unlimited Credits",
    icon: Crown,
    features: [
      "Unlimited access to all tools",
      "Unlimited credits",
      "Unlimited AI Agent sessions",
      "Dedicated account manager",
      "All export formats",
      "Advanced Business Profile System",
      "Full API access",
      "Unlimited team members",
      "Custom integrations",
      "SLA guarantees",
    ],
    cta: "Contact Sales",
    popular: false,
    customOnly: true,
  },
];

const PricingSection = () => {
  const [isAnnual, setIsAnnual] = useState(true);
  const [activePlanName, setActivePlanName] = useState(null);
  const navigate = useNavigate();

  const calculateSavings = (monthly, annual) => {
    const yearlyMonthly = monthly * 12;
    const savings = yearlyMonthly - annual;
    const monthsFree = (savings / monthly).toFixed(1);
    return { savings, monthsFree };
  };

  const handlePricingCta = async (planName) => {
    if (activePlanName) {
      return;
    }

    setActivePlanName(planName);

    try {
      await getCurrentUser({ silent: true });
      navigate("/pricing");
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        navigate("/login");
        return;
      }
      toast.error("Unable to verify session right now. Please try again.");
    } finally {
      setActivePlanName(null);
    }
  };

  return (
    <section id="pricing" className="py-24 gradient-surface scroll-mt-20 relative">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-accent/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-agent/5 rounded-full blur-3xl" />
      </div>

      <div className="container mx-auto px-4 lg:px-8 relative">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 bg-primary/5 text-primary px-5 py-2 rounded-full text-sm font-medium mb-5 border border-primary/10">
            <Sparkles className="w-4 h-4" />
            Simple Pricing
          </div>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground mb-4 tracking-tight">Choose Your Plan</h2>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto mb-8">
            Start free, upgrade when you need more. All plans include access to core AI tools.
          </p>

          {/* Billing Toggle */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: 0.2 }}
            className="inline-flex items-center gap-3 bg-card border border-border/50 rounded-full p-1.5 shadow-lg"
          >
            <button
              onClick={() => setIsAnnual(false)}
              className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 ${
                !isAnnual
                  ? "bg-foreground text-background shadow-md"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setIsAnnual(true)}
              className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 flex items-center gap-2 ${
                isAnnual
                  ? "bg-accent text-accent-foreground shadow-md"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Annual
              <span className="bg-success text-white text-xs px-2 py-0.5 rounded-full">
                Save 20%
              </span>
            </button>
          </motion.div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 max-w-6xl mx-auto">
          {plans.map((plan, i) => {
            const displayPrice = isAnnual ? plan.annualPrice : plan.monthlyPrice;
            const savings = plan.monthlyCost > 0 ? calculateSavings(plan.monthlyCost, plan.annualCost) : null;
            
            return (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, y: 32 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.12 }}
                whileHover={{ y: -8, transition: { duration: 0.2 } }}
                className={`relative bg-card rounded-3xl p-7 lg:p-9 flex flex-col group ${
                  plan.popular
                    ? "border-2 border-accent card-shadow-lg md:scale-[1.04]"
                    : "border border-border/50 card-shadow hover:card-shadow-hover"
                }`}
              >
                {plan.popular && (
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    whileInView={{ scale: 1, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.3 }}
                    className="absolute -top-4 left-1/2 -translate-x-1/2 gradient-accent text-accent-foreground text-xs font-bold px-5 py-1.5 rounded-full shadow-lg"
                  >
                    ⭐ Most Popular
                  </motion.div>
                )}
                <div className="mb-7">
                  <div className="w-11 h-11 rounded-xl bg-accent/10 flex items-center justify-center mb-4">
                    <plan.icon className="w-5 h-5 text-accent" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-1">{plan.name}</h3>
                  <p className="text-sm text-muted-foreground mb-5">{plan.description}</p>
                  
                  {plan.customOnly ? (
                    <div className="mb-4">
                      <div className="text-3xl font-extrabold text-foreground tracking-tight mb-2">Custom Pricing</div>
                      <p className="text-xs text-muted-foreground">Annual contracts only</p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="text-5xl font-extrabold text-foreground tracking-tight">{displayPrice}</span>
                        <span className="text-muted-foreground text-sm">{plan.period}</span>
                      </div>
                      {isAnnual && savings && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-2 text-xs text-success font-semibold"
                        >
                          Save ${savings.savings}/year • ~{savings.monthsFree} months free
                        </motion.div>
                      )}
                      {!isAnnual && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          Billed monthly
                        </div>
                      )}
                      {isAnnual && !plan.customOnly && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          Billed annually
                        </div>
                      )}
                    </>
                  )}
                  
                  <div className="mt-4 inline-flex items-center bg-accent/10 text-accent text-xs font-bold px-3 py-1.5 rounded-full">
                    {plan.credits}
                  </div>
                </div>
                <ul className="space-y-3 mb-8 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-foreground">
                      <div className="w-5 h-5 rounded-full bg-success/10 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3 text-success" />
                      </div>
                      {f}
                    </li>
                  ))}
                </ul>
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    variant={plan.popular ? "accent" : "default"}
                    className="w-full rounded-2xl h-12"
                    size="lg"
                    onClick={() => handlePricingCta(plan.name)}
                    disabled={Boolean(activePlanName)}
                  >
                    {activePlanName === plan.name ? "Checking..." : plan.cta}
                  </Button>
                </motion.div>
              </motion.div>
            );
          })}
        </div>

        {/* Additional Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="text-center mt-12 text-sm text-muted-foreground"
        >
          {/* <p className="mb-2">✓ All plans include 120 free credits to start • No credit card required</p>
          <p>✓ Cancel anytime • 30-day money-back guarantee</p> */}
        </motion.div>
      </div>
    </section>
  );
};

export default PricingSection;
