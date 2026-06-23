import React from 'react';
import { FolderOpen, Folder, ChevronDown, ChevronRight, FileCode, ArrowRight, FilePlus } from 'lucide-react';
import { HIERARCHICAL_STRATEGIES } from './strategiesData';

export default function ExplorerSidebar({ selectedItem, expandedFolders, onToggleFolder, onSelectItem, onSelectCustomBuilder }) {
  return (
    <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', backgroundColor: 'var(--bg-card)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
        <FolderOpen size={18} style={{ color: 'var(--primary)' }} />
        <h3 style={{ fontSize: '1.05rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Strategies Explorer</h3>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {/* Create Strategy node (Special Action) */}
        <div
          onClick={onSelectCustomBuilder}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 12px',
            borderRadius: '8px',
            cursor: 'pointer',
            backgroundColor: selectedItem?.id === 'custom_builder' ? 'var(--primary-bg)' : 'rgba(79, 70, 229, 0.05)',
            border: selectedItem?.id === 'custom_builder' ? '1px solid var(--primary)' : '1px dashed var(--primary-glow)',
            transition: 'all 0.2s',
            fontWeight: 700,
            fontSize: '0.88rem',
            color: 'var(--primary)'
          }}
          className="create-strategy-row"
        >
          <FilePlus size={16} />
          <span>Create Strategy</span>
        </div>

        {/* Folder categories */}
        {HIERARCHICAL_STRATEGIES.map(cat => (
          <div key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {/* Category Folder Row */}
            <div
              onClick={() => onToggleFolder(cat.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 10px',
                borderRadius: '8px',
                cursor: 'pointer',
                backgroundColor: 'rgba(15, 23, 42, 0.03)',
                transition: 'background-color 0.2s',
                fontWeight: 700,
                fontSize: '0.9rem'
              }}
              className="folder-row"
            >
              {expandedFolders[cat.id] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              {expandedFolders[cat.id] ? <FolderOpen size={16} style={{ color: 'var(--primary)' }} /> : <Folder size={16} style={{ color: 'var(--text-muted)' }} />}
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {cat.name}
              </span>
            </div>

            {/* Category Children Files */}
            {expandedFolders[cat.id] && (
              <div style={{ paddingLeft: '18px', borderLeft: '1.5px dashed var(--border-color)', marginLeft: '16px', display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '2px', marginBottom: '6px' }}>
                {cat.children.map(strategy => (
                  <div
                    key={strategy.id}
                    onClick={() => onSelectItem(strategy)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      backgroundColor: selectedItem?.id === strategy.id ? 'var(--secondary-bg)' : 'rgba(255, 255, 255, 0.03)',
                      border: selectedItem?.id === strategy.id ? '1px solid var(--secondary)' : '1px solid var(--border-color)',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                    className="file-row"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileCode size={15} style={{ color: selectedItem?.id === strategy.id ? 'var(--secondary)' : 'var(--text-muted)' }} />
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontWeight: 600, fontSize: '0.85rem', color: selectedItem?.id === strategy.id ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                          {strategy.name}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{strategy.fileName}</span>
                      </div>
                    </div>
                    <ArrowRight size={12} style={{ color: 'var(--text-muted)', opacity: selectedItem?.id === strategy.id ? 1 : 0 }} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
