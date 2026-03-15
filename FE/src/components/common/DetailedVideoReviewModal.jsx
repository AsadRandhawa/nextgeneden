import React, { useState, useEffect } from "react";
import { X, Check } from "lucide-react";

const DetailedVideoReviewModal = ({
  video,
  isOpen,
  onClose,
  onSaveReview,
  readOnly = false,
  initialSelectedTags = null,
  initialComments: initialCommentsProp = "",
  initialRating: initialRatingProp = "",
}) => {
  const [selectedTags, setSelectedTags] = useState({});
  const [comments, setComments] = useState(video?.comments || "");
  const [rating, setRating] = useState(video?.rating || "");
  const [completedSections, setCompletedSections] = useState(new Set());
  const [hasChanges, setHasChanges] = useState(false);
  const [initialState, setInitialState] = useState({});

  // Tag categories with 3 degrees of accuracy/adherence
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

  useEffect(() => {
    if (isOpen && video) {
      // Always reset state when opening a new video to prevent tag persistence
      const currentVideoId = video.id || video._id;      
      // If this is a different video or modal was just opened, completely reset all state
      if (!initialState.videoId || initialState.videoId !== currentVideoId) {
        setSelectedTags({});
        setComments("");
        setRating("");
        setCompletedSections(new Set());
        setHasChanges(false);
        setInitialState({});
      }
      
      const baseComments =
        initialCommentsProp !== "" ? initialCommentsProp : video.comments || "";
      const baseRating =
        initialRatingProp !== "" ? initialRatingProp : video.rating || "";
      let initialTags = {};

      // Prefer structured detailedReview if present
      const detailed =
        video && typeof video.detailedReview === "object"
          ? video.detailedReview
          : null;
      if (initialSelectedTags && typeof initialSelectedTags === "object" && initialSelectedTags !== null) {
        initialTags = { ...initialSelectedTags };
      } else if (
        video.tags &&
        Array.isArray(video.tags) &&
        video.tags.length > 0
      ) {
        if (currentVideoId && video.tags.length > 0) {
          // Only select the first match for each tag to avoid multiple selections
          video.tags.forEach((tag) => {
            let tagAssigned = false;
            Object.entries(tagCategories).forEach(([category, subcategories]) => {
              if (tagAssigned) return; // Skip if tag already assigned
              Object.entries(subcategories).forEach(([subcategory, options]) => {
                if (tagAssigned) return; // Skip if tag already assigned
                if (options.includes(tag)) {
                  initialTags[`${category}-${subcategory}`] = tag;
                  tagAssigned = true; // Mark as assigned to prevent multiple selections
                }
              });
            });
          });
        }
      } else if (detailed && Object.keys(detailed).length > 0) {        
        if (video.tags && Array.isArray(video.tags) && video.tags.length === 0) {
        } else {
          const hasGenericKeys = Object.keys(detailed).some((key) =>
            key.startsWith("tag_")
          );

        if (hasGenericKeys) {
          // Convert generic format to structured format
          // Only assign each tag once to avoid multiple selections
          const usedTags = new Set();
          Object.entries(tagCategories).forEach(([category, subcategories]) => {
            Object.entries(subcategories).forEach(([subcategory, options]) => {
              // Look for this tag in the generic format
              const foundTag = Object.values(detailed).find((tag) =>
                options.includes(tag) && !usedTags.has(tag)
              );
              if (foundTag) {
                initialTags[`${category}-${subcategory}`] = foundTag;
                usedTags.add(foundTag); // Mark tag as used
              }
            });
          });
        } else {
          // Use structured format
          Object.entries(tagCategories).forEach(([category, subcategories]) => {
            Object.entries(subcategories).forEach(([subcategory, options]) => {
              const val =
                detailed?.[category]?.[subcategory] ||
                detailed?.[subcategory] ||
                null;
              if (val && options.includes(val)) {
                initialTags[`${category}-${subcategory}`] = val;
              }
            });
          });
        }
        }
      }

      const lastVideoId = initialState.videoId;      
      setComments(baseComments);
      setRating(baseRating);
      setSelectedTags(initialTags);
      setCompletedSections(new Set());
      setHasChanges(false);
      setInitialState({
        comments: baseComments,
        rating: baseRating,
        tags: initialTags,
        videoId: currentVideoId,
      });
    }
  }, [
    isOpen,
    video,
    initialCommentsProp,
    initialRatingProp,
    initialSelectedTags,
  ]);

  // Cleanup effect when modal is closed
  useEffect(() => {
    if (!isOpen) {
      // Reset all state when modal is closed to prevent persistence
      setSelectedTags({});
      setComments("");
      setRating("");
      setCompletedSections(new Set());
      setHasChanges(false);
      setInitialState({});
    }
  }, [isOpen]);

  const handleTagSelect = (category, subcategory, tag) => {
    if (readOnly) return; // view-only
    const key = `${category}-${subcategory}`;
    setSelectedTags((prev) => {
      const newTags = {
        ...prev,
        [key]: prev[key] === tag ? null : tag,
      };

      // Check for changes
      const hasTagChanges =
        JSON.stringify(newTags) !== JSON.stringify(initialState.tags);
      setHasChanges(hasTagChanges);

      return newTags;
    });

    // Check if section is completed
    const sectionTags = Object.entries(tagCategories[category])
      .map(
        ([sub, options]) =>
          selectedTags[`${category}-${sub}`] || (sub === subcategory && tag)
      )
      .filter(Boolean);

    setCompletedSections((prev) => {
      const newSet = new Set(prev);
      if (sectionTags.length === Object.keys(tagCategories[category]).length) {
        newSet.add(category);
      } else {
        newSet.delete(category);
      }
      return newSet;
    });
  };

  const handleSave = () => {
    if (!hasChanges) {
      onClose();
      return;
    }

    const allTags = Object.values(selectedTags).filter(Boolean);
    const currentVideoId = video.id || video._id;
    const newInitialState = {
      comments,
      rating,
      tags: selectedTags,
      videoId: currentVideoId,
    };
    setInitialState(newInitialState);
    setHasChanges(false);

    onSaveReview({
      rating,
      comments,
      tags: allTags,
      detailedRatings: selectedTags, // Pass the structured tags for admin panel
    });
    onClose();
  };

  const getTagColor = (tag, isSelected) => {
    if (!isSelected) {
      return "bg-[#2B2B2B] text-gray-300 border border-[#3A3A3A] hover:bg-[#3A3A3A]";
    }

    // Selected state - light gray highlight, high contrast text
    return "bg-gray-200 text-black border border-gray-300";
  };

  const renderCategoryTags = (category, subcategories) => {
    const subcategoryEntries = Object.entries(subcategories);
    const leftColumn = subcategoryEntries.slice(
      0,
      Math.ceil(subcategoryEntries.length / 2)
    );
    const rightColumn = subcategoryEntries.slice(
      Math.ceil(subcategoryEntries.length / 2)
    );

    return (
      <div className="grid grid-cols-2 gap-12">
        {/* Left Column */}
        <div className="space-y-6">
          {leftColumn.map(([subcategory, options]) => (
            <div key={subcategory} className="space-y-3">
              <h4 className="text-gray-300 text-sm font-medium">
                {subcategory}
              </h4>
              <div className="flex flex-wrap gap-0">
                {options.map((option, idx) => {
                  const isSelected =
                    selectedTags[`${category}-${subcategory}`] === option;
                  const isFirst = idx === 0;
                  const isLast = idx === options.length - 1;
                  const rounding = isFirst
                    ? "rounded-l-full"
                    : isLast
                    ? "rounded-r-full"
                    : "rounded-none";
                  const collapse = isFirst ? "" : "-ml-px";
                  return (
                    <button
                      key={option}
                      onClick={() =>
                        handleTagSelect(category, subcategory, option)
                      }
                      className={`px-5 py-2 text-sm border ${rounding} ${collapse} focus:z-10 transition-all ${getTagColor(
                        option,
                        isSelected
                      )}`}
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
              <h4 className="text-gray-300 text-sm font-medium">
                {subcategory}
              </h4>
              <div className="flex flex-wrap gap-0">
                {options.map((option, idx) => {
                  const isSelected =
                    selectedTags[`${category}-${subcategory}`] === option;
                  const isFirst = idx === 0;
                  const isLast = idx === options.length - 1;
                  const rounding = isFirst
                    ? "rounded-l-full"
                    : isLast
                    ? "rounded-r-full"
                    : "rounded-none";
                  const collapse = isFirst ? "" : "-ml-px";
                  return (
                    <button
                      key={option}
                      onClick={() =>
                        handleTagSelect(category, subcategory, option)
                      }
                      className={`px-5 py-2 text-sm border ${rounding} ${collapse} focus:z-10 transition-all ${getTagColor(
                        option,
                        isSelected
                      )}`}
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

  if (!isOpen || !video) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
      <div className="bg-[#1A1A1A] rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden border border-[#2A2A2A]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2A2A2A]">
          <h2 className="text-lg font-medium text-gray-200">
            Select the keywords that best describe this video
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-200 transition-colors p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Content - Tags (scrollable only) */}
        <div className="flex h-[calc(90vh-300px)] bg-[#1A1A1A]">
          <div className="flex-1 overflow-y-auto">
            <div className="p-8 space-y-10">
              {Object.entries(tagCategories).map(
                ([category, subcategories]) => (
                  <div key={category} className="space-y-6">
                    <div className="flex items-center gap-2">
                      <h3 className="text-gray-200 font-medium text-xl">
                        {category}
                      </h3>
                      {completedSections.has(category) && (
                        <Check className="w-5 h-5 text-green-400" />
                      )}
                    </div>

                    {renderCategoryTags(category, subcategories)}
                    <div className="h-px bg-[#2A2A2A] mt-6" />
                  </div>
                )
              )}
            </div>
          </div>
        </div>

        {/* Bottom Section - Comment (fixed) + Rating/Actions */}
        <div className="border-t border-[#2A2A2A] bg-[#1F1F1F] px-8 pt-4 pb-4">
          {/* Comment area (fixed, full width) */}
          <div className="space-y-2 mb-3">
            <label className="text-gray-300 text-sm">Add a comment</label>
            <textarea
              className="w-full h-28 bg-[#2B2B2B] border border-[#3A3A3A] rounded-lg p-4 text-gray-200 text-sm resize-none focus:outline-none focus:border-gray-500 placeholder-gray-400"
              placeholder="Overall it was pretty spectacular. Realistic lighting and consistent character appearance with accurate perspective and scale..."
              value={comments}
              onChange={(e) => {
                if (readOnly) return;
                setComments(e.target.value);
                setHasChanges(e.target.value !== initialState.comments);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
              }}
              onKeyUp={(e) => {
                e.stopPropagation();
              }}
              style={{
                whiteSpace: "pre-wrap",
                lineHeight: "1.4",
                fontFamily: "inherit",
              }}
              disabled={readOnly}
            />
          </div>
          <div className="flex items-center pt-2">
            {/* Left spacer */}
            <div className="flex-1" />
            {/* Centered Rating */}
            <div className="flex gap-3 justify-center">
              {["😊", "😐", "☹️"].map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => {
                    if (readOnly) return;
                    const newRating = rating === emoji ? "" : emoji;
                    setRating(newRating);
                    setHasChanges(newRating !== initialState.rating);
                  }}
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-xl transition-all border-2 ${
                    rating === emoji
                      ? "bg-green-600/30 border-green-500"
                      : "bg-[#2B2B2B] hover:bg-[#3A3A3A] border-[#3A3A3A] text-gray-200"
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
            {/* Right - Done Button */}
            <div className="flex-1 flex justify-end items-center gap-3">
              <button
                onClick={handleSave}
                disabled={
                  !comments &&
                  !rating &&
                  Object.values(selectedTags).filter(Boolean).length === 0
                }
                className={`px-8 py-3 rounded-lg font-medium text-sm transition-all ${
                  hasChanges
                    ? "bg-blue-600 hover:bg-blue-500 text-white border border-blue-500"
                    : comments ||
                      rating ||
                      Object.values(selectedTags).filter(Boolean).length > 0
                    ? "bg-[#2B2B2B] hover:bg-[#3A3A3A] text-gray-100 border border-[#3A3A3A]"
                    : "bg-[#1F1F1F] text-gray-500 cursor-not-allowed border border-[#2A2A2A]"
                }`}
                style={{ display: readOnly ? "none" : undefined }}
              >
                {hasChanges ? "Save Changes" : "Done"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DetailedVideoReviewModal;
