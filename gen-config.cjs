/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS generator */

const fs = require('fs');
const path = require('path');

// Find all routes
const routes = [];
function findRoutes(dir, prefix) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = prefix ? prefix + '/' + entry.name : entry.name;
    if (entry.isDirectory()) {
      findRoutes(fullPath, relPath);
    } else if (entry.name === 'route.ts' || entry.name === 'page.tsx' || entry.name === 'page.ts') {
      const routePath = relPath
        .replace(/\/route\.ts$/, '/route')
        .replace(/\/page\.tsx$/, '/page')
        .replace(/\/page\.ts$/, '/page');
      routes.push('app/' + routePath);
    }
  }
}
findRoutes('app', '');

// Group routes - keep each group under ~10MB
const groups = {
  'api-staff': routes.filter(r => r.startsWith('app/api/staff/')),
  'api-student': routes.filter(r => r.startsWith('app/api/student/')),
  'api-applicant': routes.filter(r => r.startsWith('app/api/applicant/')),
  'api-instructor': routes.filter(r => r.startsWith('app/api/instructor/')),
  'api-cron': routes.filter(r => r.startsWith('app/api/cron/')),
  'api-auth': routes.filter(r => r.startsWith('app/api/auth/')),
  'api-other': routes.filter(r => r.startsWith('app/api/') && !r.startsWith('app/api/staff/') && !r.startsWith('app/api/student/') && !r.startsWith('app/api/applicant/') && !r.startsWith('app/api/instructor/') && !r.startsWith('app/api/cron/') && !r.startsWith('app/api/auth/')),
  'staff': routes.filter(r => r.startsWith('app/staff/') && !r.startsWith('app/api/')),
  'student': routes.filter(r => r.startsWith('app/student/') && !r.startsWith('app/api/')),
  'instructor': routes.filter(r => r.startsWith('app/instructor/') && !r.startsWith('app/api/')),
  'applicant': routes.filter(r => r.startsWith('app/applicant/') && !r.startsWith('app/api/')),
  'public': routes.filter(r => r.startsWith('app/(public)/')),
  'auth': routes.filter(r => r.startsWith('app/(auth)/')),
  'examiner': routes.filter(r => r.startsWith('app/examiner/') && !r.startsWith('app/api/')),
  'design-lab': routes.filter(r => r.startsWith('app/design-lab/')),
};

// Find remaining routes (not in any group)
const allGrouped = new Set(Object.values(groups).flat());
const remaining = routes.filter(r => !allGrouped.has(r));

console.log('Group sizes:');
for (const [name, rs] of Object.entries(groups)) {
  console.log(`  ${name}: ${rs.length}`);
}
console.log(`  remaining: ${remaining.length}`);
console.log(`  total: ${routes.length}`);

// Generate open-next.config.ts
let config = `import { defineCloudflareConfig } from '@opennextjs/cloudflare'

const base = defineCloudflareConfig()

export default {
  ...base,
  functions: {
`;

const functionOrder = [
  'api-staff', 'api-student', 'api-applicant', 'api-instructor', 'api-cron', 'api-auth', 'api-other',
  'staff', 'student', 'instructor', 'applicant', 'public', 'auth', 'examiner', 'design-lab'
];

for (const name of functionOrder) {
  const rs = groups[name];
  if (rs.length === 0) continue;
  config += `    '${name}': {\n      routes: [\n`;
  for (const r of rs) {
    config += `        '${r}',\n`;
  }
  config += `      ],\n      patterns: [],\n    },\n`;
}

if (remaining.length > 0) {
  config += `    remaining: {\n      routes: [\n`;
  for (const r of remaining) {
    config += `        '${r}',\n`;
  }
  config += `      ],\n      patterns: [],\n    },\n`;
}

config += `  },\n};\n`;

fs.writeFileSync('open-next.config.ts', config);
console.log('\nGenerated open-next.config.ts with function splitting');
