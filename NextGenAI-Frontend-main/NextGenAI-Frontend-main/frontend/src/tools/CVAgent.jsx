import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import {
    Users,
    Upload,
    Plus,
    Trash2,
    ChevronLeft,
    Download,
    CheckCircle2,
    AlertCircle,
    BarChart3,
    Search,
    FileText,
    Mail,
    Phone,
    Filter,
    Columns
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { toast } from 'react-toastify';
import api from '../api/client';
import logger from '../utils/logger';

// Lazy-load Plotly (~4.5 MB) — only loaded when chart renders
const Plot = lazy(() => import('react-plotly.js'));

const toStars = (n) => {
    const rating = Number.isFinite(+n) ? Math.max(0, Math.min(5, +n)) : 0;
    return "⭐".repeat(rating) + "★".repeat(5 - rating);
};

const candidateStatus = (score) => {
    const s = +score || 0;
    if (s >= 80) return ["🟢", "Strong", "text-green-600"];
    if (s >= 60) return ["🟡", "Moderate", "text-amber-600"];
    return ["🔴", "Weak", "text-red-600"];
};

const TAB2_COLUMNS = [
    { key: "full_name", label: "Name", default: true },
    { key: "email", label: "Email", default: false },
    { key: "phone_number", label: "Phone Number", default: true },
    { key: "ai_score", label: "Score", default: true },
    { key: "recommendation", label: "Recommendation", default: true },
    { key: "strengths", label: "Strengths", default: false },
    { key: "weaknesses", label: "Weaknesses", default: false },
    { key: "missing_requirements", label: "Missing Requirements", default: false },
];

const CVAgent = ({ userCredits, onCreditsUpdate, userPlan }) => {
    const [view, setView] = useState('list'); // 'list', 'create', 'dashboard'
    const [dashboards, setDashboards] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedDashboard, setSelectedDashboard] = useState(null);
    const [candidates, setCandidates] = useState([]);

    // Create Dashboard State
    const [jobTitle, setJobTitle] = useState("");
    const [jobDescription, setJobDescription] = useState("");
    const [responsibilities, setResponsibilities] = useState("");
    const [requirements, setRequirements] = useState("");
    const [files, setFiles] = useState([]);

    // Dashboard View State
    const [activeTab, setActiveTab] = useState("top");
    const [topN, setTopN] = useState(5);
    const [selectedCandidate, setSelectedCandidate] = useState(null);
    const [visibleCols, setVisibleCols] = useState(
        TAB2_COLUMNS.reduce((acc, col) => ({ ...acc, [col.key]: col.default }), {})
    );

    // Filters
    const [scoreRange, setScoreRange] = useState([0, 100]);
    const [recFilter, setRecFilter] = useState("All");

    useEffect(() => {
        fetchDashboards();
    }, []);

    const fetchDashboards = async () => {
        try {
            setLoading(true);
            const data = await api.get('/cv-agent/dashboards');
            setDashboards(data);
        } catch (e) {
            toast.error("⚠️ Unable to load your dashboards. Please refresh the page.");
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();

        try {
            if (!jobTitle || !jobDescription || !files.length) {
                logger.warn("Validation failed: missing fields or files");
                toast.error("⚠️ Please enter job title, job description, and upload at least one CV.");
                return;
            }

            if (userCredits !== 'unlimited' && userCredits < 5) {
                logger.warn("Insufficient credits:", userCredits);
                toast.error("⚠️ You need 5 credits to use the CV Agent. Please upgrade your plan.");
                return;
            }

            setLoading(true);
            const form = new FormData();
            form.append("job_title", jobTitle);
            form.append("job_description", jobDescription);
            form.append("responsibilities", responsibilities);
            form.append("requirements", requirements);
            files.forEach((f, i) => {
                form.append("files", f.file);
            });

            const data = await api.postForm('/cv-agent/create', form);

            toast.success("Dashboard created successfully (5 credits deducted)");

            // Deduct 5 credits from UI
            if (onCreditsUpdate && userCredits !== 'unlimited') {
                onCreditsUpdate(userCredits - 5);
            }

            setDashboards([data, ...dashboards]);
            await handleViewDashboard(data);
        } catch (e) {
            logger.error("Dashboard creation failed:", e);
            let msg = "⚠️ Unable to create dashboard. Please try again.";

            // client.js throws { status, message, data }
            if (e.data && e.data.detail) {
                const detail = e.data.detail;
                if (typeof detail === 'object' && detail.message) {
                    msg = `⚠️ ${detail.message}`;
                } else if (typeof detail === 'string') {
                    msg = `⚠️ ${detail}`;
                }
            } else if (e.message) {
                msg = `⚠️ ${e.message}`;
            } else if (e.statusText === 'Serialization Error') {
                msg = "⚠️ Invalid characters in your input. Please check your text.";
            }
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleViewDashboard = async (dashboard) => {
        setSelectedDashboard(dashboard);
        setView('dashboard');
        try {
            setLoading(true);
            const data = await api.get(`/cv-agent/candidates/${dashboard.id}`);
            setCandidates(data);
            if (data.length > 0) setSelectedCandidate(data[0]);
        } catch (e) {
            toast.error("⚠️ Unable to load candidates. Please try again or refresh the page.");
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteDashboard = async (id, e) => {
        e.stopPropagation();
        if (!window.confirm("Are you sure you want to delete this analysis?")) return;
        try {
            await api.delete(`/cv-agent/dashboards/${id}`);
            setDashboards(dashboards.filter(d => d.id !== id));
            toast.success("Analysis deleted");
        } catch (e) {
            toast.error("⚠️ Unable to delete this analysis. Please try again.");
        }
    };

    const onDrop = useCallback((acceptedFiles) => {
        const pdfs = acceptedFiles
            .filter((f) => f.type === "application/pdf")
            .map((file) => ({
                file,
                id: Math.random().toString(36).substring(7),
            }));

        setFiles((prev) => {
            if (prev.length + pdfs.length > 20) {
                toast.warning("⚠️ Maximum 20 CVs allowed. Please remove some files.");
                return prev;
            }
            return [...prev, ...pdfs];
        });
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { "application/pdf": [".pdf"] },
        maxFiles: 20,
    });

    const sortedCandidates = useMemo(() =>
        [...candidates].sort((a, b) => (b.ai_score ?? 0) - (a.ai_score ?? 0)),
        [candidates]);

    const topCandidates = useMemo(() =>
        sortedCandidates.slice(0, topN),
        [sortedCandidates, topN]);

    const filteredCandidates = useMemo(() => {
        return candidates.filter(c => {
            const scoreOk = (c.ai_score ?? 0) >= scoreRange[0] && (c.ai_score ?? 0) <= scoreRange[1];
            const recOk = recFilter === "All" || c.recommendation === recFilter;
            return scoreOk && recOk;
        });
    }, [candidates, scoreRange, recFilter]);

    if (view === 'create') {
        return (
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <button onClick={() => setView('list')} className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2">
                        <ChevronLeft className="w-4 h-4" />
                        Back to Homepage
                    </button>
                    <h2 className="text-xl font-bold text-slate-900">Create New Dashboard</h2>
                </div>

                <form onSubmit={handleCreate} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Job Title</label>
                                <input
                                    value={jobTitle}
                                    onChange={e => setJobTitle(e.target.value)}
                                    className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                                    placeholder="e.g. Senior Software Engineer"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Job Description</label>
                                <textarea
                                    value={jobDescription}
                                    onChange={e => setJobDescription(e.target.value)}
                                    rows={4}
                                    className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                                    placeholder="Describe the role..."
                                    required
                                />
                            </div>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Responsibilities</label>
                                <textarea
                                    value={responsibilities}
                                    onChange={e => setResponsibilities(e.target.value)}
                                    rows={2}
                                    className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                                    placeholder="Key responsibilities..."
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Requirements</label>
                                <textarea
                                    value={requirements}
                                    onChange={e => setRequirements(e.target.value)}
                                    rows={2}
                                    className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                                    placeholder="Skills, experience..."
                                />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-slate-700">Upload CVs (PDF only, max 20)</label>
                        <div
                            {...getRootProps()}
                            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${isDragActive ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-indigo-400'
                                }`}
                        >
                            <input {...getInputProps()} />
                            <Upload className="w-10 h-10 text-slate-400 mx-auto mb-4" />
                            <p className="text-slate-600">Drag & drop files here, or click to browse</p>
                        </div>

                        {files.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-4">
                                {files.map(f => (
                                    <div key={f.id} className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full text-sm text-slate-700">
                                        <FileText className="w-4 h-4" />
                                        <span className="truncate max-w-[150px]">{f.file.name}</span>
                                        <button type="button" onClick={() => setFiles(files.filter(x => x.id !== f.id))} className="text-slate-400 hover:text-red-500">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {loading ? "Processing..." : "Create Dashboard"}
                    </button>
                </form>
            </div>
        );
    }

    if (view === 'dashboard' && selectedDashboard) {
        return (
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setView('list')} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">{selectedDashboard.title}</h2>
                            <p className="text-sm text-slate-500">AI Screening Results</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="bg-white border px-4 py-2 rounded-lg flex items-center gap-4 shadow-sm">
                            <div className="text-center">
                                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Candidates</p>
                                <p className="font-bold text-indigo-600">{candidates.length}</p>
                            </div>
                            <div className="w-px h-8 bg-slate-100" />
                            <div className="text-center">
                                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Avg Score</p>
                                <p className="font-bold text-indigo-600">
                                    {candidates.length > 0
                                        ? (candidates.reduce((a, b) => a + (b.ai_score || 0), 0) / candidates.length).toFixed(1)
                                        : 'N/A'
                                    }
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {selectedDashboard.summary && (
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3">
                        <AlertCircle className="w-5 h-5 text-indigo-600 shrink-0" />
                        <p className="text-sm text-indigo-800 italic">{selectedDashboard.summary}</p>
                    </div>
                )}

                {/* Tabs */}
                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
                    <button
                        onClick={() => setActiveTab('top')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'top' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                        🏆 Top Talent
                    </button>
                    <button
                        onClick={() => setActiveTab('all')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'all' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                        📑 All Candidates
                    </button>
                    <button
                        onClick={() => setActiveTab('stats')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'stats' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                        📊 Insights
                    </button>
                </div>

                {activeTab === 'top' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-1 space-y-4">
                            <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                <Users className="w-4 h-4 text-indigo-600" />
                                Rankings
                            </h3>
                            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2">
                                {sortedCandidates.map((c, i) => {
                                    const [icon, text, color] = candidateStatus(c.ai_score);
                                    return (
                                        <button
                                            key={c.id}
                                            onClick={() => setSelectedCandidate(c)}
                                            className={`w-full text-left p-4 rounded-xl border transition-all ${selectedCandidate?.id === c.id
                                                ? 'border-indigo-500 bg-indigo-50/50 shadow-sm ring-1 ring-indigo-500'
                                                : 'border-slate-200 bg-white hover:border-indigo-300'
                                                }`}
                                        >
                                            <div className="flex justify-between items-start mb-1">
                                                <span className="font-bold text-slate-900">{c.full_name}</span>
                                                <span className={`text-xs font-bold ${color}`}>{c.ai_score}%</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                                <span>{icon} {c.recommendation}</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="lg:col-span-2">
                            {selectedCandidate ? (
                                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-sm">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
                                        <div>
                                            <h3 className="text-2xl font-bold text-slate-900">{selectedCandidate.full_name}</h3>
                                            <div className="flex flex-wrap gap-4 mt-2">
                                                <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                                    <Mail className="w-4 h-4" />
                                                    {selectedCandidate.email}
                                                </div>
                                                {selectedCandidate.phone_number && (
                                                    <div className="flex items-center gap-1.5 text-sm text-slate-600">
                                                        <Phone className="w-4 h-4" />
                                                        {selectedCandidate.phone_number}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="px-4 py-2 bg-slate-50 rounded-xl text-center border border-slate-200">
                                            <p className="text-[10px] text-slate-500 uppercase font-bold">AI Score</p>
                                            <p className={`text-2xl font-black ${candidateStatus(selectedCandidate.ai_score)[2]}`}>
                                                {selectedCandidate.ai_score}%
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-4">
                                            <div className="space-y-2">
                                                <h4 className="font-bold text-slate-800 flex items-center gap-2">
                                                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                                                    Key Strengths
                                                </h4>
                                                <p className="text-sm text-slate-600 leading-relaxed bg-green-50/50 p-3 rounded-lg border border-green-100">
                                                    {selectedCandidate.strengths}
                                                </p>
                                            </div>
                                            <div className="space-y-2">
                                                <h4 className="font-bold text-slate-800 flex items-center gap-2">
                                                    <AlertCircle className="w-4 h-4 text-amber-500" />
                                                    Areas for Concern
                                                </h4>
                                                <p className="text-sm text-slate-600 leading-relaxed bg-amber-50/50 p-3 rounded-lg border border-amber-100">
                                                    {selectedCandidate.weaknesses || "No major concerns identified."}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="space-y-4">
                                            <div className="space-y-2 text-sm">
                                                <h4 className="font-bold text-slate-800">Recruiter Insights</h4>
                                                <div className="bg-slate-50 p-4 rounded-xl space-y-3">
                                                    <div>
                                                        <p className="text-xs font-bold text-slate-500 uppercase">Background Match</p>
                                                        <div className="flex items-center justify-between mt-1">
                                                            <span className="text-amber-500">{toStars(selectedCandidate.breakdown_skills_experience_rating)}</span>
                                                            <span className="text-[10px] font-bold text-slate-400">{selectedCandidate.breakdown_skills_experience_rating}/5</span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 mt-1 italic">"{selectedCandidate.breakdown_skills_experience_reason}"</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-bold text-slate-500 uppercase">Education Score</p>
                                                        <div className="flex items-center justify-between mt-1">
                                                            <span className="text-amber-500">{toStars(selectedCandidate.breakdown_education_rating)}</span>
                                                            <span className="text-[10px] font-bold text-slate-400">{selectedCandidate.breakdown_education_rating}/5</span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 mt-1 italic">"{selectedCandidate.breakdown_education_reason}"</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <h4 className="font-bold text-slate-800">AI Summary</h4>
                                        <p className="text-sm text-slate-600 leading-relaxed">
                                            {selectedCandidate.summary}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-slate-400 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 p-12">
                                    <Users className="w-12 h-12 mb-4 opacity-20" />
                                    <p>Select a candidate to view detailed AI analysis</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'all' && (
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                                <Filter className="w-4 h-4 text-slate-400" />
                                <span className="text-sm font-medium text-slate-700">Filters</span>
                                <select
                                    value={recFilter}
                                    onChange={e => setRecFilter(e.target.value)}
                                    className="text-sm border-slate-200 rounded-md py-1"
                                >
                                    <option>All</option>
                                    <option>Highly Recommended</option>
                                    <option>Recommended</option>
                                    <option>Not Recommended</option>
                                </select>
                            </div>
                            <button className="text-xs text-indigo-600 font-bold flex items-center gap-1 hover:underline">
                                <Download className="w-3 h-3" /> Export CSV
                            </button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 text-slate-600 text-[10px] uppercase font-bold tracking-wider">
                                    <tr>
                                        <th className="px-6 py-4">Candidate</th>
                                        <th className="px-6 py-4">Score</th>
                                        <th className="px-6 py-4">Recommendation</th>
                                        <th className="px-6 py-4">Strengths</th>
                                        <th className="px-6 py-4">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredCandidates.map(c => (
                                        <tr key={c.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <p className="text-sm font-bold text-slate-900">{c.full_name}</p>
                                                <p className="text-[11px] text-slate-500">{c.email}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`text-sm font-black ${candidateStatus(c.ai_score)[2]}`}>{c.ai_score}%</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded-md text-[10px] font-bold ${c.recommendation === 'Highly Recommended' ? 'bg-green-100 text-green-700' :
                                                    c.recommendation === 'Recommended' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                                    }`}>
                                                    {c.recommendation}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="text-xs text-slate-500 line-clamp-1 max-w-[200px]">{c.strengths}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <button
                                                    onClick={() => { setSelectedCandidate(c); setActiveTab('top'); }}
                                                    className="text-xs text-indigo-600 font-bold hover:underline"
                                                >
                                                    Analyze
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === 'stats' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                            <h3 className="font-bold text-slate-800 mb-6">Candidate Leaderboard</h3>
                            <Suspense fallback={<div className="h-[400px] flex items-center justify-center text-slate-400">Loading chart…</div>}>
                            <Plot
                                data={[
                                    {
                                        type: "bar",
                                        orientation: "h",
                                        x: sortedCandidates.slice(0, 10).map((c) => c.ai_score).reverse(),
                                        y: sortedCandidates.slice(0, 10).map((c) => c.full_name).reverse(),
                                        marker: { color: "#4f46e5" },
                                    },
                                ]}
                                layout={{
                                    height: 400,
                                    margin: { l: 120, r: 20, t: 20, b: 40 },
                                    paper_bgcolor: "transparent",
                                    plot_bgcolor: "transparent",
                                    xaxis: { fixedrange: true },
                                    yaxis: { fixedrange: true },
                                }}
                                config={{ displayModeBar: false }}
                                style={{ width: "100%" }}
                            />
                            </Suspense>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                            <h3 className="font-bold text-slate-800 mb-6">Recommendation Distribution</h3>
                            <Suspense fallback={<div className="h-[400px] flex items-center justify-center text-slate-400">Loading chart…</div>}>
                            <Plot
                                data={[
                                    {
                                        type: "pie",
                                        labels: ["Highly Recommended", "Recommended", "Not Recommended"],
                                        values: [
                                            candidates.filter(c => c.recommendation === "Highly Recommended").length,
                                            candidates.filter(c => c.recommendation === "Recommended").length,
                                            candidates.filter(c => c.recommendation === "Not Recommended").length
                                        ],
                                        marker: { colors: ["#22c55e", "#f59e0b", "#ef4444"] },
                                    },
                                ]}
                                layout={{
                                    height: 400,
                                    margin: { t: 20, b: 20, l: 20, r: 20 },
                                    paper_bgcolor: "transparent",
                                    plot_bgcolor: "transparent",
                                }}
                                config={{ displayModeBar: false }}
                                style={{ width: "100%" }}
                            />
                            </Suspense>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">My Dashboards</h2>
                <button
                    onClick={() => setView('create')}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    Create New Dashboard
                </button>
            </div>

            {loading && dashboards.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="bg-white border border-slate-200 rounded-2xl p-6 animate-pulse space-y-4">
                            <div className="h-6 w-3/4 bg-slate-100 rounded" />
                            <div className="h-20 w-full bg-slate-50 rounded" />
                            <div className="h-4 w-1/2 bg-slate-100 rounded" />
                        </div>
                    ))}
                </div>
            ) : dashboards.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {dashboards.map(dashboard => (
                        <div
                            key={dashboard.id}
                            onClick={() => handleViewDashboard(dashboard)}
                            className="bg-white border border-slate-200 rounded-2xl p-6 hover:shadow-lg hover:border-indigo-200 transition-all cursor-pointer group"
                        >
                            <div className="flex justify-between items-start mb-4">
                                <h3 className="font-bold text-slate-900 line-clamp-1 group-hover:text-indigo-600 transition-colors">
                                    {dashboard.title}
                                </h3>
                                <button
                                    onClick={(e) => handleDeleteDashboard(dashboard.id, e)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                            <p className="text-sm text-slate-500 mb-6 line-clamp-3 min-h-[60px]">
                                {dashboard.summary || 'Click to view analysis results...'}
                            </p>
                            <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                                <div className="flex items-center gap-4">
                                    <div className="text-center">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Users</p>
                                        <p className="text-sm font-bold text-slate-700">{dashboard.total_candidates || 0}</p>
                                    </div>
                                    <div className="text-center">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Avg</p>
                                        <p className="text-sm font-bold text-slate-700">{dashboard.avg_score || '0'}%</p>
                                    </div>
                                </div>
                                <span className="text-[10px] text-slate-400 font-medium">
                                    {new Date(dashboard.created_at).toLocaleDateString()}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-center py-20 bg-white border border-slate-200 rounded-2xl shadow-sm">
                    <h3 className="text-lg font-bold text-slate-900">No Dashboards Yet</h3>
                    <p className="text-slate-500 max-w-sm mx-auto mt-2">
                        Get started by creating your first CV screening dashboard.
                    </p>
                    <button
                        onClick={() => setView('create')}
                        className="mt-6 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-xl text-sm font-bold transition-all"
                    >
                        Create New Dashboard
                    </button>
                </div>
            )}
        </div>
    );
};

export default CVAgent;
