export function formatDistance(meters: number): string {
  return `${scoreRound(meters)} m`;
}

export function formatAirtime(seconds: number): string {
  return `${scoreRound(seconds)} s`;
}

export function formatScore(score: number): string {
  return `${scoreRound(score)} 分`;
}

export function formatStability(stability: number): string {
  return `${Math.round(stability)}`;
}

function scoreRound(value: number): number {
  return Math.round(value * 10) / 10;
}
