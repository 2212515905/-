const presetConfig = {
  '远程型': { wingArea: 78, centerOfMass: 42, wingTipAngle: 18, foldAngle: 24 },
  '稳定型': { wingArea: 66, centerOfMass: 35, wingTipAngle: 28, foldAngle: 18 },
  '机动型': { wingArea: 58, centerOfMass: 28, wingTipAngle: 36, foldAngle: 30 },
};

const engineeringParams = {
  wingArea: {
    name: '翼面面积',
    unit: 'cm²',
    min: 48,
    max: 90,
    default: 78,
    description: '升力与阻力的权衡',
    meaning: {
      low: '小翼面 = 低阻力、高速度',
      mid: '适中翼面 = 均衡性能',
      high: '大翼面 = 高升力、强滑翔能力'
    },
    effect: {
      lift: '升力系数',
      drag: '阻力系数',
      glideRatio: '升阻比'
    }
  },
  centerOfMass: {
    name: '重心位置',
    unit: '%',
    min: 20,
    max: 60,
    default: 42,
    description: '俯仰稳定性的核心',
    meaning: {
      low: '重心偏前 = 稳定性强、抬头难',
      mid: '重心居中 = 平衡姿态',
      high: '重心偏后 = 灵活性高、易抬头'
    },
    effect: {
      stability: '俯仰稳定性',
      maneuverability: '机动性',
      trim: '配平能力'
    }
  },
  wingTipAngle: {
    name: '翼尖角度',
    unit: '°',
    min: 10,
    max: 40,
    default: 18,
    description: '横向控制的来源',
    meaning: {
      low: '小角度 = 直线稳定、修正少',
      mid: '适中角度 = 平衡机动性',
      high: '大角度 = 副翼效果强、可控性强'
    },
    effect: {
      rollControl: '滚转控制',
      lateralStability: '横向稳定性',
      drag: '诱导阻力'
    }
  },
  foldAngle: {
    name: '折叠角度',
    unit: '°',
    min: 12,
    max: 36,
    default: 24,
    description: '初始迎角的决定因素',
    meaning: {
      low: '小角度 = 低阻力、需高初速',
      mid: '适中角度 = 平衡起飞性能',
      high: '大角度 = 高迎角、容易起飞'
    },
    effect: {
      angleOfAttack: '初始迎角',
      lift: '起飞升力',
      drag: '折叠阻力'
    }
  }
};

const windConfig = {
  min: -15,
  max: 15,
  default: 0,
  name: '风速',
  unit: 'm/s',
  direction: {
    name: '风向',
    options: ['逆风', '侧风', '顺风']
  }
};

const MISSION_MODES = {
  DISTANCE: {
    id: 'DISTANCE',
    name: '飞最远',
    icon: '📏',
    description: '追求最大飞行距离',
    weight: { distance: 0.65, airtime: 0.15, stability: 0.15, windResistance: 0.05 },
    optimization: '最大化升阻比，选择轻阻力配置'
  },
  AIRTIME: {
    id: 'AIRTIME',
    name: '滞空最长',
    icon: '⏱️',
    description: '追求最长滞空时间',
    weight: { distance: 0.15, airtime: 0.65, stability: 0.15, windResistance: 0.05 },
    optimization: '最大化稳定性，选择高升力配置'
  },
  PRECISION: {
    id: 'PRECISION',
    name: '精准落点',
    icon: '🎯',
    description: '追求精确的落点控制',
    weight: { distance: 0.25, airtime: 0.25, stability: 0.20, windResistance: 0.30 },
    optimization: '平衡各项指标，优化末端姿态控制'
  }
};

const state = {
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
};

let animationToken = 0;

