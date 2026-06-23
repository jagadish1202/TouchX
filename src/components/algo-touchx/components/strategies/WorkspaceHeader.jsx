import React from 'react';

export default function WorkspaceHeader() {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', position: 'relative', zIndex: 2 }}>
      <div>
        <h2 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.03em', background: 'linear-gradient(90deg, var(--text-primary) 0%, var(--text-secondary) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Automated Strategy Workspace
        </h2>
        <p style={{ fontSize: '0.92rem', margin: '6px 0 0 0', color: 'var(--text-secondary)' }}>
          Configure Python-level scripts, indicator triggers, and event-driven parameters on high-speed co-located loops.
        </p>
      </div>
    </div>
  );
}
