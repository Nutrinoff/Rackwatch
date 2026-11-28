export const DASHBOARD_CONFIG = {
    appId: 'A-DB-01',
    appName: 'rackwatch',
    pollIntervalMs: 3000,
    apiBase: '/api', // Route through your backend proxy when ready
    targets: {
        edgerouter: { id: 'N-GW-01', name: 'EdgeRouter X', endpoint: '/api/edgerouter' },
        procurve: { id: 'N-SW-01', name: 'HP ProCurve 1810G-24', endpoint: '/api/procurve' },
        unraid: { id: 'S-ST-01', name: 'Unraid Server', endpoint: '/api/unraid' },
        heroesvaultBackend: { id: 'A-BE-01', name: 'HeroesVault Backend', endpoint: '/api/backend' },
        pihole: {
            id: 'N-DNS-01',
            name: 'Pi-hole',
            endpoint: 'http://192.168.5.21/api/stats/summary',
            sid: '', // Optional session ID if your Pi-hole requires auth
            password: 'dzyu+is0dW92hBVXtZ4rIIkEUjfo5LKVUgzr8fxhSZk=',
        },
        unifi: { id: 'N-WLC-01', name: 'UniFi Controller', endpoint: '/api/unifi' },
        jellyfin: { id: 'A-JF-01', name: 'Jellyfin', endpoint: '/api/jellyfin' },
        watchtower: { id: 'S-WT-01', name: 'Watchtower', endpoint: '/api/watchtower' },
    },
};