const nodes = {
  designView: document.getElementById('designView'),
  flightView: document.getElementById('flightView'),
  presetLabel: document.getElementById('presetLabel'),
  trialLabel: document.getElementById('trialLabel'),
  phaseLabel: document.getElementById('phaseLabel'),
  missionLabel: document.getElementById('missionLabel'),
  presetRow: document.getElementById('presetRow'),
  wingArea: document.getElementById('wingArea'),
  centerOfMass: document.getElementById('centerOfMass'),
  wingTipAngle: document.getElementById('wingTipAngle'),
  foldAngle: document.getElementById('foldAngle'),
  wingAreaValue: document.getElementById('wingAreaValue'),
  centerOfMassValue: document.getElementById('centerOfMassValue'),
  wingTipAngleValue: document.getElementById('wingTipAngleValue'),
  foldAngleValue: document.getElementById('foldAngleValue'),
  windSpeed: document.getElementById('windSpeed'),
  windSpeedValue: document.getElementById('windSpeedValue'),
  windDirection: document.getElementById('windDirection'),
  confirmPlaneButton: document.getElementById('confirmPlaneButton'),
  launchButton: document.getElementById('launchButton'),
  resetButton: document.getElementById('resetButton'),
  backToDesignButton: document.getElementById('backToDesignButton'),
  designPlane: document.getElementById('designPlane'),
  plane: document.getElementById('plane'),
  flightCanvas: document.getElementById('flightCanvas'),
  scoreValue: document.getElementById('scoreValue'),
  distanceValue: document.getElementById('distanceValue'),
  airtimeValue: document.getElementById('airtimeValue'),
  stabilityValue: document.getElementById('stabilityValue'),
  windResistanceValue: document.getElementById('windResistanceValue'),
  labelValue: document.getElementById('labelValue'),
  diagnosticsContainer: document.getElementById('diagnostics'),
  historyList: document.getElementById('historyList'),
  compareSection: document.getElementById('compareSection'),
  compareTrialIndex: document.getElementById('compareTrialIndex'),
  clearCompareBtn: document.getElementById('clearCompareBtn'),
};

const ctx = nodes.flightCanvas.getContext('2d');

const FLIGHT_PHASES = {
  TAKEOFF: { id: 'TAKEOFF', name: '起飞', color: '#ff6b35' },
  CLIMB: { id: 'CLIMB', name: '爬升', color: '#4ecdc4' },
  GLIDE: { id: 'GLIDE', name: '滑翔', color: '#45b7d1' },
  DESCENT: { id: 'DESCENT', name: '回落', color: '#96ceb4' },
  LAND: { id: 'LAND', name: '落地', color: '#8b7355' },
};

const PHASE_SEQUENCE = ['TAKEOFF', 'CLIMB', 'GLIDE', 'DESCENT', 'LAND'];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function scoreRound(value) {
  return Math.round(value * 10) / 10;
}

function buildMotion(result, params) {
  const { wingArea, centerOfMass, wingTipAngle, foldAngle } = params;
  const areaFactor = wingArea / 80;
  const balanceFactor = 1 - Math.abs(centerOfMass - 40) / 40;
  const liftFactor = areaFactor * 0.7 + foldAngle * 0.015;
  const stability = clamp(balanceFactor * 100 - Math.abs(wingTipAngle - 24) * 1.2, 12, 98);

  const maxHeight = clamp(result.airtime * 8 + liftFactor * 25, 30, 120);
  const totalDistance = result.distance;
  const wobbleAmount = clamp((100 - stability) / 600, 0.005, 0.08);

  const samples = [];
  const sampleCount = 60;
  
  const phaseBounds = [
    { phase: 'TAKEOFF', start: 0.0, end: 0.15 },
    { phase: 'CLIMB', start: 0.15, end: 0.40 },
    { phase: 'GLIDE', start: 0.40, end: 0.75 },
    { phase: 'DESCENT', start: 0.75, end: 0.90 },
    { phase: 'LAND', start: 0.90, end: 1.0 }
  ];

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const x = totalDistance * t;
    
    let y = 0;
    let phase = 'TAKEOFF';
    let speed = 1;
    
    if (t < 0.15) {
      phase = 'TAKEOFF';
      const localT = t / 0.15;
      y = maxHeight * 0.4 * Math.sin(localT * Math.PI * 0.5);
      speed = 0.3 + localT * 0.7;
    } else if (t < 0.40) {
      phase = 'CLIMB';
      const localT = (t - 0.15) / 0.25;
      y = maxHeight * (0.4 + 0.6 * localT * localT);
      speed = 0.9 + localT * 0.1;
    } else if (t < 0.75) {
      phase = 'GLIDE';
      const localT = (t - 0.40) / 0.35;
      const glideAngle = 0.15 + (1 - liftFactor) * 0.2;
      y = maxHeight * (1 - localT * glideAngle * 3);
      speed = 1.0 - localT * 0.15;
    } else if (t < 0.90) {
      phase = 'DESCENT';
      const localT = (t - 0.75) / 0.15;
      y = maxHeight * (0.55 - localT * 0.55);
      speed = 0.85 - localT * 0.2;
    } else {
      phase = 'LAND';
      const localT = (t - 0.90) / 0.10;
      y = maxHeight * 0.0 * localT * localT;
      speed = 0.65 - localT * 0.3;
    }
    
    const wobble = Math.sin(t * 15 + result.score) * wobbleAmount * maxHeight * (1 - t * 0.5);
    y = Math.max(0, y + wobble);
    
    const phaseInfo = Object.values(FLIGHT_PHASES).find(p => p.id === phase);
    
    samples.push({ x, y, t, phase: phaseInfo, speed });
  }
  
  return { samples, maxHeight };
}

