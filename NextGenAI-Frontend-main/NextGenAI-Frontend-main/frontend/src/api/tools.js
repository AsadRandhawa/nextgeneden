import { post, get, put, del } from './client';

/**
 * Generate social media captions
 * @param {object} data - { topic, platform, tone, keywords }
 * @returns {Promise<object>} - { captions: string }
 */
export const generateCaption = async (data) => {
  return await post('/caption/generate', {
    topic: data.topic,
    platform: data.platform,
    tone: data.tone,
    keywords: data.keywords || null,
  });
};

/**
 * Generate hashtags
 * @param {object} data - { topic, platform, account_size, audience }
 * @returns {Promise<object>} - { hashtags: string }
 */
export const generateHashtags = async (data) => {
  return await post('/hashtag/generate', {
    topic: data.topic,
    platform: data.platform,
    account_size: data.accountSize,
    audience: data.audience || null,
  });
};

/**
 * Generate content ideas
 * @param {object} data - { niche, platforms, audience, goal }
 * @returns {Promise<object>} - { content_ideas: string }
 */
export const generateContentIdeas = async (data) => {
  return await post('/content-ideas/generate', {
    niche: data.niche,
    platforms: data.platforms,
    audience: data.audience,
    goal: data.goal,
  });
};

/**
 * Generate blog topics and SEO keywords
 * @param {object} data - { niche, audience, goal, themes }
 * @returns {Promise<object>} - { blog_topics: string }
 */
export const generateBlogTopics = async (data) => {
  return await post('/blog-seo/generate', {
    niche: data.niche,
    audience: data.audience,
    goal: data.goal,
    themes: data.themes || null,
  });
};

/**
 * Generate email replies
 * @param {object} data - { email_content, tone, goal, points, urgency }
 * @returns {Promise<object>} - { email_replies: string }
 */
export const generateEmailReply = async (data) => {
  return await post('/email-reply/generate', {
    email_content: data.emailContent,
    tone: data.tone,
    goal: data.goal,
    points: data.points || null,
    urgency: data.urgency || null,
  });
};

/**
 * Create a business profile for social calendar
 * @param {object} data - { business_name, business_niche, goal, tone, platforms[], target_audience?, month?, business_website?, linkedin_url?, instagram_url? }
 * @returns {Promise<object>} - Business profile response with id
 */
export const createSocialCalendarBusiness = async (data) => {
  return await post('/paid/social-calendar/businesses', {
    business_name: data.business_name,
    business_niche: data.business_niche,
    goal: data.goal,
    tone: data.tone,
    platforms: data.platforms,
    target_audience: data.target_audience || undefined,
    month: data.month || undefined,
    business_website: data.business_website || undefined,
    linkedin_url: data.linkedin_url || undefined,
    instagram_url: data.instagram_url || undefined,
  });
};

/**
 * Get all business profiles for the authenticated user
 * @returns {Promise<object[]>} - List of business profiles
 */
export const listSocialCalendarBusinesses = async () => {
  return await get('/paid/social-calendar/businesses');
};

/**
 * Get a specific business profile
 * @param {string} businessId - Business profile ID
 * @returns {Promise<object>} - Business profile details
 */
export const getSocialCalendarBusiness = async (businessId) => {
  return await get(`/paid/social-calendar/businesses/${businessId}`);
};

/**
 * Update a business profile
 * @param {string} businessId - Business profile ID
 * @param {object} data - Fields to update
 * @returns {Promise<object>} - Updated business profile
 */
export const updateSocialCalendarBusiness = async (businessId, data) => {
  return await put(`/paid/social-calendar/businesses/${businessId}`, data);
};

/**
 * Delete a business profile
 * @param {string} businessId - Business profile ID
 * @returns {Promise<object>} - Deletion confirmation
 */
export const deleteSocialCalendarBusiness = async (businessId) => {
  return await del(`/paid/social-calendar/businesses/${businessId}`);
};

/**
 * Generate 30-day content calendar using a business profile (Premium)
 * @param {string} businessId - Business profile ID to use for generation
 * @returns {Promise<object>} - { calendar_data, pdf_downloadable, excel_downloadable, remaining }
 */
export const generate30DayCalendar = async (businessId) => {
  return await post('/paid/social-calendar/generate', {
    business_id: businessId,
  });
};

