export const DASHBOARD_CONFIG = {
    appId: 'A-DB-01',
    appName: 'rackwatch',
    pollIntervalMs: 3000,
    apiBase: '/api',
    targets: {
        edgerouter: { id: 'N-GW-01', name: 'EdgeRouter X', endpoint: '/api/edgerouter' },
        procurve: { id: 'N-SW-01', name: 'HP ProCurve 1810G-24', endpoint: '/api/procurve' },
        unraid: { id: 'S-ST-01', name: 'Unraid Server', endpoint: '/api/unraid' },
        heroesvaultBackend: { id: 'A-BE-01', name: 'HeroesVault Backend', endpoint: '/api/backend' },
        pihole: {
            id: 'N-DNS-01',
            name: 'Pi-hole',
            endpoint: '/api/pihole',
            blockingEndpoint: '/api/pihole/blocking',
        },
        unifi: { id: 'N-WLC-01', name: 'UniFi Controller', endpoint: '/api/unifi' },
        jellyfin: { id: 'A-JF-01', name: 'Jellyfin', endpoint: '/api/jellyfin' },
        watchtower: { id: 'S-WT-01', name: 'Watchtower', endpoint: '/api/watchtower' },
    },
};