function calcTrial({ wingArea, centerOfMass, wingTipAngle, foldAngle, windSpeed, windDirection }) {
  const areaFactor = wingArea / 80;
  const balanceFactor = 1 - Math.abs(centerOfMass - 40) / 40;
  const liftFactor = areaFactor * 55 + foldAngle * 0.8;
  const dragPenalty = wingTipAngle * 0.65 + Math.max(0, 36 - foldAngle) * 0.35;
  const stability = clamp(balanceFactor * 100 - Math.abs(wingTipAngle - 24) * 1.2, 12, 98);
  const distance = clamp(liftFactor * 1.7 + balanceFactor * 18 - dragPenalty * 0.9, 8, 128);
  const airtime = clamp(areaFactor * 11 + stability * 0.08 + foldAngle * 0.22, 2.5, 18.5);
  
  const windEffect = windSpeed !== 0 ? windSpeed * (windDirection === 0 ? 1.2 : windDirection === 2 ? 0.8 : 1.0) : 0;
  const windResistance = Math.abs(windEffect) * 0.15;
  const distanceWithWind = clamp(distance - windResistance, 5, 130);
  const airtimeWithWind = clamp(airtime + windEffect * 0.1, 2, 20);
  
  const mission = state.currentMission;
  const weights = mission.weight;
  
  const distanceScore = clamp(distanceWithWind * 0.55, 0, 70);
  const airtimeScore = clamp(airtimeWithWind * 2.4, 0, 50);
  const stabilityScore = clamp(stability * 0.35, 0, 35);
  const windResistScore = windSpeed === 0 ? 10 : clamp(15 - Math.abs(windEffect) * 0.8, 0, 15);
  
  const missionScore = 
    distanceScore * weights.distance +
    airtimeScore * weights.airtime +
    stabilityScore * weights.stability +
    windResistScore * weights.windResistance;

  const label =
    missionScore >= 82 ? '优雅滑翔型' : missionScore >= 68 ? '均衡工程型' : missionScore >= 50 ? '激进试验型' : '需要调参';

  return {
    score: scoreRound(missionScore),
    distance: scoreRound(distanceWithWind),
    airtime: scoreRound(airtimeWithWind),
    stability: Math.round(stability),
    windResistance: Math.round(windResistScore),
    label,
    diagnostics: generateDiagnostics({ wingArea, centerOfMass, wingTipAngle, foldAngle, windSpeed, windDirection }),
    params: { wingArea, centerOfMass, wingTipAngle, foldAngle, windSpeed, windDirection },
    mission: mission.id,
  };
}

