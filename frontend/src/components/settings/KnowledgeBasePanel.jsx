import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../services/api';

const AUDIENCE_LABELS = {
  GERAL: 'Geral',
  TECNICO: 'Técnicos',
};

const ARTICLE_STATUS_LABELS = {
  PUBLICADO: 'Publicado',
  RASCUNHO: 'Rascunho',
  ARQUIVADO: 'Arquivado',
};

const EMPTY_FORM = {
  title: '',
  excerpt: '',
  content: '',
  categoryId: '',
  audience: 'GERAL',
  status: 'PUBLICADO',
};

export default function KnowledgeBasePanel() {
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('');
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

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter) params.set('categoryId', categoryFilter);
      if (audienceFilter) params.set('audience', audienceFilter);
      if (statusFilter) params.set('status', statusFilter);

      const qs = params.toString();
      const data = await apiRequest(`/kb${qs ? `?${qs}` : ''}`);
      setArticles(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Erro ao carregar artigos da Base de Conhecimento.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, audienceFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    async function loadCategories() {
      try {
        const data = await apiRequest('/categories');
        if (active) setCategories(Array.isArray(data) ? data : []);
      } catch {
        // Non-blocking
      }
    }
    loadCategories();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchArticles();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchArticles]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: categories[0]?.id || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditing(item);
    setForm({
      title: item.title || '',
      excerpt: item.excerpt || '',
      content: item.content || '',
      categoryId: item.categoryId || item.category?.id || '',
      audience: item.audience || 'GERAL',
      status: item.status || 'PUBLICADO',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (form.title.trim().length < 3) {
      setFormError('O título deve ter pelo menos 3 caracteres.');
      return;
    }
    if (form.excerpt.trim().length < 5) {
      setFormError('O resumo deve ter pelo menos 5 caracteres.');
      return;
    }
    if (form.content.trim().length < 10) {
      setFormError('O conteúdo do artigo deve ter pelo menos 10 caracteres.');
      return;
    }
    if (!form.categoryId) {
      setFormError('Selecione uma categoria para o artigo.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      excerpt: form.excerpt.trim(),
      content: form.content.trim(),
      categoryId: form.categoryId,
      audience: form.audience,
      status: form.status,
    };

    setSaving(true);
    try {
      if (editing) {
        const updated = await apiRequest(`/kb/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
        setArticles((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        showFeedback(`Artigo "${updated.title}" atualizado com sucesso.`);
      } else {
        const created = await apiRequest('/kb', {
          method: 'POST',
          body: payload,
        });
        setArticles((prev) => [created, ...prev]);
        showFeedback(`Artigo "${created.title}" publicado com sucesso.`);
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err?.message || 'Erro ao salvar artigo.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/kb/${deleteTarget.id}`, { method: 'DELETE' });
      setArticles((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      showFeedback(`Artigo "${deleteTarget.title}" excluído com sucesso.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err?.message || 'Erro ao excluir artigo.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    if (status === 'PUBLICADO') return 'status-done';
    if (status === 'RASCUNHO') return 'priority-medium';
    return 'status-waiting';
  };

  return (
    <div className="crud-panel">
      <div className="crud-header">
        <div>
          <h2>Base de Conhecimento (Artigos)</h2>
          <p className="text-muted text-sm">
            Manuais e resoluções para autoatendimento de usuários e consulta da equipe técnica.
          </p>
        </div>
        <div className="crud-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={fetchArticles}
            disabled={loading}
            title="Atualizar lista"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
          </button>
          <button type="button" className="btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> Novo Artigo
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
            placeholder="Buscar por título, resumo ou conteúdo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="toolbar-filters">
          <select
            className="filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por categoria"
          >
            <option value="">Todas as categorias</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>

          <select
            className="filter-select"
            value={audienceFilter}
            onChange={(e) => setAudienceFilter(e.target.value)}
            aria-label="Filtrar por público"
          >
            <option value="">Todos os públicos</option>
            <option value="GERAL">Geral</option>
            <option value="TECNICO">Técnicos</option>
          </select>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filtrar por status"
          >
            <option value="">Todos os status</option>
            <option value="PUBLICADO">Publicado</option>
            <option value="RASCUNHO">Rascunho</option>
            <option value="ARQUIVADO">Arquivado</option>
          </select>
        </div>
      </div>

      <div className="table-responsive">
        {loading ? (
          <div className="table-state">
            <Loader2 size={24} className="spin-icon" />
            <span>Carregando artigos...</span>
          </div>
        ) : articles.length === 0 ? (
          <div className="table-state">
            <p>Nenhum artigo encontrado com os filtros aplicados.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Título do Artigo</th>
                <th>Categoria</th>
                <th>Público Alvo</th>
                <th>Acessos</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((item) => (
                <tr key={item.id} className={item.status === 'ARQUIVADO' ? 'row-inactive' : ''}>
                  <td>
                    <div className="user-cell">
                      <span className="fw-500">{item.title}</span>
                      {item.excerpt && <span className="user-subtext">{item.excerpt}</span>}
                    </div>
                  </td>
                  <td>{item.category?.name || '—'}</td>
                  <td>{AUDIENCE_LABELS[item.audience] || item.audience}</td>
                  <td>{item.views ?? 0}</td>
                  <td>
                    <span className={`badge-pill ${getStatusBadgeClass(item.status)}`}>
                      {ARTICLE_STATUS_LABELS[item.status] || item.status}
                    </span>
                  </td>
                  <td>
                    <div className="action-cell">
                      <button
                        type="button"
                        className="btn-icon-only"
                        title="Editar artigo"
                        onClick={() => openEditModal(item)}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon-only text-critical"
                        title="Excluir artigo"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal: Criar / Editar Artigo */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => !saving && setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h3>{editing ? 'Editar Artigo' : 'Novo Artigo'}</h3>
                <p className="text-muted text-sm">
                  Crie guias práticos e procedimentos técnicos para a Base de Conhecimento.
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
                  <label htmlFor="kb-title">Título do Artigo *</label>
                  <input
                    id="kb-title"
                    type="text"
                    className="input-field"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Ex: Como configurar a impressora padrão do setor"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="kb-category">Categoria *</label>
                  <select
                    id="kb-category"
                    className="input-field"
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    required
                  >
                    <option value="">Selecione uma categoria...</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="kb-audience">Público Alvo *</label>
                  <select
                    id="kb-audience"
                    className="input-field"
                    value={form.audience}
                    onChange={(e) => setForm({ ...form, audience: e.target.value })}
                  >
                    <option value="GERAL">Geral (Todos os usuários)</option>
                    <option value="TECNICO">Técnicos (Uso interno TI)</option>
                  </select>
                </div>

                <div className="form-group full-width">
                  <label htmlFor="kb-status">Status de Publicação</label>
                  <select
                    id="kb-status"
                    className="input-field"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="PUBLICADO">Publicado</option>
                    <option value="RASCUNHO">Rascunho</option>
                    <option value="ARQUIVADO">Arquivado</option>
                  </select>
                </div>

                <div className="form-group full-width">
                  <label htmlFor="kb-excerpt">Resumo *</label>
                  <textarea
                    id="kb-excerpt"
                    rows={2}
                    className="input-field"
                    value={form.excerpt}
                    onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                    placeholder="Breve descrição exibida na listagem da Central de Ajuda"
                    required
                  />
                </div>

                <div className="form-group full-width">
                  <label htmlFor="kb-content">Conteúdo Completo *</label>
                  <textarea
                    id="kb-content"
                    rows={6}
                    className="input-field"
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    placeholder="Passo a passo detalhado da solução..."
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
                  {saving ? 'Salvando...' : editing ? 'Salvar Alterações' : 'Criar Artigo'}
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
                <h3>Excluir Artigo</h3>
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
                Deseja excluir permanentemente o artigo <strong>{deleteTarget.title}</strong>?
                Esta ação não poderá ser desfeita.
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
                  {deleting ? 'Excluindo...' : 'Excluir Artigo'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

