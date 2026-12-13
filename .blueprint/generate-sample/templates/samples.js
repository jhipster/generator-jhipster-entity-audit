import { fromMatrix } from 'generator-jhipster/testing';

const toSample = ({ buildTool, auditFramework, clientFramework = 'angular', enableTranslation }) => ({
  'job-name': `${auditFramework}, ${buildTool}, ${clientFramework === 'angular' ? '' : `${clientFramework}, `}postgresql-mvc-jwt`,
  'sample-type': 'jdl-ejs',
  'sample-file': 'postgresql-mvc-jwt',
  templateOptions: { auditFramework, buildTool, clientFramework, enableTranslation },
});

export default {
  ...Object.fromEntries(
    Object.entries(
      fromMatrix({
        buildTool: ['maven', 'gradle'],
        auditFramework: ['custom', 'javers'],
      }),
    ).map(([key, { buildTool, auditFramework, ...value }]) => [
      key,
      {
        ...value,
        // The client is the same for both audit frameworks: javers covers it with translation.
        ...toSample({ buildTool, auditFramework, enableTranslation: auditFramework === 'javers' }),
      },
    ]),
  ),
  // The pages of the custom audit framework generated as a read-only entity.
  'custom-react': toSample({ buildTool: 'maven', auditFramework: 'custom', clientFramework: 'react', enableTranslation: true }),
  'custom-vue': toSample({ buildTool: 'maven', auditFramework: 'custom', clientFramework: 'vue', enableTranslation: false }),
};