function generateDiagnostics({ wingArea, centerOfMass, wingTipAngle, foldAngle, windSpeed, windDirection }) {
  const diagnostics = [];
  const mission = state.currentMission;
  
  if (centerOfMass > 45) {
    diagnostics.push({
      type: 'warning',
      title: '重心偏后',
      detail: mission.id === 'AIRTIME' 
        ? '抬头力矩较大，后段稳定性下降。对于滞空任务，建议适当增加折叠角度以提高稳定性。'
        : '抬头力矩较大，起飞阶段表现好，但后段稳定性下降。建议增加折叠角度以补偿。'
    });
  } else if (centerOfMass < 30) {
    diagnostics.push({
      type: 'info',
      title: '重心偏前',
      detail: '姿态稳定，爬升保守但可靠。适合需要稳定轨迹的场景。'
    });
  }
  
  if (wingArea > 75) {
    diagnostics.push({
      type: 'success',
      title: '大翼面优势',
      detail: mission.id === 'PRECISION'
        ? `滑翔能力强，配合高折叠角，适合精准控制落点。`
        : `滑翔能力强${foldAngle > 28 ? '，配合高折叠角' : ''}，能充分利用气流。建议关注阻力控制。`
    });
  } else if (wingArea < 62) {
    diagnostics.push({
      type: 'info',
      title: '小翼面特性',
      detail: mission.id === 'DISTANCE'
        ? '响应速度快，配合低折叠角度可提升冲刺距离。'
        : '响应速度快，适合短距离冲刺。滞空时间会相应缩短。'
    });
  }
  
  if (wingTipAngle > 32) {
    diagnostics.push({
      type: 'warning',
      title: '翼尖角度较大',
      detail: mission.id === 'PRECISION'
        ? '横向控制能力强，适合精准落点任务。诱导阻力增加需注意。'
        : '横向控制能力强，但诱导阻力增加。适合需要方向修正的场景。'
    });
  } else if (wingTipAngle < 15) {
    diagnostics.push({
      type: 'success',
      title: '翼尖角度较小',
      detail: mission.id === 'DISTANCE'
        ? '诱导阻力小，直线滑翔效率高。适合追求距离的场景。'
        : '诱导阻力小，直线滑翔效率高。适合追求距离的场景。'
    });
  }
  
  if (foldAngle < 16) {
    diagnostics.push({
      type: 'warning',
      title: '折叠角度较小',
      detail: mission.id === 'AIRTIME'
        ? '低阻力配置稳定性较差，对于滞空任务建议适当增加折叠角度。'
        : '低阻力配置，需要较高初速才能产生足够升力。建议搭配大翼面使用。'
    });
  } else if (foldAngle > 30) {
    diagnostics.push({
      type: 'info',
      title: '折叠角度较大',
      detail: mission.id === 'PRECISION'
        ? '高迎角配置，起飞更容易，适合精准控制初始姿态。'
        : '高迎角配置，起飞更容易但阻力增加。适合风大或短距离起飞场景。'
    });
  }
  
  if (windSpeed !== 0) {
    const windDirText = windDirection === 0 ? '逆风' : windDirection === 2 ? '顺风' : '侧风';
    if (windDirection === 0) {
      diagnostics.push({
        type: 'warning',
        title: `${windDirText}环境(${windSpeed > 0 ? '+' : ''}${windSpeed}m/s)`,
        detail: mission.id === 'DISTANCE'
          ? '逆风增加升力但降低速度。适合大翼面配置以利用上升气流。'
          : '逆风增加升力但降低速度。建议增加翼面面积以利用上升气流。'
      });
    } else if (windDirection === 2) {
      diagnostics.push({
        type: 'info',
        title: `${windDirText}环境(${windSpeed > 0 ? '+' : ''}${windSpeed}m/s)`,
        detail: mission.id === 'AIRTIME'
          ? '顺风缩短滞空时间。对于滞空任务，建议增加翼尖角度以提高稳定性。'
          : '顺风提升速度但缩短滞空时间。建议增加重心前置以延长滑翔距离。'
      });
    } else {
      diagnostics.push({
        type: 'warning',
        title: `${windDirText}环境(${windSpeed > 0 ? '+' : ''}${windSpeed}m/s)`,
        detail: mission.id === 'PRECISION'
          ? '侧风影响横向稳定性。对于精准落点任务，建议增加翼尖角度以提高抗风能力。'
          : '侧风影响横向稳定性。建议增加翼尖角度以提高抗风能力。'
      });
    }
  }
  
  if (diagnostics.length === 0 || diagnostics.every(d => d.type === 'info')) {
    diagnostics.unshift({
      type: 'success',
      title: '配置均衡',
      detail: `针对「${mission.name}」任务，各参数搭配合理，飞行表现应该稳定可靠。`
    });
  }
  
  return diagnostics;
}

function renderPresetButtons() {
  nodes.presetRow.innerHTML = '';
  ['远程型', '稳定型', '机动型'].forEach((name) => {
    const button = document.createElement('button');
    button.className = name === state.preset ? 'preset active' : 'preset';
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => setPreset(name));
    nodes.presetRow.appendChild(button);
  });
}

function renderMissionSelector() {
  const missionBtns = document.querySelectorAll('.mission-btn');
  missionBtns.forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.mission === state.currentMission.id) {
      btn.classList.add('active');
    }
  });
}

