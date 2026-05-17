import React, { useState, useCallback } from 'react';
import { Header } from '../components/Header';
import { ControlPanel } from '../components/ControlPanel';
import { ResultPanel } from '../components/ResultPanel';
import { FlightWorkbench } from './FlightWorkbench';
import { useFlightStore } from '../state/FlightState';
import { presetConfig, FlightResult } from '../models/types';

export function FlightPage() {
  const [isResultExpanded, setIsResultExpanded] = useState(false);
  const [currentResult, setCurrentResult] = useState<FlightResult | null>(null);

  const store = useFlightStore();

  const handlePresetChange = useCallback((preset: string) => {
    store.setPreset(preset);
  }, [store]);

  const handleApply = useCallback(() => {
    const result = store.commitTrial();
    setCurrentResult(result);
  }, [store]);

  const handleReset = useCallback(() => {
    store.reset();
    setCurrentResult(null);
  }, [store]);

  const handleLaunch = useCallback(() => {
    if (currentResult) {
      setIsResultExpanded(true);
    }
  }, [currentResult]);

  const handleToggleResult = useCallback(() => {
    setIsResultExpanded(prev => !prev);
  }, []);

  const presets = Object.keys(presetConfig);

  return (
    <div className="app-container">
      <Header 
        phase={store.phase}
        mission={store.currentMission.name}
      />
      
      <div className="workspace">
        <ControlPanel
          presets={presets}
          currentPreset={store.preset}
          onPresetChange={handlePresetChange}
          onApply={handleApply}
          onReset={handleReset}
          onLaunch={handleLaunch}
          isApplyDisabled={store.phase === '待设计'}
          isLaunchDisabled={!currentResult}
        />
        
        <FlightWorkbench />
        
        {currentResult && (
          <ResultPanel
            result={currentResult}
            isExpanded={isResultExpanded}
            onToggle={handleToggleResult}
          />
        )}
      </div>
    </div>
  );
}

export default FlightPage;
