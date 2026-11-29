/** @type {import('jest').Config} */
module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  testRegex: '.*\\.spec\\.ts$',
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/../tsconfig.json',
      },
    ],
  },
  moduleNameMapper: {
    '^@common/(.*)$': '<rootDir>/../src/common/$1',
    '^@auth/(.*)$': '<rootDir>/../src/auth/$1',
    '^@modules/(.*)$': '<rootDir>/../src/modules/$1',
    '^@config/(.*)$': '<rootDir>/../src/config/$1',
    '^@utils/(.*)$': '<rootDir>/../src/utils/$1',
    '^@logger/(.*)$': '<rootDir>/../src/logger/$1',
    '^@prisma-client/(.*)$': '<rootDir>/../prisma/generated/$1',
  },
};
