import { useState } from "react";
import { Button } from "../components/ui/button";
import ThemeToggle from "./ThemeToggle";
import { Menu, X, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getCurrentUser } from "../api/auth";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toolsDropdownOpen, setToolsDropdownOpen] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(false);
  const navigate = useNavigate();

  const handleGetStarted = async () => {
    if (isCheckingAuth) {
      return;
    }

    setIsCheckingAuth(true);

    try {
      await getCurrentUser({ silent: true });
      navigate("/dashboard");
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        navigate("/login");
        return;
      }

      toast.error("Unable to verify session right now. Please try again.");
    } finally {
      setIsCheckingAuth(false);
    }
  };

  const toolsMenuItems = [
    { href: "#content-tools", label: "Content Creation Tools" },
    { href: "#business-tools", label: "Business Tools" },
    { href: "#agents", label: "AI Agents" },
  ];

  return (
    <motion.nav
      initial={{ y: -80 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="sticky top-0 z-50 bg-card/70 backdrop-blur-xl border-b border-border/50"
    >
      <div className="container mx-auto px-4 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <motion.img
              src="/nxtgenai-logo.svg"
              alt="NxtGenAI Logo"
              className="h-16 w-auto object-contain"
              whileHover={{ scale: 1.02 }}
            />
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-6">
            <Link
              to="/#about"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors inline-block"
            >
              About
            </Link>
            
            {/* Tools Dropdown */}
            <div 
              className="relative"
              onMouseEnter={() => setToolsDropdownOpen(true)}
              onMouseLeave={() => setToolsDropdownOpen(false)}
            >
              <motion.button
                whileHover={{ y: -1 }}
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                Tools
                <ChevronDown className="w-3 h-3" />
              </motion.button>
              
              <AnimatePresence>
                {toolsDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.2 }}
                    className="absolute top-full mt-2 left-0 w-56 bg-card/95 backdrop-blur-xl border border-border/50 rounded-xl shadow-xl py-2 z-50"
                  >
                    {toolsMenuItems.map((item) => (
                      <Link
                        key={item.href}
                        to={item.href.startsWith("#") ? `/${item.href}` : item.href}
                        className="block px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-accent/10 transition-colors"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link
              to="/#pricing"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Pricing
            </Link>
            <Link
              to="/#features"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Features
            </Link>
          </div>

          {/* Right */}
          <div className="hidden md:flex items-center gap-3">
            {/* <motion.div
              whileHover={{ scale: 1.05 }}
              className="flex items-center gap-1.5 bg-secondary px-3 py-1.5 rounded-lg"
            >
              <Coins className="w-4 h-4 text-accent" />
              <span className="text-sm font-semibold text-foreground">Start with 120 Free Credits</span>
            </motion.div> */}

            <ThemeToggle />

            <Button size="sm" className="mr-2" onClick={() => navigate("/signup")}>Sign Up</Button>
            <Button size="sm" variant="accent" onClick={handleGetStarted} disabled={isCheckingAuth}>
              {isCheckingAuth ? "Checking..." : "Get Started"}
            </Button>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <ThemeToggle />
            <button
              className="text-foreground"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
              className="md:hidden overflow-hidden border-t border-border pt-4 pb-4 space-y-3"
            >
              <Link to="/#about" className="block text-sm font-medium text-muted-foreground hover:text-foreground">About</Link>
              <div className="space-y-2">
                <div className="text-sm font-medium text-foreground">Tools</div>
                <div className="pl-4 space-y-2">
                  {toolsMenuItems.map((item) => (
                    <Link
                      key={item.href}
                      to={item.href.startsWith("#") ? `/${item.href}` : item.href}
                      className="block text-sm text-muted-foreground hover:text-foreground"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
              <Link to="/#pricing" className="block text-sm font-medium text-muted-foreground hover:text-foreground">Pricing</Link>
              <Link to="/#features" className="block text-sm font-medium text-muted-foreground hover:text-foreground">Features</Link>
              <div className="flex items-center gap-2 pt-2">
                <Button size="sm" className="flex-1" onClick={() => navigate("/login")}>
                  Sign In
                </Button>
                <Button size="sm" variant="accent" className="flex-1" onClick={handleGetStarted} disabled={isCheckingAuth}>
                  {isCheckingAuth ? "Checking..." : "Get Started"}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.nav>
  );
};

export default Navbar;
