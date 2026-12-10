import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Power,
  X,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const EMPTY_FORM = {
  name: '',
  acronym: '',
  head: '',
  phoneExtension: '',
  status: 'ATIVO',
};

export default function DepartmentsPanel() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? '' : prev));
    }, 4500);
  };

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/departments');
      setDepartments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Erro ao carregar setores internos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await apiRequest('/departments');
        if (active) setDepartments(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) setError(err?.message || 'Erro ao carregar setores internos.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const filtered = departments.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q
      || item.name.toLowerCase().includes(q)
      || (item.acronym || '').toLowerCase().includes(q)
      || (item.head || '').toLowerCase().includes(q)
      || (item.phoneExtension || '').toLowerCase().includes(q);
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const openCreateModal = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditing(item);
    setForm({
      name: item.name || '',
      acronym: item.acronym || '',
      head: item.head || '',
      phoneExtension: item.phoneExtension || '',
      status: item.status || 'ATIVO',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (form.name.trim().length < 2) {
      setFormError('O nome do setor deve ter pelo menos 2 caracteres.');
      return;
    }
    if (!form.acronym.trim()) {
      setFormError('A sigla do setor é obrigatória.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      acronym: form.acronym.trim().toUpperCase(),
      head: form.head.trim() || null,
      phoneExtension: form.phoneExtension.trim() || null,
      status: form.status,
    };

    setSaving(true);
    try {
      if (editing) {
        const updated = await apiRequest(`/departments/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        setDepartments((prev) => prev.map((d) => (d.id === updated.id ? { ...d, ...updated } : d)));
        showFeedback(`Setor "${updated.name}" atualizado com sucesso.`);
      } else {
        const created = await apiRequest('/departments', {
          method: 'POST',
          body: payload,
        });
        setDepartments((prev) => [...prev, { ...created, _count: { users: 0, tickets: 0 } }].sort((a, b) => a.name.localeCompare(b.name)));
        showFeedback(`Setor "${created.name}" cadastrado com sucesso.`);
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err?.message || 'Erro ao salvar setor interno.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === 'ATIVO' ? 'INATIVO' : 'ATIVO';
    setError('');
    try {
      const updated = await apiRequest(`/departments/${item.id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      setDepartments((prev) => prev.map((d) => (d.id === updated.id ? { ...d, ...updated } : d)));
      showFeedback(`Setor "${updated.name}" marcado como ${nextStatus === 'ATIVO' ? 'Ativo' : 'Inativo'}.`);
    } catch (err) {
      setError(err?.message || 'Erro ao alterar status do setor.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/departments/${deleteTarget.id}`, { method: 'DELETE' });
      setDepartments((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      showFeedback(`Setor "${deleteTarget.name}" excluído com sucesso.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err?.message || 'Não foi possível excluir o setor.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="crud-panel">
      <div className="crud-header">
        <div>
          <h2>Setores Internos</h2>
          <p className="text-muted text-sm">Departamentos pertencentes à estrutura da OCA.</p>
        </div>
        <div className="crud-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={fetchDepartments}
            disabled={loading}
            title="Atualizar lista"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
          </button>
          <button type="button" className="btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> Novo Setor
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
            placeholder="Buscar por nome, sigla, chefia ou ramal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="toolbar-filters">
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
            <span>Carregando setores...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-state">
            <p>Nenhum setor interno encontrado.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Nome do Setor</th>
                <th>Sigla</th>
                <th>Chefia / Responsável</th>
                <th>Ramal</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const isAtivo = item.status === 'ATIVO';
                return (
                  <tr key={item.id} className={!isAtivo ? 'row-inactive' : ''}>
                    <td className="fw-500">{item.name}</td>
                    <td><code className="username-code">{item.acronym}</code></td>
                    <td>{item.head || '—'}</td>
                    <td>{item.phoneExtension || '—'}</td>
                    <td>
                      <span className={`badge-pill ${isAtivo ? 'status-done' : 'status-waiting'}`}>
                        {isAtivo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <div className="action-cell">
                        <button
                          type="button"
                          className="btn-icon-only"
                          title="Editar setor"
                          onClick={() => openEditModal(item)}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          className={`btn-icon-only ${isAtivo ? 'text-warning' : 'text-success'}`}
                          title={isAtivo ? 'Desativar setor' : 'Reativar setor'}
                          onClick={() => handleToggleStatus(item)}
                        >
                          <Power size={16} />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            className="btn-icon-only text-critical"
                            title="Excluir setor"
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal: Criar / Editar Setor */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => !saving && setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h3>{editing ? 'Editar Setor Interno' : 'Novo Setor Interno'}</h3>
                <p className="text-muted text-sm">
                  Informe a identificação, chefia e ramal do departamento.
                </p>
              </div>
              <button
                type="button"
                className="btn-icon-only"
                onClick={() => !saving && setModalOpen(false)}
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="modal-body">
              {formError && (
                <div className="modal-error" role="alert">
                  <AlertCircle size={16} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="modal-grid">
                <div className="form-group full-width">
                  <label htmlFor="dept-name">Nome do Setor *</label>
                  <input
                    id="dept-name"
                    type="text"
                    className="input-field"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Recursos Humanos"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="dept-acronym">Sigla *</label>
                  <input
                    id="dept-acronym"
                    type="text"
                    className="input-field"
                    value={form.acronym}
                    onChange={(e) => setForm({ ...form, acronym: e.target.value })}
                    placeholder="Ex: RH"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="dept-status">Status</label>
                  <select
                    id="dept-status"
                    className="input-field"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="ATIVO">Ativo</option>
                    <option value="INATIVO">Inativo</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="dept-head">Chefia / Responsável</label>
                  <input
                    id="dept-head"
                    type="text"
                    className="input-field"
                    value={form.head}
                    onChange={(e) => setForm({ ...form, head: e.target.value })}
                    placeholder="Ex: Marta Dias"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="dept-ext">Ramal</label>
                  <input
                    id="dept-ext"
                    type="text"
                    className="input-field"
                    value={form.phoneExtension}
                    onChange={(e) => setForm({ ...form, phoneExtension: e.target.value })}
                    placeholder="Ex: 2001"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : editing ? 'Salvar Alterações' : 'Criar Setor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirmar Exclusão */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h3>Excluir Setor Interno</h3>
              </div>
              <button
                type="button"
                className="btn-icon-only"
                onClick={() => !deleting && setDeleteTarget(null)}
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p className="confirm-text">
                Deseja excluir permanentemente o setor <strong>{deleteTarget.name}</strong>?
                Setores com usuários ou chamados vinculados não podem ser excluídos (utilize a opção de desativar).
              </p>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Excluindo...' : 'Excluir Setor'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

