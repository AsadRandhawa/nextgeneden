import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, ChevronLeft, Check, SkipForward } from 'lucide-react';

import { toast } from 'react-toastify';
import { getSurvey, submitSurvey } from '../api/onboarding';
import { markOnboardingCompleted } from '../utils/onboarding';
import { clearAuthCache } from '../components/ProtectedRoute';
import logger from '../utils/logger';

const questions = [
    {
        id: 'based_in',
        question: 'Where are you based?',
        type: 'dropdown',
        options: ['Australia', 'New Zealand', 'United States', 'United Kingdom', 'Canada', 'Europe', 'Asia', 'Other']
    },
    {
        id: 'description',
        question: 'Which best describes you?',
        type: 'dropdown',
        options: ['I run a business', 'I work for a business', 'I’m self employed / freelance', 'I’m just exploring or learning']
    },
    {
        id: 'work_type',
        question: 'What type of work are you mainly involved in?',
        type: 'dropdown',
        options: [
            'Trades & services',
            'Retail or online selling',
            'Marketing, content, or social media',
            'Professional services',
            'Health, fitness, or wellbeing',
            'Real estate or property',
            'Education or training',
            'Technology or software',
            'Administration or office work',
            'Other / not sure'
        ]
    },
    {
        id: 'main_goal',
        question: 'What do you mainly want help with?',
        type: 'multiselect',
        options: [
            'Saving time on repetitive tasks',
            'Writing or creating content',
            'Getting more customers or leads',
            'Organising work or admin',
            'Answering customer messages',
            'Researching or planning',
            'Learning how to use AI',
            'Just exploring what’s possible'
        ]
    },
    {
        id: 'ai_comfort',
        question: 'How comfortable are you with AI tools?',
        type: 'dropdown',
        options: [
            'New to AI — guide me step by step',
            'Some experience — keep things simple',
            'Comfortable — I know what I’m doing'
        ]
    },
    {
        id: 'ai_response_preference',
        question: 'How would you like AI to respond?',
        type: 'dropdown',
        options: [
            'Short and simple answers',
            'Balanced detail',
            'Detailed and advanced responses'
        ]
    }
];

