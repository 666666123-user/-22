// 云函数：讯飞全链路方言互译（语音识别 + LLM + 语音合成）
const cloud = require('wx-server-sdk');
const CryptoJS = require('crypto-js');
const https = require('https');
const crypto = require('crypto');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

// ========== 讯飞服务配置 ==========
const APPID = "338c84f1";
const APIKEY = "4f442d7b19d55072097307a5c9b9ea86";
const APISECRET = "ZGI2NDZIYjiiYzZIN2RmZjFiNGNhYjRh";

// 服务接口地址
const ASR_URL = "wss://iat-api.xfyun.cn/v2/iat";
const SPARK_URL = "wss://spark-api.xf-yun.com/v3.5/chat";
const TTS_URL = "wss://tts-api.xfyun.cn/v2/tts";

// ========== 通用鉴权工具函数 ==========
function generateAuthUrl(host, path, method, apiKey, apiSecret) {
  const date = new Date().toUTCString();
  const requestLine = `${method} ${path} HTTP/1.1`;
  const signStr = `host: ${host}\ndate: ${date}\n${requestLine}`;
  const signature = CryptoJS.HmacSHA256(signStr, apiSecret);
  const signatureBase64 = signature.toString(CryptoJS.enc.Base64);
  const authOrigin = `api_key="${apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signatureBase64}"`;
  const authorization = CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(authOrigin));
  
  return `wss://${host}${path}?authorization=${encodeURIComponent(authorization)}&date=${encodeURIComponent(date)}&host=${encodeURIComponent(host)}`;
}

// ========== 1. 讯飞语音识别 (ASR) ==========
async function speechRecognition(audioBase64, dialect = 'si') {
  return new Promise((resolve, reject) => {
    const host = "iat-api.xfyun.cn";
    const path = "/v2/iat";
    const wsUrl = generateAuthUrl(host, path, "GET", APIKEY, APISECRET);
    
    const WebSocket = require('ws');
    const ws = new WebSocket(wsUrl);
    
    let result = '';
    let closed = false;
    
    const timeout = setTimeout(() => {
      if (!closed) {
        closed = true;
        ws.close();
        reject(new Error('语音识别超时'));
      }
    }, 15000);
    
    ws.on('open', () => {
      // 发送配置帧
      const configFrame = {
        common: { app_id: APPID },
        business: {
          language: "zh_cn",
          accent: dialect,  // si=四川, yue=粤语, henan=河南, mandarin=普通话
          domain: "iat",
          vad_eos: 10000,
          dwa: "wpgs"
        },
        data: {
          status: 0,
          format: "audio/L16;rate=16000",
          encoding: "raw",
          audio: ""
        }
      };
      ws.send(JSON.stringify(configFrame));
      
      // 发送音频帧
      setTimeout(() => {
        const audioFrame = {
          data: {
            status: 1,
            format: "audio/L16;rate=16000",
            encoding: "raw",
            audio: audioBase64
          }
        };
        ws.send(JSON.stringify(audioFrame));
        
        // 发送结束帧
        setTimeout(() => {
          const endFrame = {
            data: {
              status: 2,
              format: "audio/L16;rate=16000",
              encoding: "raw",
              audio: ""
            }
          };
          ws.send(JSON.stringify(endFrame));
        }, 100);
      }, 100);
    });
    
    ws.on('message', (data) => {
      try {
        const json = JSON.parse(data);
        if (json.code === 0 && json.data && json.data.result) {
          const ws_data = json.data.result.ws;
          if (ws_data) {
            ws_data.forEach(ws_item => {
              if (ws_item.cw) {
                ws_item.cw.forEach(cw => {
                  result += cw.w;
                });
              }
            });
          }
          // 最终结果
          if (json.data.status === 2) {
            if (!closed) {
              closed = true;
              clearTimeout(timeout);
              ws.close();
              resolve(result || '未能识别到内容');
            }
          }
        } else if (json.code !== 0) {
          if (!closed) {
            closed = true;
            clearTimeout(timeout);
            ws.close();
            reject(new Error(json.desc || '识别失败'));
          }
        }
      } catch (e) {
        console.error('解析错误:', e);
      }
    });
    
    ws.on('error', (err) => {
      if (!closed) {
        closed = true;
        clearTimeout(timeout);
        reject(err);
      }
    });
    
    ws.on('close', () => {
      if (!closed && result) {
        closed = true;
        clearTimeout(timeout);
        resolve(result);
      }
    });
  });
}

