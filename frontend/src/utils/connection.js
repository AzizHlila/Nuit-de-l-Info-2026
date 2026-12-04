export const CONNECTION_MODE = {
  AUTO: 'auto',
  SIMULATED_OFFLINE: 'simulated-offline',
}

export const CONNECTION_STATUS = {
  ONLINE: 'online',
  SIMULATED_OFFLINE: 'simulated-offline',
  LOST: 'lost',
}

// Browser connectivity is only one signal. A backend health check result belongs here as well,
// so the header and banners can later tell an unreachable backend apart from a dead browser link.
export function resolveConnection({ connectionMode, networkOnline }) {
  if (connectionMode === CONNECTION_MODE.SIMULATED_OFFLINE) return CONNECTION_STATUS.SIMULATED_OFFLINE
  return networkOnline ? CONNECTION_STATUS.ONLINE : CONNECTION_STATUS.LOST
}
