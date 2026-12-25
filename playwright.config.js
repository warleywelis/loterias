module.exports = {
  testDir: '.', testMatch: 'conferencia.spec.js', forbidOnly: true,
  use: { baseURL: 'http://127.0.0.1:8099', serviceWorkers: 'block', locale: 'pt-BR' },
  webServer: { command: 'python3 -m http.server 8099 --bind 127.0.0.1', url: 'http://127.0.0.1:8099' }
};
