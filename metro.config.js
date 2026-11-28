const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Agregar soporte para .wasm (expo-sqlite web worker)
config.resolver.assetExts.push('wasm');

// Asegurar que el worker se resuelva correctamente
config.resolver.unstable_enablePackageExports = true;

module.exports = config;