// ========== 2. 讯飞LLM对话 ==========
async function chatWithLLM(text, systemPrompt = '') {
  return new Promise((resolve, reject) => {
    const host = "spark-api.xf-yun.com";
    const path = "/v3.5/chat";
    const wsUrl = generateAuthUrl(host, path, "GET", APIKEY, APISECRET);
    
    const WebSocket = require('ws');
    const ws = new WebSocket(wsUrl);
    
    let answer = '';
    let closed = false;
    
    const timeout = setTimeout(() => {
      if (!closed) {
        closed = true;
        ws.close();
        resolve(answer || text);  // 超时返回原文
      }
    }, 20000);
    
    ws.on('open', () => {
      const frame = {
        header: { app_id: APPID, uid: "demo" },
        parameter: {
          chat: {
            domain: "generalv3.5",
            temperature: 0.5,
            max_tokens: 2048
          }
        },
        payload: {
          message: {
            text: [
              { role: "system", content: systemPrompt || "你是一个方言翻译专家，负责将方言翻译成普通话，或将普通话翻译成指定方言。" },
              { role: "user", content: text }
            ]
          }
        }
      };
      ws.send(JSON.stringify(frame));
    });
    
    ws.on('message', (data) => {
      try {
        const json = JSON.parse(data);
        if (json.payload && json.payload.choices && json.payload.choices.text) {
          json.payload.choices.text.forEach(item => {
            answer += item.content;
          });
        }
        if (json.header && json.header.code !== 0) {
          if (!closed) {
            closed = true;
            clearTimeout(timeout);
            ws.close();
            reject(new Error(json.header.message || 'LLM调用失败'));
          }
        }
        // 检测结束
        if (json.payload && json.payload.choices && json.payload.choices.status === 2) {
          if (!closed) {
            closed = true;
            clearTimeout(timeout);
            ws.close();
            resolve(answer);
          }
        }
      } catch (e) {
        console.error('解析错误:', e);
      }
    });
    
    ws.on('error', (err) => {
      if (!closed) {
        closed = true;
        clearTimeout(timeout);
        reject(err);
      }
    });
    
    ws.on('close', () => {
      if (!closed && answer) {
        closed = true;
        clearTimeout(timeout);
        resolve(answer);
      } else if (!closed) {
        closed = true;
        clearTimeout(timeout);
        resolve(text);
      }
    });
  });
}

