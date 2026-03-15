import { Loader2 } from 'lucide-react';

/**
 * Shared loading spinner used for Suspense fallbacks and auth checks
 */
const LoadingSpinner = ({ message = 'Loading...' }) => {
    return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100">
            <div className="flex flex-col items-center gap-4">
                <div className="inline-flex items-center justify-center rounded-2xl bg-indigo-50 p-4">
                    <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                </div>
                <p className="text-sm font-medium text-slate-600">{message}</p>
            </div>
        </div>
    );
};

export default LoadingSpinner;
