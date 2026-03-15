// export const apiBaseUrl = 'https://prompt-engine-be-production-0276.up.railway.app/api';
// Production URL:
// export const apiBaseUrl = 'https://prompt-engine-be-production-0276.up.railway.app/api';
// Production URL (commented out for local dev)
// export const apiBaseUrl = 'https://prompt-engine-be-production-0276.up.railway.app/api';

// ✅ Local development — points to Eden's local BE
export const apiBaseUrl = process.env.REACT_APP_API_URL + '/api' || 'http://localhost:5000/api';