// Weights and lengths, written both ways
export const formatWeight = (kg) => `${(kg * 2.20462).toFixed(1)} lb (${kg.toFixed(1)} kg)`;
export const formatLength = (cm) => `${Math.round(cm / 2.54)} in (${Math.round(cm)} cm)`;
