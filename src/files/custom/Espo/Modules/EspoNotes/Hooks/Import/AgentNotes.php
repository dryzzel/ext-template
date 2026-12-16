<?php
namespace Espo\Modules\EspoNotes\Hooks\Import;

use Espo\Core\AclManager;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Hook\Hook\BeforeSave;
use Espo\Entities\User;
use Espo\Modules\EspoNotes\Tools\ImportContext;
use Espo\ORM\Entity;
use Espo\ORM\EntityManager;
use Espo\ORM\Repository\Option\SaveOptions;

class AgentNotes implements BeforeSave
{
    public function __construct(private User $user, private EntityManager $entityManager, private AclManager $aclManager) {}

    public function beforeSave(Entity $entity, SaveOptions $options): void
    {
        ImportContext::setActor(null);
        if ($entity->get('entityType') !== 'DovAgentNote') { return; }

        // Queued imports run as System. Recover their original author from persisted data.
        $actor = $entity->isNew() ? $this->user :
            $this->entityManager->getEntityById(User::ENTITY_TYPE, $entity->getFetched('createdById'));
        if (!$actor || !$actor->isActive() || $actor->isPortal() || $actor->isSystem() ||
            !$this->aclManager->checkScope($actor, 'Import') ||
            !$this->aclManager->checkScope($actor, 'DovAgentNote', 'create')) {
            throw new Forbidden('The original importer must have Import and Agent Notes create access.');
        }
        ImportContext::setActor($actor);
    }
}
