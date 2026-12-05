import { fromMatrix } from 'generator-jhipster/testing';

export default Object.fromEntries(
  Object.entries(
    fromMatrix({
      buildTool: ['maven', 'gradle'],
      auditFramework: ['custom', 'javers'],
    }),
  ).map(([key, { buildTool, auditFramework, ...value }]) => [
    key,
    {
      ...value,
      'job-name': `${auditFramework}, ${buildTool}, postgresql-mvc-jwt`,
      'sample-type': 'jdl-ejs',
      'sample-file': 'postgresql-mvc-jwt',
      // The client is the same for both audit frameworks: javers covers it with translation.
      templateOptions: { auditFramework, buildTool, enableTranslation: auditFramework === 'javers' },
    },
  ]),
);
