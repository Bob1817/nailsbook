const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

// 1. Verify technician profile CSS has single-line ellipsis and flex constraints
const techProfileWxss = fs.readFileSync(path.join(root, 'pages/technician/profile/index.wxss'), 'utf8');
assert(techProfileWxss.includes('white-space: nowrap'), 'technician profile must contain white-space: nowrap');
assert(techProfileWxss.includes('text-overflow: ellipsis'), 'technician profile must contain text-overflow: ellipsis');
const nameRuleMatch = techProfileWxss.match(/\.name\s*\{([^}]+)\}/);
assert(nameRuleMatch, '.name CSS rule must exist in technician profile wxss');
const nameRule = nameRuleMatch[1];
assert(nameRule.includes('white-space: nowrap'), '.name must have white-space: nowrap');
assert(nameRule.includes('overflow: hidden'), '.name must have overflow: hidden');
assert(nameRule.includes('text-overflow: ellipsis'), '.name must have text-overflow: ellipsis');
assert(nameRule.includes('flex-shrink: 1'), '.name must have flex-shrink: 1');

const roleTagMatch = techProfileWxss.match(/\.role-tag\s*\{([^}]+)\}/);
assert(roleTagMatch, '.role-tag CSS rule must exist in technician profile wxss');
const roleTagRule = roleTagMatch[1];
assert(roleTagRule.includes('white-space: nowrap'), '.role-tag must have white-space: nowrap');
assert(roleTagRule.includes('flex-shrink: 0'), '.role-tag must have flex-shrink: 0');

// 2. Verify client profile CSS has single-line ellipsis
const clientProfileWxss = fs.readFileSync(path.join(root, 'pages/client/profile/index.wxss'), 'utf8');
const heroNameMatch = clientProfileWxss.match(/\.hero-name\s*\{([^}]+)\}/);
assert(heroNameMatch, '.hero-name CSS rule must exist in client profile wxss');
assert(heroNameMatch[1].includes('white-space: nowrap'), '.hero-name must have white-space: nowrap');
assert(heroNameMatch[1].includes('text-overflow: ellipsis'), '.hero-name must have text-overflow: ellipsis');

// 3. Verify technician profile settings input limit and validation
const techSettingsWxml = fs.readFileSync(path.join(root, 'pages/technician/profile-settings/index.wxml'), 'utf8');
assert(/<input[^>]+bindinput="onNameInput"[^>]+maxlength="20"/.test(techSettingsWxml) || /<input[^>]+maxlength="20"[^>]+bindinput="onNameInput"/.test(techSettingsWxml), 'technician profile-settings name input must have maxlength="20"');

const techSettingsJs = fs.readFileSync(path.join(root, 'pages/technician/profile-settings/index.js'), 'utf8');
assert(techSettingsJs.includes('slice(0, 20)'), 'technician profile-settings onNameInput must slice to 20');
assert(techSettingsJs.includes('trimmedName.length > 20'), 'technician profile-settings saveProfile must reject names > 20');

// 4. Verify client settings input limit and validation
const clientSettingsWxml = fs.readFileSync(path.join(root, 'pages/client/settings/index.wxml'), 'utf8');
assert(/maxlength="20"/.test(clientSettingsWxml), 'client settings nickname input must have maxlength="20"');

const clientSettingsJs = fs.readFileSync(path.join(root, 'pages/client/settings/index.js'), 'utf8');
assert(clientSettingsJs.includes('slice(0, 20)'), 'client settings onNicknameInput must slice to 20');
assert(clientSettingsJs.includes('nickname.length > 20'), 'client settings saveProfile must reject nicknames > 20');

// 5. Verify client profile completion input limit and validation
const completionWxml = fs.readFileSync(path.join(root, 'pages/client/profile-completion/index.wxml'), 'utf8');
assert(/maxlength="20"/.test(completionWxml), 'client profile completion input must have maxlength="20"');

const completionJs = fs.readFileSync(path.join(root, 'pages/client/profile-completion/index.js'), 'utf8');
assert(completionJs.includes('slice(0, 20)'), 'client profile completion onNicknameInput must slice to 20');
assert(completionJs.includes('nickname.length > 20'), 'client profile completion saveProfile must reject nicknames > 20');

// 6. Verify register technician name limit and validation
const registerWxml = fs.readFileSync(path.join(root, 'pages/register/index.wxml'), 'utf8');
assert(/<input[^>]+bindinput="onNameInput"[^>]+maxlength="20"/.test(registerWxml) || /<input[^>]+maxlength="20"[^>]+bindinput="onNameInput"/.test(registerWxml), 'register technician name input must have maxlength="20"');

const registerJs = fs.readFileSync(path.join(root, 'pages/register/index.js'), 'utf8');
assert(registerJs.includes('slice(0, 20)'), 'register onNameInput must slice to 20');
assert(registerJs.includes('trimmedName.length <= 20'), 'register _updateCanSubmit must validate trimmedName.length <= 20');

console.log('All name truncation, ellipsis, and 20-character limit tests passed!');
