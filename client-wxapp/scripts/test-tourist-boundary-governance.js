const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const backendRoot = path.resolve(__dirname, '../../backend');

// 1. 小程序端：美甲师页面必须具备严格身份与令牌保护，游客无法进入
const servicesJs = fs.readFileSync(path.join(root, 'pages/technician/services/index.js'), 'utf8');
assert(servicesJs.includes("role !== 'technician'") && servicesJs.includes("!token"), 'services/index.js onLoad 必须阻断非美甲师/无令牌访问');

const homeJs = fs.readFileSync(path.join(root, 'pages/technician/home/index.js'), 'utf8');
assert(homeJs.includes("role !== 'technician'"), 'home/index.js onLoad 必须阻断非美甲师访问');

// 2. 小程序端：美甲师首页不得存在“游客模式”横幅
const homeWxml = fs.readFileSync(path.join(root, 'pages/technician/home/index.wxml'), 'utf8');
assert(!homeWxml.includes('tourist-banner'), 'home/index.wxml 不得展示游客模式横幅');

// 3. 小程序端：权限工具不再有“游客美甲师”
const permissionJs = fs.readFileSync(path.join(root, 'utils/permission.js'), 'utf8');
assert(permissionJs.includes('function isTouristTechnician() {\n  return false;\n}'), 'isTouristTechnician 必须直接返回 false');

// 4. 后端：JWT 认证策略不得给已认证美甲师打上 isTourist
const jwtStrategyTs = fs.readFileSync(path.join(backendRoot, 'src/technician-auth/technician-jwt.strategy.ts'), 'utf8');
assert(jwtStrategyTs.includes('const isTourist = false;'), 'technician-jwt.strategy.ts 不得根据 passwordHash 或 status 判定美甲师为游客');

// 5. 后端：TouristGuard 放行所有已认证美甲师
const touristGuardTs = fs.readFileSync(path.join(backendRoot, 'src/technician-auth/tourist.guard.ts'), 'utf8');
assert(touristGuardTs.includes('return true;'), 'tourist.guard.ts 必须直接放行');

console.log('★ 游客边界与美甲师身份权限治理验证 100% 通过！');
