const { pool } = require('../config/database');
const csv = require('csv-writer');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

class DataExportController {
  // Helper function to transform detailed ratings to structured format
  static transformDetailedRatingsToStructuredFormat(detailedRatings) {
    if (!detailedRatings || typeof detailedRatings !== 'object') {
      return null;
    }

    const structured = {
      prompt_adherence: {},
      camera: {},
      world: {},
      subject_character_action: {},
      subject_character: {},
      wardrobe_styling: {},
      props_objects: {},
      lighting_vfx: {}
    };

    // Helper function to convert to snake_case
    const toSnakeCase = (str) => {
      return str.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    };

    // Helper function to convert tag values to snake_case
    const toSnakeCaseValue = (str) => {
      return str.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    };

    // Process each key-value pair in detailedRatings
    Object.entries(detailedRatings).forEach(([key, value]) => {
      if (!value) return;

      // Parse the key to determine category and subcategory
      const parts = key.split('-');
      if (parts.length >= 2) {
        const category = parts[0];
        const subcategory = parts.slice(1).join('_');
        
        // Map categories to structured format
        let targetCategory = null;
        if (category === 'Prompt Adherence') {
          targetCategory = 'prompt_adherence';
        } else if (category === 'Camera') {
          targetCategory = 'camera';
        } else if (category === 'World') {
          targetCategory = 'world';
        } else if (category === 'Subject / Character Action') {
          targetCategory = 'subject_character_action';
        } else if (category === 'Subject / Character') {
          targetCategory = 'subject_character';
        } else if (category === 'Wardrobe / Styling') {
          targetCategory = 'wardrobe_styling';
        } else if (category === 'Props / Objects') {
          targetCategory = 'props_objects';
        } else if (category === 'Lighting / VFX') {
          targetCategory = 'lighting_vfx';
        }

        if (targetCategory && structured[targetCategory]) {
          const snakeSubcategory = toSnakeCase(subcategory);
          const snakeValue = toSnakeCaseValue(value);
          structured[targetCategory][snakeSubcategory] = snakeValue;
        }
      }
    });

    // Remove empty categories
    Object.keys(structured).forEach(key => {
      if (Object.keys(structured[key]).length === 0) {
        delete structured[key];
      }
    });

    return structured;
  }

