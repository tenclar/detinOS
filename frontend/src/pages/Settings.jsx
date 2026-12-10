import { useState } from 'react';
import {
  Users, Building2, Landmark, Tag, Shield, BookOpen
} from 'lucide-react';
import CategoriesPanel from '../components/settings/CategoriesPanel';
import UsersPanel from '../components/settings/UsersPanel';
import DepartmentsPanel from '../components/settings/DepartmentsPanel';
import AgenciesPanel from '../components/settings/AgenciesPanel';
import KnowledgeBasePanel from '../components/settings/KnowledgeBasePanel';
import PermissionsPanel from '../components/settings/PermissionsPanel';
import './Settings.css';

const TABS = [
  { id: 'categorias', label: 'Categorias & SLA', icon: Tag },
  { id: 'usuarios', label: 'Usuários do Sistema', icon: Users },
  { id: 'setores', label: 'Setores Internos', icon: Building2 },
  { id: 'orgaos', label: 'Órgãos Parceiros', icon: Landmark },
  { id: 'base', label: 'Base de Conhecimento', icon: BookOpen },
  { id: 'permissoes', label: 'Nível de Acesso', icon: Shield },
];

export default function Settings() {
  const [activeTab, setActiveTab] = useState('categorias');

  const renderContent = () => {
    switch (activeTab) {
      case 'categorias': return <CategoriesPanel />;
      case 'usuarios': return <UsersPanel />;
      case 'setores': return <DepartmentsPanel />;
      case 'orgaos': return <AgenciesPanel />;
      case 'base': return <KnowledgeBasePanel />;
      case 'permissoes': return <PermissionsPanel />;
      default: return null;
    }
  };

  return (
    <div className="page-content settings-page">
      <div className="page-header">
        <h1>Configurações e Cadastros Base</h1>
        <p>Administração geral do sistema, usuários e tabelas de domínio.</p>
      </div>

      <div className="settings-layout">
        <div className="settings-sidebar card">
          <nav className="settings-nav">
            {TABS.map(tab => (
              <button
                key={tab.id}
                className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <tab.icon size={18} />
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="settings-content card">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
