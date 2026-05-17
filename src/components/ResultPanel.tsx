import React from 'react';
import { FlightResult } from '../models/types';
import { formatDistance, formatAirtime, formatStability } from '../utils';

interface ResultPanelProps {
  result: FlightResult;
  isExpanded: boolean;
  onToggle: () => void;
}

export function ResultPanel({ result, isExpanded, onToggle }: ResultPanelProps) {
  return (
    <aside className="panel result-panel" id="resultPanel">
      <div className="result-header" onClick={onToggle}>
        <h2>飞行结果</h2>
        <span className="toggle-icon">{isExpanded ? '▲' : '▼'}</span>
      </div>

      <div className="score-card">
        <span>综合评分</span>
        <strong>{result.score}</strong>
      </div>

      <div className="metrics">
        <div className="metric">
          <span>距离</span>
          <strong>{formatDistance(result.distance)}</strong>
        </div>
        <div className="metric">
          <span>滞空</span>
          <strong>{formatAirtime(result.airtime)}</strong>
        </div>
        <div className="metric">
          <span>稳定度</span>
          <strong>{formatStability(result.stability)}</strong>
        </div>
        <div className="metric">
          <span>抗扰性</span>
          <strong>{result.windResistance}</strong>
        </div>
      </div>

      <div className="diagnosis">
        {result.label}
      </div>

      {isExpanded && (
        <div className="details">
          <div className="detail-section">
            <h3>诊断报告</h3>
            {result.diagnostics.map((diag, index) => (
              <div key={index} className={`diagnostic-card ${diag.type}`}>
                <div className="title">{diag.title}</div>
                <p className="detail">{diag.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
