import { motion } from "framer-motion";
import { FileText, Shield, CreditCard, Ban, AlertTriangle, Mail } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const TermsOfService = () => {
  const sections = [
    {
      icon: Shield,
      title: "1. Acceptance of Terms",
      content: "By accessing and using NxtGenAI Tools, you accept and agree to be bound by these Terms of Service. If you do not agree, please do not use our services. We reserve the right to modify these terms at any time, and continued use constitutes acceptance of changes."
    },
    {
      icon: FileText,
      title: "2. Service Description",
      content: "NxtGenAI Tools provides AI-powered content generation and business tools. We offer various subscription plans with different credit limits and features. Credits are consumed when generating content. We strive for high availability but do not guarantee uninterrupted service."
    },
    {
      icon: CreditCard,
      title: "3. Payment & Subscriptions",
      content: "Subscription payments are processed securely via Stripe. Plans renew automatically unless canceled. Upon cancellation, access continues until the end of the billing period. No refunds for partial months. Credits reset monthly and do not roll over. We reserve the right to modify pricing with 30 days notice to existing subscribers."
    },
    {
      icon: Ban,
      title: "4. Acceptable Use Policy",
      content: "You agree NOT to: (a) use our services for illegal activities, (b) attempt to bypass credit limits or security measures, (c) resell or redistribute our services, (d) generate harmful, hateful, or illegal content, (e) abuse, harass, or harm others, (f) scrape or reverse-engineer our platform, (g) share your account credentials. Violations may result in immediate account termination."
    },
    {
      icon: AlertTriangle,
      title: "5. Content & Intellectual Property",
      content: "You retain ownership of content you input. We do not claim ownership of your generated content. However, you grant us a license to process your data to provide services. NxtGenAI Tools, our logo, and technology are protected by copyright and trademarks. Generated content may not be unique; AI can produce similar outputs for different users."
    },
    {
      icon: Shield,
      title: "6. Disclaimers & Limitations",
      content: "Our services are provided 'AS IS' without warranties of any kind. We do not guarantee accuracy, completeness, or quality of AI-generated content. You are responsible for reviewing and verifying all outputs. We are not liable for business losses, data loss, or indirect damages arising from service use. Maximum liability is limited to the amount paid in the last 12 months."
    }
  ];

  const additionalTerms = [
    {
      title: "7. Account Termination",
      content: "We may suspend or terminate accounts for violation of these terms, fraudulent activity, abuse of services, or non-payment. You may cancel your account at any time through your profile settings. Upon termination, you lose access to all credits and generated content."
    },
    {
      title: "8. Data Privacy",
      content: "Your use of our services is also governed by our Privacy Policy. We collect and process data as described in that policy. We implement reasonable security measures but cannot guarantee absolute security. You are responsible for maintaining the confidentiality of your password."
    },
    {
      title: "9. Third-Party Services",
      content: "Our platform integrates with third-party services (Stripe for payments, OpenAI for AI). We are not responsible for third-party service failures, changes, or terms. Your use of third-party services may be subject to their terms."
    },
    {
      title: "10. Indemnification",
      content: "You agree to indemnify and hold NxtGenAI Tools harmless from any claims, damages, or expenses arising from your use of services, violation of these terms, or infringement of others' rights."
    },
    {
      title: "11. Governing Law & Disputes",
      content: "These terms are governed by the laws of [Your Jurisdiction]. Any disputes shall be resolved through binding arbitration, except for small claims court proceedings. Both parties waive the right to jury trial and class actions."
    },
    {
      title: "12. Changes to Service",
      content: "We reserve the right to modify, suspend, or discontinue any aspect of our services at any time, with or without notice. We may add, remove, or change features and pricing. Continued use after changes constitutes acceptance."
    },
    {
      title: "13. Force Majeure",
      content: "We are not liable for failures due to circumstances beyond our control, including natural disasters, war, terrorism, labor disputes, governmental actions, or internet/infrastructure failures."
    },
    {
      title: "14. Severability",
      content: "If any provision of these terms is found unenforceable, the remaining provisions continue in full force. Unenforceable provisions will be modified to reflect our intent as closely as possible."
    },
    {
      title: "15. Entire Agreement",
      content: "These Terms of Service, together with our Privacy Policy, constitute the entire agreement between you and NxtGenAI Tools. They supersede all prior agreements and understandings."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/5 via-background to-accent/5 pt-24 pb-16">
        <div className="container mx-auto px-4 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-4xl mx-auto text-center"
          >
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-6">
              <FileText className="w-4 h-4" />
              Terms of Service
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground mb-6">
              Terms of Service
            </h1>
            <p className="text-lg text-muted-foreground mb-4">
              Last Updated: March 4, 2026
            </p>
            <p className="text-base text-muted-foreground max-w-2xl mx-auto">
              Please read these terms carefully before using NxtGenAI Tools. By using our services, 
              you agree to these terms.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="max-w-4xl mx-auto space-y-8">
            {/* Main Sections */}
            {sections.map((section, index) => {
              const Icon = section.icon;
              return (
                <motion.div
                  key={section.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  className="bg-card border border-border rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
                      <Icon className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-2xl font-bold text-foreground mb-4">{section.title}</h2>
                      <p className="text-muted-foreground leading-relaxed">{section.content}</p>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* Additional Terms */}
            <div className="border-t border-border pt-8 mt-12">
              <h2 className="text-3xl font-bold text-foreground mb-8 text-center">Additional Terms</h2>
              <div className="space-y-6">
                {additionalTerms.map((term, index) => (
                  <motion.div
                    key={term.title}
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.05 }}
                    className="bg-card/50 border border-border/50 rounded-xl p-6"
                  >
                    <h3 className="text-lg font-bold text-foreground mb-3">{term.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{term.content}</p>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Contact Section */}
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/20 rounded-2xl p-8 text-center mt-12"
            >
              <Mail className="w-12 h-12 text-primary mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-foreground mb-4">Questions About These Terms?</h2>
              <p className="text-muted-foreground mb-6">
                If you have questions about our Terms of Service, please contact our legal team.
              </p>
              <a
                href="mailto:legal@nxtgenai.com"
                className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-xl font-semibold hover:bg-primary/90 transition-colors"
              >
                <Mail className="w-4 h-4" />
                legal@nxtgenai.com
              </a>
            </motion.div>

            {/* Acknowledgment */}
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl p-6 text-center"
            >
              <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto mb-3" />
              <p className="text-sm text-amber-900 dark:text-amber-200 font-medium">
                By using NxtGenAI Tools, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default TermsOfService;
