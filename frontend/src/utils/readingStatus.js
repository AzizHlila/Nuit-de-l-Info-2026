export function readingStatuses(environment, vitals) {
  return {
    groundTemp: environment.groundTemp >= 60 ? 'critical' : environment.groundTemp >= 50 ? 'warning' : 'nominal',
    airTemp: environment.airTemp >= 42 ? 'critical' : environment.airTemp >= 38 ? 'warning' : 'nominal',
    humidity: environment.humidity < 10 ? 'warning' : 'nominal',
    windSpeed: environment.windSpeed >= 50 ? 'critical' : environment.windSpeed >= 30 ? 'warning' : 'nominal',
    visibilityKm: environment.visibilityKm < 2 ? 'critical' : environment.visibilityKm < 5 ? 'warning' : 'nominal',
    condition: environment.condition === 'Clear' ? 'nominal' : 'warning',
    heartRate: vitals.heartRate >= 110 || vitals.heartRate < 50 ? 'warning' : 'nominal',
    bodyTemp: vitals.bodyTemp >= 39.5 ? 'critical' : vitals.bodyTemp >= 38.5 ? 'warning' : 'nominal',
  }
}
