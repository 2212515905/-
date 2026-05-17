export interface FoldLine {
  position: number;
  angle: number;
  isValid: boolean;
  isDirty: boolean;
}

export interface FoldConstraints {
  minPosition: number;
  maxPosition: number;
  minAngle: number;
  maxAngle: number;
}

export const FOLD_CONSTRAINTS: FoldConstraints = {
  minPosition: 20,
  maxPosition: 80,
  minAngle: -45,
  maxAngle: 45,
};

export function createFoldLine(
  position: number = 50,
  angle: number = 0
): FoldLine {
  return {
    position: clamp(position, FOLD_CONSTRAINTS.minPosition, FOLD_CONSTRAINTS.maxPosition),
    angle: clamp(angle, FOLD_CONSTRAINTS.minAngle, FOLD_CONSTRAINTS.maxAngle),
    isValid: true,
    isDirty: false,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function validateFoldLine(foldLine: FoldLine): FoldLine {
  const isValid =
    foldLine.position >= FOLD_CONSTRAINTS.minPosition &&
    foldLine.position <= FOLD_CONSTRAINTS.maxPosition &&
    foldLine.angle >= FOLD_CONSTRAINTS.minAngle &&
    foldLine.angle <= FOLD_CONSTRAINTS.maxAngle;

  return {
    ...foldLine,
    isValid,
  };
}

export function snapToValidRange(foldLine: FoldLine): FoldLine {
  return {
    position: clamp(foldLine.position, FOLD_CONSTRAINTS.minPosition, FOLD_CONSTRAINTS.maxPosition),
    angle: clamp(foldLine.angle, FOLD_CONSTRAINTS.minAngle, FOLD_CONSTRAINTS.maxAngle),
    isValid: true,
    isDirty: true,
  };
}

export function foldLineToParams(foldLine: FoldLine) {
  const normalizedPosition = (foldLine.position - 50) / 30;
  const normalizedAngle = foldLine.angle / 45;

  const wingArea = 58 + Math.abs(normalizedPosition) * 20 + Math.abs(normalizedAngle) * 10;
  const centerOfMass = 30 + normalizedPosition * 20 + normalizedAngle * 5;
  const wingTipAngle = 18 + normalizedAngle * 15;
  const foldAngle = 24 + normalizedPosition * 8;

  return {
    wingArea: Math.round(clamp(wingArea, 48, 90)),
    centerOfMass: Math.round(clamp(centerOfMass, 20, 60)),
    wingTipAngle: Math.round(clamp(wingTipAngle, 10, 40)),
    foldAngle: Math.round(clamp(foldAngle, 12, 36)),
  };
}