function setMission(missionId) {
  state.currentMission = MISSION_MODES[missionId];
  nodes.missionLabel.textContent = `任务：${state.currentMission.name}`;
  renderMissionSelector();
  render();
}

function setPreset(name) {
  state.preset = name;
  const config = presetConfig[name];
  state.wingArea = config.wingArea;
  state.centerOfMass = config.centerOfMass;
  state.wingTipAngle = config.wingTipAngle;
  state.foldAngle = config.foldAngle;
  syncInputs();
  renderPresetButtons();
  render();
}

function syncInputs() {
  nodes.wingArea.value = String(state.wingArea);
  nodes.centerOfMass.value = String(state.centerOfMass);
  nodes.wingTipAngle.value = String(state.wingTipAngle);
  nodes.foldAngle.value = String(state.foldAngle);
  nodes.windSpeed.value = String(state.windSpeed);
}

function syncRangeLabels() {
  nodes.presetLabel.textContent = `当前机型：${state.preset}`;
  nodes.trialLabel.textContent = `第 ${state.trialIndex} 次试飞`;
  nodes.phaseLabel.textContent = `阶段：${state.phase}`;
  nodes.missionLabel.textContent = `任务：${state.currentMission.name}`;
  nodes.wingAreaValue.textContent = String(state.wingArea);
  nodes.centerOfMassValue.textContent = String(state.centerOfMass);
  nodes.wingTipAngleValue.textContent = String(state.wingTipAngle);
  nodes.foldAngleValue.textContent = String(state.foldAngle);
  nodes.windSpeedValue.textContent = String(state.windSpeed);
}

function renderPlane() {
  const planeWidth = 220 + (state.wingArea - 50) * 2.1;
  const planeHeight = 96 + (state.foldAngle - 18) * 1.6;
  const noseShift = (state.centerOfMass - 40) * 1.2;
  const rotation = (state.wingTipAngle - 24) * 0.4;

  [nodes.designPlane, nodes.plane].forEach((plane) => {
    if (!plane) return;
    plane.style.width = `${planeWidth}px`;
    plane.style.height = `${planeHeight}px`;
  });

  if (nodes.designPlane) {
    nodes.designPlane.style.left = '50%';
    nodes.designPlane.style.top = '48%';
    nodes.designPlane.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
  }

  if (nodes.plane && !state.motion) {
    nodes.plane.style.left = '50%';
    nodes.plane.style.top = '42%';
    nodes.plane.style.transform = `translate(${noseShift}px, -20px) rotate(${rotation}deg)`;
  }
}

function stopAnimation() {
  animationToken += 1;
  if (state.motion && state.motion.rafId) {
    cancelAnimationFrame(state.motion.rafId);
  }
}

