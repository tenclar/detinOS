export const ROLE_LABELS = {
  ADMIN: 'Administrador',
  GESTOR: 'Coordenador / Gestor',
  TECNICO: 'Técnico TI',
  USUARIO_COMUM: 'Usuário Comum',
};

export const formatRoleLabel = (role) => ROLE_LABELS[role] || role || 'Usuário Comum';

export const getInitials = (name) => {
  if (!name) return 'U';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

