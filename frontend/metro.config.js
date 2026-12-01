const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);

// pdf-lib uses tslib helpers. Its conditional ESM wrapper assumes a default CJS export;
// Metro's interop differs, so resolve the official CJS entry for this package only.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'tslib') return { type: 'sourceFile', filePath: require.resolve('tslib/tslib.js') };
  return context.resolveRequest(context, moduleName, platform);
};
module.exports = config;