function drawBackground() {
  const canvas = nodes.flightCanvas;
  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, 'rgba(255,255,255,0.92)');
  gradient.addColorStop(1, 'rgba(236,228,214,0.94)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(139,119,100,0.18)';
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(28, height - 66);
  ctx.lineTo(width - 28, height - 66);
  ctx.strokeStyle = 'rgba(92,77,61,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTrajectory(result, motion) {
  if (!motion || !motion.samples.length) return;

  const { samples } = motion;
  ctx.save();
  
  ctx.strokeStyle = 'rgba(124,92,49,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();

  samples.forEach((point, index) => {
    const x = 40 + point.x * 5.8;
    const y = 300 - point.y * 2.1;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  const last = samples[samples.length - 1];
  const lastX = 40 + last.x * 5.8;
  const lastY = 300 - last.y * 2.1;
  ctx.fillStyle = '#2a2a2a';
  ctx.beginPath();
  ctx.arc(lastX, lastY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(33,25,17,0.85)';
  ctx.font = 'bold 14px system-ui';
  ctx.fillText(`距离 ${result.distance} m`, 48, 28);
  ctx.fillText(`滞空 ${result.airtime} s`, 48, 48);
}

function drawPhaseMarkers(motion) {
  if (!motion || !motion.samples.length) return;
  
  const { samples } = motion;
  const phaseBoundaries = [
    { phase: FLIGHT_PHASES.TAKEOFF, t: 0.0 },
    { phase: FLIGHT_PHASES.CLIMB, t: 0.15 },
    { phase: FLIGHT_PHASES.GLIDE, t: 0.40 },
    { phase: FLIGHT_PHASES.DESCENT, t: 0.75 },
    { phase: FLIGHT_PHASES.LAND, t: 0.90 }
  ];
  
  ctx.save();
  
  phaseBoundaries.forEach(({ phase, t }) => {
    const index = Math.floor(t * (samples.length - 1));
    if (index >= 0 && index < samples.length) {
      const point = samples[index];
      const x = 40 + point.x * 5.8;
      const y = 300 - point.y * 2.1;
      
      ctx.fillStyle = phase.color;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = 'rgba(33,25,17,0.9)';
      ctx.font = 'bold 11px system-ui';
      ctx.fillText(phase.name, x + 10, y + 4);
    }
  });
  
  const landmarks = [
    { t: 0.0, label: '起飞' },
    { t: 0.40, label: '最高点' },
    { t: 1.0, label: '落点' }
  ];
  
  landmarks.forEach(({ t, label }) => {
    const index = Math.min(Math.floor(t * (samples.length - 1)), samples.length - 1);
    const point = samples[index];
    const x = 40 + point.x * 5.8;
    const y = 300 - point.y * 2.1;
    
    ctx.fillStyle = '#8b7355';
    ctx.font = '12px system-ui';
    ctx.fillText(label, x - 5, y - 12);
  });
  
  ctx.restore();
}

function clearTrajectory() {
  stopAnimation();
  state.motion = null;
  drawBackground();
  const indicator = document.getElementById('speedIndicator');
  if (indicator) {
    indicator.remove();
  }
  nodes.plane.style.left = '50%';
  nodes.plane.style.top = '42%';
  nodes.plane.style.opacity = '1';
  nodes.plane.style.transform = 'translate(-50%, -50%) rotate(0deg)';
}

function redrawFlightScene() {
  const result = state.history[0];
  if (!result || !state.motion) return;

  drawBackground();
  drawTrajectory(result, state.motion);
  drawPhaseMarkers(state.motion);
  if (state.compareMode && state.compareTrial) {
    drawCompareTrajectory();
  }
}

function renderResult(result) {
  nodes.scoreValue.textContent = String(result.score);
  nodes.distanceValue.textContent = `${result.distance} m`;
  nodes.airtimeValue.textContent = `${result.airtime} s`;
  nodes.stabilityValue.textContent = String(result.stability);
  nodes.windResistanceValue.textContent = String(result.windResistance);
  nodes.labelValue.textContent = result.label;
  
  if (result.diagnostics && result.diagnostics.length > 0) {
    nodes.diagnosticsContainer.innerHTML = result.diagnostics.map(diag => `
      <div class="diagnostic-card ${diag.type}">
        <div class="title">${diag.title}</div>
        <p class="detail">${diag.detail}</p>
      </div>
    `).join('');
  } else {
    nodes.diagnosticsContainer.innerHTML = '';
  }
}

function renderHistory() {
  if (!state.history.length) {
    nodes.historyList.innerHTML = '<p class="empty-state">还没有记录，先试飞一次。</p>';
    return;
  }

  nodes.historyList.innerHTML = state.history
    .slice(0, 8)
    .map(
      (item, index) => {
        const trialNumber = state.history.length - index;
        const isSelected = state.compareMode && state.compareTrial && state.compareTrial.trialNumber === trialNumber;
        return `
        <div class="history-item ${isSelected ? 'selected' : ''}" data-trial="${trialNumber}">
          <span class="compare-icon">⚖️</span>
          <div>
            <strong>#${trialNumber}</strong>
            <span>${item.label}</span>
            <em>${item.distance} m · ${item.score} 分</em>
          </div>
          <div class="history-meta">
            <span>${MISSION_MODES[item.mission]?.name || '默认'}</span>
          </div>
        </div>
      `;
      },
    )
    .join('');
  
  document.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
      const trialNumber = parseInt(item.dataset.trial);
      if (state.compareMode && state.compareTrial && state.compareTrial.trialNumber === trialNumber) {
        clearCompare();
      } else {
        selectForCompare(trialNumber);
      }
    });
  });
}

function selectForCompare(trialNumber) {
  const trial = state.history.find((h, i) => (state.history.length - i) === trialNumber);
  if (trial) {
    state.compareMode = true;
    state.compareTrial = {
      ...trial,
      trialNumber
    };
    nodes.compareSection.style.display = 'block';
    nodes.compareTrialIndex.textContent = trialNumber;
    renderHistory();
    redrawFlightScene();
  }
}

