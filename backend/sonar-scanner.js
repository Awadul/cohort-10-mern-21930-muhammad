const path = require('path');
const dotenv = require('dotenv');
const scannerModule = require('sonarqube-scanner');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const scan = scannerModule.scan || scannerModule.default;
const projectRoot = path.resolve(__dirname, '..');
const serverUrl = process.env.SONAR_HOST_URL || 'http://localhost:9000';
const token = process.env.SONAR_TOKEN;

if (typeof scan !== 'function') {
  console.error('sonarqube-scanner export "scan" is unavailable.');
  process.exit(1);
}

const scanParams = {
  serverUrl,
  ...(token ? { token } : {}),
  options: {
    'sonar.projectBaseDir': projectRoot,
    'sonar.projectKey': process.env.SONAR_PROJECT_KEY || 'cohort-10-mern-notes-app',
    'sonar.projectName': process.env.SONAR_PROJECT_NAME || 'Notes App',
    'sonar.projectVersion': '1.0.0',
    'sonar.sources': 'backend/src,frontend/src',
    'sonar.tests': 'backend/test,frontend/src',
    'sonar.test.inclusions':
      '**/*.test.js,**/*.test.jsx,**/*.test.ts,**/*.test.tsx,**/*.spec.js,**/*.spec.jsx,**/*.spec.ts,**/*.spec.tsx',
    'sonar.exclusions': '**/node_modules/**,**/dist/**,**/build/**,**/coverage/**',
    'sonar.javascript.lcov.reportPaths': 'backend/coverage/lcov.info,frontend/coverage/lcov.info',
    'sonar.sourceEncoding': 'UTF-8',
  },
};

scan(scanParams)
  .then(() => {
    console.log('SonarQube scan completed.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('SonarQube scan failed:', err);
    process.exit(1);
  });