/**
 * Generate product description (Premium) using saved business profile
 * @param {object} data - { business_id, product_name, key_features[], product_images? }
 * @returns {Promise<object>} - { product_name, short_description, long_description, seo_title, seo_meta_description, suggested_keywords[], remaining }
 */
export const generateProductDescription = async (data) => {
  if (data?.business_id) {
    return await post('/paid/product-description/generate', {
      business_id: data.business_id,
      product_name: data.product_name,
      key_features: data.key_features,
      product_images: data.product_images || undefined,
    });
  }

  return await post('/paid/product-description/generate', {
    product_name: data.product_name,
    product_category: data.product_category,
    key_features: data.key_features,
    target_audience: data.target_audience,
    tone: data.tone,
    brand_name: data.brand_name || undefined,
    price_range: data.price_range || undefined,
    seo_keywords: data.seo_keywords && data.seo_keywords.length > 0 ? data.seo_keywords : undefined,
    product_images: data.product_images || undefined,
  });
};

/**
 * Create a product description business profile (Premium)
 * @param {object} data - { business_name, product_category, target_audience, tone, brand_name?, price_range?, seo_keywords[]? }
 * @returns {Promise<object>} - Created business profile
 */
export const createProductDescriptionBusiness = async (data) => {
  return await post('/paid/product-description/businesses', {
    business_name: data.business_name,
    product_category: data.product_category,
    target_audience: data.target_audience,
    tone: data.tone,
    brand_name: data.brand_name || undefined,
    price_range: data.price_range || undefined,
    seo_keywords: data.seo_keywords && data.seo_keywords.length > 0 ? data.seo_keywords : undefined,
  });
};

/**
 * List product description business profiles for the authenticated user
 * @returns {Promise<object[]>} - List of business profiles
 */
export const listProductDescriptionBusinesses = async () => {
  return await get('/paid/product-description/businesses');
};

/**
 * Update a product description business profile (Premium)
 * @param {string} businessId - Business profile ID
 * @param {object} data - Fields to update
 * @returns {Promise<object>} - Updated business profile
 */
export const updateProductDescriptionBusiness = async (businessId, data) => {
  return await put(`/paid/product-description/businesses/${businessId}`, {
    business_name: data.business_name || undefined,
    product_category: data.product_category || undefined,
    target_audience: data.target_audience || undefined,
    tone: data.tone || undefined,
    brand_name: data.brand_name || undefined,
    price_range: data.price_range || undefined,
    seo_keywords: data.seo_keywords && data.seo_keywords.length > 0 ? data.seo_keywords : undefined,
  });
};

/**
 * Delete a product description business profile (Premium)
 * @param {string} businessId - Business profile ID
 * @returns {Promise<object>} - Deletion confirmation
 */
export const deleteProductDescriptionBusiness = async (businessId) => {
  return await del(`/paid/product-description/businesses/${businessId}`);
};

/**
 * Create a real estate listing profile (Premium)
 * @param {object} data - RealEstateListingCreate payload
 * @returns {Promise<object>} - Created listing profile
 */
export const createRealEstateListingProfile = async (data) => {
  return await post('/paid/real-estate-listing/listings', {
    profile_name: data.profile_name,
    property_type: data.property_type,
    address: data.address,
    bedrooms: data.bedrooms,
    bathrooms: data.bathrooms,
    square_feet: data.square_feet,
    price: data.price,
    key_features: data.key_features,
    tone: data.tone,
    lot_size: data.lot_size || undefined,
    year_built: data.year_built || undefined,
    parking: data.parking || undefined,
    neighborhood_highlights: data.neighborhood_highlights || undefined,
    special_features: data.special_features || undefined,
  });
};

/**
 * List real estate listing profiles (Premium)
 * @returns {Promise<object[]>} - Listing profiles for the authenticated user
 */
export const listRealEstateListingProfiles = async () => {
  return await get('/paid/real-estate-listing/listings');
};

/**
 * Update a real estate listing profile (Premium)
 * @param {string} listingId - Listing profile ID
 * @param {object} data - RealEstateListingUpdate payload
 * @returns {Promise<object>} - Updated listing profile
 */
