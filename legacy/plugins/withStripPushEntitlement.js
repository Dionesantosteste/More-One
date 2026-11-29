/**
 * Garante que o target iOS NÃO assina com aps-environment.
 * O perfil App Store atual não tem Push Notifications; local notifications
 * funcionam sem esse entitlement.
 */
const { withEntitlementsPlist, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

function stripAps(entitlements) {
  if (!entitlements || typeof entitlements !== 'object') return entitlements;
  if ('aps-environment' in entitlements) {
    delete entitlements['aps-environment'];
  }
  return entitlements;
}

function walkEntitlements(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'Pods' || entry.name === 'build') continue;
      walkEntitlements(full, files);
    } else if (entry.name.endsWith('.entitlements')) {
      files.push(full);
    }
  }
  return files;
}

function withStripPushEntitlement(config) {
  config = withEntitlementsPlist(config, (mod) => {
    mod.modResults = stripAps(mod.modResults);
    return mod;
  });

  config = withDangerousMod(config, [
    'ios',
    async (mod) => {
      const iosRoot = mod.modRequest.platformProjectRoot;
      for (const file of walkEntitlements(iosRoot)) {
        const raw = fs.readFileSync(file, 'utf8');
        if (!raw.includes('aps-environment')) continue;
        // Remove o bloco do entitlement sem depender de parser externo.
        const cleaned = raw
          .replace(
            /\s*<key>aps-environment<\/key>\s*<string>[^<]*<\/string>/g,
            '',
          )
          .replace(
            /\s*<key>aps-environment<\/key>\s*<true\s*\/>/g,
            '',
          );
        fs.writeFileSync(file, cleaned);
        console.log(`[withStripPushEntitlement] stripped aps-environment from ${file}`);
      }
      return mod;
    },
  ]);

  return config;
}

module.exports = withStripPushEntitlement;
