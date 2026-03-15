export const ROLES = {
  ADMIN: 'admin',
  SUPER: 'super',
  STANDARD: 'standard'
};

export const PERMISSIONS = {
  [ROLES.ADMIN]: ['manage_users', 'manage_system', 'view_all'],
  [ROLES.SUPER]: ['manage_prompts', 'review_content', 'view_all'],
  [ROLES.STANDARD]: ['view_content', 'submit_reviews']
};