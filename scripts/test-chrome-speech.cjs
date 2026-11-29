const http = require('http');
const { spawn } = require('child_process');

async function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

function sendCdp(ws, method, params = {}) {
  const id = Math.floor(Math.random() * 1000000);
  return new Promise((resolve) => {
    const handler = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id === id) {
        ws.removeEventListener('message', handler);
        resolve(msg.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function run() {
  console.log('Launching Google Chrome with fake media stream...');
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--no-first-run',
    '--no-default-browser-check',
    '--user-data-dir=/tmp/chrome-test-speech-' + Date.now(),
    'http://127.0.0.1:5175/'
  ]);

  await new Promise(r => setTimeout(r, 2000));

  try {
    const version = await getJson('http://127.0.0.1:9222/json/version');
    console.log('Connected to Chrome:', version['Browser']);

    const pages = await getJson('http://127.0.0.1:9222/json/list');
    const page = pages.find(p => p.url.includes('5175')) || pages[0];
    console.log('Target page:', page.url);

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);

    // Grant audio permission
    await sendCdp(ws, 'Browser.grantPermissions', {
      origin: 'http://127.0.0.1:5175',
      permissions: ['audioCapture']
    });

    // Test script in page context
    const testScript = `
      (async () => {
        const results = {
          hasGetUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
          hasWebkitSpeech: !!window.webkitSpeechRecognition,
          languages: {}
        };

        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          results.micPermission = 'granted';
          results.audioTracks = stream.getAudioTracks().length;
          stream.getTracks().forEach(t => t.stop());
        } catch (e) {
          results.micPermission = 'failed: ' + e.message;
        }

        const langs = ['en-IN', 'hi-IN', 'kn-IN'];
        for (const lang of langs) {
          const langResult = { started: false, error: null };
          if (window.webkitSpeechRecognition) {
            await new Promise((resolve) => {
              const rec = new window.webkitSpeechRecognition();
              rec.lang = lang;
              rec.continuous = false;
              rec.interimResults = true;
              rec.onstart = () => { langResult.started = true; };
              rec.onerror = (e) => { langResult.error = e.error; resolve(); };
              rec.onend = () => { resolve(); };
              try {
                rec.start();
                setTimeout(() => {
                  try { rec.abort(); } catch {}
                  resolve();
                }, 2000);
              } catch (err) {
                langResult.startException = err.message;
                resolve();
              }
            });
          }
          results.languages[lang] = langResult;
        }

        return results;
      })()
    `;

    const evalResult = await sendCdp(ws, 'Runtime.evaluate', {
      expression: testScript,
      awaitPromise: true,
      returnByValue: true
    });

    console.log('CHROME TEST RESULTS:', JSON.stringify(evalResult.result.value, null, 2));

    ws.close();
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    chrome.kill();
  }
}

run();
