module.exports = {
  preset: 'react-native',
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    // Babel transforms files outside node_modules (e.g. @skillswap/shared
    // dist) with @babel/runtime helpers; resolve them from this app.
    '^@babel/runtime/(.*)$': '<rootDir>/node_modules/@babel/runtime/$1',
  },
  transformIgnorePatterns: [
    // Keep the preset's allowlist and add every ESM dependency the app
    // imports, otherwise Jest fails with "Cannot use import statement
    // outside a module".
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-safe-area-context|react-native-screens|react-native-svg|react-native-url-polyfill|@react-native-google-signin|@react-native-clipboard|@tanstack|@supabase|@hookform|zod)/)',
  ],
};
