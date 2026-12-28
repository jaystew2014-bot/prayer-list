const { chromium, devices } = require('playwright-core');
exports.B = 'http://127.0.0.1:8080/on/'; exports.devices = devices;
exports.launch = () => chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] });
exports.watch = (p, n, errs) => { p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|sw\.js|Service|permission_denied/i.test(m.text())) errs.push(n + ' console: ' + m.text().slice(0, 200)); }); };
exports.sleep = ms => new Promise(r => setTimeout(r, ms));
