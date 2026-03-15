import { Link } from "react-router-dom";

const Footer = () => {
  const navLinks = [
    { label: "About", href: "/#about" },
    { label: "Pricing", href: "/#pricing" },
    { label: "Features", href: "/#features" },
    { label: "FAQ", href: "/faq" },
    { label: "Contact", href: "/contact" },
  ];

  const legalLinks = [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
  ];

  const toolLinks = [
    { label: "Content Creation Tools", href: "/#content-tools" },
    { label: "Business Tools", href: "/#business-tools" },
    { label: "AI Agents", href: "/#agents" },
  ];


  const socials = [
    { label: "X", icon: "X", href: "https://twitter.com/nxtgenai" },
    { label: "LinkedIn", icon: "in", href: "https://linkedin.com/company/nxtgenai" },
    { label: "YouTube", icon: "YT", href: "https://youtube.com/@nxtgenai" },
    { label: "GitHub", icon: "GH", href: "https://github.com/nxtgenai" },
  ];

  return (
    <footer className="relative overflow-hidden border-t border-primary-foreground/10 bg-primary text-primary-foreground">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-72 w-[75%] -translate-x-1/2 rounded-full bg-accent/20 blur-3xl" />
        <div className="absolute -bottom-20 left-10 h-56 w-56 rounded-full bg-primary-foreground/10 blur-3xl" />
        <div className="absolute right-0 top-10 h-44 w-44 rounded-full bg-accent/10 blur-3xl" />
      </div>

      <div className="container relative mx-auto px-4 py-16 lg:px-8">
        <div className="grid gap-10 pb-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-12">
          <div className="space-y-5">
            <Link
              to="/"
              className="inline-flex items-center rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 px-3 py-2"
            >
              <img
                src="/nxtgenai-logo.svg"
                alt="NxtGenAI Logo"
                className="h-20 w-auto object-contain sm:h-24 lg:h-28"
              />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-primary-foreground/70">
              AI tools built to help founders create content, ship faster, and grow revenue.
            </p>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold tracking-[0.12em] uppercase text-primary-foreground/90">Explore</h4>
            <nav className="space-y-2">
              {navLinks.map((link) => (
                <Link
                  key={link.label}
                  to={link.href}
                  className="group block text-sm text-primary-foreground/65 transition hover:text-primary-foreground"
                >
                  {link.label}
                  <span className="block h-px w-0 bg-primary-foreground/70 transition-all duration-300 group-hover:w-full" />
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold tracking-[0.12em] uppercase text-primary-foreground/90">Tools</h4>
            <nav className="space-y-2">
              {toolLinks.map((link) => (
                <Link
                  key={link.label}
                  to={link.href}
                  className="group block text-sm text-primary-foreground/65 transition hover:text-primary-foreground"
                >
                  {link.label}
                  <span className="block h-px w-0 bg-primary-foreground/70 transition-all duration-300 group-hover:w-full" />
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold tracking-[0.12em] uppercase text-primary-foreground/90">Connect</h4>
            <div className="mb-4 flex flex-wrap items-center gap-2.5">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-primary-foreground/20 bg-primary-foreground/5 text-xs font-bold text-primary-foreground/75 transition hover:border-primary-foreground/50 hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-primary-foreground/10 pt-6 text-center sm:flex-row sm:text-left">
          <p className="text-xs text-primary-foreground/35">
            © 2026 NxtGenAI Tools. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            {legalLinks.map((link) => (
              <Link
                key={link.label}
                to={link.href}
                className="text-primary-foreground/50 hover:text-primary-foreground transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
