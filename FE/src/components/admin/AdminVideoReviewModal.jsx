import React, { useState, useEffect } from "react";
import { X, Check, Flag as FlagIcon } from "lucide-react";

const AdminVideoReviewModal = ({
  video,
  isOpen,
  onClose,
  onFlagVideo,
  showFlagButton = false,
}) => {
  const [selectedTags, setSelectedTags] = useState({});
  const [comments, setComments] = useState("");
  const [rating, setRating] = useState("");
  const [completedSections, setCompletedSections] = useState(new Set());
  const [isFlagged, setIsFlagged] = useState(false);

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
      setComments(video.comments || video.comment || video.detailedComment || video.detailed_comment || "");
      setRating(video.rating || "");
      setIsFlagged(video.flagged === true);      
      const detailedRatingsData = video.detailedRatings || video.detailed_ratings;      
      if (detailedRatingsData && typeof detailedRatingsData === 'object') {
        setSelectedTags(detailedRatingsData);
        const newCompletedSections = new Set();
        Object.entries(tagCategories).forEach(([category, subcategories]) => {
          let hasAllTags = true;
          
          Object.keys(subcategories).forEach(subcategory => {
            const tagKey = `${category}-${subcategory}`;
            if (!detailedRatingsData[tagKey]) {
              hasAllTags = false;
            }
          });
          
          if (hasAllTags) {
            newCompletedSections.add(category);
          }
        });
        setCompletedSections(newCompletedSections);
      } else if (video.tags && Array.isArray(video.tags)) {
        const existingTags = {};
        video.tags.forEach(tag => {
          Object.entries(tagCategories).forEach(([category, subcategories]) => {
            Object.entries(subcategories).forEach(([subcategory, options]) => {
              if (options.includes(tag)) {
                existingTags[`${category}-${subcategory}`] = tag;
              }
            });
          });
        });
        setSelectedTags(existingTags);
      } else {
        setSelectedTags({});
      }
    }
  }, [isOpen, video]);

  const getTagColor = (tag, isSelected) => {
    if (!isSelected) {
      return 'bg-[#2B2B2B] text-gray-300 border border-[#3A3A3A]';
    }
    return 'bg-gray-200 text-black border border-gray-300';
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
        <div className="space-y-6">
          {leftColumn.map(([subcategory, options]) => {
            const tagKey = `${category}-${subcategory}`;
            const selectedTag = selectedTags[tagKey];
            
            return (
              <div key={subcategory} className="space-y-3">
                <h4 className="text-gray-300 text-sm font-medium">
                  {subcategory}
                </h4>
                <div className="flex flex-wrap gap-0">
                  {options.map((option, idx) => {
                    const isSelected = selectedTag === option;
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
                        disabled
                        className={`px-5 py-2 text-sm border ${rounding} ${collapse} focus:z-10 transition-all ${getTagColor(
                          option,
                          isSelected
                        )} ${isSelected ? 'ring-2 ring-green-400' : ''}`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {rightColumn.map(([subcategory, options]) => {
            // Use same key format as user modal: ${category}-${subcategory}
            const tagKey = `${category}-${subcategory}`;
            const selectedTag = selectedTags[tagKey];
            
            return (
              <div key={subcategory} className="space-y-3">
                <h4 className="text-gray-300 text-sm font-medium">
                  {subcategory}
                </h4>
                <div className="flex flex-wrap gap-0">
                  {options.map((option, idx) => {
                    const isSelected = selectedTag === option;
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
                        disabled
                        className={`px-5 py-2 text-sm border ${rounding} ${collapse} focus:z-10 transition-all ${getTagColor(
                          option,
                          isSelected
                        )} ${isSelected ? 'ring-2 ring-green-400' : ''}`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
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
            Video Review Details
          </h2>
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
            <label className="text-gray-300 text-sm">User Comments</label>
            <div className="w-full h-28 bg-[#2B2B2B] border border-[#3A3A3A] rounded-lg p-4 text-gray-200 text-sm overflow-y-auto">
              {comments ? (
                <div style={{
                  whiteSpace: "pre-wrap",
                  lineHeight: "1.4",
                  fontFamily: "inherit",
                }}>
                  {comments}
                </div>
              ) : (
                <span className="text-gray-500 italic">No comments provided</span>
              )}
            </div>
          </div>
          <div className="flex items-center pt-2">
            {/* Left spacer */}
            <div className="flex-1" />
            {/* Centered Rating */}
            <div className="flex gap-3 justify-center">
              {["😊", "😐", "☹️"].map((emoji) => (
                <div
                  key={emoji}
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-xl transition-all border-2 ${
                    rating === emoji
                      ? "bg-green-600/30 border-green-500"
                      : "bg-[#2B2B2B] border-[#3A3A3A] text-gray-200"
                  }`}
                >
                  {emoji}
                </div>
              ))}
            </div>
            {/* Right - Close Button */}
            <div className="flex-1 flex justify-end items-center gap-3">
              {showFlagButton && (
                <button
                  onClick={() => {
                    // Update local state immediately for instant visual feedback
                    setIsFlagged(!isFlagged);
                    // Call the parent handler
                    if (onFlagVideo) {
                      onFlagVideo(video?.id);
                    }
                  }}
                  className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all ${
                    isFlagged
                      ? "bg-red-600 border-red-600 text-white" 
                      : "bg-white border-gray-300 text-gray-600 hover:bg-gray-100"
                  }`}
                  title={isFlagged ? "Unflag this video" : "Flag this video"}
                >
                  <FlagIcon className="w-6 h-6" />
                </button>
              )}
              <button
                onClick={onClose}
                className="px-8 py-3 rounded-lg font-medium text-sm transition-all bg-[#2B2B2B] hover:bg-[#3A3A3A] text-gray-100 border border-[#3A3A3A]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminVideoReviewModal;