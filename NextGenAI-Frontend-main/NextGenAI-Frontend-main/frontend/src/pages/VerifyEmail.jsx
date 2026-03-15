import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mail, AlertCircle, CheckCircle } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { verifyCode, resendCode } from '../api/auth';
import logger from '../utils/logger';

const VerifyEmail = () => {
    const [code, setCode] = useState(['', '', '', '', '', '']);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [resending, setResending] = useState(false);
    const [canResend, setCanResend] = useState(false);
    const [countdown, setCountdown] = useState(60);
    const [resendCount, setResendCount] = useState(0);
    const MAX_RESENDS = 3;

    const navigate = useNavigate();
    const location = useLocation();

    // Get email from navigation state
    // NOTE: password is never passed in navigation state — plain-text credentials
    // must not be stored outside of the login form.
    const email = location.state?.email;
    const username = location.state?.username;

    // Redirect if no email
    useEffect(() => {
        if (!email) {
            navigate('/signup', { replace: true });
        }
    }, [email, navigate]);

    // Countdown timer for resend button
    useEffect(() => {
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        } else {
            setCanResend(true);
        }
    }, [countdown]);

    // Auto-focus first input
    useEffect(() => {
        document.getElementById('code-0')?.focus();
    }, []);

    const handleChange = (index, value) => {
        // Only allow numbers
        if (value && !/^\d$/.test(value)) return;

        const newCode = [...code];
        newCode[index] = value;
        setCode(newCode);

        // Auto-focus next input
        if (value && index < 5) {
            document.getElementById(`code-${index + 1}`)?.focus();
        }
    };

    const handleKeyDown = (index, e) => {
        // Handle backspace
        if (e.key === 'Backspace' && !code[index] && index > 0) {
            document.getElementById(`code-${index - 1}`)?.focus();
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').slice(0, 6);

        if (!/^\d+$/.test(pastedData)) return;

        const newCode = pastedData.split('').concat(Array(6).fill('')).slice(0, 6);
        setCode(newCode);

        // Focus last filled input
        const lastIndex = Math.min(pastedData.length, 5);
        document.getElementById(`code-${lastIndex}`)?.focus();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const verificationCode = code.join('');

        if (verificationCode.length !== 6) {
            setError('Please enter the complete 6-digit code');
            return;
        }

        setLoading(true);

        try {
            // Verify the code
            await verifyCode({
                email: email,
                code: verificationCode,
            });

            setSuccess('Email verified successfully! Redirecting to login...');

            // Always redirect to login page — never auto-login with a stored password
            setTimeout(() => {
                navigate('/login', {
                    replace: true,
                    state: {
                        message: 'Email verified! Please login to continue.',
                        email: email
                    }
                });
            }, 1500);
        } catch (err) {
            const errorMessage = err.message || err.detail || 'Verification failed. Please try again.';
            setError(errorMessage);
            logger.error('Verification error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (!canResend || resendCount >= MAX_RESENDS) return;

        setResending(true);
        setError('');
        setSuccess('');

        try {
            await resendCode({ email: email });
            const newCount = resendCount + 1;
            setResendCount(newCount);
            setSuccess('Verification code resent to your email!');
            setCanResend(false);
            // Progressive backoff: 60s × attempt number
            setCountdown(60 * newCount);
        } catch (err) {
            const errorMessage = err.message || err.detail || 'Failed to resend code. Please try again.';
            setError(errorMessage);
            logger.error('Resend error:', err);
        } finally {
            setResending(false);
        }
    };

    return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-8 relative">
            <div className="absolute top-4 right-4">
                <ThemeToggle />
            </div>
            <div className="w-full max-w-md">
                {/* Logo/Brand */}
                <div className="text-center mb-8">
                    <img src="/nxtgenai-logo.svg" alt="NxtGenAI" className="h-14 w-auto mx-auto mb-4 object-contain" />
                    <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">
                        Verify your email
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        We sent a 6-digit code to <strong>{email}</strong>
                    </p>
                </div>

                {/* Verification Form */}
                <div className="bg-card rounded-2xl shadow-sm border border-input p-6 sm:p-8">
                    {/* Success Message */}
                    {success && (
                        <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-emerald-700 dark:text-emerald-300">{success}</p>
                        </div>
                    )}

                    {/* Error Message */}
                    {error && (
                        <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-900 flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Code Input */}
                        <div className="space-y-2">
                            <label className="block text-xs font-medium text-foreground text-center">
                                Enter verification code
                            </label>
                            <div className="flex gap-2 justify-center" onPaste={handlePaste}>
                                {code.map((digit, index) => (
                                    <input
                                        key={index}
                                        id={`code-${index}`}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) => handleChange(index, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(index, e)}
                                        className="w-12 h-14 text-center text-2xl font-bold rounded-lg border-2 border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                        disabled={loading}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading || code.join('').length !== 6}
                            className="inline-flex w-full h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-background disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                        >
                            {loading ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    Verifying...
                                </>
                            ) : (
                                'Verify Email'
                            )}
                        </button>

                        {/* Resend Code */}
                        <div className="text-center">
                            <p className="text-sm text-muted-foreground mb-2">
                                Didn't receive the code?
                            </p>
                            <button
                                type="button"
                                onClick={handleResend}
                                disabled={!canResend || resending || resendCount >= MAX_RESENDS}
                                className="text-sm font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 disabled:text-muted-foreground disabled:cursor-not-allowed transition-colors"
                            >
                                {resending ? (
                                    'Resending...'
                                ) : resendCount >= MAX_RESENDS ? (
                                    'Max resends reached — check your spam folder'
                                ) : canResend ? (
                                    `Resend code (${MAX_RESENDS - resendCount} left)`
                                ) : (
                                    `Resend in ${countdown}s`
                                )}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Back to signup */}
                <p className="text-center mt-6 text-sm text-muted-foreground">
                    Wrong email?{' '}
                    <button
                        onClick={() => navigate('/signup')}
                        className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium"
                    >
                        Go back
                    </button>
                </p>
            </div>
        </div>
    );
};

export default VerifyEmail;