function clearCompare() {
  state.compareMode = false;
  state.compareTrial = null;
  nodes.compareSection.style.display = 'none';
  renderHistory();
  redrawFlightScene();
}

function drawCompareTrajectory() {
  if (!state.compareTrial) return;
  
  const compareResult = state.compareTrial;
  const motion = buildMotion(compareResult, compareResult.params);
  
  ctx.save();
  ctx.strokeStyle = 'rgba(78, 205, 196, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  
  motion.samples.forEach((point, index) => {
    const x = 40 + point.x * 5.8;
    const y = 300 - point.y * 2.1;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  
  const last = motion.samples[motion.samples.length - 1];
  const lastX = 40 + last.x * 5.8;
  const lastY = 300 - last.y * 2.1;
  ctx.fillStyle = '#4ecdc4';
  ctx.beginPath();
  ctx.arc(lastX, lastY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a8a84';
  ctx.font = 'bold 12px system-ui';
  ctx.fillText(`#${compareResult.trialNumber}`, lastX + 10, lastY + 4);
  
  ctx.restore();
}

function render() {
  const result = calcTrial(state);
  syncRangeLabels();
  renderPlane();
  renderResult(result);
  renderHistory();
  if (!state.motion) {
    clearTrajectory();
  }
}

function showDesignView() {
  nodes.designView.classList.remove('is-hidden');
  nodes.flightView.classList.add('is-hidden');
  nodes.compareSection.style.display = 'none';
}

function showFlightView() {
  nodes.designView.classList.add('is-hidden');
  nodes.flightView.classList.remove('is-hidden');
}

function bindSlider(id, key) {
  nodes[id].addEventListener('input', (event) => {
    state[key] = Number(event.target.value);
    state.preset = '自定义';
    renderPresetButtons();
    render();
  });
}

function animateFlight(result) {
  stopAnimation();
  const token = animationToken;
  
  const params = {
    wingArea: state.wingArea,
    centerOfMass: state.centerOfMass,
    wingTipAngle: state.wingTipAngle,
    foldAngle: state.foldAngle
  };
  
  const motion = buildMotion(result, params);
  const duration = 1800 + result.airtime * 120;
  const start = performance.now();
  nodes.phaseLabel.classList.add('flying');

  function frame(now) {
    if (token !== animationToken) return;

    const progress = clamp((now - start) / duration, 0, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const sampleIndex = Math.min(motion.samples.length - 1, Math.floor(eased * (motion.samples.length - 1)));
    const currentSample = motion.samples[sampleIndex];
    const prevSample = sampleIndex > 0 ? motion.samples[sampleIndex - 1] : currentSample;
    
    state.phase = currentSample.phase.name;
    state.motion = {
      samples: motion.samples.slice(0, sampleIndex + 1),
      rafId: 0,
    };
    
    syncRangeLabels();
    redrawFlightScene();
    updatePlaneAnimation(currentSample, prevSample, motion.maxHeight);

    if (progress < 1) {
      state.motion.rafId = requestAnimationFrame(frame);
    } else {
      state.phase = '完成';
      nodes.phaseLabel.classList.remove('flying');
      state.motion = motion;
      redrawFlightScene();
      renderPlane();
      syncRangeLabels();
    }
  }

  state.motion = { ...motion, rafId: 0 };
  state.motion.rafId = requestAnimationFrame(frame);
}

function updatePlaneAnimation(currentSample, prevSample, maxHeight) {
  const canvas = nodes.flightCanvas;
  const plane = nodes.plane;
  const runway = canvas.parentElement;
  
  const runwayRect = runway.getBoundingClientRect();
  const canvasRect = canvas.getBoundingClientRect();
  
  const scaleX = canvasRect.width / canvas.width;
  const scaleY = canvasRect.height / canvas.height;
  
  const pixelX = 40 + currentSample.x * 5.8;
  const pixelY = 300 - currentSample.y * 2.1;
  
  const angle = Math.atan2(
    prevSample.y - currentSample.y,
    currentSample.x - prevSample.x
  ) * (180 / Math.PI);
  
  const normalizedSpeed = currentSample.speed;
  
  plane.style.left = `${(canvasRect.left - runwayRect.left + pixelX * scaleX) / runwayRect.width * 100}%`;
  plane.style.top = `${(canvasRect.top - runwayRect.top + pixelY * scaleY) / runwayRect.height * 100}%`;
  plane.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
  plane.style.opacity = '1';
  
  const speedIndicator = document.getElementById('speedIndicator');
  if (!speedIndicator) {
    const indicator = document.createElement('div');
    indicator.id = 'speedIndicator';
    indicator.className = 'speed-indicator';
    runway.appendChild(indicator);
  }
  const indicator = document.getElementById('speedIndicator');
  indicator.style.left = `${(canvasRect.left - runwayRect.left + pixelX * scaleX) / runwayRect.width * 100}%`;
  indicator.style.top = `${(canvasRect.top - runwayRect.top + pixelY * scaleY + 30) / runwayRect.height * 100}%`;
  indicator.style.width = `${8 + normalizedSpeed * 20}px`;
  indicator.style.height = `${8 + normalizedSpeed * 20}px`;
  indicator.style.opacity = '0.6';
}

function commitTrial() {
  showFlightView();
  const result = calcTrial(state);
  result.trialNumber = state.trialIndex;
  state.trialIndex += 1;
  state.phase = '准备发射';
  state.history.unshift(result);
  state.history = state.history.slice(0, 10);
  renderHistory();
  animateFlight(result);
  renderResult(result);
  render();
}

function confirmPlane() {
  showFlightView();
  clearCompare();
  clearTrajectory();
  requestAnimationFrame(() => {
    commitTrial();
  });
}

function resetDemo() {
  stopAnimation();
  showDesignView();
  state.preset = '远程型';
  state.wingArea = presetConfig.远程型.wingArea;
  state.centerOfMass = presetConfig.远程型.centerOfMass;
  state.wingTipAngle = presetConfig.远程型.wingTipAngle;
  state.foldAngle = presetConfig.远程型.foldAngle;
  state.windSpeed = windConfig.default;
  state.windDirection = 0;
  state.currentMission = MISSION_MODES.DISTANCE;
  state.trialIndex = 1;
  state.phase = '待发射';
  state.history = [];
  state.motion = null;
  state.compareMode = false;
  state.compareTrial = null;
  syncInputs();
  renderPresetButtons();
  renderWindDirection();
  renderMissionSelector();
  nodes.compareSection.style.display = 'none';
  drawBackground();
  render();
}

function bindSlider(id, key) {
  nodes[id].addEventListener('input', (event) => {
    state[key] = Number(event.target.value);
    state.preset = '自定义';
    renderPresetButtons();
    render();
  });
}

function bindMissionControls() {
  const missionBtns = document.querySelectorAll('.mission-btn');
  missionBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      setMission(btn.dataset.mission);
    });
  });
  
  nodes.clearCompareBtn.addEventListener('click', () => {
    clearCompare();
  });
}

