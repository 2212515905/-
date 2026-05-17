import { FlightSample, FlightResult, Diagnostic, FlightParams, Motion, FLIGHT_PHASES, MISSION_MODES } from './types.js';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function scoreRound(value: number): number {
  return Math.round(value * 10) / 10;
}

export function buildMotion(result: FlightResult, params: FlightParams): Motion {
  const { wingArea, centerOfMass, wingTipAngle, foldAngle } = params;
  const areaFactor = wingArea / 80;
  const balanceFactor = 1 - Math.abs(centerOfMass - 40) / 40;
  const liftFactor = areaFactor * 0.7 + foldAngle * 0.015;
  const stability = clamp(balanceFactor * 100 - Math.abs(wingTipAngle - 24) * 1.2, 12, 98);

  const maxHeight = clamp(result.airtime * 8 + liftFactor * 25, 30, 120);
  const totalDistance = result.distance;
  const wobbleAmount = clamp((100 - stability) / 600, 0.005, 0.08);

  const samples: FlightSample[] = [];
  const sampleCount = 60;

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const x = totalDistance * t;
    
    let y = 0;
    let phaseId = 'TAKEOFF';
    let speed = 1;
    
    if (t < 0.15) {
      phaseId = 'TAKEOFF';
      const localT = t / 0.15;
      y = maxHeight * 0.4 * Math.sin(localT * Math.PI * 0.5);
      speed = 0.3 + localT * 0.7;
    } else if (t < 0.40) {
      phaseId = 'CLIMB';
      const localT = (t - 0.15) / 0.25;
      y = maxHeight * (0.4 + 0.6 * localT * localT);
      speed = 0.9 + localT * 0.1;
    } else if (t < 0.75) {
      phaseId = 'GLIDE';
      const localT = (t - 0.40) / 0.35;
      const glideAngle = 0.15 + (1 - liftFactor) * 0.2;
      y = maxHeight * (1 - localT * glideAngle * 3);
      speed = 1.0 - localT * 0.15;
    } else if (t < 0.90) {
      phaseId = 'DESCENT';
      const localT = (t - 0.75) / 0.15;
      y = maxHeight * (0.55 - localT * 0.55);
      speed = 0.85 - localT * 0.2;
    } else {
      phaseId = 'LAND';
      const localT = (t - 0.90) / 0.10;
      y = maxHeight * 0.0 * localT * localT;
      speed = 0.65 - localT * 0.3;
    }
    
    const wobble = Math.sin(t * 15 + result.score) * wobbleAmount * maxHeight * (1 - t * 0.5);
    y = Math.max(0, y + wobble);
    
    const phase = Object.values(FLIGHT_PHASES).find(p => p.id === phaseId) || FLIGHT_PHASES.TAKEOFF;
    
    samples.push({ x, y, t, phase, speed });
  }
  
  return { samples, maxHeight };
}

export function calcTrial(params: FlightParams, currentMission: typeof MISSION_MODES[keyof typeof MISSION_MODES]) {
  const { wingArea, centerOfMass, wingTipAngle, foldAngle, windSpeed, windDirection } = params;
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
  
  const weights = currentMission.weight;
  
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
    diagnostics: generateDiagnostics(params, currentMission),
    params,
    mission: currentMission.id,
  };
}

export function generateDiagnostics(params: FlightParams, mission: typeof MISSION_MODES[keyof typeof MISSION_MODES]): Diagnostic[] {
  const { wingArea, centerOfMass, wingTipAngle, foldAngle, windSpeed, windDirection } = params;
  const diagnostics: Diagnostic[] = [];
  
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
      detail: '诱导阻力小，直线滑翔效率高。适合追求距离的场景。'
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
