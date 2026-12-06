import { JAVA_MAIN_RESOURCES_DIR } from 'generator-jhipster';
import {
  CONTEXT_DATA_APPLICATION_ENTITIES_KEY,
  loadRequiredConfigIntoEntity,
} from 'generator-jhipster/generators/base-application/support';
import { javaMainPackageTemplatesBlock, javaTestPackageTemplatesBlock } from 'generator-jhipster/generators/java/support';
import BaseApplicationGenerator from 'generator-jhipster/generators/spring-boot';

const ENTITY_AUDIT_EVENT = 'EntityAuditEvent';

const REPOSITORY_QUERIES = `
    List<EntityAuditEvent> findAllByEntityTypeAndEntityId(String entityType, String entityId);

    @Query("SELECT max(a.commitVersion) FROM EntityAuditEvent a where a.entityType = :type and a.entityId = :entityId")
    Integer findMaxCommitVersion(@Param("type") String type, @Param("entityId") String entityId);

    @Query("SELECT DISTINCT (a.entityType) from EntityAuditEvent a")
    List<String> findAllEntityTypes();

    Page<EntityAuditEvent> findAllByEntityType(String entityType, Pageable pageRequest);

    @Query(
        "SELECT ae FROM EntityAuditEvent ae where ae.entityType = :type and ae.entityId = :entityId and " +
        "ae.commitVersion =(SELECT max(a.commitVersion) FROM EntityAuditEvent a where a.entityType = :type and " +
        "a.entityId = :entityId and a.commitVersion < :commitVersion)"
    )
    EntityAuditEvent findOneByEntityTypeAndEntityIdAndCommitVersion(
        @Param("type") String type,
        @Param("entityId") String entityId,
        @Param("commitVersion") Integer commitVersion
    );
`;

export default class extends BaseApplicationGenerator {
  async beforeQueue() {
    await this.dependsOnBootstrap('java');
    await this.dependsOnJHipster('jhipster-entity-audit:java-audit');
  }

  get [BaseApplicationGenerator.CONFIGURING]() {
    return this.asConfiguringTaskGroup({
      async configuringTask() {
        if (!this.blueprintConfig.entityAuditEventChangelogDate) {
          this.blueprintConfig.entityAuditEventChangelogDate = this.nextTimestamp();
        }
      },
    });
  }

  get [BaseApplicationGenerator.LOADING]() {
    return this.asLoadingTaskGroup({
      async loadingTask({ application }) {
        application.entityAuditEventChangelogDate = this.blueprintConfig.entityAuditEventChangelogDate;
      },
    });
  }

  get [BaseApplicationGenerator.LOADING_ENTITIES]() {
    return this.asLoadingEntitiesTaskGroup({
      loadEntityAuditEvent({ application }) {
        const entities = this.getContextData(CONTEXT_DATA_APPLICATION_ENTITIES_KEY, { factory: () => new Map() });
        if (entities.has(ENTITY_AUDIT_EVENT)) {
          return;
        }
        const auditPage = Boolean(this.blueprintConfig.auditPage);
        // The audit events are an entity of JHipster: read-only, filtered and paginated, its table and changelog the ones of the blueprint.
        const entity = {
          name: ENTITY_AUDIT_EVENT,
          changelogDate: application.entityAuditEventChangelogDate,
          entityTableName: `${application.jhiTablePrefix ?? 'jhi'}_entity_audit_event`,
          skipDbChangelog: true,
          readOnly: true,
          adminEntity: true,
          clientRootFolder: 'admin',
          entitySuffix: '',
          entityRestLayer: auditPage,
          // The angular audit page is written by the blueprint.
          skipClient: !auditPage || application.clientFramework === 'angular',
          pagination: 'pagination',
          jpaMetamodelFiltering: true,
          dto: 'mapstruct',
          service: 'serviceClass',
          searchEngine: 'no',
          fields: [
            { fieldName: 'entityId', fieldType: 'String', fieldValidateRules: ['required', 'maxlength'], fieldValidateRulesMaxlength: 50 },
            {
              fieldName: 'entityType',
              fieldType: 'String',
              fieldValidateRules: ['required', 'maxlength'],
              fieldValidateRulesMaxlength: 255,
            },
            { fieldName: 'action', fieldType: 'String', fieldValidateRules: ['required', 'maxlength'], fieldValidateRulesMaxlength: 20 },
            { fieldName: 'commitVersion', fieldType: 'Integer' },
            { fieldName: 'modifiedBy', fieldType: 'String', fieldValidateRules: ['maxlength'], fieldValidateRulesMaxlength: 100 },
            { fieldName: 'modifiedDate', fieldType: 'Instant', fieldValidateRules: ['required'] },
            { fieldName: 'entityValue', fieldType: 'String' },
            { fieldName: 'previousEntityValue', fieldType: 'String', transient: true },
          ],
          relationships: [],
        };
        loadRequiredConfigIntoEntity(entity, application);
        loadRequiredConfigIntoEntity(entity, this.jhipsterConfigWithDefaults);
        entities.set(ENTITY_AUDIT_EVENT, entity);
      },
    });
  }

