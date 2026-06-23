import React from 'react';
import ExecutionLogs from './ExecutionLogs';

export default function ReflexOverview({ brokers, refreshTrigger }) {
  return (
    <div className="row g-4">
      <div className="col-lg-3 col-md-6">
        <div className="card border-0 p-4 shadow-sm text-center" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
          <i className="fa-solid fa-server text-primary fs-3 mb-2"></i>
          <div className="small text-secondary fw-semibold font-space">Reflex Masters</div>
          <h3 className="fw-bold text-dark mt-2">{brokers.length} Linked</h3>
        </div>
      </div>
      <div className="col-lg-3 col-md-6">
        <div className="card border-0 p-4 shadow-sm text-center" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
          <i className="fa-solid fa-people-arrows text-success fs-3 mb-2"></i>
          <div className="small text-secondary fw-semibold font-space">Reflex Followers</div>
          <h3 className="fw-bold text-dark mt-2">Active</h3>
        </div>
      </div>
      <div className="col-lg-3 col-md-6">
        <div className="card border-0 p-4 shadow-sm text-center" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
          <i className="fa-solid fa-gauge-simple-high text-teal fs-3 mb-2"></i>
          <div className="small text-secondary fw-semibold font-space">Average Latency</div>
          <h3 className="fw-bold text-dark mt-2">&lt; 85 ms</h3>
        </div>
      </div>
      <div className="col-lg-3 col-md-6">
        <div className="card border-0 p-4 shadow-sm text-center" style={{ backgroundColor: 'var(--bg-white)', borderRadius: '16px', border: '1px solid var(--border)' }}>
          <i className="fa-solid fa-circle-check text-info fs-3 mb-2"></i>
          <div className="small text-secondary fw-semibold font-space">Sync Integrity</div>
          <h3 className="fw-bold text-dark mt-2">100.00%</h3>
        </div>
      </div>

      <div className="col-12">
        <ExecutionLogs refreshTrigger={refreshTrigger} />
      </div>
    </div>
  );
}
