import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import ThemeToggle from "../components/ThemeToggle";
import logger from "../utils/logger";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    logger.warn("404: Non-existent route", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold text-foreground">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Oops Page not found</p>
        <Link to="/" className="text-primary underline hover:text-primary/90">
          Return to Home
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
