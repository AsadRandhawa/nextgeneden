export const verifyAccessCode = async (code) => {
  const response = await fetch(`${apiBaseUrl}/auth/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ code }),
    credentials: 'include'
  });
  return response.json();
};

export const generateAccessCode = async (userId) => {
  const response = await fetch(`${apiBaseUrl}/admin/generate-code`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId }),
    credentials: 'include'
  });
  return response.json();
};