  get [BaseApplicationGenerator.WRITING]() {
    return this.asWritingTaskGroup({
      async writingTask({ application }) {
        await this.writeFiles({
          sections: {
            customAudit: [
              javaMainPackageTemplatesBlock({
                templates: [
                  'audit/AsyncEntityAuditEventWriter.java',
                  'audit/EntityAuditEventWriter.java',
                  'audit/EntityAuditEventListener.java',
                  'domain/enumeration/EntityAuditAction.java',
                  'service/mapper/EntityAuditEventPreviousEntityValueMapper.java',
                ],
              }),
              javaTestPackageTemplatesBlock({
                templates: ['audit/TestEntityAuditEventWriter.java'],
              }),
              javaMainPackageTemplatesBlock({
                condition: application.auditPage,
                templates: ['web/rest/EntityAuditResource.java'],
              }),
            ],
          },
          context: application,
        });
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING_ENTITIES]() {
    return this.asPostWritingEntitiesTaskGroup({
      async customizeEntityAuditEvent({ application: { javaPackageSrcDir, javaPackageTestDir, cypressDir }, source }) {
        // The samples of JHipster give a value to the transient field too, which the domain class does not have.
        this.editFile(`${javaPackageTestDir}domain/EntityAuditEventTestSamples.java`, { ignoreNonExisting: true }, contents =>
          contents
            .replace(/\s*\.previousEntityValue\((?:[^()]|\([^()]*\))*\)/g, '')
            .replace(/\s*entityAuditEvent\.setPreviousEntityValue\((?:[^()]|\([^()]*\))*\);/g, ''),
        );
        // The mapper created without spring gets no bean for the previous value.
        source.editJavaFile(
          `${javaPackageTestDir}service/mapper/EntityAuditEventMapperTest.java`,
          { imports: ['org.mockito.Mockito', 'org.springframework.test.util.ReflectionTestUtils'] },
          contents =>
            contents.includes('ReflectionTestUtils.setField')
              ? contents
              : contents.replace(
                  'entityAuditEventMapper = new EntityAuditEventMapperImpl();',
                  `entityAuditEventMapper = new EntityAuditEventMapperImpl();
        ReflectionTestUtils.setField(
            entityAuditEventMapper,
            "entityAuditEventPreviousEntityValueMapper",
            Mockito.mock(EntityAuditEventPreviousEntityValueMapper.class)
        );`,
                ),
        );
        // The e2e test of an admin entity looks for it in the admin menu, where react and vue do not list it.
        if (cypressDir) {
          this.deleteDestination(`${cypressDir}e2e/entity/entity-audit-event.cy.ts`);
        }

        source.editJavaFile(
          `${javaPackageSrcDir}repository/EntityAuditEventRepository.java`,
          {
            imports: [
              'java.util.List',
              'org.springframework.data.domain.Page',
              'org.springframework.data.domain.Pageable',
              'org.springframework.data.repository.query.Param',
            ],
          },
          contents => (contents.includes('findMaxCommitVersion') ? contents : contents.replace(/}\s*$/, `${REPOSITORY_QUERIES}}\n`)),
        );
        // The value of the version before each audit event, the query given to mapstruct.
        source.editJavaFile(`${javaPackageSrcDir}service/mapper/EntityAuditEventMapper.java`, {}, contents =>
          contents.includes('previousEntityValue')
            ? contents
            : contents
                .replace(
                  '@Mapper(componentModel = "spring")',
                  '@Mapper(componentModel = "spring", uses = EntityAuditEventPreviousEntityValueMapper.class)',
                )
                .replace(
                  /}\s*$/,
                  `    @Override
    @Mapping(target = "previousEntityValue", source = ".", qualifiedByName = "previousEntityValue")
    EntityAuditEventDTO toDto(EntityAuditEvent entityAuditEvent);
}
`,
                ),
        );
      },
    });
  }

  get [BaseApplicationGenerator.POST_WRITING]() {
    return this.asPostWritingTaskGroup({
      async writeChangelog({ application }) {
        // Written after the changelog JHipster writes for the entity: the table and its changeset stay the ones of the blueprint.
        await this.writeFiles({
          blocks: [
            {
              path: JAVA_MAIN_RESOURCES_DIR,
              templates: [
                {
                  file: `config/liquibase/changelog/EntityAuditEvent.xml`,
                  renameTo: `config/liquibase/changelog/${application.entityAuditEventChangelogDate}_added_entity_EntityAuditEvent.xml`,
                },
              ],
            },
          ],
          context: application,
        });
        this.deleteDestination(`${JAVA_MAIN_RESOURCES_DIR}config/liquibase/fake-data/${application.jhiTablePrefix}_entity_audit_event.csv`);
      },

      async customizeArchTest({ application: { javaPackageTestDir, packageName }, source }) {
        source.editJavaFile(
          `${javaPackageTestDir}TechnicalStructureTest.java`,
          {
            staticImports: [
              'com.tngtech.archunit.core.domain.JavaClass.Predicates.type',
              'com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage',
            ],
            imports: [`${packageName}.audit.EntityAuditEventListener`, `${packageName}.domain.AbstractAuditingEntity`],
          },
          contents => {
            if (!contents.includes('.ignoreDependency(type(AbstractAuditingEntity.class), type(EntityAuditEventListener.class))')) {
              contents = contents.replace(
                /.ignoreDependency/,
                `.ignoreDependency(resideInAPackage("${packageName}.audit"), alwaysTrue())
        .ignoreDependency(type(AbstractAuditingEntity.class), type(EntityAuditEventListener.class))
        .ignoreDependency`,
              );
            }
            return contents;
          },
        );
      },

      async customizeAbstractAuditingEntity({ source, application: { javaPackageSrcDir, packageName } }) {
        // add the new Listener to the 'AbstractAuditingEntity' class and add import if necessary
        source.editJavaFile(
          `${javaPackageSrcDir}domain/AbstractAuditingEntity.java`,
          { imports: [`${packageName}.audit.EntityAuditEventListener`] },
          contents => {
            if (!contents.includes(', EntityAuditEventListener.class')) {
              contents = contents.replace(/AuditingEntityListener.class/, '{AuditingEntityListener.class, EntityAuditEventListener.class}');
            }
            return contents;
          },
        );

        source.addEntryToCache?.({ entry: `${packageName}.domain.EntityAuditEvent.class.getName()` });
      },

      async addLiquibaseChangelog({ source, application: { entityAuditEventChangelogDate } }) {
        source.addLiquibaseIncrementalChangelog?.({ changelogName: `${entityAuditEventChangelogDate}_added_entity_EntityAuditEvent` });
      },

      async addEntityAuditEventToCache({ source, application: { packageName } }) {
        source.addEntryToCache?.({ entry: `${packageName}.domain.EntityAuditEvent.class.getName()` });
      },
    });
  }
}
