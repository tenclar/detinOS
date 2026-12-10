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
  description: '',
  responsibleTeam: 'Suporte TI',
  slaFirstResponseMin: 30,
  slaResolutionMin: 240,
  status: 'ATIVO',
};

const formatMinutes = (min) => {
  if (min < 60) return `${min} min`;
  const hours = Math.floor(min / 60);
  const rem = min % 60;
  return rem === 0 ? `${hours}h (${min} min)` : `${hours}h ${rem}m`;
};

export default function CategoriesPanel() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [categories, setCategories] = useState([]);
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

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/categories');
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Erro ao carregar categorias.');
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
        const data = await apiRequest('/categories');
        if (active) setCategories(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) setError(err?.message || 'Erro ao carregar categorias.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const filtered = categories.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q
      || item.name.toLowerCase().includes(q)
      || (item.responsibleTeam || '').toLowerCase().includes(q)
      || (item.description || '').toLowerCase().includes(q);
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
      description: item.description || '',
      responsibleTeam: item.responsibleTeam || 'Suporte TI',
      slaFirstResponseMin: item.slaFirstResponseMin ?? 30,
      slaResolutionMin: item.slaResolutionMin ?? 240,
      status: item.status || 'ATIVO',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    const firstResp = Number(form.slaFirstResponseMin);
    const resolution = Number(form.slaResolutionMin);

    if (form.name.trim().length < 2) {
      setFormError('O nome da categoria deve ter pelo menos 2 caracteres.');
      return;
    }
    if (firstResp < 5) {
      setFormError('O SLA de 1ª resposta deve ser de no mínimo 5 minutos.');
      return;
    }
    if (resolution < 15) {
      setFormError('O SLA de resolução deve ser de no mínimo 15 minutos.');
      return;
    }
    if (resolution < firstResp) {
      setFormError('O SLA de resolução não pode ser menor que o SLA de 1ª resposta.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      responsibleTeam: form.responsibleTeam.trim() || 'Suporte TI',
      slaFirstResponseMin: firstResp,
      slaResolutionMin: resolution,
      status: form.status,
    };

    setSaving(true);
    try {
      if (editing) {
        const updated = await apiRequest(`/categories/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        setCategories((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
        showFeedback(`Categoria "${updated.name}" atualizada com sucesso.`);
      } else {
        const created = await apiRequest('/categories', {
          method: 'POST',
          body: payload,
        });
        setCategories((prev) => [...prev, { ...created, _count: { tickets: 0, articles: 0 } }].sort((a, b) => a.name.localeCompare(b.name)));
        showFeedback(`Categoria "${created.name}" cadastrada com sucesso.`);
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err?.message || 'Erro ao salvar categoria.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === 'ATIVO' ? 'INATIVO' : 'ATIVO';
    setError('');
    try {
      const updated = await apiRequest(`/categories/${item.id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      setCategories((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
      showFeedback(`Categoria "${updated.name}" marcada como ${nextStatus === 'ATIVO' ? 'Ativa' : 'Inativa'}.`);
    } catch (err) {
      setError(err?.message || 'Erro ao alterar status da categoria.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/categories/${deleteTarget.id}`, { method: 'DELETE' });
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      showFeedback(`Categoria "${deleteTarget.name}" excluída com sucesso.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err?.message || 'Não foi possível excluir a categoria.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="crud-panel">
      <div className="crud-header">
        <div>
          <h2>Categorias de Problemas & SLA</h2>
          <p className="text-muted text-sm">
            Gerencie as categorias de atendimento, equipes responsáveis e metas de SLA.
          </p>
        </div>
        <div className="crud-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={fetchCategories}
            disabled={loading}
            title="Atualizar lista"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
          </button>
          <button type="button" className="btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> Nova Categoria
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
            placeholder="Buscar por nome, equipe ou descrição..."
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
            <option value="ATIVO">Ativas</option>
            <option value="INATIVO">Inativas</option>
          </select>
        </div>
      </div>

      <div className="table-responsive">
        {loading ? (
          <div className="table-state">
            <Loader2 size={24} className="spin-icon" />
            <span>Carregando categorias...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-state">
            <p>Nenhuma categoria encontrada.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Nome da Categoria</th>
                <th>Equipe Responsável</th>
                <th>SLA 1ª Resp.</th>
                <th>SLA Resolução</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const isAtivo = item.status === 'ATIVO';
                return (
                  <tr key={item.id} className={!isAtivo ? 'row-inactive' : ''}>
                    <td>
                      <div className="user-cell">
                        <span className="fw-500">{item.name}</span>
                        {item.description && (
                          <span className="user-subtext">{item.description}</span>
                        )}
                      </div>
                    </td>
                    <td>{item.responsibleTeam}</td>
                    <td>{formatMinutes(item.slaFirstResponseMin)}</td>
                    <td>{formatMinutes(item.slaResolutionMin)}</td>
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
                          title="Editar categoria"
                          onClick={() => openEditModal(item)}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          className={`btn-icon-only ${isAtivo ? 'text-warning' : 'text-success'}`}
                          title={isAtivo ? 'Desativar categoria' : 'Reativar categoria'}
                          onClick={() => handleToggleStatus(item)}
                        >
                          <Power size={16} />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            className="btn-icon-only text-critical"
                            title="Excluir categoria"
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

      {/* Modal: Criar / Editar Categoria */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => !saving && setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h3>{editing ? 'Editar Categoria' : 'Nova Categoria'}</h3>
                <p className="text-muted text-sm">
                  Defina o nome, equipe responsável e prazos de SLA em minutos.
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
                  <label htmlFor="cat-name">Nome da Categoria *</label>
                  <input
                    id="cat-name"
                    type="text"
                    className="input-field"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Internet / Rede"
                    required
                  />
                </div>

                <div className="form-group full-width">
                  <label htmlFor="cat-desc">Descrição</label>
                  <textarea
                    id="cat-desc"
                    rows={2}
                    className="input-field"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Descreva os tipos de incidentes cobertos por esta categoria"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="cat-team">Equipe Responsável *</label>
                  <input
                    id="cat-team"
                    type="text"
                    className="input-field"
                    value={form.responsibleTeam}
                    onChange={(e) => setForm({ ...form, responsibleTeam: e.target.value })}
                    placeholder="Ex: Infraestrutura e Redes"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="cat-status">Status</label>
                  <select
                    id="cat-status"
                    className="input-field"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="ATIVO">Ativo</option>
                    <option value="INATIVO">Inativo</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="cat-sla-first">SLA 1ª Resposta (minutos) *</label>
                  <input
                    id="cat-sla-first"
                    type="number"
                    min={5}
                    className="input-field"
                    value={form.slaFirstResponseMin}
                    onChange={(e) => setForm({ ...form, slaFirstResponseMin: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="cat-sla-res">SLA Resolução (minutos) *</label>
                  <input
                    id="cat-sla-res"
                    type="number"
                    min={15}
                    className="input-field"
                    value={form.slaResolutionMin}
                    onChange={(e) => setForm({ ...form, slaResolutionMin: e.target.value })}
                    required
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
                  {saving ? 'Salvando...' : editing ? 'Salvar Alterações' : 'Criar Categoria'}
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
                <h3>Excluir Categoria</h3>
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
                Deseja excluir permanentemente a categoria <strong>{deleteTarget.name}</strong>?
                Categorias vinculadas a chamados ou artigos não podem ser excluídas (nesse caso, utilize a opção de desativar).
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
                  {deleting ? 'Excluindo...' : 'Excluir Categoria'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

