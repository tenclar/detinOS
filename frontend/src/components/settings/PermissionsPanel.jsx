import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../services/api';

const ROLE_DEFINITIONS = [
  {
    role: 'ADMIN',
    name: 'Administrador',
    badgeClass: 'role-badge-admin',
    description:
      'Acesso total ao sistema: gerenciamento de todos os usuários (incluindo Administradores), redefinição de senhas, exclusões, configurações gerais, relatórios e atendimento.',
  },
  {
    role: 'GESTOR',
    name: 'Coordenador / Gestor',
    badgeClass: 'role-badge-gestor',
    description:
      'Acesso à visão gerencial, relatórios de SLA, fila geral de chamados e cadastros em Configurações (não pode gerenciar perfis Administrador nem redefinir senhas).',
  },
  {
    role: 'TECNICO',
    name: 'Técnico TI',
    badgeClass: 'role-badge-tecnico',
    description:
      'Acesso à fila de atendimento técnico, chamados atribuídos, notas internas e criação/edição de artigos na Base de Conhecimento.',
  },
  {
    role: 'USUARIO_COMUM',
    name: 'Usuário Comum',
    badgeClass: 'role-badge-user',
    description:
      'Acesso à abertura e acompanhamento dos próprios chamados, além de consulta aos artigos públicos da Central de Ajuda.',
  },
];

export default function PermissionsPanel() {
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const computeCounts = (users) => {
    const summary = {};
    for (const def of ROLE_DEFINITIONS) {
      summary[def.role] = { active: 0, inactive: 0, total: 0 };
    }
    for (const u of users) {
      if (!summary[u.role]) {
        summary[u.role] = { active: 0, inactive: 0, total: 0 };
      }
      summary[u.role].total += 1;
      if (u.status === 'ATIVO') summary[u.role].active += 1;
      else summary[u.role].inactive += 1;
    }
    return summary;
  };

  const fetchCounts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const users = await apiRequest('/users');
      setCounts(computeCounts(Array.isArray(users) ? users : []));
    } catch (err) {
      setError(err?.message || 'Erro ao carregar resumo de usuários por perfil.');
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
        const users = await apiRequest('/users');
        if (active) setCounts(computeCounts(Array.isArray(users) ? users : []));
      } catch (err) {
        if (active) setError(err?.message || 'Erro ao carregar resumo de usuários por perfil.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  return (
    <div className="crud-panel">
      <div className="crud-header">
        <div>
          <h2>Níveis de Acesso (Perfis)</h2>
          <p className="text-muted text-sm">
            Visualização dos perfis RBAC definidos no sistema e distribuição real de usuários.
          </p>
        </div>
        <div className="crud-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={fetchCounts}
            disabled={loading}
            title="Atualizar contagens"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
          </button>
        </div>
      </div>

      {error && (
        <div className="panel-alert panel-alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="table-responsive">
        {loading ? (
          <div className="table-state">
            <Loader2 size={24} className="spin-icon" />
            <span>Carregando distribuição de perfis...</span>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Perfil</th>
                <th>Descrição das Permissões</th>
                <th>Ativos</th>
                <th>Inativos</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {ROLE_DEFINITIONS.map((item) => {
                const stats = counts[item.role] || { active: 0, inactive: 0, total: 0 };
                return (
                  <tr key={item.role}>
                    <td>
                      <span className={`badge-pill ${item.badgeClass}`}>{item.name}</span>
                    </td>
                    <td>
                      <span className="text-muted">{item.description}</span>
                    </td>
                    <td className="fw-500">{stats.active}</td>
                    <td>{stats.inactive}</td>
                    <td className="fw-500">{stats.total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

