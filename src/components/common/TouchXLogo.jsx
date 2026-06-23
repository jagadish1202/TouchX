import React from 'react';
import logoImg from '../../assets/images/logo2.png';

export default function TouchXLogo({ height = '60px', className = '', showIcon = true, text = 'TouchX' }) {
  return (
    <div className={`d-flex align-items-center ${className}`} style={{ gap: showIcon ? '10px' : '0px' }}>
      {showIcon && (
        <img
          src={logoImg}
          alt="TouchX Icon"
          style={{
            height: height,
            width: height, // Keep image bounds square to prevent transparent side padding from pushing text
            objectFit: 'contain',
            display: 'block'
          }}
        />
      )}
      <span 
        style={{ 
          fontSize: '1.45rem', 
          fontWeight: '700', 
          color: 'var(--primary)', 
          fontFamily: "'Space Grotesk', sans-serif",
          letterSpacing: '-0.5px',
          lineHeight: '1'
        }}
      >
        {text}
      </span>
    </div>
  );
}
