import React from 'react';

export default function ReflexHeader({
  emergencyStatus,
  setEmergencyStatus,
  handleEmergencyStop,
  handleEmergencySquareOff
}) {
  return (
    <>
      {/* Top Banner / Emergency Hub */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 gap-3 bg-dark bg-opacity-10 p-3 rounded-4 border">
        <div>
          <h2 className="fw-bold text-dark mb-1 font-space">TouchX Reflex Dashboard</h2>
          <p className="text-secondary small mb-0">Replicate trades from a Master account to multiple followers automatically via the Reflex System with real-time latency checks.</p>
        </div>

        <div className="d-flex gap-2">
          <button 
            onClick={handleEmergencyStop}
            className="btn btn-outline-warning py-2.5 px-3 fw-bold font-space d-flex align-items-center gap-2"
          >
            <i className="fa-solid fa-circle-pause"></i>
            <span>Emergency Stop All</span>
          </button>
          
          <button 
            onClick={handleEmergencySquareOff}
            className="btn btn-danger py-2.5 px-3 fw-bold font-space d-flex align-items-center gap-2"
          >
            <i className="fa-solid fa-fire-extinguisher"></i>
            <span>Force Square Off All</span>
          </button>
        </div>
      </div>

      {emergencyStatus && (
        <div className={`alert alert-${emergencyStatus.type} border-0 mb-4 p-3 d-flex align-items-center justify-content-between rounded-3`}>
          <div className="d-flex align-items-center gap-2">
            <i className="fa-solid fa-circle-exclamation fs-5"></i>
            <span className="fw-medium">{emergencyStatus.message}</span>
          </div>
          <button className="btn-close" onClick={() => setEmergencyStatus(null)}></button>
        </div>
      )}
    </>
  );
}
