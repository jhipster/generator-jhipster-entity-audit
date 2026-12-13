import { beforeAll, describe, expect, it } from 'vitest';

import { defaultHelpers as helpers, result } from 'generator-jhipster/testing';

const SUB_GENERATOR = 'spring-boot-custom-audit';
const SUB_GENERATOR_NAMESPACE = `jhipster-entity-audit:${SUB_GENERATOR}`;

describe('SubGenerator spring-boot-custom-audit of entity-audit JHipster blueprint', () => {
  describe('run', () => {
    beforeAll(async function () {
      await helpers
        .run(SUB_GENERATOR_NAMESPACE)
        .withJHipsterConfig({}, [
          {
            name: 'Audited',
            fields: [
              {
                fieldName: 'name',
                fieldType: 'String',
              },
            ],
          },
        ])
        .withOptions({
          creationTimestamp: '2022-01-01',
          ignoreNeedlesError: true,
          auditFramework: 'custom',
        })
        .withJHipsterGenerators()
        .withConfiguredBlueprint();
    });

    it('should succeed', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });
  });

  describe('with the audit page and react', () => {
    beforeAll(async function () {
      await helpers
        .runJHipster('app')
        .withJHipsterConfig({ clientFramework: 'react', skipCommitHook: true })
        .withOptions({
          creationTimestamp: '2022-01-01',
          blueprint: ['entity-audit'],
        })
        .withJHipsterGenerators()
        .withConfiguredBlueprint()
        .withBlueprintConfig({ auditFramework: 'custom', auditPage: true });
    });

    it('should match the entity audit event files snapshot', () => {
      expect(result.getStateSnapshot('**/*{EntityAuditEvent,entity-audit-event,entity_audit_event}*')).toMatchSnapshot();
    });

    it('should write the read-only api of the audit events', () => {
      result.assertFileContent('src/main/java/com/mycompany/myapp/web/rest/EntityAuditEventResource.java', '@GetMapping("/{id}")');
      result.assertNoFileContent('src/main/java/com/mycompany/myapp/web/rest/EntityAuditEventResource.java', '@PostMapping');
      result.assertFileContent(
        'src/main/java/com/mycompany/myapp/service/mapper/EntityAuditEventMapper.java',
        'qualifiedByName = "previousEntityValue"',
      );
      result.assertFileContent('src/main/java/com/mycompany/myapp/repository/EntityAuditEventRepository.java', 'findMaxCommitVersion');
    });

    it('should keep the changelog of the blueprint', () => {
      result.assertNoFileContent(
        'src/main/resources/config/liquibase/changelog/20220101000100_added_entity_EntityAuditEvent.xml',
        'loadData',
      );
      result.assertNoFile('src/main/resources/config/liquibase/fake-data/jhi_entity_audit_event.csv');
    });
  });
});
