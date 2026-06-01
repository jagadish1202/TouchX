import React, { useState } from 'react';
import ReflexFlowchart from '../components/reflex/ReflexFlowchart';
import ReflexSessions from '../components/reflex/ReflexSessions';
import ReflexFlowchartModal from '../components/reflex/ReflexFlowchartModal';

export default function ReflexPage() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="container-fluid py-4" style={{ minHeight: '90vh' }}>
      <div className="mb-4">
        <h1 className="fw-bold text-dark mb-1" style={{ fontSize: '2.2rem', fontFamily: 'Space Grotesk, sans-serif' }}>
          TouchX Reflex Dashboard
        </h1>
        <p className="text-muted mb-0" style={{ fontSize: '0.95rem' }}>
          Execute multi-broker strategies instantly. Adjust session multipliers and visualize real-time flowcards.
        </p>
      </div>

      <div className="row g-4">
        {/* Left Side: Sessions Grid */}
        <div className="col-xl-7 col-lg-6 col-md-12">
          <ReflexSessions />
        </div>

        {/* Right Side: Flowchart visualizer */}
        <div className="col-xl-5 col-lg-6 col-md-12">
          <ReflexFlowchart onOpenModal={() => setModalOpen(true)} />
        </div>
      </div>

      {/* Fullscreen strategy overlay */}
      <ReflexFlowchartModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
