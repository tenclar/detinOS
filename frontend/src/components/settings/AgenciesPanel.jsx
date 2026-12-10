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

const SPHERE_OPTIONS = [
  { value: 'ESTADUAL', label: 'Estadual' },
  { value: 'MUNICIPAL', label: 'Municipal' },
  { value: 'FEDERAL', label: 'Federal' },
  { value: 'OUTRO', label: 'Outro' },
];

const SPHERE_LABELS = {
  ESTADUAL: 'Estadual',
  MUNICIPAL: 'Municipal',
  FEDERAL: 'Federal',
  OUTRO: 'Outro',
};

const EMPTY_FORM = {
  name: '',
  acronym: '',
  sphere: 'ESTADUAL',
  contact: '',
  status: 'ATIVO',
};

export default function AgenciesPanel() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [sphereFilter, setSphereFilter] = useState('');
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

  const fetchAgencies = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/agencies');
      setAgencies(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Erro ao carregar órgãos parceiros.');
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
        const data = await apiRequest('/agencies');
        if (active) setAgencies(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) setError(err?.message || 'Erro ao carregar órgãos parceiros.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const filtered = agencies.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q
      || item.name.toLowerCase().includes(q)
      || (item.acronym || '').toLowerCase().includes(q)
      || (item.contact || '').toLowerCase().includes(q);
    const matchesSphere = !sphereFilter || item.sphere === sphereFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesSearch && matchesSphere && matchesStatus;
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
      sphere: item.sphere || 'ESTADUAL',
      contact: item.contact || '',
      status: item.status || 'ATIVO',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (form.name.trim().length < 2) {
      setFormError('O nome do órgão deve ter pelo menos 2 caracteres.');
      return;
    }
    if (!form.acronym.trim()) {
      setFormError('A sigla do órgão é obrigatória.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      acronym: form.acronym.trim(),
      sphere: form.sphere,
      contact: form.contact.trim() || null,
      status: form.status,
    };

    setSaving(true);
    try {
      if (editing) {
        const updated = await apiRequest(`/agencies/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        setAgencies((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
        showFeedback(`Órgão "${updated.name}" atualizado com sucesso.`);
      } else {
        const created = await apiRequest('/agencies', {
          method: 'POST',
          body: payload,
        });
        setAgencies((prev) => [...prev, { ...created, _count: { users: 0, tickets: 0 } }].sort((a, b) => a.name.localeCompare(b.name)));
        showFeedback(`Órgão "${created.name}" cadastrado com sucesso.`);
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err?.message || 'Erro ao salvar órgão parceiro.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === 'ATIVO' ? 'INATIVO' : 'ATIVO';
    setError('');
    try {
      const updated = await apiRequest(`/agencies/${item.id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      setAgencies((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
      showFeedback(`Órgão "${updated.name}" marcado como ${nextStatus === 'ATIVO' ? 'Ativo' : 'Inativo'}.`);
    } catch (err) {
      setError(err?.message || 'Erro ao alterar status do órgão.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/agencies/${deleteTarget.id}`, { method: 'DELETE' });
      setAgencies((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      showFeedback(`Órgão "${deleteTarget.name}" excluído com sucesso.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err?.message || 'Não foi possível excluir o órgão.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="crud-panel">
      <div className="crud-header">
        <div>
          <h2>Órgãos Parceiros</h2>
          <p className="text-muted text-sm">
            Instituições que atuam em conjunto ou possuem guichês na OCA.
          </p>
        </div>
        <div className="crud-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={fetchAgencies}
            disabled={loading}
            title="Atualizar lista"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
          </button>
          <button type="button" className="btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> Novo Órgão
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
            placeholder="Buscar por nome, sigla ou contato..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="toolbar-filters">
          <select
            className="filter-select"
            value={sphereFilter}
            onChange={(e) => setSphereFilter(e.target.value)}
            aria-label="Filtrar por esfera"
          >
            <option value="">Todas as esferas</option>
            {SPHERE_OPTIONS.map((opt) => (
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
            <span>Carregando órgãos parceiros...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-state">
            <p>Nenhum órgão parceiro encontrado.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Nome do Órgão</th>
                <th>Sigla</th>
                <th>Esfera / Tipo</th>
                <th>Contato Central</th>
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
                    <td>{SPHERE_LABELS[item.sphere] || item.sphere}</td>
                    <td>{item.contact || '—'}</td>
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
                          title="Editar órgão"
                          onClick={() => openEditModal(item)}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          className={`btn-icon-only ${isAtivo ? 'text-warning' : 'text-success'}`}
                          title={isAtivo ? 'Desativar órgão' : 'Reativar órgão'}
                          onClick={() => handleToggleStatus(item)}
                        >
                          <Power size={16} />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            className="btn-icon-only text-critical"
                            title="Excluir órgão"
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

      {/* Modal: Criar / Editar Órgão */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => !saving && setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h3>{editing ? 'Editar Órgão Parceiro' : 'Novo Órgão Parceiro'}</h3>
                <p className="text-muted text-sm">
                  Cadastre a instituição parceira, esfera e contato central.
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
                  <label htmlFor="ag-name">Nome do Órgão *</label>
                  <input
                    id="ag-name"
                    type="text"
                    className="input-field"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Departamento Estadual de Trânsito"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="ag-acronym">Sigla *</label>
                  <input
                    id="ag-acronym"
                    type="text"
                    className="input-field"
                    value={form.acronym}
                    onChange={(e) => setForm({ ...form, acronym: e.target.value })}
                    placeholder="Ex: Detran"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="ag-sphere">Esfera / Tipo *</label>
                  <select
                    id="ag-sphere"
                    className="input-field"
                    value={form.sphere}
                    onChange={(e) => setForm({ ...form, sphere: e.target.value })}
                  >
                    {SPHERE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="ag-contact">Contato Central</label>
                  <input
                    id="ag-contact"
                    type="text"
                    className="input-field"
                    value={form.contact}
                    onChange={(e) => setForm({ ...form, contact: e.target.value })}
                    placeholder="Ex: (68) 3211-1234"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="ag-status">Status</label>
                  <select
                    id="ag-status"
                    className="input-field"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="ATIVO">Ativo</option>
                    <option value="INATIVO">Inativo</option>
                  </select>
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
                  {saving ? 'Salvando...' : editing ? 'Salvar Alterações' : 'Criar Órgão'}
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
                <h3>Excluir Órgão Parceiro</h3>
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
                Deseja excluir permanentemente o órgão <strong>{deleteTarget.name}</strong>?
                Órgãos com usuários ou chamados vinculados não podem ser excluídos (utilize a opção de desativar).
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
                  {deleting ? 'Excluindo...' : 'Excluir Órgão'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