export default function OnboardingSurvey() {
    const navigate = useNavigate();
    const [currentStep, setCurrentStep] = useState(0);
    const [pageLoading, setPageLoading] = useState(true);
    const [answers, setAnswers] = useState({
        based_in: '',
        description: '',
        work_type: '',
        main_goal: [],
        ai_comfort: '',
        ai_response_preference: ''
    });
    const [loading, setLoading] = useState(false);

    // Load existing survey on page mount
    useEffect(() => {
        const loadExistingSurvey = async () => {
            try {
                const survey = await getSurvey();
                
                if (survey) {
                    // Pre-populate form with existing survey data
                    setAnswers({
                        based_in: survey.based_in || '',
                        description: survey.description || '',
                        work_type: survey.work_type || '',
                        main_goal: survey.main_goal || [],
                        ai_comfort: survey.ai_comfort || '',
                        ai_response_preference: survey.ai_response_preference || ''
                    });
                    logger.info('Loaded existing survey data');
                }
            } catch (error) {
                // 404 is not an error - just means user hasn't completed survey yet
                if (error.response?.status === 404) {
                    logger.info('No existing survey found - showing empty form');
                } else {
                    logger.warn('Failed to load existing survey:', error.message);
                }
            } finally {
                setPageLoading(false);
            }
        };

        loadExistingSurvey();
    }, []);

    const currentQuestion = questions[currentStep];
    const isLastStep = currentStep === questions.length - 1;

    const handleSelect = (value) => {
        if (currentQuestion.type === 'multiselect') {
            const currentSelection = answers[currentQuestion.id] || [];
            const newSelection = currentSelection.includes(value)
                ? currentSelection.filter(item => item !== value)
                : [...currentSelection, value];
            setAnswers({ ...answers, [currentQuestion.id]: newSelection });
        } else {
            setAnswers({ ...answers, [currentQuestion.id]: value });
        }
    };

    const handleNext = async () => {
        if (isLastStep) {
            await handleSubmit();
        } else {
            setCurrentStep(prev => prev + 1);
        }
    };

    const handleSkip = async () => {
        if (isLastStep) {
            await handleSubmit();
        } else {
            setCurrentStep(prev => prev + 1);
        }
    };

    const handleSubmit = async () => {
        setLoading(true);
        try {
            // Send only non-empty fields to API
            const surveyData = {
                based_in: answers.based_in || undefined,
                description: answers.description || undefined,
                work_type: answers.work_type || undefined,
                main_goal: answers.main_goal && answers.main_goal.length > 0 ? answers.main_goal : undefined,
                ai_comfort: answers.ai_comfort || undefined,
                ai_response_preference: answers.ai_response_preference || undefined
            };
            
            // Remove undefined fields
            Object.keys(surveyData).forEach(key => surveyData[key] === undefined && delete surveyData[key]);
            
            const response = await submitSurvey(surveyData);
            
            logger.info('Survey submitted successfully', response);
            
            // Mark onboarding as completed
            markOnboardingCompleted();
            clearAuthCache();
            
            toast.success('Profile updated successfully!');
            navigate('/dashboard');
        } catch (error) {
            logger.error("Error submitting survey", error);
            
            // Show specific error messages
            if (error.response?.status === 422) {
                toast.error('Please check your answers and try again.');
            } else if (error.response?.status === 401) {
                toast.error('Your session expired. Please login again.');
                navigate('/login');
            } else {
                toast.error('Failed to save preferences, but taking you to dashboard.');
            }
            
            // Even if survey submission fails, mark onboarding as completed
            // so user doesn't get stuck in a loop
            markOnboardingCompleted();
            navigate('/dashboard');
        } finally {
            setLoading(false);
        }
    };

    const progress = ((currentStep + 1) / questions.length) * 100;

    // Show loading state while fetching initial survey data
    if (pageLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
                <div className="sm:mx-auto sm:w-full sm:max-w-md">
                    <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
                        <div className="flex items-center justify-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
                        </div>
                        <p className="text-center text-slate-500 mt-4">Loading your profile...</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="w-full bg-slate-200 rounded-full h-2 mb-8">
                    <div
                        className="bg-indigo-600 h-2 rounded-full transition-all duration-300 ease-in-out"
                        style={{ width: `${progress}%` }}
                    />
                </div>

                <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
                    <div className="mb-6">
                        <h2 className="text-2xl font-bold text-slate-900 mb-2">
                            {currentQuestion.question}
                        </h2>
                        <p className="text-sm text-slate-500">
                            Question {currentStep + 1} of {questions.length}
                        </p>
                    </div>

                    <div className="space-y-3">
                        {currentQuestion.options.map((option) => {
                            const isSelected = currentQuestion.type === 'multiselect'
                                ? answers[currentQuestion.id]?.includes(option)
                                : answers[currentQuestion.id] === option;

                            return (
                                <button
                                    key={option}
                                    onClick={() => handleSelect(option)}
                                    className={`w-full text-left px-4 py-3 border rounded-lg transition-all ${isSelected
                                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium ring-1 ring-indigo-600'
                                        : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50'
                                        }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span>{option}</span>
                                        {isSelected && <Check className="w-5 h-5 text-indigo-600" />}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-8 flex items-center justify-between gap-4">
                        <button
                            onClick={handleSkip}
                            className="flex items-center text-slate-500 hover:text-slate-700 font-medium"
                        >
                            Skip <SkipForward className="w-4 h-4 ml-1" />
                        </button>

                        <button
                            onClick={handleNext}
                            disabled={loading}
                            className="flex items-center justify-center px-6 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
                        >
                            {loading ? 'Saving...' : isLastStep ? 'Finish' : 'Next'}
                            {!loading && !isLastStep && <ChevronRight className="w-4 h-4 ml-1" />}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
