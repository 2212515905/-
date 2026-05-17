import { create } from 'zustand';
import { FlightResult, FlightParams, Motion, presetConfig, windConfig, MISSION_MODES } from '../models/types.js';
import { calcTrial, buildMotion } from '../models/FlightModel.js';

interface FlightState {
  preset: string;
  wingArea: number;
  centerOfMass: number;
  wingTipAngle: number;
  foldAngle: number;
  windSpeed: number;
  windDirection: number;
  trialIndex: number;
  phase: string;
  history: FlightResult[];
  motion: Motion | null;
  currentMission: typeof MISSION_MODES[keyof typeof MISSION_MODES];
  compareMode: boolean;
  compareTrial: FlightResult | null;

  setPreset: (preset: string) => void;
  setParam: (key: keyof FlightParams, value: number) => void;
  setWindSpeed: (speed: number) => void;
  setWindDirection: (direction: number) => void;
  setMission: (missionId: string) => void;
  commitTrial: () => FlightResult;
  reset: () => void;
  selectForCompare: (trial: FlightResult, trialNumber: number) => void;
  clearCompare: () => void;
  getCurrentParams: () => FlightParams;
}

export const useFlightStore = create<FlightState>((set, get) => ({
  preset: '远程型',
  wingArea: presetConfig.远程型.wingArea,
  centerOfMass: presetConfig.远程型.centerOfMass,
  wingTipAngle: presetConfig.远程型.wingTipAngle,
  foldAngle: presetConfig.远程型.foldAngle,
  windSpeed: windConfig.default,
  windDirection: 0,
  trialIndex: 1,
  phase: '待发射',
  history: [],
  motion: null,
  currentMission: MISSION_MODES.DISTANCE,
  compareMode: false,
  compareTrial: null,

  setPreset: (preset: string) => {
    const config = presetConfig[preset as keyof typeof presetConfig];
    if (config) {
      set({
        preset,
        wingArea: config.wingArea,
        centerOfMass: config.centerOfMass,
        wingTipAngle: config.wingTipAngle,
        foldAngle: config.foldAngle,
      });
    }
  },

  setParam: (key: keyof FlightParams, value: number) => {
    set({ [key]: value, preset: '自定义' });
  },

  setWindSpeed: (speed: number) => {
    set({ windSpeed: speed });
  },

  setWindDirection: (direction: number) => {
    set({ windDirection: direction });
  },

  setMission: (missionId: string) => {
    const mission = MISSION_MODES[missionId as keyof typeof MISSION_MODES];
    if (mission) {
      set({ currentMission: mission });
    }
  },

  commitTrial: () => {
    const state = get();
    const params = state.getCurrentParams();
    const result = calcTrial(params, state.currentMission);
    
    result.trialNumber = state.trialIndex;
    
    set({
      trialIndex: state.trialIndex + 1,
      phase: '准备发射',
      history: [result, ...state.history].slice(0, 10),
      motion: buildMotion(result, params),
    });
    
    return result;
  },

  reset: () => {
    set({
      preset: '远程型',
      wingArea: presetConfig.远程型.wingArea,
      centerOfMass: presetConfig.远程型.centerOfMass,
      wingTipAngle: presetConfig.远程型.wingTipAngle,
      foldAngle: presetConfig.远程型.foldAngle,
      windSpeed: windConfig.default,
      windDirection: 0,
      currentMission: MISSION_MODES.DISTANCE,
      trialIndex: 1,
      phase: '待发射',
      history: [],
      motion: null,
      compareMode: false,
      compareTrial: null,
    });
  },

  selectForCompare: (trial: FlightResult, trialNumber: number) => {
    set({
      compareMode: true,
      compareTrial: { ...trial, trialNumber },
    });
  },

  clearCompare: () => {
    set({
      compareMode: false,
      compareTrial: null,
    });
  },

  getCurrentParams: () => {
    const state = get();
    return {
      wingArea: state.wingArea,
      centerOfMass: state.centerOfMass,
      wingTipAngle: state.wingTipAngle,
      foldAngle: state.foldAngle,
      windSpeed: state.windSpeed,
      windDirection: state.windDirection,
    };
  },
}));
