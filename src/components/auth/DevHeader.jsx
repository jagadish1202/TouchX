import React from 'react';
import TouchXLogo from '../common/TouchXLogo';

export default function DevHeader() {
  return (
    <div className="d-flex flex-column align-items-center text-center mb-4">
      <TouchXLogo />
      
      <h2 className="dev-title">Authorized Access Only</h2>
      
      <div className="mt-3">
        <span className="dev-badge">
          <i className="fa-solid fa-screwdriver-wrench"></i> Under Development
        </span>
      </div>
      
    </div>
  );
}