// ========== 3. 讯飞语音合成 (TTS) ==========
async function textToSpeech(text, voiceName = 'xiaoyan') {
  return new Promise((resolve, reject) => {
    const host = "tts-api.xfyun.cn";
    const path = "/v2/tts";
    const wsUrl = generateAuthUrl(host, path, "GET", APIKEY, APISECRET);
    
    const WebSocket = require('ws');
    const ws = new WebSocket(wsUrl);
    
    let audioBuffer = [];
    let closed = false;
    
    const timeout = setTimeout(() => {
      if (!closed) {
        closed = true;
        ws.close();
        reject(new Error('语音合成超时'));
      }
    }, 15000);
    
    ws.on('open', () => {
      const frame = {
        common: { app_id: APPID },
        business: {
          aue: "lame",
          auf: "audio/L16;rate=16000",
          voice_name: voiceName,
          speed: 50,
          volume: 50,
          pitch: 50,
          tte: "utf8"
        },
        data: {
          status: 1,
          text: Buffer.from(text).toString('base64')
        }
      };
      ws.send(JSON.stringify(frame));
    });
    
    ws.on('message', (data) => {
      try {
        const json = JSON.parse(data);
        if (json.code === 0) {
          if (json.data && json.data.audio) {
            audioBuffer.push(Buffer.from(json.data.audio, 'base64'));
          }
          if (json.data && json.data.status === 2) {
            if (!closed) {
              closed = true;
              clearTimeout(timeout);
              ws.close();
              const audioBase64 = Buffer.concat(audioBuffer).toString('base64');
              resolve(audioBase64);
            }
          }
        } else {
          if (!closed) {
            closed = true;
            clearTimeout(timeout);
            ws.close();
            reject(new Error(json.message || '语音合成失败'));
          }
        }
      } catch (e) {
        console.error('解析错误:', e);
      }
    });
    
    ws.on('error', (err) => {
      if (!closed) {
        closed = true;
        clearTimeout(timeout);
        reject(err);
      }
    });
    
    ws.on('close', () => {
      if (!closed && audioBuffer.length > 0) {
        closed = true;
        clearTimeout(timeout);
        const audioBase64 = Buffer.concat(audioBuffer).toString('base64');
        resolve(audioBase64);
      } else if (!closed) {
        closed = true;
        clearTimeout(timeout);
        reject(new Error('语音合成无返回'));
      }
    });
  });
}

// ========== 云函数入口 ==========
exports.main = async (event, context) => {
  const { action, audioBase64, text, dialect = '四川方言', targetVoice = 'xiaoyan' } = event;
  
  try {
    switch (action) {
      case 'recognize':
        // 语音识别
        const dialectMap = {
          '四川方言': 'si',
          '广东粤语': 'yue',
          '河南方言': 'henan',
          '普通话': 'mandarin'
        };
        const accent = dialectMap[dialect] || 'si';
        const recognizedText = await speechRecognition(audioBase64, accent);
        return { code: 0, data: recognizedText };
        
      case 'translate':
        // 方言转普通话
        const systemPrompt = `你是一个专业的方言翻译专家。请将用户输入的方言准确翻译成普通话。
要求：
1. 只返回翻译结果，不要解释
2. 保持原意，通顺自然
3. 如果无法翻译，返回原文`;
        const translated = await chatWithLLM(text, systemPrompt);
        return { code: 0, data: translated };
        
      case 'synthesize':
        // 语音合成
        const voiceMap = {
          '普通话': 'xiaoyan',
          '四川方言': 'x4_aisjiuxu',
          '广东粤语': 'x4_aisxping',
          '河南方言': 'x4_aisliliang'
        };
        const voiceName = voiceMap[dialect] || 'xiaoyan';
        const audio = await textToSpeech(text, voiceName);
        return { code: 0, data: audio, format: 'mp3' };
        
      case 'full':
        // 全链路：语音识别 -> 翻译 -> 语音合成
        const accentMap = {
          '四川方言': 'si',
          '广东粤语': 'yue',
          '河南方言': 'henan',
          '普通话': 'mandarin'
        };
        const recognized = await speechRecognition(audioBase64, accentMap[dialect] || 'si');
        
        const translatePrompt = `你是一个专业的方言翻译专家。请将用户输入的方言准确翻译成普通话。只返回翻译结果，不要任何解释。`;
        const translatedText = await chatWithLLM(recognized, translatePrompt);
        
        const targetVoiceMap = {
          '普通话': 'xiaoyan',
          '四川方言': 'x4_aisjiuxu',
          '广东粤语': 'x4_aisxping',
          '河南方言': 'x4_aisliliang'
        };
        const synthesizedAudio = await textToSpeech(translatedText, targetVoiceMap[dialect] || 'xiaoyan');
        
        return {
          code: 0,
          data: {
            original: recognized,
            translated: translatedText,
            audio: synthesizedAudio
          }
        };
        
      default:
        return { code: -1, message: '未知的操作类型' };
    }
  } catch (error) {
    console.error('云函数错误:', error);
    return { code: -1, message: error.message || '服务器错误' };
  }
};
