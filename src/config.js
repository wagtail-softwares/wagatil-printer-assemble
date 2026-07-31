
export const API_PORT = 5500;

export const getServerIp = () => {
    const saved = localStorage.getItem('SERVER_IP');
    // If accessing via localhost or in Electron (empty hostname), always use localhost
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || !window.location.hostname) {
        return 'localhost';
    }
    return saved || window.location.hostname;
};

export const setServerIp = (ip) => {
    localStorage.setItem('SERVER_IP', ip);
};

export const getApiUrl = () => {
    if (typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.hostname.endsWith('pages.dev') || window.location.hostname.endsWith('workers.dev'))) {
        return '/api';
    }
    const ip = getServerIp();
    return `http://${ip}:${API_PORT}/api`;
};
