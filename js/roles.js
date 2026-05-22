// ============================================
// SupportAI — Role helpers
// ============================================

export function isSuperAdmin(role) {
  return role === 'super_admin';
}

export function isStaff(role) {
  return role === 'admin' || role === 'super_admin';
}

export function formatRoleLabel(role) {
  const labels = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    user: 'User',
  };
  return labels[role] || role;
}

/** Routes a logged-in user may open (login/register are handled separately). */
export function canAccessRoute(path, role) {
  if (!role) return false;

  if (path === '/login' || path === '/register') {
    return true;
  }

  if (path === '/dashboard' || path === '/users') {
    return isSuperAdmin(role);
  }

  if (path === '/analyzer') {
    return isStaff(role);
  }

  const publicRoutes = ['/', '/chatbot', '/faq', '/tickets', '/login', '/register'];
  return publicRoutes.includes(path);
}
