export const INFRA_DEFAULTS = Object.freeze({ requests: 156, nodes: 3, capacity: 60, strategy: 'uniforme' });

export function simulateInfrastructure({ requests, nodes, capacity, strategy, offline = [] }) {
  const down = new Set(offline);
  const fleet = Array.from({ length: nodes }, (_, index) => ({ index, online: !down.has(index), load: 0 }));
  const active = fleet.filter(node => node.online);
  const totalCapacity = active.length * capacity;
  const processed = Math.min(requests, totalCapacity);
  if (active.length) {
    const quotient = Math.floor(processed / active.length);
    const remainder = processed % active.length;
    for (const [order, server] of active.entries()) {
      server.load = strategy === 'prioridad'
        ? Math.min(capacity, Math.max(0, processed - capacity * order))
        : quotient + Number(order < remainder);
    }
  }
  return { fleet, totalCapacity, processed, pending: requests - processed, free: totalCapacity - processed };
}
