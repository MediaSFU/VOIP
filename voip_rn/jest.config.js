module.exports = {
  preset: 'react-native',
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '\\.(png|jpe?g|gif|webp|svg)$': '<rootDir>/__mocks__/fileMock.js',
    '^mediasfu-reactnative$': '<rootDir>/__mocks__/mediasfuReactNativeMock.js',
    '^react-native-vector-icons/.*$': '<rootDir>/__mocks__/vectorIconMock.js',
  },
};
