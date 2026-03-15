import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Toggles between light and dark mode. Use on any page (Navbar, auth pages, dashboard header).
 * Uses resolvedTheme so "system" preference shows the correct icon.
 */
const ThemeToggle = ({ className = "", size = "default", ariaLabel = "Toggle theme" }) => {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-lg bg-secondary ${size === "sm" ? "w-8 h-8" : "w-9 h-9"} ${className}`}
        aria-hidden
      >
        <Sun className={`${size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} text-muted-foreground`} />
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";
  const toggle = () => setTheme(isDark ? "light" : "dark");

  return (
    <button
      type="button"
      onClick={toggle}
      className={`inline-flex items-center justify-center rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-foreground ${size === "sm" ? "w-8 h-8" : "w-9 h-9"} ${className}`}
      aria-label={ariaLabel}
    >
      <span className="relative inline-block">
        <Sun className={`${size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0`} />
        <Moon className={`${size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} absolute left-0 top-0 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100`} />
      </span>
    </button>
  );
};

export default ThemeToggle;
