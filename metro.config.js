const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Add support for .ttf files if not already there
if (!config.resolver.assetExts.includes('ttf')) {
    config.resolver.assetExts.push('ttf');
}

module.exports = config;
