import React from 'react';

interface ControlPanelProps {
  presets: string[];
  currentPreset: string;
  onPresetChange: (preset: string) => void;
  onApply: () => void;
  onReset: () => void;
  onLaunch: () => void;
  isApplyDisabled: boolean;
  isLaunchDisabled: boolean;
}

export function ControlPanel({
  presets,
  currentPreset,
  onPresetChange,
  onApply,
  onReset,
  onLaunch,
  isApplyDisabled,
  isLaunchDisabled,
}: ControlPanelProps) {
  return (
    <aside className="panel control-panel">
      <h2>机型模板</h2>
      <div className="preset-row" id="presetRow">
        {presets.map(preset => (
          <button
            key={preset}
            className={`preset ${preset === currentPreset ? 'active' : ''}`}
            onClick={() => onPresetChange(preset)}
          >
            {preset}
          </button>
        ))}
      </div>

      <h2>操作</h2>
      <div className="controls">
        <button 
          className="action-btn apply-btn" 
          id="applyBtn"
          onClick={onApply}
          disabled={isApplyDisabled}
        >
          应用折痕
        </button>
        <button 
          className="action-btn reset-btn" 
          id="resetBtn"
          onClick={onReset}
        >
          恢复默认
        </button>
        <button 
          className="action-btn launch-btn" 
          id="launchBtn"
          onClick={onLaunch}
          disabled={isLaunchDisabled}
        >
          试飞一次
        </button>
      </div>
    </aside>
  );
}
