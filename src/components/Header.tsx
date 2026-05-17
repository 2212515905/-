import React from 'react';

interface HeaderProps {
  phase: string;
  mission?: string;
}

export function Header({ phase, mission }: HeaderProps) {
  return (
    <header className="topbar">
      <div>
        <p className="eyebrow">纸飞机工程师</p>
        <h1>Paper Plane Engineer</h1>
      </div>
      <div className="topbar-meta">
        <span>{phase}</span>
        {mission && <span>{mission}</span>}
      </div>
    </header>
  );
}
