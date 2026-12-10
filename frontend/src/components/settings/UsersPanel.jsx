import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  KeyRound,
  UserX,
  UserCheck,
  X,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/auth';

const ROLE_OPTIONS = [
  { value: 'USUARIO_COMUM', label: 'Usuário Comum' },
  { value: 'TECNICO', label: 'Técnico TI' },
  { value: 'GESTOR', label: 'Coordenador / Gestor' },
  { value: 'ADMIN', label: 'Administrador' },
];

const ROLE_BADGE_CLASS = {
  ADMIN: 'role-badge-admin',
  GESTOR: 'role-badge-gestor',
  TECNICO: 'role-badge-tecnico',
  USUARIO_COMUM: 'role-badge-user',
};

const EMPTY_FORM = {
  name: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'USUARIO_COMUM',
  contact: '',
  affiliationType: 'none', // 'none' | 'department' | 'agency'
  departmentId: '',
  partnerAgencyId: '',
  status: 'ATIVO',
};

export default function UsersPanel() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [agencies, setAgencies] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create/Edit Modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);

  // Toggle Status Confirmation Modal
  const [statusTarget, setStatusTarget] = useState(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? '' : prev));
    }, 4500);
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter) params.set('role', roleFilter);
      if (statusFilter) params.set('status', statusFilter);

      const queryString = params.toString();
      const data = await apiRequest(`/users${queryString ? `?${queryString}` : ''}`);
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Erro ao carregar usuários do sistema.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    let active = true;

    async function loadReferenceData() {
      try {
        const [depts, ags] = await Promise.all([
          apiRequest('/departments'),
          apiRequest('/agencies'),
        ]);
        if (!active) return;
        setDepartments(Array.isArray(depts) ? depts : []);
        setAgencies(Array.isArray(ags) ? ags : []);
      } catch {
        // Non-blocking: selectors will remain empty if reference endpoints fail
      }
    }

    loadReferenceData();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const canManageTarget = (target) => {
    if (isAdmin) return true;
    return target.role !== 'ADMIN';
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setUserModalOpen(true);
  };

  const openEditModal = (target) => {
    let affiliationType = 'none';
    if (target.departmentId) affiliationType = 'department';
    else if (target.partnerAgencyId) affiliationType = 'agency';

    setEditingUser(target);
    setForm({
      name: target.name || '',
      username: target.username || '',
      email: target.email || '',
      password: '',
      confirmPassword: '',
      role: target.role || 'USUARIO_COMUM',
      contact: target.contact || '',
      affiliationType,
      departmentId: target.departmentId || '',
      partnerAgencyId: target.partnerAgencyId || '',
      status: target.status || 'ATIVO',
    });
    setFormError('');
    setUserModalOpen(true);
  };

  const closeUserModal = () => {
    if (saving) return;
    setUserModalOpen(false);
    setEditingUser(null);
    setFormError('');
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = form.name.trim();
    const trimmedUsername = form.username.trim().toLowerCase();
    const trimmedEmail = form.email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setFormError('O nome completo deve ter pelo menos 2 caracteres.');
      return;
    }
    if (trimmedUsername.length < 3) {
      setFormError('O login (username) deve ter pelo menos 3 caracteres.');
      return;
    }

    if (!editingUser) {
      if (form.password.length < 6) {
        setFormError('A senha inicial deve ter pelo menos 6 caracteres.');
        return;
      }
      if (form.password !== form.confirmPassword) {
        setFormError('As senhas informadas não conferem.');
        return;
      }
    }

    const departmentId = form.affiliationType === 'department' && form.departmentId
      ? form.departmentId
      : null;
    const partnerAgencyId = form.affiliationType === 'agency' && form.partnerAgencyId
      ? form.partnerAgencyId
      : null;

    setSaving(true);
    try {
      if (editingUser) {
        const payload = {
          name: trimmedName,
          username: trimmedUsername,
          email: trimmedEmail,
          contact: form.contact.trim() || null,
          departmentId,
          partnerAgencyId,
        };

        if (editingUser.id !== currentUser?.id) {
          payload.role = form.role;
          payload.status = form.status;
        }

        const updated = await apiRequest(`/users/${editingUser.id}`, {
          method: 'PUT',
          body: payload,
        });

        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        showFeedback(`Usuário "${updated.name}" atualizado com sucesso.`);
      } else {
        const created = await apiRequest('/users', {
          method: 'POST',
          body: {
            name: trimmedName,
            username: trimmedUsername,
            email: trimmedEmail,
            password: form.password,
            role: form.role,
            contact: form.contact.trim() || undefined,
            departmentId,
            partnerAgencyId,
            status: form.status,
          },
        });

        setUsers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        showFeedback(`Usuário "${created.name}" cadastrado com sucesso.`);
      }

      setUserModalOpen(false);
      setEditingUser(null);
    } catch (err) {
      setFormError(err?.message || 'Erro ao salvar usuário.');
    } finally {
      setSaving(false);
    }
  };

  const openResetModal = (target) => {
    setResetTarget(target);
    setNewPassword('');
    setConfirmNewPassword('');
    setResetError('');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError('');

    if (newPassword.length < 6) {
      setResetError('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setResetError('A confirmação de senha não confere.');
      return;
    }

    setResetting(true);
    try {
      await apiRequest(`/users/${resetTarget.id}/reset-password`, {
        method: 'PATCH',
        body: { newPassword },
      });
      showFeedback(`Senha de "${resetTarget.name}" redefinida com sucesso.`);
      setResetTarget(null);
    } catch (err) {
      setResetError(err?.message || 'Erro ao redefinir senha do usuário.');
    } finally {
      setResetting(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'ATIVO' ? 'INATIVO' : 'ATIVO';

    setTogglingStatus(true);
    setError('');
    try {
      const updated = await apiRequest(`/users/${statusTarget.id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });

      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      showFeedback(
        nextStatus === 'ATIVO'
          ? `Usuário "${updated.name}" reativado com sucesso.`
          : `Usuário "${updated.name}" desativado com sucesso.`
      );
      setStatusTarget(null);
    } catch (err) {
      setError(err?.message || 'Erro ao alterar status do usuário.');
      setStatusTarget(null);
    } finally {
      setTogglingStatus(false);
    }
  };

  const availableRoleOptions = isAdmin
    ? ROLE_OPTIONS
    : ROLE_OPTIONS.filter((opt) => opt.value !== 'ADMIN');

  const getLotacaoLabel = (u) => {
    if (u.department) {
      return `${u.department.acronym} — ${u.department.name}`;
    }
    if (u.partnerAgency) {
      return `${u.partnerAgency.acronym} (Parceiro)`;
    }
    return '—';
  };

  const isEditingSelf = Boolean(editingUser && editingUser.id === currentUser?.id);

  return (
    <div className="crud-panel">
      <div className="crud-header">
        <div>
          <h2>Usuários do Sistema</h2>
          <p className="text-muted text-sm">
            Controle de acessos, credenciais, lotação e status dos usuários.
          </p>
        </div>
        <div className="crud-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={fetchUsers}
            disabled={loading}
            title="Atualizar lista"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
          </button>
          <button type="button" className="btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> Novo Usuário
          </button>
        </div>
      </div>

      {feedback && (
        <div className="panel-alert panel-alert-success" role="status">
          <CheckCircle2 size={18} />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="panel-alert panel-alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="crud-toolbar users-toolbar">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Buscar por nome, login ou e-mail..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="toolbar-filters">
          <select
            className="filter-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filtrar por perfil"
          >
            <option value="">Todos os perfis</option>
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filtrar por status"
          >
            <option value="">Todos os status</option>
            <option value="ATIVO">Ativos</option>
            <option value="INATIVO">Inativos</option>
          </select>
        </div>
      </div>

      <div className="table-responsive">
        {loading ? (
          <div className="table-state">
            <Loader2 size={24} className="spin-icon" />
            <span>Carregando usuários...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="table-state">
            <p>Nenhum usuário encontrado com os filtros aplicados.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Nome Completo</th>
                <th>Login</th>
                <th>Setor / Órgão</th>
                <th>Perfil de Acesso</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => {
                const isSelf = item.id === currentUser?.id;
                const manageable = canManageTarget(item);
                const isAtivo = item.status === 'ATIVO';

                return (
                  <tr key={item.id} className={!isAtivo ? 'row-inactive' : ''}>
                    <td>
                      <div className="user-cell">
                        <span className="fw-500">
                          {item.name}
                          {isSelf && <span className="self-tag">Você</span>}
                        </span>
                        <span className="user-subtext">{item.email}</span>
                      </div>
                    </td>
                    <td>
                      <code className="username-code">{item.username}</code>
                    </td>
                    <td>{getLotacaoLabel(item)}</td>
                    <td>
                      <span className={`badge-pill ${ROLE_BADGE_CLASS[item.role] || 'priority-medium'}`}>
                        {ROLE_LABELS[item.role] || item.role}
                      </span>
                    </td>
                    <td>
                      <span className={`badge-pill ${isAtivo ? 'status-done' : 'status-waiting'}`}>
                        {isAtivo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <div className="action-cell">
                        {isAdmin && (
                          <button
                            type="button"
                            className="btn-icon-only text-warning"
                            title="Redefinir senha"
                            onClick={() => openResetModal(item)}
                          >
                            <KeyRound size={16} />
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn-icon-only"
                          title={manageable ? 'Editar usuário' : 'Apenas administradores podem editar este perfil'}
                          disabled={!manageable}
                          onClick={() => openEditModal(item)}
                        >
                          <Edit2 size={16} />
                        </button>

                        <button
                          type="button"
                          className={`btn-icon-only ${isAtivo ? 'text-critical' : 'text-success'}`}
                          title={
                            isSelf
                              ? 'Você não pode desativar sua própria conta'
                              : !manageable
                                ? 'Apenas administradores podem alterar este perfil'
                                : isAtivo
                                  ? 'Desativar usuário'
                                  : 'Reativar usuário'
                          }
                          disabled={isSelf || !manageable}
                          onClick={() => setStatusTarget(item)}
                        >
                          {isAtivo ? <UserX size={16} /> : <UserCheck size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal: Criar / Editar Usuário */}
      {userModalOpen && (
        <div className="modal-backdrop" onClick={closeUserModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h3>{editingUser ? 'Editar Usuário' : 'Novo Usuário do Sistema'}</h3>
                <p className="text-muted text-sm">
                  {editingUser
                    ? 'Atualize os dados cadastrais, lotação e permissões.'
                    : 'Preencha as credenciais iniciais e o perfil de acesso.'}
                </p>
              </div>
              <button type="button" className="btn-icon-only" onClick={closeUserModal} aria-label="Fechar">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="modal-body">
              {formError && (
                <div className="modal-error" role="alert">
                  <AlertCircle size={16} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="modal-grid">
                <div className="form-group full-width">
                  <label htmlFor="user-name">Nome Completo *</label>
                  <input
                    id="user-name"
                    type="text"
                    className="input-field"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Maria da Silva"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="user-username">Login (Username) *</label>
                  <input
                    id="user-username"
                    type="text"
                    className="input-field"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="Ex: maria.silva"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="user-email">E-mail Institucional *</label>
                  <input
                    id="user-email"
                    type="email"
                    className="input-field"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="Ex: maria.silva@detinos.local"
                    required
                  />
                </div>

                {!editingUser && (
                  <>
                    <div className="form-group">
                      <label htmlFor="user-password">Senha Inicial *</label>
                      <input
                        id="user-password"
                        type="password"
                        className="input-field"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        placeholder="Mínimo 6 caracteres"
                        minLength={6}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="user-confirm-password">Confirmar Senha *</label>
                      <input
                        id="user-confirm-password"
                        type="password"
                        className="input-field"
                        value={form.confirmPassword}
                        onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                        placeholder="Repita a senha"
                        minLength={6}
                        required
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label htmlFor="user-role">Perfil de Acesso *</label>
                  <select
                    id="user-role"
                    className="input-field"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    disabled={isEditingSelf}
                  >
                    {availableRoleOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                    {isEditingSelf && !availableRoleOptions.some((o) => o.value === form.role) && (
                      <option value={form.role}>{ROLE_LABELS[form.role] || form.role}</option>
                    )}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="user-contact">Contato / Ramal</label>
                  <input
                    id="user-contact"
                    type="text"
                    className="input-field"
                    value={form.contact}
                    onChange={(e) => setForm({ ...form, contact: e.target.value })}
                    placeholder="Ex: (68) 99999-0000"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="user-affiliation-type">Tipo de Vínculo</label>
                  <select
                    id="user-affiliation-type"
                    className="input-field"
                    value={form.affiliationType}
                    onChange={(e) => setForm({
                      ...form,
                      affiliationType: e.target.value,
                      departmentId: e.target.value === 'department' ? form.departmentId : '',
                      partnerAgencyId: e.target.value === 'agency' ? form.partnerAgencyId : '',
                    })}
                  >
                    <option value="none">Sem vínculo específico</option>
                    <option value="department">Setor Interno (OCA)</option>
                    <option value="agency">Órgão Parceiro</option>
                  </select>
                </div>

                {form.affiliationType === 'department' && (
                  <div className="form-group">
                    <label htmlFor="user-department">Setor Interno</label>
                    <select
                      id="user-department"
                      className="input-field"
                      value={form.departmentId}
                      onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                    >
                      <option value="">Selecione um setor...</option>
                      {departments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.acronym} — {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.affiliationType === 'agency' && (
                  <div className="form-group">
                    <label htmlFor="user-agency">Órgão Parceiro</label>
                    <select
                      id="user-agency"
                      className="input-field"
                      value={form.partnerAgencyId}
                      onChange={(e) => setForm({ ...form, partnerAgencyId: e.target.value })}
                    >
                      <option value="">Selecione um órgão...</option>
                      {agencies.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.acronym} — {ag.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="user-status">Status da Conta</label>
                  <select
                    id="user-status"
                    className="input-field"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    disabled={isEditingSelf}
                  >
                    <option value="ATIVO">Ativo</option>
                    <option value="INATIVO">Inativo</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeUserModal} disabled={saving}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : editingUser ? 'Salvar Alterações' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Redefinir Senha (apenas ADMIN) */}
      {resetTarget && (
        <div className="modal-backdrop" onClick={() => !resetting && setResetTarget(null)}>
          <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h3>Redefinir Senha</h3>
                <p className="text-muted text-sm">
                  Definir nova senha de acesso para <strong>{resetTarget.name}</strong> ({resetTarget.username}).
                </p>
              </div>
              <button
                type="button"
                className="btn-icon-only"
                onClick={() => !resetting && setResetTarget(null)}
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="modal-body">
              {resetError && (
                <div className="modal-error" role="alert">
                  <AlertCircle size={16} />
                  <span>{resetError}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="reset-password">Nova Senha *</label>
                <input
                  id="reset-password"
                  type="password"
                  className="input-field"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  minLength={6}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="reset-confirm-password">Confirmar Nova Senha *</label>
                <input
                  id="reset-confirm-password"
                  type="password"
                  className="input-field"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  minLength={6}
                  required
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setResetTarget(null)}
                  disabled={resetting}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={resetting}>
                  {resetting ? 'Redefinindo...' : 'Confirmar Redefinição'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirmar Ativar / Desativar */}
      {statusTarget && (
        <div className="modal-backdrop" onClick={() => !togglingStatus && setStatusTarget(null)}>
          <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h3>
                  {statusTarget.status === 'ATIVO' ? 'Desativar Usuário' : 'Reativar Usuário'}
                </h3>
              </div>
              <button
                type="button"
                className="btn-icon-only"
                onClick={() => !togglingStatus && setStatusTarget(null)}
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <p className="confirm-text">
                {statusTarget.status === 'ATIVO' ? (
                  <>
                    Deseja desativar a conta de <strong>{statusTarget.name}</strong>? O usuário perderá o acesso ao sistema imediatamente, mantendo todo o histórico de chamados preservado.
                  </>
                ) : (
                  <>
                    Deseja reativar a conta de <strong>{statusTarget.name}</strong>? O usuário voltará a poder autenticar no sistema normalmente.
                  </>
                )}
              </p>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setStatusTarget(null)}
                  disabled={togglingStatus}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={statusTarget.status === 'ATIVO' ? 'btn-danger' : 'btn-primary'}
                  onClick={handleConfirmToggleStatus}
                  disabled={togglingStatus}
                >
                  {togglingStatus
                    ? 'Processando...'
                    : statusTarget.status === 'ATIVO'
                      ? 'Desativar Conta'
                      : 'Reativar Conta'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
