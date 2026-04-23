// 云函数：captcha（生成随机验证码）
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
// 随机字符
function randomCode() {
  const chars = '0123456789ABCDEFGHJKLMNPQRSTWXYZabcdefghjkmnpqrstwxyz'
  let code = ''
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}
// 入口
exports.main = async (event, context) => {
  const code = randomCode()
  return { code }
}
