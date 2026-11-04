const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Ensure metro can resolve .wasm files used by expo-sqlite on web
config.resolver.assetExts.push('wasm');

module.exports = config;