const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// In dev (Expo Go), intercept the native google-signin import and redirect to a no-op mock.
// extraNodeModules won't work here because the package exists in node_modules.
// resolveRequest intercepts BEFORE node_modules resolution.
if (process.env.NODE_ENV !== 'production') {
  const orig = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === '@react-native-google-signin/google-signin') {
      return {
        filePath: path.resolve(__dirname, 'src/mocks/google-signin.js'),
        type: 'sourceFile',
      };
    }
    return orig
      ? orig(context, moduleName, platform)
      : context.resolveRequest(context, moduleName, platform);
  };
}

module.exports = config;
