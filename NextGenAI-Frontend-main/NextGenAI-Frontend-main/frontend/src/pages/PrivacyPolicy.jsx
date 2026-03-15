import { motion } from "framer-motion";
import { Shield, Mail, Lock, Eye, Database, UserCheck } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const PrivacyPolicy = () => {
  const sections = [
    {
      icon: Database,
      title: "Information We Collect",
      content: [
        "Account information (name, email, password)",
        "Payment information (processed securely via Stripe)",
        "Usage data (tool usage, credits consumed)",
        "Device and browser information",
        "Cookies and similar technologies"
      ]
    },
    {
      icon: Lock,
      title: "How We Use Your Information",
      content: [
        "Provide and maintain our services",
        "Process payments and manage subscriptions",
        "Send service-related notifications",
        "Improve and optimize our platform",
        "Prevent fraud and ensure security",
        "Comply with legal obligations"
      ]
    },
    {
      icon: Shield,
      title: "Data Security",
      content: [
        "Industry-standard encryption (TLS/SSL)",
        "Secure password hashing (bcrypt)",
        "Regular security audits and updates",
        "Limited employee access to data",
        "Secure payment processing via Stripe PCI-DSS Level 1",
        "Regular backups and disaster recovery"
      ]
    },
    {
      icon: Eye,
      title: "Data Sharing",
      content: [
        "We do NOT sell your personal data to third parties",
        "We share data only with trusted service providers (Stripe, hosting)",
        "Law enforcement requests (when legally required)",
        "Business transfers (mergers, acquisitions)",
        "With your explicit consent"
      ]
    },
    {
      icon: UserCheck,
      title: "Your Rights",
      content: [
        "Access your personal data",
        "Correct inaccurate information",
        "Request data deletion (subject to legal requirements)",
        "Export your data",
        "Opt-out of marketing communications",
        "Object to automated decision-making"
      ]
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
              <Shield className="w-4 h-4" />
              Privacy Policy
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground mb-6">
              Your Privacy Matters
            </h1>
            <p className="text-lg text-muted-foreground mb-4">
              Last Updated: March 4, 2026
            </p>
            <p className="text-base text-muted-foreground max-w-2xl mx-auto">
              At NxtGenAI Tools, we take your privacy seriously. This policy explains how we collect, use, 
              protect, and share your personal information.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="max-w-4xl mx-auto space-y-12">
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
                      <ul className="space-y-2">
                        {section.content.map((item, i) => (
                          <li key={i} className="flex items-start gap-3 text-muted-foreground">
                            <span className="inline-block w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* Additional Sections */}
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="bg-card border border-border rounded-2xl p-8"
            >
              <h2 className="text-2xl font-bold text-foreground mb-4">Data Retention</h2>
              <p className="text-muted-foreground mb-4">
                We retain your personal data only as long as necessary to provide our services and comply with legal obligations. 
                When you delete your account, we will delete or anonymize your data within 30 days, except where we are required 
                by law to retain it longer.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="bg-card border border-border rounded-2xl p-8"
            >
              <h2 className="text-2xl font-bold text-foreground mb-4">Cookies</h2>
              <p className="text-muted-foreground mb-4">
                We use essential cookies to maintain your session and preferences. We do not use tracking cookies for advertising. 
                You can control cookies through your browser settings, but disabling essential cookies may affect functionality.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="bg-card border border-border rounded-2xl p-8"
            >
              <h2 className="text-2xl font-bold text-foreground mb-4">International Data Transfers</h2>
              <p className="text-muted-foreground mb-4">
                Your data may be processed in countries outside your residence. We ensure appropriate safeguards are in place 
                to protect your data in accordance with this privacy policy and applicable laws.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="bg-card border border-border rounded-2xl p-8"
            >
              <h2 className="text-2xl font-bold text-foreground mb-4">Children's Privacy</h2>
              <p className="text-muted-foreground mb-4">
                Our services are not directed to individuals under 18. We do not knowingly collect personal information from 
                children. If we discover we have collected data from a child, we will delete it immediately.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="bg-card border border-border rounded-2xl p-8"
            >
              <h2 className="text-2xl font-bold text-foreground mb-4">Changes to This Policy</h2>
              <p className="text-muted-foreground mb-4">
                We may update this privacy policy from time to time. We will notify you of significant changes via email or 
                through our platform. Your continued use after changes constitutes acceptance of the updated policy.
              </p>
            </motion.div>

            {/* Contact Section */}
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/20 rounded-2xl p-8 text-center"
            >
              <Mail className="w-12 h-12 text-primary mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-foreground mb-4">Questions About Privacy?</h2>
              <p className="text-muted-foreground mb-6">
                If you have questions about this privacy policy or how we handle your data, please contact us.
              </p>
              <a
                href="mailto:privacy@nxtgenai.com"
                className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-xl font-semibold hover:bg-primary/90 transition-colors"
              >
                <Mail className="w-4 h-4" />
                privacy@nxtgenai.com
              </a>
            </motion.div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default PrivacyPolicy;