export const updateRealEstateListingProfile = async (listingId, data) => {
  return await put(`/paid/real-estate-listing/listings/${listingId}`, {
    profile_name: data.profile_name || undefined,
    property_type: data.property_type || undefined,
    address: data.address || undefined,
    bedrooms: data.bedrooms || undefined,
    bathrooms: data.bathrooms || undefined,
    square_feet: data.square_feet || undefined,
    price: data.price || undefined,
    key_features: data.key_features || undefined,
    tone: data.tone || undefined,
    lot_size: data.lot_size || undefined,
    year_built: data.year_built || undefined,
    parking: data.parking || undefined,
    neighborhood_highlights: data.neighborhood_highlights || undefined,
    special_features: data.special_features || undefined,
  });
};

/**
 * Delete a real estate listing profile (Premium)
 * @param {string} listingId - Listing profile ID
 * @returns {Promise<object>} - Deletion confirmation
 */
export const deleteRealEstateListingProfile = async (listingId) => {
  return await del(`/paid/real-estate-listing/listings/${listingId}`);
};

/**
 * Generate real estate listing description (Premium)
 * @param {object} data - { listing_id }
 * @returns {Promise<object>} - RealEstateListingGenerationResponse
 */
export const generateRealEstateListing = async (data) => {
  return await post('/paid/real-estate-listing/generate', {
    listing_id: data.listing_id,
  });
};

/**
 * Create a market research business profile (Premium)
 * @param {object} data - { business_name, industry, research_type, target_market, business_description?, key_competitors[], specific_questions?, time_frame?, geographic_focus?, budget_range? }
 * @returns {Promise<object>} - Created business profile
 */
export const createMarketResearchBusiness = async (data) => {
  return await post('/paid/market-research/businesses', {
    business_name: data.business_name,
    industry: data.industry,
    research_type: data.research_type,
    target_market: data.target_market,
    business_description: data.business_description || undefined,
    key_competitors: data.key_competitors && data.key_competitors.length > 0 ? data.key_competitors : undefined,
    specific_questions: data.specific_questions || undefined,
    time_frame: data.time_frame || undefined,
    geographic_focus: data.geographic_focus || undefined,
    budget_range: data.budget_range || undefined,
  });
};

/**
 * List market research business profiles for the authenticated user
 * @returns {Promise<object[]>} - List of business profiles
 */
export const listMarketResearchBusinesses = async () => {
  return await get('/paid/market-research/businesses');
};

/**
 * Update a market research business profile (Premium)
 * @param {string} businessId - Business profile ID
 * @param {object} data - Fields to update
 * @returns {Promise<object>} - Updated business profile
 */
export const updateMarketResearchBusiness = async (businessId, data) => {
  return await put(`/paid/market-research/businesses/${businessId}`, {
    business_name: data.business_name || undefined,
    industry: data.industry || undefined,
    research_type: data.research_type || undefined,
    target_market: data.target_market || undefined,
    business_description: data.business_description || undefined,
    key_competitors: data.key_competitors && data.key_competitors.length > 0 ? data.key_competitors : undefined,
    specific_questions: data.specific_questions || undefined,
    time_frame: data.time_frame || undefined,
    geographic_focus: data.geographic_focus || undefined,
    budget_range: data.budget_range || undefined,
  });
};

/**
 * Delete a market research business profile (Premium)
 * @param {string} businessId - Business profile ID
 * @returns {Promise<object>} - Deletion confirmation
 */
export const deleteMarketResearchBusiness = async (businessId) => {
  return await del(`/paid/market-research/businesses/${businessId}`);
};

/**
 * Generate market research (Premium) using saved business profile
 * @param {object} data - { business_id } or legacy payload
 * @returns {Promise<object>} - { business_name, industry, research_type, executive_summary, key_findings[], detailed_analysis, recommendations[], methodology_note, next_steps[], remaining }
 */
export const generateMarketResearch = async (data) => {
  if (data?.business_id) {
    return await post('/paid/market-research/generate', {
      business_id: data.business_id,
    });
  }

  return await post('/paid/market-research/generate', {
    business_name: data.business_name,
    industry: data.industry,
    research_type: data.research_type,
    target_market: data.target_market,
    business_description: data.business_description || undefined,
    key_competitors: data.key_competitors && data.key_competitors.length > 0 ? data.key_competitors : undefined,
    specific_questions: data.specific_questions || undefined,
    time_frame: data.time_frame || undefined,
    geographic_focus: data.geographic_focus || undefined,
    budget_range: data.budget_range || undefined,
  });
};

