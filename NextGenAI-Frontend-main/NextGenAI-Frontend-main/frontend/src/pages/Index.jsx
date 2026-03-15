import { lazy, Suspense, useEffect } from "react";
import { useLocation } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import HeroSection from "../components/HeroSection.jsx";

// Lazy-load below-the-fold landing page sections for faster initial paint
const AboutSection = lazy(() => import("../components/AboutSection.jsx"));
const CategorySection = lazy(() => import("../components/CategorySection.jsx"));
const PricingSection = lazy(() => import("../components/PricingSection.jsx"));
const FeaturesSection = lazy(() => import("../components/FeaturesSection.jsx"));
const SocialProofSection = lazy(() => import("../components/SocialProofSection.jsx"));
const DashboardPreview = lazy(() => import("../components/DashboardPreview.jsx"));
const CTASection = lazy(() => import("../components/CTASection.jsx"));
const Footer = lazy(() => import("../components/Footer.jsx"));

const SectionFallback = () => (
  <div className="w-full py-16 flex justify-center">
    <div className="w-8 h-8 border-2 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
  </div>
);

const Index = () => {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.replace("#", "");
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [hash]);

  return (
    <div className="min-h-screen bg-background">
      {/* Above-the-fold: loaded eagerly for best LCP */}
      <Navbar />
      <HeroSection />
      {/* Below-the-fold: lazy-loaded for faster initial load */}
      <Suspense fallback={<SectionFallback />}>
        <AboutSection />
        <CategorySection />
        <PricingSection />
        <FeaturesSection />
        <SocialProofSection />
        <DashboardPreview />
        <CTASection />
        <Footer />
      </Suspense>
    </div>
  );
};

export default Index;