function bindWindControls() {
  nodes.windSpeed.addEventListener('input', (event) => {
    state.windSpeed = Number(event.target.value);
    state.windSpeedValue.textContent = String(state.windSpeed);
    render();
  });
  
  const directionBtns = document.querySelectorAll('.direction-btn');
  directionBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      directionBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.windDirection = Number(btn.dataset.direction);
      render();
    });
  });
}

function renderWindDirection() {
  const directionBtns = document.querySelectorAll('.direction-btn');
  directionBtns.forEach(btn => {
    btn.classList.remove('active');
    if (Number(btn.dataset.direction) === state.windDirection) {
      btn.classList.add('active');
    }
  });
}

bindSlider('wingArea', 'wingArea');
bindSlider('centerOfMass', 'centerOfMass');
bindSlider('wingTipAngle', 'wingTipAngle');
bindSlider('foldAngle', 'foldAngle');

bindWindControls();
bindMissionControls();

nodes.confirmPlaneButton.addEventListener('click', confirmPlane);
nodes.launchButton.addEventListener('click', commitTrial);
nodes.backToDesignButton.addEventListener('click', () => {
  stopAnimation();
  state.phase = '待发射';
  state.motion = null;
  state.compareMode = false;
  state.compareTrial = null;
  showDesignView();
  renderHistory();
  render();
});
nodes.resetButton.addEventListener('click', resetDemo);

renderPresetButtons();
renderWindDirection();
renderMissionSelector();
showDesignView();
drawBackground();
render();