/**
 * Create a video script profile
 * @param {object} data - { profile_name, video_type, topic, video_style, target_audience, video_length?, key_points?, tone?, call_to_action?, brand_name?, additional_notes? }
 * @returns {Promise<object>} - Video script profile response with id
 */
export const createVideoScriptProfile = async (data) => {
  return await post('/paid/video-script/profiles', {
    profile_name: data.profile_name,
    video_type: data.video_type,
    topic: data.topic,
    video_style: data.video_style,
    target_audience: data.target_audience,
    video_length: data.video_length || undefined,
    key_points: data.key_points || undefined,
    tone: data.tone || undefined,
    call_to_action: data.call_to_action || undefined,
    brand_name: data.brand_name || undefined,
    additional_notes: data.additional_notes || undefined,
  });
};

/**
 * Get all video script profiles for the authenticated user
 * @returns {Promise<array>} - Array of video script profiles
 */
export const listVideoScriptProfiles = async () => {
  return await get('/paid/video-script/profiles');
};

/**
 * Get a specific video script profile
 * @param {string} profileId - UUID of the profile
 * @returns {Promise<object>} - Video script profile response
 */
export const getVideoScriptProfile = async (profileId) => {
  return await get(`/paid/video-script/profiles/${profileId}`);
};

/**
 * Update a video script profile
 * @param {string} profileId - UUID of the profile
 * @param {object} data - { profile_name?, video_type?, topic?, video_style?, target_audience?, video_length?, key_points?, tone?, call_to_action?, brand_name?, additional_notes? }
 * @returns {Promise<object>} - Updated video script profile response
 */
export const updateVideoScriptProfile = async (profileId, data) => {
  return await put(`/paid/video-script/profiles/${profileId}`, {
    profile_name: data.profile_name || undefined,
    video_type: data.video_type || undefined,
    topic: data.topic || undefined,
    video_style: data.video_style || undefined,
    target_audience: data.target_audience || undefined,
    video_length: data.video_length || undefined,
    key_points: data.key_points || undefined,
    tone: data.tone || undefined,
    call_to_action: data.call_to_action || undefined,
    brand_name: data.brand_name || undefined,
    additional_notes: data.additional_notes || undefined,
  });
};

/**
 * Delete a video script profile
 * @param {string} profileId - UUID of the profile
 * @returns {Promise<object>} - Deletion confirmation response
 */
export const deleteVideoScriptProfile = async (profileId) => {
  return await del(`/paid/video-script/profiles/${profileId}`);
};

/**
 * Generate video script using a saved profile (Premium)
 * @param {object} data - { business_id }
 * @returns {Promise<object>} - { video_type, topic, hook, script, visual_suggestions[], music_mood, hashtags[], posting_tips[], estimated_duration, remaining }
 */
export const generateVideoScript = async (data) => {
  return await post('/paid/video-script/generate', {
    business_id: data.business_id,
  });
};

export default {
  generateCaption,
  generateHashtags,
  generateContentIdeas,
  generateBlogTopics,
  generateEmailReply,
  createSocialCalendarBusiness,
  listSocialCalendarBusinesses,
  getSocialCalendarBusiness,
  updateSocialCalendarBusiness,
  generate30DayCalendar,
  generateProductDescription,
  createProductDescriptionBusiness,
  listProductDescriptionBusinesses,
  updateProductDescriptionBusiness,
  deleteProductDescriptionBusiness,
  createRealEstateListingProfile,
  listRealEstateListingProfiles,
  updateRealEstateListingProfile,
  deleteRealEstateListingProfile,
  generateRealEstateListing,
  createMarketResearchBusiness,
  listMarketResearchBusinesses,
  updateMarketResearchBusiness,
  deleteMarketResearchBusiness,
  generateMarketResearch,
  createVideoScriptProfile,
  listVideoScriptProfiles,
  getVideoScriptProfile,
  updateVideoScriptProfile,
  deleteVideoScriptProfile,
  generateVideoScript,
};

