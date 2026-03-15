import { motion, AnimatePresence } from 'framer-motion';
import { ZapOff, ArrowRight } from 'lucide-react';
import { Button } from './ui/button';

/**
 * NoSubscriptionModal Component
 * Shows when user has no active subscription plan
 * Displays blurred background overlay with professional upgrade prompt
 */
const NoSubscriptionModal = ({ isOpen, onUpgrade }) => {
  // If isOpen is false, don't render anything
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50">
        {/* Blurred Background Overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/40 backdrop-blur-lg"
        />

        {/* Modal Content */}
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="bg-card rounded-2xl shadow-2xl border border-border/50 p-8 max-w-md w-full"
          >
            {/* Icon */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1, type: 'spring', stiffness: 300 }}
              className="flex justify-center mb-6"
            >
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center">
                <ZapOff className="w-8 h-8 text-amber-600" />
              </div>
            </motion.div>

            {/* Heading */}
            <h2 className="text-2xl font-bold text-foreground text-center mb-2">
              No Plan Selected
            </h2>

            {/* Subheading */}
            <p className="text-muted-foreground text-center mb-6 leading-relaxed">
              You need to choose a subscription plan to access our AI tools and features. Select a plan that works best for you.
            </p>

            {/* Features Highlight */}
            <div className="bg-accent/5 rounded-lg p-4 mb-6 border border-accent/10">
              <p className="text-sm text-foreground font-semibold mb-3">
                Get started with:
              </p>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent"></span>
                  Affordable monthly or annual plans
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent"></span>
                  20% discount with annual billing
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent"></span>
                  Full access to all AI tools
                </li>
              </ul>
            </div>

            {/* Call to Action Button */}
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Button
                onClick={onUpgrade}
                className="w-full bg-gradient-to-r from-accent to-orange-500 hover:from-accent hover:to-orange-600 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-all"
              >
                Choose a Plan
                <ArrowRight className="w-4 h-4" />
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </AnimatePresence>
  );
};

export default NoSubscriptionModal;