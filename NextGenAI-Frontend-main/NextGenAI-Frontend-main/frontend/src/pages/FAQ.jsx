import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { HelpCircle, ChevronDown, Search, MessageSquare } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const FAQ = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [openQuestions, setOpenQuestions] = useState([]);

  const categories = [
    { id: "all", label: "All Questions" },
    { id: "general", label: "General" },
    { id: "billing", label: "Billing & Plans" },
    { id: "credits", label: "Credits" },
    { id: "features", label: "Features" },
    { id: "technical", label: "Technical" }
  ];

  const faqs = [
    {
      category: "general",
      question: "What is NxtGenAI Tools?",
      answer: "NxtGenAI Tools is an AI-powered content generation platform that helps creators, marketers, and businesses generate high-quality content quickly. We offer tools for social media captions, blog topics, product descriptions, market research, and more."
    },
    {
      category: "general",
      question: "How do I get started?",
      answer: "Simply sign up for a free account, complete the onboarding survey to personalize your experience, and start using our tools. Free users get 5 credits to try our services. You can upgrade anytime for more credits and features."
    },
    {
      category: "billing",
      question: "What payment methods do you accept?",
      answer: "We accept all major credit cards (Visa, Mastercard, American Express, Discover) through our secure payment processor, Stripe. All payments are encrypted and PCI-DSS compliant."
    },
    {
      category: "billing",
      question: "Can I cancel my subscription anytime?",
      answer: "Yes! You can cancel your subscription at any time from your Profile settings. Your access will continue until the end of your current billing period. No refunds for partial months, but you keep your credits until renewal date."
    },
    {
      category: "billing",
      question: "Do you offer refunds?",
      answer: "We offer refunds within 7 days of purchase if you haven't used more than 10% of your credits. After that, we don't provide refunds for partial months, but you can cancel anytime to prevent future charges."
    },
    {
      category: "billing",
      question: "What's the difference between monthly and annual billing?",
      answer: "Annual plans save you 20% compared to paying monthly. For example, Starter is $12/month or $115/year (save $29). Plus is $29/month or $279/year (save $69). Annual plans are a better value if you plan to use the service long-term."
    },
    {
      category: "credits",
      question: "What are credits and how do they work?",
      answer: "Credits are used to generate content with our AI tools. Each tool generation costs 1 credit. Free users get 5 credits, Starter gets 50/month, Plus gets 500/month, and Premium gets unlimited. Credits reset monthly and don't roll over."
    },
    {
      category: "credits",
      question: "What happens when I run out of credits?",
      answer: "When you run out of credits, you'll be prompted to upgrade your plan. You won't be able to generate new content until your credits reset (monthly) or you upgrade. Your existing generated content remains accessible."
    },
    {
      category: "credits",
      question: "Do unused credits roll over to the next month?",
      answer: "No, credits do not roll over. They reset at the beginning of each billing cycle. We recommend using your credits before they expire. Enterprise plans can request custom rollover terms."
    },
    {
      category: "features",
      question: "What tools are available?",
      answer: "We offer 15+ AI-powered tools including: Caption Generator, Hashtag Generator, Blog Topic Generator, Content Ideas, Email Reply Generator, Product Description Generator, Market Research Tool, Real Estate Listing Generator, Video Script Generator, and specialized AI Agents (Virtual Assistant, Content Strategist, Customer Support, etc.)."
    },
    {
      category: "features",
      question: "Can I use generated content commercially?",
      answer: "Yes! You own all content generated through our platform and can use it for commercial purposes. However, AI-generated content may not be unique—other users could receive similar outputs. We recommend editing and personalizing generated content."
    },
    {
      category: "features",
      question: "What makes Premium plan unlimited?",
      answer: "Premium users get unlimited generations—no credit counting or restrictions. However, we do have fair use policies to prevent abuse (e.g., no automated scraping or reselling). Premium also includes priority support and advanced features."
    },
    {
      category: "features",
      question: "Do you have an API?",
      answer: "Not yet, but it's on our roadmap! Currently, our services are available only through the web dashboard. API access will be available for Enterprise customers in the future. Contact sales@nxtgenai.com for early access."
    },
    {
      category: "technical",
      question: "Which AI model do you use?",
      answer: "We use state-of-the-art language models from OpenAI (GPT-4 and Claude) optimized for content generation. Different tools may use different models based on the task. We continuously update our models for better quality."
    },
    {
      category: "technical",
      question: "Is my data secure?",
      answer: "Yes! We use industry-standard encryption (TLS/SSL), secure password hashing (bcrypt), and follow best security practices. We don't sell your data. Payment processing is handled by Stripe (PCI-DSS Level 1). See our Privacy Policy for details."
    },
    {
      category: "technical",
      question: "Do you store my generated content?",
      answer: "We temporarily store your generated content to display it in your session and provide download/copy options. Content is not permanently stored unless you save it. We don't use your content to train AI models."
    },
    {
      category: "technical",
      question: "What browsers do you support?",
      answer: "We support all modern browsers: Chrome, Firefox, Safari, Edge (latest 2 versions). For best experience, we recommend using Chrome or Firefox with JavaScript enabled. Mobile browsers are supported but desktop provides better UX."
    },
    {
      category: "general",
      question: "Do you offer discounts for students or nonprofits?",
      answer: "Yes! We offer 25% discount for students and nonprofit organizations. Contact support@nxtgenai.com with proof of status (student ID or 501(c)(3) documentation) to request a discount code."
    },
    {
      category: "general",
      question: "Can I use NxtGenAI for my team or agency?",
      answer: "Absolutely! Our Plus and Premium plans are perfect for teams. Each user needs their own account. For larger teams (10+ users), consider our Enterprise plan with volume discounts, centralized billing, and team management. Contact sales@nxtgenai.com."
    },
    {
      category: "billing",
      question: "How do I update my payment method?",
      answer: "Go to Profile → Billing Settings. You can update your payment method through our Stripe portal. Changes take effect immediately. If you have issues, contact support@nxtgenai.com."
    }
  ];

  const toggleQuestion = (index) => {
    setOpenQuestions(prev =>
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  const filteredFaqs = faqs.filter(faq => {
    const matchesCategory = activeCategory === "all" || faq.category === activeCategory;
    const matchesSearch = searchQuery === "" ||
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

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
              <HelpCircle className="w-4 h-4" />
              Frequently Asked Questions
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground mb-6">
              How Can We Help?
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
              Find answers to common questions about NxtGenAI Tools, billing, features, and more.
            </p>

            {/* Search Bar */}
            <div className="relative max-w-2xl mx-auto">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search questions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-card border border-border rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition-all text-foreground"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Category Filter */}
      <section className="py-8 border-b border-border">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex flex-wrap justify-center gap-3">
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setActiveCategory(category.id)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  activeCategory === category.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:bg-card/80 border border-border"
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ List */}
      <section className="py-16">
        <div className="container mx-auto px-4 lg:px-8">
          <div className="max-w-4xl mx-auto">
            {filteredFaqs.length === 0 ? (
              <div className="text-center py-12">
                <HelpCircle className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-bold text-foreground mb-2">No questions found</h3>
                <p className="text-muted-foreground">Try adjusting your search or category filter</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredFaqs.map((faq, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.05 }}
                    className="bg-card border border-border rounded-xl overflow-hidden"
                  >
                    <button
                      onClick={() => toggleQuestion(index)}
                      className="w-full flex items-center justify-between p-6 text-left hover:bg-card/80 transition-colors"
                    >
                      <span className="font-semibold text-foreground pr-4">{faq.question}</span>
                      <ChevronDown
                        className={`w-5 h-5 text-muted-foreground flex-shrink-0 transition-transform ${
                          openQuestions.includes(index) ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    <AnimatePresence>
                      {openQuestions.includes(index) && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <div className="px-6 pb-6 text-muted-foreground border-t border-border pt-4">
                            {faq.answer}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Still Have Questions */}
      <section className="py-16 bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <div className="container mx-auto px-4 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-2xl mx-auto text-center bg-card border border-border rounded-2xl p-8"
          >
            <MessageSquare className="w-12 h-12 text-primary mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-foreground mb-4">Still Have Questions?</h2>
            <p className="text-muted-foreground mb-6">
              Can't find what you're looking for? Our support team is here to help.
            </p>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-xl font-semibold hover:bg-primary/90 transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              Contact Support
            </Link>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default FAQ;