  // Get export data with filters
  static async getExportData(req, res) {
    try {
      const {
        dateRange = {},
        ratingType = 'all',
        systemPrompt = 'all',
        llm = 'all',
        topRated = 40,
        author = 'all',
        minVotes = 100,
        minTrials = 100,
        excludeAdminFlags = false,
        onlyFlagged = false,
        selectedTags = [],
        selectedFields = {},
        selectedRatingCriteria = []
      } = req.body;

      // Enhanced query with proper joins for LLM and system prompt data
      // Removed the problematic DISTINCT ON from recent_prompts join to ensure all video generations are shown
      let query = `
        SELECT 
          vg.id,
          vg.video_model,
          vg.user_prompt,
          vg.original_user_prompt,
          vg.created_at,
          vg.user_id,
          vg.selected_llms,
          vg.reference_images,
          vg.generated_videos,
          vg.system_prompt,
          vg.refined_prompts,
          vg.comments,
          vg.tags,
          vg.rating_value,
          vg.rating_timestamp,
          vg.flagged,
          vg.reference_image_used,
          vg.include_reference_image,
          vg.reference_image_model,
          vg.system_prompt_id,
          u.author as author_code,
          u.name as author_name,
          u.email as author_email,
          -- System prompt data
          sp.name as system_prompt_name,
          sp.version as system_prompt_version,
          sp.content as system_prompt_content,
          -- LLM data from recent_prompts (using window function to get latest per user_prompt)
          rp.llm_model_name,
          rp.refined_prompt as llm_prompt_text
        FROM video_generations vg
        LEFT JOIN users u ON vg.user_id = u.id
        LEFT JOIN system_prompts sp ON vg.system_prompt_id = sp.id
        LEFT JOIN (
          SELECT 
            user_id, 
            user_prompt, 
            llm_model_name,
            refined_prompt,
            ROW_NUMBER() OVER (PARTITION BY user_id, user_prompt ORDER BY created_at DESC) as rn
          FROM recent_prompts 
          WHERE refined_prompt IS NOT NULL 
            AND refined_prompt != ''
        ) rp ON (
          rp.user_id = vg.user_id 
          AND (rp.user_prompt = vg.original_user_prompt OR rp.user_prompt = vg.user_prompt)
          AND rp.rn = 1
        )
        WHERE 1=1
      `;

      const queryParams = [];
      let paramCount = 0;

      // Add date range parameters only if dates are provided
      if (dateRange.start && dateRange.end) {
        paramCount++;
        query += ` AND vg.created_at >= $${paramCount}`;
        queryParams.push(dateRange.start);
        paramCount++;
        query += ` AND vg.created_at <= $${paramCount}`;
        queryParams.push(dateRange.end);
      }

      // Simplified filters for better performance
      
      // Author/User filter - exact match on user ID (since author codes are not unique)
      if (author && author !== 'all') {
        paramCount++;
        query += ` AND u.id = $${paramCount}`;
        queryParams.push(author);
      }
 
      if (systemPrompt && systemPrompt !== 'all') {
        paramCount++;
        const spLike = `%${systemPrompt}%`;
        const jp = (key) => `CASE WHEN (vg.system_prompt::text ~ '^[\\s]*[\\{\\[]') THEN (vg.system_prompt::jsonb ->> '${key}') ELSE NULL END`;
        query += ` AND (
          vg.system_prompt::text ILIKE $${paramCount} OR
          ${jp('name')} ILIKE $${paramCount} OR
          ${jp('version')} ILIKE $${paramCount} OR
          ${jp('content')} ILIKE $${paramCount} OR
          ${jp('text')} ILIKE $${paramCount}
        )`;
        queryParams.push(spLike);
      }

      // LLM filter: match in selected_llms array OR llm_model_name from recent_prompts
      if (llm !== 'all') {
        paramCount++;
        query += ` AND (
          EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(COALESCE(vg.selected_llms, '[]'::jsonb)) elem
            WHERE elem = $${paramCount}
          ) OR rp.llm_model_name = $${paramCount}
        )`;
        queryParams.push(llm);
      }

      // Flag filters - check both top-level flagged and per-video flagged in generated_videos
      if (onlyFlagged) {
        console.log('[DataExport] Filtering for flagged content only');
        
        // Debug: Check if there are any flagged videos in the database
        try {
          const debugQuery = `
            SELECT 
              COUNT(*) as total_generations,
              COUNT(CASE WHEN vg.flagged = TRUE THEN 1 END) as top_level_flagged,
              COUNT(CASE WHEN EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(vg.generated_videos, '[]'::jsonb)) AS video
                WHERE (video->>'flagged')::boolean = TRUE
              ) THEN 1 END) as per_video_flagged
            FROM video_generations vg
          `;
          const debugResult = await pool.query(debugQuery);
          console.log('[DataExport] Flagged content debug:', debugResult.rows[0]);
        } catch (debugError) {
          console.log('[DataExport] Debug query failed:', debugError.message);
        }
        
        query += ` AND (
          vg.flagged = TRUE OR 
          EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(vg.generated_videos, '[]'::jsonb)) AS video
            WHERE (video->>'flagged')::boolean = TRUE
          )
        )`;
      } else if (excludeAdminFlags) {
        console.log('[DataExport] Excluding flagged content');
        query += ` AND (
          (vg.flagged IS DISTINCT FROM TRUE) AND 
          NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(COALESCE(vg.generated_videos, '[]'::jsonb)) AS video
            WHERE (video->>'flagged')::boolean = TRUE
          )
        )`;
      }

      // Rating criteria filter (simplified)
      if (selectedRatingCriteria && selectedRatingCriteria.length > 0) {
        const criteria = selectedRatingCriteria[0]; // Only use first criteria for performance
        if (criteria === 'Complete Match') {
          query += ` AND vg.rating_value >= 4.5`;
        } else if (criteria === 'Spatially Accurate') {
          query += ` AND vg.rating_value >= 4.0`;
        } else if (criteria === 'Realistic Lighting') {
          query += ` AND vg.rating_value >= 3.5`;
        }
      }
      if (selectedTags && selectedTags.length > 0) {
        const firstTag = selectedTags[0];
        query += ` AND vg.tags::text LIKE '%"${firstTag.value}"%'`;
      }
      query += ` ORDER BY vg.created_at DESC LIMIT 2000`;
      
      let result;
      try {
        result = await Promise.race([
          pool.query(query, queryParams),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Query timeout')), 30000) // 30 second timeout
          )
        ]);        

        if (result.rows.length > 0) {
          const userCounts = {};
          result.rows.forEach(row => {
            const userId = row.user_id;
            userCounts[userId] = (userCounts[userId] || 0) + 1;
          });         
        }
      } catch (queryError) {
        
        // If it's a timeout, data type error, or missing column error, try a much simpler query
        if (queryError.message.includes('timeout') || 
            queryError.message.includes('invalid input syntax') ||
            queryError.message.includes('column') && queryError.message.includes('does not exist')) {
          const minimalQuery = `
            SELECT 
              vg.id,
              vg.video_model,
              vg.user_prompt,
              vg.created_at,
              vg.user_id,
              vg.selected_llms,
              vg.reference_images,
              vg.generated_videos,
              vg.system_prompt,
              vg.refined_prompts,
              vg.comments,
              vg.tags,
              vg.rating_value,
              vg.rating_timestamp,
              vg.flagged,
              vg.reference_image_used,
              vg.include_reference_image,
              vg.reference_image_model,
              u.author as author_code,
              u.name as author_name,
              u.email as author_email
            FROM video_generations vg
            LEFT JOIN users u ON vg.user_id = u.id
            ORDER BY vg.created_at DESC 
            LIMIT 50
          `;
          
          result = await pool.query(minimalQuery);
        } else {
          throw queryError;
        }
      }
      
      // If a specific system prompt was requested, fetch its metadata once for use during transformation
      let requestedSystemPromptMeta = null;
      // Also fetch all system prompts for fuzzy matching when rows don't contain name/version
      let allSystemPrompts = [];
      if (systemPrompt && systemPrompt !== 'all') {
        try {
          const metaRes = await pool.query(
            `SELECT name, version, content FROM system_prompts WHERE LOWER(name) = LOWER($1) LIMIT 1`,
            [systemPrompt]
          );
          if (metaRes.rows && metaRes.rows.length > 0) {
            requestedSystemPromptMeta = metaRes.rows[0];
          }
        } catch (e) {
          console.log('Failed to fetch requested system prompt meta:', e.message);
        }
      }
      try {
        const allRes = await pool.query(`SELECT name, version, content FROM system_prompts`);
        allSystemPrompts = allRes.rows || [];
      } catch (e) {
        console.log('Failed to fetch all system prompts:', e.message);
      }
      
      // Use requested LLM filter to drive which LLM fields we show
      const requestedLlm = (llm && llm !== 'all') ? String(llm).toLowerCase() : null;

      // Transform data to match frontend expectations with actual data
      const transformOne = (row, index) => {
        try {
        let llmName = row.llm_model_name || null;
        let llmVersion = null;
        let llmPromptText = row.llm_prompt_text || null;

        if (!llmName) {
          if (row.recent_llm_model_name) {
            llmName = row.recent_llm_model_name;
          } else if (row.selected_llms && Array.isArray(row.selected_llms) && row.selected_llms.length > 0) {
            // Use the first selected LLM
            const firstLLM = row.selected_llms[0];
            if (typeof firstLLM === 'string') {
              llmName = firstLLM;
            } else if (firstLLM && typeof firstLLM === 'object') {
              llmName = firstLLM.name || firstLLM.model || firstLLM.provider || null;
            }
          }
        }

        // If LLM prompt text is still null, try to extract from refined_prompts
        if (!llmPromptText && row.refined_prompts && typeof row.refined_prompts === 'object') {          
          const refinedPromptKeys = Object.keys(row.refined_prompts);          
          if (refinedPromptKeys.length > 0) {
            const firstRefinedKey = refinedPromptKeys[0];
            const refinedPromptData = row.refined_prompts[firstRefinedKey];
                        
            if (refinedPromptData && typeof refinedPromptData === 'object') {
              // Extract the refined prompt text
              if (refinedPromptData.refinedPrompt) {
                llmPromptText = refinedPromptData.refinedPrompt;
              } else if (refinedPromptData.prompt) {
                llmPromptText = refinedPromptData.prompt;
              } else if (refinedPromptData.text) {
                llmPromptText = refinedPromptData.text;
              }
              
              // Extract LLM name if not already set
              if (!llmName) {
                if (refinedPromptData.model) {
                  llmName = refinedPromptData.model;
                } else if (refinedPromptData.provider) {
                  llmName = refinedPromptData.provider;
                } else if (firstRefinedKey && firstRefinedKey !== 'originalPrompt') {
                  llmName = firstRefinedKey.split('-').slice(0, -1).join('-');
                }
              }
            }
          }
        }

        if (!llmPromptText && !llmName && row.user_prompt && row.original_user_prompt) {
          if (row.user_prompt !== row.original_user_prompt) {
            llmPromptText = row.user_prompt;
            
            // Try to infer LLM name from selected_llms if available
            if (row.selected_llms && Array.isArray(row.selected_llms) && row.selected_llms.length > 0) {
              llmName = row.selected_llms[0];
            }
          }
        }

        // Final fallback: if we have llmPromptText but no llmName, try to extract from selected_llms
        if (llmPromptText && !llmName && row.selected_llms && Array.isArray(row.selected_llms) && row.selected_llms.length > 0) {
          llmName = row.selected_llms[0];
        }

        if (llmPromptText && typeof llmPromptText === 'string') {
          try {
            const parsed = JSON.parse(llmPromptText);
            if (parsed && typeof parsed === 'object') {
              if (parsed.description) {
                llmPromptText = parsed.description;
              } else if (parsed.scenes && Array.isArray(parsed.scenes)) {
                llmPromptText = parsed.scenes.map(scene => scene.description).join(' ');
              } else if (parsed.title && parsed.scenes) {
                llmPromptText = `${parsed.title}: ${parsed.scenes.map(scene => scene.description).join(' ')}`;
              } else {
                llmPromptText = JSON.stringify(parsed, null, 2);
              }
            }
          } catch (e) {
           
          }
        }

        // Helpers
        const parsePossiblyDoubleEncodedJSON = (value) => {
          try {
            let parsed = typeof value === 'string' ? JSON.parse(value) : value;
            if (typeof parsed === 'string' && (parsed.trim().startsWith('{') || parsed.trim().startsWith('['))) {
              parsed = JSON.parse(parsed);
            }
            return parsed;
          } catch (_) {
            return null;
          }
        };

        const extractPromptText = (promptValue) => {
          if (promptValue === null || promptValue === undefined) return null;
          if (typeof promptValue === 'object') {
            const hasRefined = Object.prototype.hasOwnProperty.call(promptValue, 'refinedPrompt');
            if (hasRefined) {
              const parsed = parsePossiblyDoubleEncodedJSON(promptValue.refinedPrompt) || promptValue.refinedPrompt || promptValue;
              if (parsed && typeof parsed === 'object') {
                const merged = { ...promptValue };
                merged.refinedPrompt = parsed;
                return JSON.stringify(merged, null, 2);
              }
            }
            if (promptValue.text) return typeof promptValue.text === 'string' && (promptValue.text.trim().startsWith('{') || promptValue.text.trim().startsWith('['))
              ? JSON.stringify(parsePossiblyDoubleEncodedJSON(promptValue.text) || promptValue.text, null, 2)
              : promptValue.text;
            if (promptValue.prompt) return typeof promptValue.prompt === 'string' && (promptValue.prompt.trim().startsWith('{') || promptValue.prompt.trim().startsWith('['))
              ? JSON.stringify(parsePossiblyDoubleEncodedJSON(promptValue.prompt) || promptValue.prompt, null, 2)
              : promptValue.prompt;
            if (promptValue.content) return typeof promptValue.content === 'string' && (promptValue.content.trim().startsWith('{') || promptValue.content.trim().startsWith('['))
              ? JSON.stringify(parsePossiblyDoubleEncodedJSON(promptValue.content) || promptValue.content, null, 2)
              : promptValue.content;
            return JSON.stringify(promptValue, null, 2);
          }
          // If it's a string that looks like JSON
          if (typeof promptValue === 'string' && (promptValue.trim().startsWith('{') || promptValue.trim().startsWith('['))) {
            const parsed = parsePossiblyDoubleEncodedJSON(promptValue);
            return JSON.stringify(parsed || promptValue, null, 2);
          }
          return String(promptValue);
        };
        const norm = (s) => (s || '').toString().toLowerCase().replace(/[^a-z0-9]+/g, '');

        const refined = row.refined_prompts && typeof row.refined_prompts === 'object' ? row.refined_prompts : null;
        const selectedArr = Array.isArray(row.selected_llms) ? row.selected_llms : [];

        // Build candidates from refined_prompts
        const refinedCandidates = [];
        if (refined) {
          try {
            Object.keys(refined).forEach((k) => {
              const val = refined[k];
              refinedCandidates.push({
                name: k,
                nameNorm: norm(k),
                version: (val && typeof val === 'object') ? (val.version || val.provider || null) : null,
                prompt: extractPromptText(val)
              });
            });
          } catch (_) {}
        }

        // Build candidates from selected_llms
        const selectedCandidates = [];
        selectedArr.forEach((e) => {
          if (typeof e === 'string') {
            selectedCandidates.push({ name: e, nameNorm: norm(e), version: e, prompt: null });
          } else if (e && typeof e === 'object') {
            const nm = e.name || e.model || null;
            selectedCandidates.push({ name: nm, nameNorm: norm(nm || ''), version: e.version || e.provider || null, prompt: e.prompt || e.refinedPrompt || null });
          }
        });

        // 1) If an LLM filter was requested, show that model's fields
        if (requestedLlm) {
          // Check refined_prompts keys first
          if (refinedCandidates.length > 0) {
            const reqNorm = norm(requestedLlm);
            let cand = refinedCandidates.find(c => c.nameNorm === reqNorm) || refinedCandidates.find(c => c.nameNorm.includes(reqNorm));
            if (cand) {
              llmName = cand.name;
              llmVersion = cand.version !== 'N/A' ? cand.version : (cand.name || 'N/A');
              llmPromptText = cand.prompt;
            }
          }
          // If name still unknown, try selected_llms array
          if (!llmName && selectedArr.length > 0) {
            const reqNorm = norm(requestedLlm);
            const matchElem = selectedArr.find(e => {
              const nm = (typeof e === 'string') ? e : (e?.name || e?.model || '');
              return norm(nm) === reqNorm || norm(nm).includes(reqNorm);
            });
            if (matchElem) {
              if (typeof matchElem === 'string') {
                llmName = matchElem;
                if (!llmVersion) llmVersion = matchElem;
              } else {
                llmName = matchElem.name || matchElem.model || null;
                llmVersion = matchElem.version || matchElem.provider || null;
                llmPromptText = matchElem.prompt || matchElem.refinedPrompt || llmPromptText;
              }
              // If we still don't have a prompt, try to align with refined by name
              if (!llmPromptText && refinedCandidates.length > 0) {
                const cand = refinedCandidates.find(c => c.nameNorm === norm(llmName)) || refinedCandidates.find(c => c.nameNorm.includes(norm(llmName)));
                if (cand) {
                  llmPromptText = cand.prompt;
                  if (!llmVersion && cand.version) llmVersion = cand.version;
                }
              }
            }
          }
        }

        // 2) If no filter or still N/A, derive from first entries as before
        if (!llmName) {
          if (selectedCandidates.length > 0) {
            const first = selectedCandidates[0];
            llmName = first.name;
            llmVersion = first.version || first.name || null;
            llmPromptText = first.prompt;
            // If still missing prompt, try to align with refined
            if (!llmPromptText && refinedCandidates.length > 0) {
              const cand = refinedCandidates.find(c => c.nameNorm === first.nameNorm) || refinedCandidates.find(c => c.nameNorm.includes(first.nameNorm));
              if (cand) {
                llmPromptText = cand.prompt;
                if (!llmVersion && cand.version) llmVersion = cand.version;
              }
            }
          } else if (refinedCandidates.length > 0) {
            const cand = refinedCandidates.find(c => c.prompt) || refinedCandidates[0];
            llmName = cand.name;
            llmVersion = cand.version || cand.name || null;
            llmPromptText = cand.prompt;
          }
        }

        // Extract system prompt information from JOIN
        let systemPromptName = row.system_prompt_name || null;
        let systemPromptVer = row.system_prompt_version || null;
        let systemPromptText = row.system_prompt_content || row.system_prompt || null;
        
        // If JOIN didn't provide data, try to extract from system_prompt field
        if (!systemPromptName || !systemPromptVer || !systemPromptText) {
          if (row.system_prompt) {
            if (!systemPromptText) systemPromptText = row.system_prompt;
            
            // Try to extract name and version from system prompt text if it contains structured data
            if (typeof row.system_prompt === 'string') {
              // Look for version patterns in the system prompt
              if (!systemPromptVer) {
                const versionMatch = row.system_prompt.match(/version[:\s]+([0-9.]+)/i);
                if (versionMatch) {
                  systemPromptVer = versionMatch[1];
                }
              }
              
              // Look for name patterns in the system prompt (avoid matching the PROMPT text block)
              if (!systemPromptName) {
                const nameMatch = row.system_prompt.match(/\bname[:\s]+([^\n\r]+)/i);
                if (nameMatch) {
                  systemPromptName = nameMatch[1].trim();
                }
              }
              
              // If it's a JSON string, try to parse it
              if (row.system_prompt.trim().startsWith('{') || row.system_prompt.trim().startsWith('[')) {
                try {
                  const parsed = JSON.parse(row.system_prompt);
                  if (parsed.name && !systemPromptName) systemPromptName = parsed.name;
                  if (parsed.version && !systemPromptVer) systemPromptVer = parsed.version;
                  if (parsed.content && !systemPromptText) systemPromptText = parsed.content;
                  else if (parsed.text && !systemPromptText) systemPromptText = parsed.text;
                } catch (e) {
                  // If JSON parsing fails, use the raw text
                  console.log('Failed to parse system prompt as JSON:', e.message);
                }
              }
            }
          }
        }

        // If name looks like the start of the PROMPT content, discard so metadata can replace it
        if (systemPromptName && /^\s*PROMPT\b/i.test(systemPromptName)) {
          systemPromptName = null;
        }

        // If still missing, try to derive from requested meta when filtering by specific prompt
        if ((!systemPromptName || !systemPromptVer || !systemPromptText) && requestedSystemPromptMeta) {
          if (!systemPromptName && requestedSystemPromptMeta.name) systemPromptName = requestedSystemPromptMeta.name;
          if (!systemPromptVer && requestedSystemPromptMeta.version) systemPromptVer = requestedSystemPromptMeta.version;
          if (!systemPromptText && (requestedSystemPromptMeta.content || requestedSystemPromptMeta.text)) {
            systemPromptText = requestedSystemPromptMeta.content || requestedSystemPromptMeta.text;
          }
        }

        // If LLM data is still missing from JOIN, try to extract from existing fields
        if (!llmName || !llmPromptText) {
          // Use existing LLM extraction logic as fallback
          const refined = row.refined_prompts && typeof row.refined_prompts === 'object' ? row.refined_prompts : null;
          const selectedArr = Array.isArray(row.selected_llms) ? row.selected_llms : [];

          // Build candidates from refined_prompts
          const refinedCandidates = [];
          if (refined) {
            try {
              Object.keys(refined).forEach((k) => {
                const val = refined[k];
                refinedCandidates.push({
                  name: k,
                  nameNorm: norm(k),
                  version: (val && typeof val === 'object') ? (val.version || val.provider || null) : null,
                  prompt: extractPromptText(val)
                });
              });
            } catch (_) {}
          }

          // Build candidates from selected_llms
          const selectedCandidates = [];
          selectedArr.forEach((e) => {
            if (typeof e === 'string') {
              selectedCandidates.push({ name: e, nameNorm: norm(e), version: e, prompt: null });
            } else if (e && typeof e === 'object') {
              const nm = e.name || e.model || null;
              selectedCandidates.push({ name: nm, nameNorm: norm(nm || ''), version: e.version || e.provider || null, prompt: e.prompt || e.refinedPrompt || null });
            }
          });

          // 1) If an LLM filter was requested, show that model's fields
          if (requestedLlm) {
            // Check refined_prompts keys first
            if (refinedCandidates.length > 0) {
              const reqNorm = norm(requestedLlm);
              let cand = refinedCandidates.find(c => c.nameNorm === reqNorm) || refinedCandidates.find(c => c.nameNorm.includes(reqNorm));
              if (cand) {
                llmName = cand.name;
                llmVersion = cand.version !== 'N/A' ? cand.version : (cand.name || 'N/A');
                llmPromptText = cand.prompt;
              }
            }
            // If name still unknown, try selected_llms array
            if (!llmName && selectedArr.length > 0) {
              const reqNorm = norm(requestedLlm);
              const matchElem = selectedArr.find(e => {
                const nm = (typeof e === 'string') ? e : (e?.name || e?.model || '');
                return norm(nm) === reqNorm || norm(nm).includes(reqNorm);
              });
              if (matchElem) {
                if (typeof matchElem === 'string') {
                  llmName = matchElem;
                  if (!llmVersion) llmVersion = matchElem;
                } else {
                  llmName = matchElem.name || matchElem.model || null;
                  llmVersion = matchElem.version || matchElem.provider || null;
                  llmPromptText = matchElem.prompt || matchElem.refinedPrompt || llmPromptText;
                }
                // If we still don't have a prompt, try to align with refined by name
                if (!llmPromptText && refinedCandidates.length > 0) {
                  const cand = refinedCandidates.find(c => c.nameNorm === norm(llmName)) || refinedCandidates.find(c => c.nameNorm.includes(norm(llmName)));
                  if (cand) {
                    llmPromptText = cand.prompt;
                    if (!llmVersion && cand.version) llmVersion = cand.version;
                  }
                }
              }
            }
          }

          // 2) If no filter or still N/A, derive from first entries as before
          if (!llmName) {
            if (selectedCandidates.length > 0) {
              const first = selectedCandidates[0];
              llmName = first.name;
              llmVersion = first.version || first.name || null;
              llmPromptText = first.prompt;
              // If still missing prompt, try to align with refined
              if (!llmPromptText && refinedCandidates.length > 0) {
                const cand = refinedCandidates.find(c => c.nameNorm === first.nameNorm) || refinedCandidates.find(c => c.nameNorm.includes(first.nameNorm));
                if (cand) {
                  llmPromptText = cand.prompt;
                  if (!llmVersion && cand.version) llmVersion = cand.version;
                }
              }
            } else if (refinedCandidates.length > 0) {
              const cand = refinedCandidates.find(c => c.prompt) || refinedCandidates[0];
              llmName = cand.name;
              llmVersion = cand.version || cand.name || null;
              llmPromptText = cand.prompt;
            }
          }
        }

        // As a final fallback, try fuzzy match against all system prompts by name or content snippet
        if (!systemPromptName || !systemPromptVer) {
          try {
            const rawText = typeof row.system_prompt === 'string' ? row.system_prompt : '';
            const lowerText = rawText.toLowerCase();
            let best = null;
            for (const sp of allSystemPrompts) {
              if (sp.name && lowerText.includes(String(sp.name).toLowerCase())) {
                best = sp; break;
              }
              // content heuristic: compare first 80 chars ignoring whitespace
              if (sp.content && rawText) {
                const a = String(sp.content).replace(/\s+/g,'').slice(0,120);
                const b = rawText.replace(/\s+/g,'').slice(0,120);
                if (a && b && a === b) { best = sp; break; }
              }
            }
            if (best) {
              if (!systemPromptName && best.name) systemPromptName = best.name;
              if (!systemPromptVer && best.version) systemPromptVer = best.version;
              if (!systemPromptText && best.content) systemPromptText = best.content;
            }
          } catch (_) {}
        }

        // Helper: pass through raw values to the client; only coerce primitives when needed
        const passthrough = (value) => value === undefined ? null : value;

        // Extract user-submitted data from generated_videos array
        let commentsRaw = row.comments !== undefined ? row.comments : null;
        let tagsRaw = row.tags !== undefined ? row.tags : null;
        let extractedRatingValue = row.rating_value;
        let ratingSelector = null;

        // Process generated_videos array to extract user-submitted data
        if (row.generated_videos && Array.isArray(row.generated_videos)) {
          
          const videoData = [];

          row.generated_videos.forEach((video, videoIndex) => {
            if (video && typeof video === 'object') {
              const videoInfo = {
                index: videoIndex + 1,
                comments: null,
                tags: [],
                rating: null,
                detailedRatings: null
              };

              // Extract comments from individual video
              if (video.comments || video.detailed_comment || video.comment || video.detailedComment) {
                const comment = video.comments || video.detailed_comment || video.comment || video.detailedComment;
                if (comment && comment.trim() !== '') {
                  videoInfo.comments = comment;
                }
              }

              // Extract tags from individual video
              if (video.tags && Array.isArray(video.tags) && video.tags.length > 0) {
                videoInfo.tags = video.tags;
              }

              // Extract rating from individual video
              if (video.rating) {
                videoInfo.rating = video.rating;
              }

              // Extract detailed ratings (structured tags) from individual video
              if (video.detailed_ratings || video.detailedRatings) {
                const detailedRatings = video.detailed_ratings || video.detailedRatings;
                if (detailedRatings && typeof detailedRatings === 'object') {
                  videoInfo.detailedRatings = detailedRatings;
                }
              }

              videoData.push(videoInfo);
            }
          });

          // For now, use the first video's data (we'll improve this later to create separate entries)
          if (videoData.length > 0) {
            const firstVideo = videoData[0];
            
            // Use first video's comments
            if (firstVideo.comments) {
              commentsRaw = firstVideo.comments;
            }
            
            // Use first video's tags
            if (firstVideo.tags.length > 0) {
              tagsRaw = firstVideo.tags;
            }

            // Use first video's rating
            if (firstVideo.rating) {
              if (typeof firstVideo.rating === 'string') {
                const ratingStr = firstVideo.rating.trim();
                // Convert emoji rating to numeric
                if (ratingStr.includes('😊') || ratingStr.includes('🙂') || ratingStr.includes('😄') || ratingStr.includes('😀') || ratingStr.includes('😃') || ratingStr.includes('😁')) {
                  extractedRatingValue = 4.5;
                } else if (ratingStr.includes('😐')) {
                  extractedRatingValue = 3.0;
                } else if (ratingStr.includes('☹️') || ratingStr.includes('🙁') || ratingStr.includes('😞') || ratingStr.includes('😔')) {
                  extractedRatingValue = 1.5;
                } else if (ratingStr === 'good' || ratingStr === 'Good') {
                  extractedRatingValue = 4.5;
                } else if (ratingStr === 'neutral' || ratingStr === 'Neutral') {
                  extractedRatingValue = 3.0;
                } else if (ratingStr === 'bad' || ratingStr === 'Bad') {
                  extractedRatingValue = 1.5;
                } else {
                  // Try to parse as number
                  const numRating = parseFloat(ratingStr);
                  if (!isNaN(numRating)) {
                    extractedRatingValue = numRating;
                  }
                }
              } else if (typeof firstVideo.rating === 'number') {
                extractedRatingValue = firstVideo.rating;
              }
            }

            // Create structured rating selector from detailed ratings
            if (firstVideo.detailedRatings) {
              ratingSelector = DataExportController.transformDetailedRatingsToStructuredFormat(firstVideo.detailedRatings);
            }
          }
        }

        // Use the extracted rating selector if available, otherwise fall back to legacy logic
        let finalRatingSelector = ratingSelector;
        let hasUserRating = false;

        if (!finalRatingSelector) {
          // Fallback to legacy rating selector logic
          const parsedTags = (() => {
            if (!tagsRaw) return null;
            if (typeof tagsRaw === 'object') return tagsRaw;
            try { return JSON.parse(String(tagsRaw)); } catch (_) { return null; }
          })();
          
          hasUserRating = parsedTags && (parsedTags.rating || parsedTags.ratingEmoji);
          if (hasUserRating) {
            finalRatingSelector = parsedTags;
            // Derive rating emoji/value from tags when per-video rating is absent
            try {
              const tagEmoji = parsedTags.ratingEmoji || parsedTags.rating_emoji || null;
              if (!ratingEmoji && typeof tagEmoji === 'string' && tagEmoji.trim()) {
                ratingEmoji = tagEmoji.trim();
              }
              if ((extractedRatingValue === undefined || extractedRatingValue === null)) {
                const tagRating = (parsedTags.rating || '').toString().trim().toLowerCase();
                if (ratingEmoji && /^[\p{Emoji}\p{Extended_Pictographic}]+$/u.test(ratingEmoji)) {
                  if (ratingEmoji.includes('😊') || ratingEmoji.includes('🙂') || ratingEmoji.includes('😄') || ratingEmoji.includes('😀') || ratingEmoji.includes('😃') || ratingEmoji.includes('😁')) {
                    extractedRatingValue = 4.5;
                  } else if (ratingEmoji.includes('😐')) {
                    extractedRatingValue = 3.0;
                  } else if (ratingEmoji.includes('☹️') || ratingEmoji.includes('🙁') || ratingEmoji.includes('😞') || ratingEmoji.includes('😔')) {
                    extractedRatingValue = 1.5;
                  }
                }
                if (extractedRatingValue === undefined || extractedRatingValue === null) {
                  if (tagRating === 'good' || tagRating === 'excellent' || tagRating === 'positive') {
                    extractedRatingValue = 4.5;
                  } else if (tagRating === 'neutral') {
                    extractedRatingValue = 3.0;
                  } else if (tagRating === 'bad' || tagRating === 'poor' || tagRating === 'negative') {
                    extractedRatingValue = 1.5;
                  }
                }
              }
            } catch (_) {}
          }
        } else {
          hasUserRating = true;
        }

        const safeIso = (v) => {
          if (!v) return null;
          try {
            const d = (v instanceof Date) ? v : new Date(v);
            return isNaN(d.getTime()) ? null : d.toISOString();
          } catch (_) { return null; }
        };

        // Generate author initials from name
        const generateAuthorInitials = (name, email) => {
          if (!name && !email) {
            return 'N/A';
          }
          
          let fullName = name || '';
          if (!fullName && email) {
            // Extract name from email if no name provided
            const emailName = email.split('@')[0];
            fullName = emailName.replace(/[._-]/g, ' ');
          }
          
          const nameParts = fullName.trim().split(/\s+/);
          if (nameParts.length >= 2) {
            // First letter of first name + first letter of last name
            const initials = (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase();
            return initials;
          } else if (nameParts.length === 1) {
            // If only one name part, use first two letters
            const initials = nameParts[0].substring(0, 2).toUpperCase();
            return initials;
          }
          
          return 'N/A';
        };

        // Reference image signals (derive from DB flags and refined prompts payloads)
        const refFromRefined = (() => {
          if (!refined || typeof refined !== 'object') return null;
          try {
            for (const key of Object.keys(refined)) {
              const val = refined[key];
              if (val && typeof val === 'object') {
                const url = val.referenceImageUrl || val.reference_image_url || (val.referenceImage && val.referenceImage.url) || (val.reference_image && val.reference_image.url) || null;
                const model = val.referenceImageModel || val.reference_image_model || (val.referenceImage && val.referenceImage.model) || (val.reference_image && val.reference_image.model) || null;
                const blob = val.referenceImage || val.reference_image || val.referenceImageData || val.reference_image_data || val.referenceImageBase64 || val.reference_image_base64;
                if (url || blob) {
                  return { url, model, blobPresent: Boolean(blob) };
                }
              }
            }
          } catch (_) {}
          return null;
        })();

        // Also inspect reference_images array column
        const refFromArray = (() => {
          try {
            const arr = Array.isArray(row.reference_images)
              ? row.reference_images
              : (typeof row.reference_images === 'string' && (row.reference_images.trim().startsWith('[') || row.reference_images.trim().startsWith('{'))
                  ? JSON.parse(row.reference_images) : []);
            if (Array.isArray(arr) && arr.length > 0) {
              const first = arr[0] || {};
              const url = first.url || first.imageUrl || first.src || null;
              const model = first.model || first.referenceImageModel || null;
              const blobPresent = Boolean(first.data || first.base64 || first.blob);
              return { url, model, blobPresent, count: arr.length };
            }
          } catch (_) {}
          return null;
        })();

        // Inspect generated_videos for any hints (provider payloads sometimes echo inputs)
        const refFromOutputs = (() => {
          try {
            const gv = Array.isArray(row.generated_videos) ? row.generated_videos : (typeof row.generated_videos === 'string' && row.generated_videos.trim().startsWith('[') ? JSON.parse(row.generated_videos) : []);
            for (const item of gv) {
              if (!item || typeof item !== 'object') continue;
              const meta = item.metadata || item.input || item.params || {};
              const url = meta.referenceImageUrl || meta.reference_image_url || meta.image_url || meta.input_image_url || null;
              if (url) return { url };
            }
          } catch (_) {}
          return null;
        })();

        const referenceImageUrl = (refFromRefined && refFromRefined.url) || (refFromArray && refFromArray.url) || (refFromOutputs && refFromOutputs.url) || null;
        const referenceImageModel = row.reference_image_model || (refFromRefined && refFromRefined.model) || (refFromArray && refFromArray.model) || null;
        const referenceImageUsed = Boolean(row.reference_image_used) || Boolean((refFromRefined && (refFromRefined.url || refFromRefined.blobPresent)) || (refFromArray && ((refFromArray.url || refFromArray.blobPresent) || (refFromArray.count && refFromArray.count > 0))) || (refFromOutputs && refFromOutputs.url));
        const includeReferenceImage = Boolean(row.include_reference_image) || Boolean(referenceImageUsed && (referenceImageUrl || (refFromRefined && refFromRefined.blobPresent) || (refFromArray && (refFromArray.blobPresent || (refFromArray.count && refFromArray.count > 0)))));

        // Extract rating emoji from the first video if available
        let ratingEmoji = null;
        if (row.generated_videos && Array.isArray(row.generated_videos) && row.generated_videos.length > 0) {
          const firstVideo = row.generated_videos[0];
          if (firstVideo && firstVideo.rating && typeof firstVideo.rating === 'string') {
            const ratingStr = firstVideo.rating.trim();
            // Check if it's one of our supported emojis (both old and new formats)
            if (ratingStr === '🙂' || ratingStr === '😊' || ratingStr === '😐' || ratingStr === '🙁' || ratingStr === '☹️') {
              ratingEmoji = ratingStr;
            }
          }
        }

        const finalUserPromptText = (() => {
          // First try to get the original user prompt
          if (row.original_user_prompt) {
            return passthrough(row.original_user_prompt);
          }
          
          // If not available, try to extract from refined_prompts
          if (row.refined_prompts && typeof row.refined_prompts === 'object') {
            if (row.refined_prompts.originalPrompt) {
              return passthrough(row.refined_prompts.originalPrompt);
            }
          }
          return passthrough(row.user_prompt);
        })();

        // Determine if this generation or any of its videos are flagged
        let isFlagged = Boolean(row.flagged);
        if (row.generated_videos && Array.isArray(row.generated_videos)) {
          // Check if any video in the array is flagged
          const hasFlaggedVideo = row.generated_videos.some(video => 
            video && typeof video === 'object' && Boolean(video.flagged)
          );
          isFlagged = isFlagged || hasFlaggedVideo;
          
          // Debug logging for flagged status
          if (isFlagged) {
            console.log(`[DataExport] Generation ${row.id} is flagged:`, {
              topLevel: Boolean(row.flagged),
              hasFlaggedVideo,
              videoFlags: row.generated_videos.map((v, i) => ({ index: i, flagged: v?.flagged }))
            });
          }
        }

        const payload = {
          id: row.id,
          videoModel: passthrough(row.video_model),
          videoId: row.id.toString().padStart(6, '0'),
          systemPromptName: systemPromptName,
          systemPromptVer: systemPromptVer,
          systemPromptText: passthrough(systemPromptText ?? row.system_prompt ?? null),
          userPromptText: finalUserPromptText, // Use original user prompt
          llmName: passthrough(llmName),
          llmVersion: passthrough(llmVersion),
          llmPromptText: passthrough(llmPromptText), // Use refined prompt as LLM prompt text
          comments: commentsRaw,
          tags: tagsRaw,
          ratingValue: extractedRatingValue,
          ratingEmoji: ratingEmoji, // Add rating emoji for frontend display
          ratingTimestamp: safeIso(row.rating_timestamp || row.created_at),
          authorId: (function(){
            const initials = generateAuthorInitials(row.author_name, row.author_email);
            return (initials && initials !== 'N/A') ? initials : (row.author_code || 'N/A');
          })(),
          flagged: isFlagged,
          referenceImageUsed: referenceImageUsed,
          includeReferenceImage: includeReferenceImage,
          referenceImageModel: passthrough(referenceImageModel),
          referenceImageUrl: referenceImageUrl,
          clipId: row.id
        };
        if (hasUserRating && finalRatingSelector) {
          payload.ratingSelector = finalRatingSelector; // include detailed selector only if user rated
        }
        return payload;
        } catch (error) {
          console.error(`Error transforming row ${row.id}:`, error.message);
          // Return a safe default object
          return {
            id: row.id,
            videoModel: 'N/A',
            videoId: row.id.toString().padStart(6, '0'),
            systemPromptName: 'N/A',
            systemPromptVer: 'N/A',
            systemPromptText: 'N/A',
            userPromptText: 'N/A',
            llmName: 'N/A',
            llmVersion: 'N/A',
            llmPromptText: 'N/A',
            comments: '0',
            tags: '0',
            ratingValue: 4.0,
            ratingTimestamp: new Date().toISOString(),
            authorId: 'N/A',
            referenceImageUsed: false,
            includeReferenceImage: false,
            referenceImageModel: 'N/A',
            clipId: row.id
          };
        }
      };

      // Transform data and create separate entries for each video in a batch
      let transformedData = [];
      result.rows.forEach((row, index) => {
        const baseData = transformOne(row, index);
        
        // If this generation has multiple videos, create separate entries for each
        if (row.generated_videos && Array.isArray(row.generated_videos) && row.generated_videos.length > 1) {
          row.generated_videos.forEach((video, videoIndex) => {
            if (video && typeof video === 'object') {
              // Apply rating filter at video level
              if (ratingType !== 'all') {
                const videoRating = video.rating;
                let shouldInclude = false;
                
                if (ratingType === 'positive') {
                  shouldInclude = (videoRating === '🙂' || videoRating === '😊');
                } else if (ratingType === 'neutral') {
                  shouldInclude = (videoRating === '😐');
                } else if (ratingType === 'negative') {
                  shouldInclude = (videoRating === '🙁' || videoRating === '☹️');
                } else if (ratingType === 'no_rating') {
                  shouldInclude = (!videoRating || videoRating === '');
                }
                
                if (!shouldInclude) {
                  return; // Skip this video
                }
              }
              
              // Create a separate entry for this video
              const videoData = { ...baseData };
              
              // Update the video ID to include video index
              videoData.videoId = `${row.id.toString().padStart(6, '0')}-${videoIndex + 1}`;
              videoData.clipId = `${row.id}-${videoIndex + 1}`;
              
              // Update flagged status for this specific video
              videoData.flagged = Boolean(video.flagged) || Boolean(row.flagged);
              
              // Extract this specific video's data
              if (video.comments || video.detailed_comment || video.comment || video.detailedComment) {
                const comment = video.comments || video.detailed_comment || video.comment || video.detailedComment;
                if (comment && comment.trim() !== '') {
                  videoData.comments = comment;
                }
              }
              
              if (video.tags && Array.isArray(video.tags) && video.tags.length > 0) {
                videoData.tags = video.tags;
              }
              
              if (video.rating) {
                if (typeof video.rating === 'string') {
                  const ratingStr = video.rating.trim();
                  // Convert emoji rating to numeric - handle both old and new emoji formats
                  if (ratingStr === '🙂' || ratingStr === '😊') {
                    videoData.ratingValue = 4.5;
                    videoData.ratingEmoji = ratingStr;
                  } else if (ratingStr === '😐') {
                    videoData.ratingValue = 3.0;
                    videoData.ratingEmoji = '😐';
                  } else if (ratingStr === '🙁' || ratingStr === '☹️') {
                    videoData.ratingValue = 1.5;
                    videoData.ratingEmoji = ratingStr;
                  }
                } else if (typeof video.rating === 'number') {
                  videoData.ratingValue = video.rating;
                }
              }
              
              if (video.detailed_ratings || video.detailedRatings) {
                const detailedRatings = video.detailed_ratings || video.detailedRatings;
                if (detailedRatings && typeof detailedRatings === 'object') {
                  videoData.ratingSelector = DataExportController.transformDetailedRatingsToStructuredFormat(detailedRatings);
                }
              }

              // Per-video LLM name and prompt
              try {
                const idx = (video.prompt_index !== undefined && video.prompt_index !== null) ? video.prompt_index : videoIndex;
                let perLlmName = video.llm_model || null;
                let perLlmPrompt = video.prompt_text || null;

                if (row.refined_prompts && typeof row.refined_prompts === 'object') {
                  const rp = row.refined_prompts[idx];
                  if (rp && typeof rp === 'object') {
                    if (!perLlmName && rp.model) perLlmName = rp.model;
                    if (!perLlmPrompt) perLlmPrompt = rp.refinedPrompt || rp.prompt || rp.text || null;
                  }
                }

                if (!perLlmName && Array.isArray(row.selected_llms) && row.selected_llms.length > 0) {
                  perLlmName = row.selected_llms[idx] || row.selected_llms[0] || perLlmName;
                }

                if (perLlmName) videoData.llmName = perLlmName;
                if (perLlmPrompt) videoData.llmPromptText = perLlmPrompt;
              } catch (_) {}
              
              transformedData.push(videoData);
            }
          });
        } else {
          // Single video or no videos - apply rating filter if needed
          if (ratingType !== 'all') {
            let shouldInclude = false;
            
            if (row.generated_videos && Array.isArray(row.generated_videos) && row.generated_videos.length === 1) {
              // Single video case
              const video = row.generated_videos[0];
              if (video && typeof video === 'object') {
                const videoRating = video.rating;
                
                if (ratingType === 'positive') {
                  shouldInclude = (videoRating === '🙂' || videoRating === '😊');
                } else if (ratingType === 'neutral') {
                  shouldInclude = (videoRating === '😐');
                } else if (ratingType === 'negative') {
                  shouldInclude = (videoRating === '🙁' || videoRating === '☹️');
                } else if (ratingType === 'no_rating') {
                  shouldInclude = (!videoRating || videoRating === '');
                }
              }
            } else {
              // No videos or null generated_videos case
              if (ratingType === 'no_rating') {
                shouldInclude = true; // Include generations with no videos when filtering for no_rating
              } else {
                shouldInclude = false; // Exclude generations with no videos for other rating types
              }
            }
            
            if (!shouldInclude) {
              return; // Skip this generation
            }
          }
          
          // Single video or no videos, use the base data
          transformedData.push(baseData);
        }
      });

      // Fallback: if a specific system prompt was requested but nothing matched, fetch recent rows and filter in-memory
      if ((systemPrompt && systemPrompt !== 'all') && transformedData.length === 0) {
        try {
          const fbQuery = `
            SELECT 
              vg.id,
              vg.video_model,
              vg.user_prompt,
              vg.created_at,
              vg.user_id,
              vg.selected_llms,
              vg.reference_images,
              vg.generated_videos,
              vg.system_prompt,
              vg.refined_prompts,
              vg.comments,
              vg.tags,
              vg.rating_value,
              vg.rating_timestamp,
              vg.flagged,
              vg.reference_image_used,
              vg.include_reference_image,
              vg.reference_image_model,
              u.author as author_code,
              u.name as author_name,
              u.email as author_email
            FROM video_generations vg
            LEFT JOIN users u ON vg.user_id = u.id
            ORDER BY vg.created_at DESC
            LIMIT 500
          `;
          const fbRes = await pool.query(fbQuery);
          const fbTransformed = fbRes.rows.map((row, idx) => transformOne(row, idx));
          const target = String(systemPrompt).toLowerCase();
          transformedData = fbTransformed.filter(d => {
            const name = (d.systemPromptName || '').toLowerCase();
            const text = (typeof d.systemPromptText === 'string' ? d.systemPromptText : JSON.stringify(d.systemPromptText || '')).toLowerCase();
            return name === target || name.includes(target) || text.includes(target);
          });
        } catch (e) {
          console.log('In-memory system prompt fallback failed:', e.message);
        }
      }

      res.json({
        success: true,
        data: transformedData,
        total: transformedData.length
      });

    } catch (error) {
      console.error('Error fetching export data:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        code: error.code
      });
      res.status(500).json({
        success: false,
        error: 'Failed to fetch export data',
        details: error.message
      });
    }
  }

  // Get available filter options
  static async getFilterOptions(req, res) {
    try {
      // Get unique system prompts
      const systemPromptsQuery = `
        SELECT DISTINCT sp.name 
        FROM system_prompts sp 
        WHERE sp.is_active = true 
        ORDER BY sp.name
      `;
      const systemPromptsResult = await pool.query(systemPromptsQuery);

      // Get unique authors with both author and name - use user ID for unique filtering
      const authorsQuery = `
        SELECT DISTINCT u.id, u.author, u.name, u.email 
        FROM users u 
        WHERE u.author IS NOT NULL AND u.author != ''
        ORDER BY u.name
      `;
      const authorsResult = await pool.query(authorsQuery);

      // Get unique video models
      const videoModelsQuery = `
        SELECT DISTINCT vg.video_model 
        FROM video_generations vg 
        WHERE vg.video_model IS NOT NULL
        ORDER BY vg.video_model
      `;
      const videoModelsResult = await pool.query(videoModelsQuery);

      // Get unique LLMs from video_generations
      const llmsQuery = `
        WITH selected AS (
          SELECT DISTINCT jsonb_array_elements_text(selected_llms) AS name
          FROM video_generations
          WHERE selected_llms IS NOT NULL AND selected_llms::text <> 'null'
        ),
        refined AS (
          SELECT DISTINCT jsonb_object_keys(refined_prompts) AS name
          FROM video_generations
          WHERE refined_prompts IS NOT NULL AND refined_prompts::text <> 'null'
        )
        SELECT DISTINCT name AS llm_name FROM (
          SELECT name FROM selected
          UNION ALL
          SELECT name FROM refined
        ) u
        WHERE name IS NOT NULL AND name <> ''
        ORDER BY llm_name
      `;
      const llmsResult = await pool.query(llmsQuery);

      res.json({
        success: true,
        data: {
          systemPrompts: systemPromptsResult.rows.map(row => row.name),
          authors: authorsResult.rows.map(row => {
            // Generate initials for display
            const generateInitials = (name, email) => {
              if (!name && !email) return 'N/A';
              
              let fullName = name || '';
              if (!fullName && email) {
                const emailName = email.split('@')[0];
                fullName = emailName.replace(/[._-]/g, ' ');
              }
              
              const nameParts = fullName.trim().split(/\s+/);
              if (nameParts.length >= 2) {
                return (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase();
              } else if (nameParts.length === 1) {
                return nameParts[0].substring(0, 2).toUpperCase();
              }
              
              return 'N/A';
            };
            
            const initials = generateInitials(row.name, row.email);
            return { 
              value: row.id, 
              label: `${row.name} (${initials})` 
            };
          }),
          videoModels: videoModelsResult.rows.map(row => row.video_model),
          llms: llmsResult.rows.map(row => row.llm_name)
        }
      });

    } catch (error) {
      console.error('Error fetching filter options:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch filter options'
      });
    }
  }

  // Export data as CSV
  static async exportCSV(req, res) {
    try {
      const { data, selectedFields } = req.body;

      if (!data || !Array.isArray(data)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid data provided'
        });
      }

      // Create CSV headers based on selected fields
      const headers = [];
      if (selectedFields.videoModel) headers.push({ id: 'videoModel', title: 'Video Model' });
      if (selectedFields.clipId) headers.push({ id: 'videoId', title: 'Video ID' });
      if (selectedFields.systemPromptName) headers.push({ id: 'systemPromptName', title: 'System Prompt Name' });
      if (selectedFields.systemPromptVersion) headers.push({ id: 'systemPromptVer', title: 'System Prompt Version' });
      if (selectedFields.systemPromptText) headers.push({ id: 'systemPromptText', title: 'System Prompt Text' });
      if (selectedFields.userPromptText) headers.push({ id: 'userPromptText', title: 'User Prompt Text' });
      if (selectedFields.llmName) headers.push({ id: 'llmName', title: 'LLM Name' });
      if (selectedFields.llmVersion) headers.push({ id: 'llmVersion', title: 'LLM Version' });
      if (selectedFields.llmPromptText) headers.push({ id: 'llmPromptText', title: 'LLM Prompt Text' });
      if (selectedFields.comments) headers.push({ id: 'comments', title: 'Comments' });
      if (selectedFields.tags) headers.push({ id: 'tags', title: 'Tags' });
      if (selectedFields.ratingValue) headers.push({ id: 'ratingValue', title: 'Rating Value' });
      if (selectedFields.ratingTimestamp) headers.push({ id: 'ratingTimestamp', title: 'Rating Timestamp' });
      if (selectedFields.authorId) headers.push({ id: 'authorId', title: 'Author ID' });
      if (selectedFields.referenceImageUsed) headers.push({ id: 'referenceImageUsed', title: 'Reference Image Used' });
      if (selectedFields.includeReferenceImage) headers.push({ id: 'includeReferenceImage', title: 'Include Reference Image' });
      if (selectedFields.referenceImageModel) headers.push({ id: 'referenceImageModel', title: 'Reference Image Model' });

      // Create CSV content
      const csvContent = [];
      
      // Add headers
      csvContent.push(headers.map(h => h.title).join(','));
      
      // Add data rows
      data.forEach(row => {
        const csvRow = headers.map(header => {
          const value = row[header.id];
          let out = value;
          if (value === null || value === undefined) {
            out = '';
          } else if (typeof value === 'object') {
            out = JSON.stringify(value);
          } else {
            out = String(value);
          }
          // Escape commas and quotes in CSV
          if (out.includes(',') || out.includes('"') || out.includes('\n')) {
            return `"${out.replace(/"/g, '""')}"`;
          }
          return out;
        });
        csvContent.push(csvRow.join(','));
      });

      const csvString = csvContent.join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="video_generations_export.csv"');
      res.send(csvString);

    } catch (error) {
      console.error('Error exporting CSV:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to export CSV'
      });
    }
  }

  // Export data as PDF
  static async exportPDF(req, res) {
    try {
      const { data, selectedFields } = req.body;

      if (!data || !Array.isArray(data)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid data provided'
        });
      }

      const doc = new PDFDocument({ margin: 50 });
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="video_generations_export.pdf"');
      
      doc.pipe(res);

      // Add title
      doc.fontSize(20).text('Video Generations Export', 50, 50);
      doc.fontSize(12).text(`Generated on: ${new Date().toLocaleString()}`, 50, 80);
      doc.fontSize(12).text(`Total Records: ${data.length}`, 50, 100);
      
      let yPosition = 130;

      // Add data table
      data.forEach((row, index) => {
        if (yPosition > 700) { // Start new page if needed
          doc.addPage();
          yPosition = 50;
        }

        doc.fontSize(10).text(`Record ${index + 1}:`, 50, yPosition);
        yPosition += 20;

        // Add selected fields
        if (selectedFields.videoModel) {
          doc.text(`Video Model: ${row.videoModel}`, 70, yPosition);
          yPosition += 15;
        }
        if (selectedFields.userPromptText) {
          doc.text(`User Prompt: ${row.userPromptText}`, 70, yPosition);
          yPosition += 15;
        }
        if (selectedFields.systemPromptName) {
          doc.text(`System Prompt: ${row.systemPromptName}`, 70, yPosition);
          yPosition += 15;
        }
        if (selectedFields.llmName) {
          doc.text(`LLM: ${row.llmName}`, 70, yPosition);
          yPosition += 15;
        }
        if (selectedFields.authorId) {
          doc.text(`Author: ${row.authorId}`, 70, yPosition);
          yPosition += 15;
        }
        if (selectedFields.ratingValue) {
          doc.text(`Rating: ${row.ratingValue}`, 70, yPosition);
          yPosition += 15;
        }
        if (selectedFields.comments) {
          doc.text(`Comments: ${row.comments}`, 70, yPosition);
          yPosition += 15;
        }
        if (selectedFields.tags) {
          doc.text(`Tags: ${row.tags}`, 70, yPosition);
          yPosition += 15;
        }

        yPosition += 20; // Space between records
      });

      doc.end();

    } catch (error) {
      console.error('Error exporting PDF:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to export PDF'
      });
    }
  }

  // Debug endpoint to check flagged content
  static async debugFlaggedContent(req, res) {
    try {
      const { pool } = require('../config/database');
      
      // Check top-level flagged
      const topLevelQuery = `
        SELECT id, flagged, user_prompt, created_at
        FROM video_generations 
        WHERE flagged = TRUE
        ORDER BY created_at DESC
        LIMIT 10
      `;
      
      // Check per-video flagged
      const perVideoQuery = `
        SELECT 
          vg.id,
          vg.user_prompt,
          vg.created_at,
          video.value as video_data
        FROM video_generations vg
        CROSS JOIN LATERAL jsonb_array_elements(COALESCE(vg.generated_videos, '[]'::jsonb)) AS video
        WHERE (video.value->>'flagged')::boolean = TRUE
        ORDER BY vg.created_at DESC
        LIMIT 10
      `;
      
      const [topLevelResult, perVideoResult] = await Promise.all([
        pool.query(topLevelQuery),
        pool.query(perVideoQuery)
      ]);
      
      res.json({
        success: true,
        data: {
          topLevelFlagged: topLevelResult.rows,
          perVideoFlagged: perVideoResult.rows,
          summary: {
            topLevelCount: topLevelResult.rows.length,
            perVideoCount: perVideoResult.rows.length
          }
        }
      });
      
    } catch (error) {
      console.error('Error in debug flagged content:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to debug flagged content',
        details: error.message
      });
    }
  }

  // Debug endpoint to check rating content
  static async debugRatingContent(req, res) {
    try {
      const { pool } = require('../config/database');
      
      // Check all ratings in generated_videos
      const ratingsQuery = `
        SELECT 
          vg.id,
          vg.user_prompt,
          vg.rating_value,
          vg.tags,
          video.value->>'rating' as video_rating,
          video.value->>'comments' as video_comments,
          vg.created_at
        FROM video_generations vg
        CROSS JOIN LATERAL jsonb_array_elements(COALESCE(vg.generated_videos, '[]'::jsonb)) AS video
        WHERE (video.value->>'rating') IS NOT NULL AND (video.value->>'rating') != ''
        ORDER BY vg.created_at DESC
        LIMIT 20
      `;
      
      // Count ratings by type
      const countQuery = `
        SELECT 
          COUNT(*) as total_videos,
          COUNT(CASE WHEN (video.value->>'rating') = '🙂' OR (video.value->>'rating') = '😊' THEN 1 END) as positive_count,
          COUNT(CASE WHEN (video.value->>'rating') = '😐' THEN 1 END) as neutral_count,
          COUNT(CASE WHEN (video.value->>'rating') = '🙁' OR (video.value->>'rating') = '☹️' THEN 1 END) as negative_count,
          COUNT(CASE WHEN (video.value->>'rating') IS NOT NULL AND (video.value->>'rating') != '' THEN 1 END) as total_rated
        FROM video_generations vg
        CROSS JOIN LATERAL jsonb_array_elements(COALESCE(vg.generated_videos, '[]'::jsonb)) AS video
      `;
      
      const [ratingsResult, countResult] = await Promise.all([
        pool.query(ratingsQuery),
        pool.query(countQuery)
      ]);
      
      res.json({
        success: true,
        data: {
          ratings: ratingsResult.rows,
          counts: countResult.rows[0],
          summary: {
            totalRated: ratingsResult.rows.length,
            positiveCount: countResult.rows[0].positive_count,
            neutralCount: countResult.rows[0].neutral_count,
            negativeCount: countResult.rows[0].negative_count
          }
        }
      });
      
    } catch (error) {
      console.error('Error in debug rating content:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to debug rating content',
        details: error.message
      });
    }
  }
}

module.exports = DataExportController;
