console.log('=== Debug Live2D Loading ===');
console.log('Document readyState:', document.readyState);

const live2d_path = '/static/live2d/live2d-widget/dist/';

function loadCSS(url) {
    return new Promise((resolve, reject) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = url;
        link.onload = () => {
            console.log('CSS loaded:', url);
            resolve(url);
        };
        link.onerror = () => {
            console.error('CSS load failed:', url);
            reject(url);
        };
        document.head.appendChild(link);
    });
}

async function testLoad() {
    console.log('Step 1: Loading CSS');
    await loadCSS(live2d_path + 'waifu.css');
    
    console.log('Step 2: Loading waifu-tips.js as module');
    
    const script = document.createElement('script');
    script.type = 'module';
    script.src = live2d_path + 'waifu-tips.js';
    
    await new Promise((resolve, reject) => {
        script.onload = () => {
            console.log('waifu-tips.js loaded');
            resolve();
        };
        script.onerror = (e) => {
            console.error('waifu-tips.js load failed:', e);
            reject(e);
        };
        document.head.appendChild(script);
    });
    
    console.log('Step 3: Checking window.initWidget');
    console.log('typeof window.initWidget:', typeof window.initWidget);
    console.log('window.initWidget:', window.initWidget);
    
    if (typeof window.initWidget === 'function') {
        console.log('Step 4: Calling initWidget');
        window.initWidget({
            waifuPath: live2d_path + 'waifu-tips.json',
            cdnPath: '/static/live2d/',
            cubism2Path: live2d_path + 'live2d.min.js',
            cubism5Path: 'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js',
            model: { jsonPath: '/static/live2d/miku/miku.model.json' },
            tools: ['switch-model', 'photo', 'info', 'quit'],
            logLevel: 'trace',
            drag: true
        });
    } else {
        console.error('ERROR: initWidget is NOT a function');
        
        console.log('Checking all window properties containing "init" or "widget":');
        for (const key of Object.keys(window)) {
            if (key.toLowerCase().includes('init') || key.toLowerCase().includes('widget')) {
                console.log('  ', key, ':', typeof window[key]);
            }
        }
    }
}

testLoad().catch(err => {
    console.error('Test failed:', err);
});
