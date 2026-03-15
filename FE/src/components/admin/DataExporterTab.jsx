import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Calendar,
  Filter,
  Tag,
  ChevronDown,
  Download,
  FileText,
  Table,
} from "lucide-react";
import DataExportService from "../../services/dataExportService";
import { getSystemPrompts } from "../../services/videoService";

const DataExporterTab = () => {
  const [selectedData, setSelectedData] = useState({
    videoModel: true,
    systemPromptName: true,
    systemPromptText: true,
    systemPromptVersion: true,
    userPromptText: true,
    llmName: true,
    llmVersion: true,
    llmPromptText: true,
    comments: true,
    tags: true,
    ratingSelector: true,
    ratingValue: true,
    ratingTimestamp: true,
    authorId: true,
    referenceImageModel: true,
    includeReferenceImage: true,
    referenceImageUsed: true,
    clipId: true,
  });

  const [activePreset, setActivePreset] = useState("Analysis");
  const [exportFormat, setExportFormat] = useState("NDJSON");
  const [exportProgress, setExportProgress] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Filter states
  const [filters, setFilters] = useState({
    dateRange: { start: "", end: "" }, // No default date selected
    ratingType: "all", // 'positive', 'negative', 'neutral', 'all'
    systemPrompt: "all",
    llm: "all",
    topRated: 40,
    author: "all",
    minVotes: 100,
    minTrials: 100,
    excludeAdminFlags: false,
    onlyFlagged: false,
  });

  // Rating selector state (multi-select per design)
  const [selectedRatingCriteria, setSelectedRatingCriteria] = useState([]);

  // Tag selection states
  const [showTagModal, setShowTagModal] = useState(false);
  const [selectedTags, setSelectedTags] = useState([]);
  const [selectedEmojiType, setSelectedEmojiType] = useState(null); // 'positive', 'neutral', 'negative', or null

  // Prompt modal states
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState('');
  const [promptTitle, setPromptTitle] = useState('');

  // Sticky preview states
  const [isPreviewSticky, setIsPreviewSticky] = useState(false);
  const previewRef = useRef(null);
  const containerRef = useRef(null);


  // Data and filter options state
  const [exportData, setExportData] = useState([]);
  const [filterOptions, setFilterOptions] = useState({
    systemPrompts: [],
    authors: [],
    llms: [],
    videoModels: [],
  });

  // System prompts metadata (name + version) from SystemPromptModal source
  const [systemPromptsMeta, setSystemPromptsMeta] = useState([]);

  // Track if initial data load has completed to avoid flashing empty state
  const [hasLoaded, setHasLoaded] = useState(false);

  // Individual row selection state
  const [selectedRows, setSelectedRows] = useState(new Set());

  // Load filter options on component mount
  useEffect(() => {
    loadFilterOptions();
    // Load system prompt metadata for names and versions
    (async () => {
      try {
        const resp = await getSystemPrompts();
        if (resp && resp.success && Array.isArray(resp.prompts)) {
          setSystemPromptsMeta(resp.prompts);
        }
      } catch (_) {}
    })();
  }, []);

  // Debounced load export data when filters change
  useEffect(() => {
    const handle = setTimeout(() => {
      loadExportData();
    }, 300); // debounce 300ms for smoother UX
    return () => clearTimeout(handle);
  }, [filters, selectedRatingCriteria, selectedTags]);

  // Scroll handler for sticky preview
  useEffect(() => {
    const handleScroll = () => {
      if (previewRef.current && containerRef.current) {
        const previewTop = previewRef.current.offsetTop;
        const scrollTop =
          window.pageYOffset || document.documentElement.scrollTop;
        const containerTop = containerRef.current.offsetTop;

        // Check if we've scrolled past the preview section
        if (scrollTop > previewTop - 20) {
          setIsPreviewSticky(true);
        } else {
          setIsPreviewSticky(false);
        }
      }
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Load filter options from API
  const loadFilterOptions = async () => {
    try {
      setIsLoading(true);
      const response = await DataExportService.getFilterOptions();
      setFilterOptions((prev) => {
        const api = response?.data || {};
        const apiLlms = Array.isArray(api.llms) ? api.llms : [];
        return {
          ...prev,
          ...api,
          llms: apiLlms.length > 0 ? apiLlms : (prev.llms || []),
        };
      });
      if (exportData && exportData.length > 0) {
        const fromRows = Array.from(
          new Set(
            exportData
              .map((row) => {
                const llmName = row?.llmName || row?.llm_model_name || row?.llm_name;
                return llmName !== undefined && llmName !== null ? String(llmName) : '';
              })
              .map((s) => s.trim())
              .filter((s) => s.length > 0)
          )
        ).sort();
        if (fromRows.length > 0) {
          setFilterOptions((prev) => ({ ...prev, llms: fromRows }));
        }
      }
    } catch (error) {
      console.error("Error loading filter options:", error);
      setError("Failed to load filter options");
    } finally {
      setIsLoading(false);
    }
  };

  // Load export data from API
  const loadExportData = async () => {
    try {
      setIsLoading(true);
      setHasLoaded(false);
      setError(null);
      const requestData = {
        ...filters,
        selectedTags,
        selectedFields: selectedData,
        selectedRatingCriteria,
      };
      
      const response = await DataExportService.getExportData(requestData);
      const cleaned = Array.isArray(response.data) ? response.data.map((row) => {
        const toSnake = (s) => {
          if (s === null || s === undefined) return null;
          return String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        };
        const pickFirst = (...vals) => vals.find((v) => v !== undefined && v !== null && String(v).length > 0);
        const coerceBool = (v) => {
          if (v === true || v === 1) return true;
          if (v === false || v === 0 || v === null || v === undefined) return false;
          const s = String(v).trim().toLowerCase();
          return s === 'true' || s === '1' || s === 'yes' || s === 'y';
        };
        const rawSel = row?.ratingSelector;
        let selectorObj = null;
        if (rawSel && typeof rawSel === 'object') selectorObj = rawSel;
        else if (typeof rawSel === 'string') {
          try { selectorObj = JSON.parse(rawSel); } catch (_) { selectorObj = null; }
        }

        if (!selectorObj && typeof rawSel === 'string') {
          const str = rawSel.trim();
          try {
            if (/^[\p{Emoji}\p{Extended_Pictographic}]+$/u.test(str)) {
              selectorObj = { rating: str };
            }
          } catch (_) {}
        }

        const structuredTags = (() => {
          if (!selectorObj || typeof selectorObj !== 'object') return null;
          const get = (obj, keys) => {
            for (const k of keys) {
              const found = Object.keys(obj).find((kk) => String(kk).trim().toLowerCase() === String(k).trim().toLowerCase());
              if (found) return obj[found];
            }
            return null;
          };

          const prompt_adherence = {
            subject: toSnake(get(selectorObj, ['subject'])),
            background: toSnake(get(selectorObj, ['background'])),
            style: toSnake(get(selectorObj, ['style'])),
            lighting: toSnake(get(selectorObj, ['lighting'])),
            genre: toSnake(get(selectorObj, ['genre'])),
            subject_action: toSnake(get(selectorObj, ['subject action','subject_action'])),
          };
          const camera = {
            lens: toSnake(get(selectorObj, ['lens'])),
            motion: toSnake(get(selectorObj, ['camera motion','camera_motion'])),
            framing: toSnake(get(selectorObj, ['framing'])),
            angle: toSnake(get(selectorObj, ['camera angle','camera_angle'])),
            start_frame_match: toSnake(get(selectorObj, ['start frame match','start_frame_match'])),
            end_frame_match: toSnake(get(selectorObj, ['end frame match','end_frame_match'])),
            shot_extension: toSnake(get(selectorObj, ['shot extension','shot_extension'])),
          };

          const prune = (obj) => Object.fromEntries(Object.entries(obj).filter(([,v]) => v !== null));
          const out = { prompt_adherence: prune(prompt_adherence), camera: prune(camera) };
          if (Object.keys(out.prompt_adherence).length === 0 && Object.keys(out.camera).length === 0) {
            const flatValues = Object.entries(selectorObj)
              .filter(([k,v]) => String(k).startsWith('tag_') && v !== null && v !== undefined)
              .map(([,v]) => toSnake(v))
              .filter(Boolean);
            if (flatValues.length > 0) {
              return { other: { tags: flatValues } };
            }
            return null;
          }
          return out;
        })();

        // Reference image derived fields (broader detection)
        const referenceImageUrl = pickFirst(
          row?.referenceImageUrl,
          row?.reference_image_url,
          row?.refImageUrl,
          row?.referenceImage?.url,
          row?.reference_image?.url
        );
        const referenceImageBlob = pickFirst(
          row?.referenceImage,
          row?.reference_image,
          row?.referenceImageData,
          row?.reference_image_data,
          row?.referenceImageBase64,
          row?.reference_image_base64
        );
        const referenceImageModel = pickFirst(
          row?.referenceImageModel,
          row?.reference_image_model,
          row?.refImageModel,
          row?.referenceImage?.model,
          row?.reference_image?.model
        );
        const referenceImageUsed = (
          coerceBool(row?.referenceImageUsed) || coerceBool(row?.reference_image_used) || coerceBool(row?.refImageUsed) || coerceBool(row?.hasReferenceImage) || Boolean(referenceImageUrl || referenceImageBlob)
        );
        const includeReferenceImage = (
          coerceBool(row?.includeReferenceImage) || coerceBool(row?.include_reference_image) || (referenceImageUsed && Boolean(referenceImageUrl || referenceImageBlob))
        );

        // Resolve author id - prefer stable numeric/id over initials
        const resolvedAuthorId = pickFirst(row?.author_id, row?.authorIdNumeric, row?.author_code, row?.authorId, row?.author);

        // Normalize rating value
        const normalizedRatingValue = (() => {
          const rv = pickFirst(row?.ratingValue, row?.rating_value, selectorObj?.value, selectorObj?.score);
          if (rv === undefined || rv === null) return row?.ratingValue;
          const num = Number(rv);
          return Number.isFinite(num) ? num : rv;
        })();

        // Normalize rating emoji and timestamp from multiple possible fields
        const normalizedRatingEmoji = pickFirst(
          row?.ratingEmoji,
          row?.rating_emoji,
          selectorObj?.rating,
          row?.rating // sometimes BE stores emoji in a generic 'rating' field
        );

        const normalizedRatingTimestamp = pickFirst(
          row?.ratingTimestamp,
          row?.rating_timestamp
        );

        return {
          ...row,
          ratingSelector: selectorObj || rawSel || null,
          ratingSelectorJson: structuredTags,
          referenceImageUrl,
          referenceImageUsed,
          referenceImageModel,
          includeReferenceImage,
          authorId: resolvedAuthorId ?? row?.authorId,
          ratingValue: normalizedRatingValue,
          ratingEmoji: normalizedRatingEmoji,
          ratingTimestamp: normalizedRatingTimestamp,
          // Map backend field names to frontend expected names
          llmName: row?.llm_model_name || row?.llmName,
        };
      }) : response.data;
      // Client-side safety filters (fallback if BE filters don't apply)
      const filteredLocally = (rows => {
        if (!Array.isArray(rows)) return rows;
        return rows.filter((row) => {
          // RatingType filter - backend handles this now, no client-side filtering needed
          // if (filters.ratingType && filters.ratingType !== 'all') {
          //   // Backend filtering is now working correctly
          // }
          
          // LLM filter - robust match (handles string/object, case-insensitive, substring)
          if (filters.llm && filters.llm !== 'all') {
            const fv = String(filters.llm ?? '').trim().toLowerCase();
            const raw = row?.llmName;
            let ln = '';
            if (typeof raw === 'string') ln = raw;
            else if (raw && typeof raw === 'object') ln = raw.name || raw.model || '';
            else ln = String(raw || '');
            ln = ln.trim().toLowerCase();
            if (!ln || !ln.includes(fv)) return false;
          }
          
          // System Prompt filter - robust substring match
          if (filters.systemPrompt && filters.systemPrompt !== 'all') {
            const fsp = String(filters.systemPrompt).toLowerCase().trim();
            const sp = String(row?.systemPromptName || '').toLowerCase().trim();
            if (!sp.includes(fsp)) return false;
          }
          
          // Author filter - this is handled by backend, but we can double-check
          // The backend filters by author code, frontend displays initials
          // No additional filtering needed here since backend handles it
          
          // Admin Flags
          if (filters.onlyFlagged) {
            if (!row?.flagged) return false;
          } else if (filters.excludeAdminFlags) {
            if (row?.flagged) return false;
          }
          
          // Min Trials and Min Ratings (if backend doesn't handle these)
          if (Number.isFinite(Number(filters.minTrials)) && Number(filters.minTrials) > 0) {
            if (row.trials !== undefined && Number(row.trials) < Number(filters.minTrials)) return false;
          }
          if (Number.isFinite(Number(filters.minVotes)) && Number(filters.minVotes) > 0) {
            if (row.total_uses !== undefined && Number(row.total_uses) < Number(filters.minVotes)) return false;
          }
          
          return true;
        });
      })(cleaned);

      // Apply Top N after filtering if configured
      let finalRows = filteredLocally;
      if (Number.isFinite(Number(filters.topRated)) && Number(filters.topRated) > 0) {
        finalRows = [...filteredLocally].sort((a,b) => (Number(b?.ratingValue||0) - Number(a?.ratingValue||0))).slice(0, Number(filters.topRated));
      }

      setExportData(finalRows);
      setSelectedRows(new Set(finalRows.map((item) => item.id)));
      // Fallback: populate LLM filter options from loaded data if API provided none
      try {
        const llmOptions = Array.from(
          new Set(
            (finalRows || [])
              .map((row) => {
                // Try multiple possible field names for LLM name
                const llmName = row?.llmName || row?.llm_model_name || row?.llm_name;
                return llmName !== undefined && llmName !== null ? String(llmName) : '';
              })
              .map((s) => s.trim())
              .filter((s) => s.length > 0)
          )
        ).sort();
        if (Array.isArray(llmOptions) && llmOptions.length > 0) {
          setFilterOptions((prev) => ({
            ...prev,
            llms: Array.from(new Set([...(prev.llms || []), ...llmOptions])),
          }));
        }
      } catch (_) {}
      setHasLoaded(true);
    } catch (error) {
      console.error("Error loading export data:", error);
      setError("Failed to load export data");
      setExportData([]);
      setHasLoaded(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRowSelection = (rowId) => {
    setSelectedRows((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(rowId)) {
        newSet.delete(rowId);
      } else {
        newSet.add(rowId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedRows.size === exportData.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(exportData.map((item) => item.id)));
    }
  };

  const handleCheckboxChange = (field) => {
    setSelectedData((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  const handlePresetClick = (preset) => {
    setActivePreset(preset);
    // Apply preset configurations
    if (preset === "Analysis") {
      setSelectedData({
        videoModel: true,
        systemPromptName: true,
        systemPromptText: true,
        systemPromptVersion: true,
        userPromptText: true,
        llmName: true,
        llmVersion: true,
        llmPromptText: true,
        comments: true,
        tags: true,
        ratingValue: true,
        ratingTimestamp: true,
        authorId: true,
        referenceImageModel: true,
        includeReferenceImage: true,
        referenceImageUsed: true,
        clipId: true,
      });
    } else if (preset === "Minimal") {
      setSelectedData({
        videoModel: false,
        systemPromptName: true,
        systemPromptText: false,
        systemPromptVersion: true,
        userPromptText: true,
        llmName: true,
        llmVersion: true,
        llmPromptText: true,
        comments: false,
        tags: false,
        ratingValue: true,
        ratingTimestamp: true,
        authorId: false,
        referenceImageModel: false,
        includeReferenceImage: true,
        referenceImageUsed: true,
        clipId: true,
      });
    } else if (preset === "Debug") {
      setSelectedData({
        videoModel: true,
        systemPromptName: true,
        systemPromptText: true,
        systemPromptVersion: true,
        userPromptText: true,
        llmName: true,
        llmVersion: true,
        llmPromptText: true,
        comments: true,
        tags: true,
        ratingValue: true,
        ratingTimestamp: true,
        authorId: true,
        referenceImageModel: true,
        includeReferenceImage: true,
        referenceImageUsed: true,
        clipId: true,
      });
    }
  };

  const handleFilterChange = (filterType, value) => {
    // Special handling for date range to ensure end date is not before start date
    if (filterType === "dateRange") {
      setFilters((prev) => {
        const newDateRange = { ...prev.dateRange, ...value };

        // If both dates are set, ensure end date is not before start date
        if (
          newDateRange.start &&
          newDateRange.end &&
          newDateRange.end < newDateRange.start
        ) {
          // If end date is before start date, clear the end date
          newDateRange.end = "";
        }

        return {
          ...prev,
          [filterType]: newDateRange,
        };
      });
    } else {
      setFilters((prev) => ({
        ...prev,
        [filterType]: value,
      }));
    }
  };

  // Handle rating criteria selection (multi-select chips)
  const handleRatingCriteriaSelect = (criteria) => {
    setSelectedRatingCriteria((prev) => {
      if (prev.includes(criteria)) {
        return prev.filter((c) => c !== criteria);
      }
      return [...prev, criteria];
    });
  };


  const handleDeselectAllTags = () => {
    setSelectedTags([]);
    setSelectedEmojiType(null);
  };

  const handleViewPrompt = (prompt, title) => {
    setSelectedPrompt(prompt);
    setPromptTitle(title);
    setShowPromptModal(true);
  };

  const handleExport = async () => {
    try {
    setIsExporting(true);
    setExportProgress(0);
      setError(null);

      // Get selected data
      // If user hasn't selected any rows yet, default to all currently loaded rows
      const selectedDataToExport = (selectedRows && selectedRows.size > 0)
        ? exportData.filter((item) => selectedRows.has(item.id))
        : [...exportData];

      if (selectedDataToExport.length === 0) {
        setError("Please select at least one row to export");
        return;
      }

      // Simulate progress
      const progressInterval = setInterval(() => {
        setExportProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return prev;
        }
        return prev + 10;
      });
      }, 100);

      // Export based on format
      if (exportFormat === "CSV") {
        await DataExportService.exportCSV(selectedDataToExport, selectedData);
      } else if (exportFormat === "NDJSON") {
        await DataExportService.exportNDJSON(
          selectedDataToExport,
          selectedData
        );
      }

      clearInterval(progressInterval);
      setExportProgress(100);

      setTimeout(() => {
        setIsExporting(false);
        setExportProgress(0);
      }, 1000);
    } catch (error) {
      console.error("Export error:", error);
      setError("Export failed. Please try again.");
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  // Prompt View Modal Component
  const PromptViewModal = () => {
    if (!showPromptModal) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[80vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-medium text-gray-900">
                {promptTitle}
              </h2>
            </div>
            <button
              onClick={() => setShowPromptModal(false)}
              className="text-gray-500 hover:text-gray-700 transition-colors p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 max-h-[calc(80vh-120px)] overflow-y-auto">
            <div className="mb-2 text-sm text-gray-500">
              {selectedPrompt.length} characters
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <pre className="whitespace-pre-wrap text-sm text-gray-800 font-mono leading-relaxed">
                {selectedPrompt}
              </pre>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
            <button
              onClick={() => setShowPromptModal(false)}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
            >
              Close
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(selectedPrompt);
                // You could add a toast notification here
              }}
              className="px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
            >
              Copy to Clipboard
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Tag Selection Modal Component
  const TagSelectionModal = () => {
    if (!showTagModal) return null;

    // Tag categories matching the DetailedVideoReviewModal structure
    const tagCategories = {
      "Prompt Adherence": {
        Subject: ["Perfect", "Partial", "Poor"],
        Background: ["Spot on", "Glitchy", "Off"],
        Genre: ["Matched", "Confused", "Incorrect"],
        "Subject Action": ["Accurate", "Close", "Wrong"],
        Style: ["Nailed it", "Sort of", "Way off"],
        Lighting: ["As described", "Somewhat off", "Totally wrong"],
      },
      Camera: {
        Lens: ["Looks good", "Too wide", "Too close"],
        Framing: ["Intentional", "Acceptable", "Bad comp"],
        "Camera Motion": ["Spot on", "Shaky", "Unnatural"],
        "Camera Angle": ["Accurate", "Flipped", "Not prompted"],
        "Start Frame Match (Optional*)": ["Perfect", "Frame shift", "No good"],
        "Shot Extension (Optional*)": ["Perfect", "Not quite", "Didn't work"],
        "End Frame Match (Optional*)": ["Perfect", "Frame shift", "No good"],
      },
      World: {
        Environment: ["Amazing", "Average", "Unrealistic"],
        "Background Logic": ["Makes sense", "Confusing", "Illogical"],
        "Background Objects": ["As expected", "Too many", "Inaccurate"],
        "Time / Setting": ["Accurate", "Confusing", "Incoherent"],
        "Background Detail": ["Ideal", "Too rich", "Too sparse"],
        "Reference Match": ["Great", "Partial", "Not at all"],
      },
      "Subject / Character Action": {
        "Subject Motion": ["Natural", "Robotic", "Illogical"],
        Fluidity: ["Smooth", "Twitchy", "Glitchy"],
        Emotion: ["Expressive", "Neutral", "Deadpan"],
      },
      "Subject / Character": {
        "Facial Detail": ["Amazing", "Average", "Unrealistic"],
        Anatomy: ["Makes sense", "Confusing", "Illogical"],
        Expression: ["Accurate", "Confusing", "Incoherent"],
        "Reference Match": ["Great", "Partial", "Not at all"],
      },
      "Wardrobe / Styling": {
        "Costume Accuracy": ["Exact match", "Close enough", "Totally wrong"],
        Accessories: ["Accurate", "Approximate", "Missing"],
        "Color Palette": ["Matches tone", "Mostly right", "Clashing"],
        "Reference Match": ["Great", "Partial", "Not at all"],
      },
      "Props / Objects": {
        Relevance: ["Spot on", "Acceptable", "Totally wrong"],
        "Material Detail": ["Realistic", "Flat", "Glitchy"],
        "Interaction / Use": ["Believable", "Staged / Fake", "Illogical"],
        "Reference Match": ["Great", "Partial", "Not at all"],
      },
      "Lighting / VFX": {
        "Lighting Direction": ["Realistic", "Acceptable", "Unrealistic"],
        Atmosphere: ["Accurate", "Effective", "Artificial"],
        "VFX Material": ["Approximate", "Needs work", "Inappropriate"],
        Consistency: ["Stable", "Inconsistent", "Flickering"],
        "VFX Action": ["Perfect", "Passable", "Looks wrong"],
        "VFX Timing": ["Nailed it", "Early", "Late"],
        "Reference Match": ["Great", "Partial", "Not at all"],
      },
    };

    const handleTagSelect = (category, subcategory, tag) => {
      const tagObject = {
        category,
        name: subcategory,
        value: tag,
        type: tag === 'Perfect' || tag === 'Spot on' || tag === 'Matched' || tag === 'Accurate' || tag === 'Nailed it' || tag === 'As described' || tag === 'Looks good' || tag === 'Intentional' || tag === 'Spot on' || tag === 'Accurate' || tag === 'Perfect' || tag === 'Amazing' || tag === 'Makes sense' || tag === 'As expected' || tag === 'Accurate' || tag === 'Ideal' || tag === 'Great' ? 'positive' :
              tag === 'Partial' || tag === 'Glitchy' || tag === 'Confused' || tag === 'Close' || tag === 'Sort of' || tag === 'Somewhat off' || tag === 'Too wide' || tag === 'Acceptable' || tag === 'Shaky' || tag === 'Flipped' || tag === 'Frame shift' || tag === 'Not quite' || tag === 'Average' || tag === 'Confusing' || tag === 'Too many' || tag === 'Confusing' || tag === 'Too rich' || tag === 'Partial' ? 'neutral' : 'negative'
      };

      // Clear emoji selection when manually selecting individual tags
      setSelectedEmojiType(null);

      setSelectedTags((prev) => {
        const exists = prev.some(
          (t) =>
            t.category === tagObject.category &&
            t.name === tagObject.name &&
            t.value === tagObject.value
        );
        
        if (exists) {
          return prev.filter(
            (t) =>
              !(
                t.category === tagObject.category &&
                t.name === tagObject.name &&
                t.value === tagObject.value
              )
          );
        } else {
          return [...prev, tagObject];
        }
      });
    };

    const handleBulkTagSelection = (type) => {
      // If clicking the same emoji type, deselect it
      if (selectedEmojiType === type) {
        setSelectedEmojiType(null);
        setSelectedTags([]);
        return;
      }

      // Set the selected emoji type
      setSelectedEmojiType(type);

      // Clear existing selections and select all tags of the chosen type
      const tagsToSelect = [];
      Object.entries(tagCategories).forEach(([category, subcategories]) => {
        Object.entries(subcategories).forEach(([subcategory, options]) => {
          options.forEach(option => {
            const tagType = option === 'Perfect' || option === 'Spot on' || option === 'Matched' || option === 'Accurate' || option === 'Nailed it' || option === 'As described' || option === 'Looks good' || option === 'Intentional' || option === 'Spot on' || option === 'Accurate' || option === 'Perfect' || option === 'Amazing' || option === 'Makes sense' || option === 'As expected' || option === 'Accurate' || option === 'Ideal' || option === 'Great' ? 'positive' :
                      option === 'Partial' || option === 'Glitchy' || option === 'Confused' || option === 'Close' || option === 'Sort of' || option === 'Somewhat off' || option === 'Too wide' || option === 'Acceptable' || option === 'Shaky' || option === 'Flipped' || option === 'Frame shift' || option === 'Not quite' || option === 'Average' || option === 'Confusing' || option === 'Too many' || option === 'Confusing' || option === 'Too rich' || option === 'Partial' ? 'neutral' : 'negative';
            
            if (tagType === type) {
              tagsToSelect.push({
                category,
                name: subcategory,
                value: option,
                type: tagType
              });
            }
          });
        });
      });

      setSelectedTags(tagsToSelect);
    };

    const renderCategoryTags = (category, subcategories) => {
      const subcategoryEntries = Object.entries(subcategories);
      const leftColumn = subcategoryEntries.slice(0, Math.ceil(subcategoryEntries.length / 2));
      const rightColumn = subcategoryEntries.slice(Math.ceil(subcategoryEntries.length / 2));

      return (
        <div className="grid grid-cols-2 gap-12">
          {/* Left Column */}
          <div className="space-y-6">
            {leftColumn.map(([subcategory, options]) => (
              <div key={subcategory} className="space-y-3">
                <h4 className="text-gray-700 text-sm font-medium">{subcategory}</h4>
                <div className="flex flex-wrap gap-0">
                  {options.map((option, idx) => {
                    const isSelected = selectedTags.some(
                      (t) =>
                        t.category === category &&
                        t.name === subcategory &&
                        t.value === option
                    );
                    const isFirst = idx === 0;
                    const isLast = idx === options.length - 1;
                    const rounding = isFirst ? 'rounded-l-full' : isLast ? 'rounded-r-full' : 'rounded-none';
                    const collapse = isFirst ? '' : '-ml-px';
                    return (
                      <button
                        key={option}
                        onClick={() => handleTagSelect(category, subcategory, option)}
                        className={`px-5 py-2 text-sm border ${rounding} ${collapse} focus:z-10 transition-all ${
                          isSelected
                            ? 'bg-gray-200 text-black border-gray-300'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {rightColumn.map(([subcategory, options]) => (
              <div key={subcategory} className="space-y-3">
                <h4 className="text-gray-700 text-sm font-medium">{subcategory}</h4>
                <div className="flex flex-wrap gap-0">
                  {options.map((option, idx) => {
                    const isSelected = selectedTags.some(
                      (t) =>
                        t.category === category &&
                        t.name === subcategory &&
                        t.value === option
                    );
                    const isFirst = idx === 0;
                    const isLast = idx === options.length - 1;
                    const rounding = isFirst ? 'rounded-l-full' : isLast ? 'rounded-r-full' : 'rounded-none';
                    const collapse = isFirst ? '' : '-ml-px';
                    return (
                      <button
                        key={option}
                        onClick={() => handleTagSelect(category, subcategory, option)}
                        className={`px-5 py-2 text-sm border ${rounding} ${collapse} focus:z-10 transition-all ${
                          isSelected
                            ? 'bg-gray-200 text-black border-gray-300'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    };

    return (
      <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden border border-gray-200">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">
              Tags
            </h2>
            <button
              onClick={() => setShowTagModal(false)}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>


          {/* Main Content - Tags (scrollable) */}
          <div className="flex h-[calc(90vh-200px)] bg-white">
            <div className="flex-1 overflow-y-auto">
              <div className="p-8 space-y-10">
                {Object.entries(tagCategories).map(([category, subcategories], index) => (
                  <div key={category} className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-gray-900 font-medium text-xl">{category}</h3>
                      {index === 0 && (
                        <div className="flex items-center gap-4">
                          <button
                            onClick={() => handleBulkTagSelection("positive")}
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-lg transition-colors ${
                              selectedEmojiType === "positive" 
                                ? "bg-green-600 ring-2 ring-green-300" 
                                : "bg-green-500 hover:bg-green-600"
                            }`}
                          >
                            🙂
                          </button>
                          <button
                            onClick={() => handleBulkTagSelection("neutral")}
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-lg transition-colors ${
                              selectedEmojiType === "neutral" 
                                ? "bg-yellow-600 ring-2 ring-yellow-300" 
                                : "bg-yellow-500 hover:bg-yellow-600"
                            }`}
                          >
                            😐
                          </button>
                          <button
                            onClick={() => handleBulkTagSelection("negative")}
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-lg transition-colors ${
                              selectedEmojiType === "negative" 
                                ? "bg-red-600 ring-2 ring-red-300" 
                                : "bg-red-500 hover:bg-red-600"
                            }`}
                          >
                            🙁
                          </button>
                          <button
                            onClick={handleDeselectAllTags}
                            className="text-sm text-gray-600 hover:text-gray-800 underline ml-2"
                          >
                            Deselect All
                          </button>
                        </div>
                      )}
                    </div>
                    {renderCategoryTags(category, subcategories)}
                    <div className="h-px bg-gray-200 mt-6" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 bg-gray-50 px-8 py-4 flex justify-end">
            <button
              onClick={() => setShowTagModal(false)}
              className="px-6 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50" ref={containerRef}>
      {/* Custom styles for round black checkboxes */}
      <style>{`
        input[type="checkbox"] {
          appearance: none;
          -webkit-appearance: none;
          -moz-appearance: none;
          width: 16px;
          height: 16px;
          border: 2px solid #d1d5db;
          border-radius: 50%;
          background: white;
          cursor: pointer;
          position: relative;
        }
        
        input[type="checkbox"]:checked {
          background: black;
          border-color: black;
        }
        
        input[type="checkbox"]:checked::after {
          content: '✓';
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          color: white;
          font-size: 10px;
          font-weight: bold;
        }
        
        input[type="checkbox"]:focus {
          outline: none;
          box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.1);
        }
        /* Hide scrollbar for horizontal chip rows */
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
      
      {/* Modals */}
      <PromptViewModal />
      <TagSelectionModal />

      {/* Main Content */}
      <div className="max-w-full px-2 sm:px-4 lg:px-6 xl:px-8 py-2 sm:py-4 lg:py-6 xl:py-8">
        {/* Page Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">
            Data Exporter
          </h1>
        </div>

        {/* Filters Section */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden mb-6">
          <div className="p-6">
            {/* Top Row Filters */}
            <div className="flex flex-nowrap items-center gap-4 mb-6 overflow-x-auto no-scrollbar">
              {/* Date Range */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-500" />
                  <span className="text-sm font-semibold text-gray-900">Date Range</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={filters.dateRange.start}
                    onChange={(e) =>
                      handleFilterChange("dateRange", {
                        ...filters.dateRange,
                        start: e.target.value,
                      })
                    }
                    className="w-36 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-gray-500 text-sm">to</span>
                  <input
                    type="date"
                    value={filters.dateRange.end}
                    onChange={(e) =>
                      handleFilterChange("dateRange", {
                        ...filters.dateRange,
                        end: e.target.value,
                      })
                    }
                    className="w-36 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-gray-400 text-sm">30 days</span>
                </div>
              </div>

              {/* Rating Type */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Rating</span>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      handleFilterChange(
                        "ratingType",
                        filters.ratingType === "positive" ? "all" : "positive"
                      )
                    }
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-lg transition-colors ${
                      filters.ratingType === "positive"
                        ? "bg-green-100 text-green-700 border-2 border-green-300"
                        : "bg-gray-100 text-gray-500 hover:bg-gray-200 border-2 border-transparent"
                    }`}
                  >
                    🙂
                  </button>
                  <button
                    onClick={() =>
                      handleFilterChange(
                        "ratingType",
                        filters.ratingType === "neutral" ? "all" : "neutral"
                      )
                    }
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-lg transition-colors ${
                      filters.ratingType === "neutral"
                        ? "bg-yellow-100 text-yellow-700 border-2 border-yellow-300"
                        : "bg-gray-100 text-gray-500 hover:bg-gray-200 border-2 border-transparent"
                    }`}
                  >
                    😐
                  </button>
                  <button
                    onClick={() =>
                      handleFilterChange(
                        "ratingType",
                        filters.ratingType === "negative" ? "all" : "negative"
                      )
                    }
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-lg transition-colors ${
                      filters.ratingType === "negative"
                        ? "bg-red-100 text-red-700 border-2 border-red-300"
                        : "bg-gray-100 text-gray-500 hover:bg-gray-200 border-2 border-transparent"
                    }`}
                  >
                    🙁
                  </button>
                  
                  {/* <button
                    onClick={() =>
                      handleFilterChange(
                        "ratingType",
                        filters.ratingType === "no_rating" ? "all" : "no_rating"
                      )
                    }
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm transition-colors ${
                      filters.ratingType === "no_rating"
                        ? "bg-gray-100 text-gray-700 border-2 border-gray-300"
                        : "bg-gray-100 text-gray-500 hover:bg-gray-200 border-2 border-transparent"
                    }`}
                    title="Filter by videos with no ratings"
                  >
                    ❌
                  </button> */}
                </div>
              </div>

              {/* Rating Selector Chips - keep on first row next to Rating */}
              {/* <div className="flex flex-col gap-2 flex-shrink min-w-[260px] max-w-[420px]">
                <span className="text-sm font-medium text-gray-700">Rating Selector</span>
                <div className="flex flex-nowrap gap-2 overflow-x-auto no-scrollbar">
                  {["Complete Match","Spatially Accurate","Realistic Lighting"].map((label) => {
                    const isActive = selectedRatingCriteria.includes(label);
                    return (
                      <button
                        key={label}
                        onClick={() => handleRatingCriteriaSelect(label)}
                        className={`px-3 py-1 text-xs rounded-full border transition-colors flex-shrink-0 ${isActive ? 'bg-gray-200 text-gray-800 border-gray-300' : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div> */}

<div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Rating Selector</span>
                <button
                  onClick={() => setShowTagModal(true)}
                  className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-40 text-left flex items-center justify-between"
                >
                  <span className="text-gray-700">
                    {selectedTags.length > 0 ? `${selectedTags.length} selected` : 'Select Tags'}
                  </span>
                  <Tag className="w-4 h-4 text-gray-500" />
                </button>
              </div>

              {/* Top Rated */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Top</span>
                <input
                  type="number"
                  value={filters.topRated}
                  onChange={(e) =>
                    handleFilterChange("topRated", parseInt(e.target.value))
                  }
                  className="w-14 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Min Trial */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Min Trial</span>
                <input
                  type="number"
                  value={filters.minTrials}
                  onChange={(e) =>
                    handleFilterChange("minTrials", parseInt(e.target.value))
                  }
                  className="w-16 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Min Ratings */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Min Ratings</span>
                <input
                  type="number"
                  value={filters.minVotes}
                  onChange={(e) =>
                    handleFilterChange("minVotes", parseInt(e.target.value))
                  }
                  className="w-16 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Spacer to align clear buttons on the right */}

              <div className="flex flex-col gap-1">
                {/* <span className="text-sm font-semibold text-gray-900">Actions</span> */}
                <button 
                  onClick={() => {
                    setFilters({
                      dateRange: { start: "", end: "" },
                      ratingType: "all",
                      systemPrompt: "all",
                      llm: "all",
                      author: "all",
                      topRated: 40,
                      minTrials: 100,
                      minVotes: 100,
                      excludeAdminFlags: false,
                      onlyFlagged: false,
                    });
                    setSelectedRatingCriteria([]);
                    setSelectedTags([]);
                  }}
                  className="text-sm text-gray-600 hover:text-gray-800 whitespace-nowrap"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Active Filters Display */}
            {(selectedTags.length > 0 || filters.author !== 'all' || filters.systemPrompt !== 'all' || filters.llm !== 'all' || (selectedRatingCriteria && selectedRatingCriteria.length > 0)) && (
              <div className="mb-4 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Filter className="w-4 h-4 text-gray-600" />
                  <span className="text-sm font-medium text-gray-900">Active Filters:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {filters.author !== 'all' && (
                    <span className="px-2 py-1 text-xs bg-gray-200 text-gray-800 rounded-full">
                      Author: {filterOptions.authors?.find(a => a.value === filters.author)?.label || filters.author}
                    </span>
                  )}
                  {filters.systemPrompt !== 'all' && (
                    <span className="px-2 py-1 text-xs bg-gray-200 text-gray-800 rounded-full">
                      System Prompt: {filters.systemPrompt}
                    </span>
                  )}
                  {filters.llm !== 'all' && (
                    <span className="px-2 py-1 text-xs bg-gray-200 text-gray-800 rounded-full">
                      LLM: {filters.llm}
                    </span>
                  )}
                  {(selectedRatingCriteria && selectedRatingCriteria.length > 0) && (
                    <span className="px-2 py-1 text-xs bg-gray-200 text-gray-800 rounded-full">
                      Rating: {selectedRatingCriteria.join(', ')}
                    </span>
                  )}
                  {selectedTags.length > 0 && (
                    <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full">
                      Tags: {selectedTags.length} selected
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Selected Tags Display */}
            {selectedTags.length > 0 && (
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Tag className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-900">Selected Tags:</span>
                  <button
                    onClick={handleDeselectAllTags}
                    className="text-xs text-blue-600 hover:text-blue-800 underline"
                  >
                    Clear All
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedTags.map((tag, index) => (
                    <span
                      key={index}
                      className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full"
                    >
                      {tag.category}: {tag.name} - {tag.value}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Row Filters */}
            <div className="flex flex-wrap items-center gap-8">

              {/* System Prompt */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">System Prompt</span>
                <select
                  value={filters.systemPrompt}
                  onChange={(e) =>
                    handleFilterChange("systemPrompt", e.target.value)
                  }
                  className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-40"
                >
                  <option value="all">All System Prompts</option>
                  {(systemPromptsMeta?.length ? systemPromptsMeta.map(p => p.name) : filterOptions.systemPrompts)?.map((prompt) => (
                    <option key={prompt} value={prompt}>
                      {prompt}
                    </option>
                  ))}
                </select>
              </div>

              {/* LLM Model */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">LLM Model</span>
                <select
                  value={filters.llm}
                  onChange={(e) => handleFilterChange("llm", e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-32"
                >
                  <option value="all">All LLMs</option>
                  {filterOptions.llms?.map((llm) => (
                    <option key={llm} value={llm}>
                      {llm}
                    </option>
                  ))}
                </select>
              </div>

              {/* Author */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Author</span>
                <select
                  value={filters.author}
                  onChange={(e) => handleFilterChange("author", e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-24"
                >
                  <option value="all">All Authors</option>
                  {filterOptions.authors?.map((author) => (
                    <option key={author.value} value={author.value}>
                      {author.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Admin Flag Toggle */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Admin Flag</span>
                {/* <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-600">Exclude all Admin Flags</span>
                  <button
                    onClick={() =>
                      handleFilterChange(
                        "excludeAdminFlags",
                        !filters.excludeAdminFlags
                      )
                    }
                    className={`relative inline-flex h-6 w-12 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                      filters.excludeAdminFlags
                        ? "bg-blue-600"
                        : "bg-gray-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        filters.excludeAdminFlags
                          ? "translate-x-6"
                          : "translate-x-1"
                      }`}
                    />
                  </button>
                </div> */}
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-sm text-gray-600">Show only Flagged</span>
                  <button
                    onClick={() =>
                      handleFilterChange(
                        "onlyFlagged",
                        !filters.onlyFlagged
                      )
                    }
                    className={`relative inline-flex h-6 w-12 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                      filters.onlyFlagged ? "bg-blue-600" : "bg-gray-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        filters.onlyFlagged ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Data Selection, Export Controls, and Export Preview */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden mb-4 sm:mb-6">
          <div className="p-3 sm:p-4 lg:p-6">
            <div className="flex flex-col xl:flex-row gap-6 xl:gap-8 xl:items-start">
              {/* Left Side - Data Selection and Export Controls */}
              <div className="flex-1">
                <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        {/* Data Selection */}
                  <div className="flex-1">
                    <h2 className="text-base sm:text-lg font-medium text-gray-900 mb-3 sm:mb-4">
                      Select which data you would like to show on the sheet
                    </h2>

                    <div className="grid grid-cols-3 gap-8">
                      {/* Column 1 */}
                      <div className="space-y-4">
                        {/* Video Model */}
                        <div className="flex items-center">
                          <input 
                            type="checkbox"
                            id="videoModel"
                            checked={selectedData.videoModel}
                            onChange={() => handleCheckboxChange("videoModel")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="videoModel"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            Video Model
                          </label>
                        </div>

                        {/* System Prompt Name */}
                        <div className="flex items-center">
                          <input 
                            type="checkbox"
                            id="systemPromptName"
                            checked={selectedData.systemPromptName}
                            onChange={() => handleCheckboxChange("systemPromptName")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="systemPromptName"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            System Prompt Name
                          </label>
                        </div>

                        {/* System Prompt Text */}
                        <div className="flex items-center">
                          <input 
                            type="checkbox"
                            id="systemPromptText"
                            checked={selectedData.systemPromptText}
                            onChange={() => handleCheckboxChange("systemPromptText")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="systemPromptText"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            System Prompt Text
                          </label>
                        </div>

                        {/* User Prompt Text */}
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="userPromptText"
                            checked={selectedData.userPromptText}
                            onChange={() => handleCheckboxChange("userPromptText")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="userPromptText"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            User Prompt Text
                          </label>
                        </div>

                        {/* LLM Name */}
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="llmName"
                            checked={selectedData.llmName}
                            onChange={() => handleCheckboxChange("llmName")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="llmName"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            LLM Name
                          </label>
                        </div>

                        {/* LLM Prompt Text */}
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="llmPromptText"
                            checked={selectedData.llmPromptText}
                            onChange={() => handleCheckboxChange("llmPromptText")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="llmPromptText"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            LLM Prompt Text
                          </label>
                        </div>
                      </div>

                      {/* Column 2 */}
                      <div className="space-y-4 border-l border-gray-200 pl-8">
                        {/* Comments */}
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="comments"
                            checked={selectedData.comments}
                            onChange={() => handleCheckboxChange("comments")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="comments"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            Comments
                          </label>
                        </div>

                        {/* Rating Selector */}
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="ratingSelector"
                            checked={selectedData.ratingSelector}
                            onChange={() => handleCheckboxChange("ratingSelector")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="ratingSelector"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            Rating Selector
                          </label>
                        </div>

                        {/* Rating Value */}
                        <div className="flex items-center">
                          <input 
                            type="checkbox" 
                            id="ratingValue"
                            checked={selectedData.ratingValue}
                            onChange={() => handleCheckboxChange("ratingValue")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="ratingValue"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            Rating Value
                          </label>
                        </div>

                        {/* Rating Timestamp */}
                        <div className="flex items-center">
                          <input 
                            type="checkbox" 
                            id="ratingTimestamp"
                            checked={selectedData.ratingTimestamp}
                            onChange={() => handleCheckboxChange("ratingTimestamp")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="ratingTimestamp"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            Rating Timestamp
                          </label>
                        </div>

                        {/* Author ID */}
                        <div className="flex items-center">
                          <input 
                            type="checkbox" 
                            id="authorId"
                            checked={selectedData.authorId}
                            onChange={() => handleCheckboxChange("authorId")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="authorId"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            Author ID
                          </label>
                        </div>

                        {/* Reference Image Model */}
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="referenceImageModel"
                            checked={selectedData.referenceImageModel}
                            onChange={() => handleCheckboxChange("referenceImageModel")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="referenceImageModel"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            Reference Image Model
                          </label>
                        </div>
                      </div>
                      
                      {/* Column 3 */}
                      <div className="space-y-4 border-l border-gray-200 pl-8">
                        {/* Include Reference Image */}
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="includeReferenceImage"
                            checked={selectedData.includeReferenceImage}
                            onChange={() => handleCheckboxChange("includeReferenceImage")}
                            className="flex-shrink-0"
                          />
                          <label
                            htmlFor="includeReferenceImage"
                            className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-700"
                          >
                            Include Reference Image
                          </label>
                        </div>
                      </div>
                    </div>
            </div>

                  {/* Export Controls */}
                  <div className="lg:w-80 xl:w-96 flex-shrink-0">
                    <div className="space-y-4">
                      {/* Data Preset */}
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                          Data Preset
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {["Analysis", "Minimal", "Debug"].map((preset) => (
                            <button
                              key={preset}
                              onClick={() => handlePresetClick(preset)}
                              className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                                activePreset === preset
                                  ? "bg-gray-800 text-white"
                                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Export Format */}
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                          Export as
                        </label>
                        <select
                          value={exportFormat}
                          onChange={(e) => setExportFormat(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="CSV">CSV</option>
                          <option value="NDJSON">NDJSON</option>
                        </select>
                      </div>

                      {/* Export Button */}
                      <div>
                        <button
                          onClick={handleExport}
                          disabled={isExporting || isLoading}
                          className={`w-full px-4 py-3 text-white font-medium rounded-lg transition-colors text-sm flex items-center justify-center gap-2 ${
                            isExporting || isLoading
                              ? "bg-gray-400 cursor-not-allowed"
                              : "bg-gray-800 hover:bg-gray-900"
                          }`}
                        >
                          {isExporting ? (
                            <>
                              <Download className="w-4 h-4" />
                              Exporting...
                            </>
                          ) : (
                            <>
                              {exportFormat === "CSV" ? (
                                <Table className="w-4 h-4" />
                              ) : exportFormat === "NDJSON" ? (
                                <FileText className="w-4 h-4" />
                              ) : (
                                <FileText className="w-4 h-4" />
                              )}
                              Export Data
                            </>
                          )}
                        </button>
                      </div>

                      {/* Download Status */}
            {isExporting && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="text-xs text-gray-600">
                              Downloading...
                            </div>
                            <span className="text-xs text-gray-600">
                              {exportProgress}%
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-1">
                            <div
                              className="bg-blue-600 h-1 rounded-full transition-all duration-300"
                    style={{ width: `${exportProgress}%` }}
                  ></div>
                </div>
              </div>
            )}
                    </div>
                  </div>
                </div>
              </div>              
            </div>
          
            {/* Data Quality Warning */}
            {/* {exportData.length > 0 && (
              (() => {
                const totalFields = Object.values(selectedData).filter(Boolean).length;
                const totalCells = exportData.length * totalFields;
                const naCells = exportData.reduce((count, row) => {
                  let rowNAs = 0;
                  if (selectedData.videoModel && (row.videoModel === 'N/A' || !row.videoModel)) rowNAs++;
                  if (selectedData.systemPromptText && (row.systemPromptText === 'N/A' || !row.systemPromptText)) rowNAs++;
                  if (selectedData.llmName && (row.llmName === 'N/A' || !row.llmName)) rowNAs++;
                  if (selectedData.llmVersion && (row.llmVersion === 'N/A' || !row.llmVersion)) rowNAs++;
                  if (selectedData.llmPromptText && (row.llmPromptText === 'N/A' || !row.llmPromptText)) rowNAs++;
                  if (selectedData.comments && (row.comments === '0' || !row.comments)) rowNAs++;
                  if (selectedData.tags && (row.tags === '0' || !row.tags)) rowNAs++;
                  return count + rowNAs;
                }, 0);
                const naPercentage = (naCells / totalCells) * 100;
                
                return naPercentage > 30 ? (
                  <div className="mt-4 p-3 bg-yellow-100 border border-yellow-400 text-yellow-700 rounded-md">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">⚠️ Data Quality Warning:</span>
                      <span className="text-sm">
                        {naPercentage.toFixed(1)}% of data fields contain N/A or empty values. 
                        This may indicate a data connection issue.
                      </span>
                    </div>
                  </div>
                ) : null;
              })()
            )} */}

            {/* Error Display */}
            {error && (
              <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-md">
                {error}
              </div>
            )}
          </div>
          
        </div>
      </div>
      <div className="w-full mt-3 xl:mt-0 xl:flex-1">
                <div
                  ref={previewRef}
                  className={`bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden transition-all duration-300 ${
                    isPreviewSticky
                      ? "fixed top-0 left-0 right-0 z-40 mx-2 sm:mx-4 lg:mx-6 xl:mx-8 mt-2 sm:mt-4"
                      : ""
                  }`}
                >
            <div className="p-3 sm:p-4 lg:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 sm:mb-4 gap-2 sm:gap-4">
                <h3 className="text-base sm:text-lg font-medium text-gray-900">
                  Export Preview
                </h3>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4">
                  <span className="text-xs sm:text-sm text-gray-500">
                    {selectedRows.size} of {exportData.length} selected
                  </span>
                  <button
                    onClick={handleSelectAll}
                    className="text-xs sm:text-sm text-blue-600 hover:text-blue-800 font-medium"
                  >
                    {selectedRows.size === exportData.length
                      ? "Deselect All"
                      : "Select All"}
          </button>
        </div>
      </div>
              <div className="overflow-x-auto max-h-64 sm:max-h-80 lg:max-h-96">
                <table className="min-w-full">
                  <thead className="sticky top-0 bg-gray-50">
                    <tr className="border-b border-gray-200">
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        <input
                          type="checkbox"
                          checked={
                            selectedRows.size === exportData.length &&
                            exportData.length > 0
                          }
                          onChange={handleSelectAll}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                      </th>
                      {selectedData.videoModel && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          VIDEO MODEL
                        </th>
                      )}
                      {selectedData.clipId && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          VIDEO ID
                        </th>
                      )}
                      {selectedData.systemPromptName && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          SYSTEM PROMPT NAME
                        </th>
                      )}
                      {selectedData.systemPromptVersion && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          SYSTEM PROMPT VER
                        </th>
                      )}
                      {selectedData.systemPromptText && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          SYSTEM PROMPT TEXT
                        </th>
                      )}
                      {selectedData.userPromptText && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          USER PROMPT TEXT
                        </th>
                      )}
                      {selectedData.llmName && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          LLM NAME
                        </th>
                      )}
                      {/* LLM VERSION column intentionally hidden */}
                      {selectedData.llmPromptText && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          LLM PROMPT TEXT
                        </th>
                      )}
                      {selectedData.comments && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          COMMENTS
                        </th>
                      )}
                      {selectedData.ratingSelector && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          RATING SELECTOR
                        </th>
                      )}
                      {selectedData.tags && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          TAGS
                        </th>
                      )}
                      {selectedData.ratingValue && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          RATING VALUE
                        </th>
                      )}
                      {selectedData.ratingTimestamp && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          RATING TIMESTAMP
                        </th>
                      )}
                      {selectedData.authorId && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          AUTHOR ID
                        </th>
                      )}
                      {selectedData.referenceImageUsed && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          REF IMAGE USED
                        </th>
                      )}
                      {selectedData.includeReferenceImage && (
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          INCLUDE REF IMAGE
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {isLoading ? (
                      <tr>
                        <td
                          colSpan="100%"
                          className="px-2 sm:px-3 py-6 sm:py-8 text-center text-gray-500 text-xs sm:text-sm"
                        >
                          Loading data...
                        </td>
                      </tr>
                    ) : (!hasLoaded || exportData.length === 0) ? (
                      <tr>
                        <td
                          colSpan="100%"
                          className="px-2 sm:px-3 py-6 sm:py-8 text-center text-gray-500 text-xs sm:text-sm"
                        >
                          {(!hasLoaded) ? 'Loading data...' : 'No data found matching your filters'}
                        </td>
                      </tr>
                    ) : (
                      exportData.map((row) => (
                        <tr key={row.id} className="hover:bg-gray-50">
                          <td className="px-2 sm:px-3 py-2">
                            <input
                              type="checkbox"
                              checked={selectedRows.has(row.id)}
                              onChange={() => handleRowSelection(row.id)}
                              className="h-3 w-3 sm:h-4 sm:w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                            />
                          </td>
                          {selectedData.videoModel && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {row.videoModel}
                            </td>
                          )}
                          {selectedData.clipId && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {row.videoId}
                            </td>
                          )}
                          {selectedData.systemPromptName && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900 whitespace-nowrap">
                              {(() => {
                                const name = row.systemPromptName || '';
                                return name;
                              })()}
                            </td>
                          )}
                          {selectedData.systemPromptVersion && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {row.systemPromptVer}
                            </td>
                          )}
                          {selectedData.systemPromptText && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900 whitespace-nowrap">
                              <button
                                onClick={() => handleViewPrompt(
                                  typeof row.systemPromptText === 'object' 
                                    ? JSON.stringify(row.systemPromptText, null, 2) 
                                    : row.systemPromptText,
                                  'System Prompt Text'
                                )}
                                className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
                              >
                                View
                              </button>
                            </td>
                          )}
                          {selectedData.userPromptText && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              <div className="flex items-center gap-2">
                                <span className="truncate max-w-xs">
                                  {typeof row.userPromptText === 'object' 
                                    ? JSON.stringify(row.userPromptText) 
                                    : row.userPromptText?.length > 20 
                                      ? `${row.userPromptText.substring(0, 20)}...` 
                                      : row.userPromptText}
                                </span>
                                {row.userPromptText && row.userPromptText.length > 20 && (
                                  <button
                                    onClick={() => handleViewPrompt(
                                      typeof row.userPromptText === 'object' 
                                        ? JSON.stringify(row.userPromptText, null, 2) 
                                        : row.userPromptText,
                                      'User Prompt Text'
                                    )}
                                    className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors flex-shrink-0"
                                  >
                                    View
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                          {selectedData.llmName && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {(() => {
                                const val = row.llmName;
                                if (val === null || val === undefined || val === '') {
                                  return <span className="text-gray-400 italic">No LLM data</span>;
                                }
                                return typeof val === 'object' ? JSON.stringify(val) : val;
                              })()}
                            </td>
                          )}
                          {/* LLM VERSION cell intentionally hidden */}
                          {selectedData.llmPromptText && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              <div className="flex items-center gap-2">
                                <span className="truncate max-w-xs">
                                  {(() => {
                                    const val = row.llmPromptText;
                                    if (val === null || val === undefined || val === '') {
                                      return <span className="text-gray-400 italic">No LLM prompt</span>;
                                    }
                                    const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
                                    return str.length > 20 ? `${str.substring(0,20)}...` : str;
                                  })()}
                                </span>
                                {(() => { 
                                  const val = row.llmPromptText;
                                  if (val === null || val === undefined || val === '') return false;
                                  const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
                                  return str.length > 20;
                                })() && (
                                  <button
                                    onClick={() => handleViewPrompt(
                                      typeof row.llmPromptText === 'object' 
                                        ? JSON.stringify(row.llmPromptText, null, 2) 
                                        : row.llmPromptText,
                                      'LLM Prompt Text'
                                    )}
                                    className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors flex-shrink-0"
                                  >
                                    View
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                          {selectedData.comments && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {typeof row.comments === 'object' ? JSON.stringify(row.comments) : row.comments}
                            </td>
                          )}
                          {selectedData.ratingSelector && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {(() => {
                                const val = row.ratingSelector;
                                if (val === null || val === undefined || (typeof val === 'string' && val.trim().toLowerCase() === 'null')) {
                                  return ''; // blank for unrated
                                }
                                let obj = null;
                                if (typeof val === 'object') obj = val;
                                else {
                                  try { obj = JSON.parse(String(val)); } catch (_) {}
                                }
                                
                                // Handle structured rating selector format
                                if (obj && typeof obj === 'object') {
                                  if (obj.rating) {
                                    return <span className="text-xl">{String(obj.rating)}</span>;
                                  }
                                  // Display structured format as JSON
                                  try {
                                    return <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(obj, null, 2)}</pre>;
                                  } catch (_) {
                                    return String(val);
                                  }
                                }
                                
                                const str = String(val).trim();
                                if (/^[\p{Emoji}\p{Extended_Pictographic}]+$/u.test(str)) {
                                  return <span className="text-xl">{str}</span>;
                                }
                                return '';
                              })()}
                            </td>
                          )}
                          {selectedData.tags && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {(() => {
                                const tagsData = row?.tags;
                                if (tagsData === null || tagsData === undefined) {
                                  return '';
                                }
                                
                                // Handle array of tags
                                if (Array.isArray(tagsData)) {
                                  return tagsData.join(', ');
                                }
                                
                                // Handle object format
                                if (typeof tagsData === 'object') {
                                  try { 
                                    return JSON.stringify(tagsData, null, 2); 
                                  } catch (_) { 
                                    return String(tagsData); 
                                  }
                                }
                                
                                // Handle string format
                                return String(tagsData);
                              })()}
                            </td>
                          )}
                          {selectedData.ratingValue && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {(() => {
                                const emoji = (row.ratingEmoji || '').toString().trim();
                                const hasNum = row.ratingValue !== null && row.ratingValue !== undefined && row.ratingValue !== '' && Number.isFinite(Number(row.ratingValue));
                                const num = hasNum ? Number(row.ratingValue) : NaN;
                                if (emoji && !hasNum) {
                                  // Show emoji and derived sign if numeric also present
                                  const mapped = '';
                                  return (
                                    <div className="flex items-center gap-2">
                                      <span className="text-lg">{emoji}</span>
                                      {mapped !== '' && <span>{mapped}</span>}
                                    </div>
                                  );
                                }
                                if (hasNum) {
                                  const symbol = num >= 4 ? '😊' : (num >= 2.5 ? '😐' : '☹️');
                                  const mapped = num >= 4 ? 1 : (num >= 2.5 ? 0 : -1);
                                  return (
                                    <div className="flex items-center gap-2">
                                      <span className="text-lg">{symbol}</span>
                                      <span>{mapped}</span>
                                    </div>
                                  );
                                }
                                return '';
                              })()}
                            </td>
                          )}
                          {selectedData.ratingTimestamp && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {new Date(row.ratingTimestamp).toLocaleString()}
                            </td>
                          )}
                          {selectedData.authorId && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {row.authorId}
                            </td>
                          )}
                          {selectedData.referenceImageUsed && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {(() => { const v = row.referenceImageUsed; const s = String(v).trim().toLowerCase(); return (v === true || v === 1 || s === 'true' || s === '1' || s === 'yes' || s === 'y') ? 'Yes' : 'No'; })()}
                            </td>
                          )}
                          {selectedData.includeReferenceImage && (
                            <td className="px-2 sm:px-3 py-2 text-xs sm:text-sm text-gray-900">
                              {(() => { const v = row.includeReferenceImage; const s = String(v).trim().toLowerCase(); return (v === true || v === 1 || s === 'true' || s === '1' || s === 'yes' || s === 'y') ? 'Yes' : 'No'; })()}
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
                </div>
              </div>
    </div>
  );
};

export default DataExporterTab;
