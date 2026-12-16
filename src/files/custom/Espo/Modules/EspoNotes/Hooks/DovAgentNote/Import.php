<?php
namespace Espo\Modules\EspoNotes\Hooks\DovAgentNote;

use Espo\Core\Acl;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Hook\Hook\BeforeSave;
use Espo\Core\InjectableFactory;
use Espo\Core\ORM\Repository\Option\SaveOption;
use Espo\Modules\EspoNotes\Classes\RecordHooks\Note\BeforeSave as NoteValidator;
use Espo\Modules\EspoNotes\Tools\ImportContext;
use Espo\ORM\Entity;
use Espo\ORM\Repository\Option\SaveOptions;

class Import implements BeforeSave
{
    public function __construct(private InjectableFactory $factory) {}

    public function beforeSave(Entity $entity, SaveOptions $options): void
    {
        if (!$options->get(SaveOption::IMPORT)) { return; }
        $actor = ImportContext::getActor();
        if (!$actor) { throw new Forbidden('Agent Notes must be imported through the native Import workflow.'); }
        $acl = $this->factory->createWith(Acl::class, ['user' => $actor]);
        $validator = $this->factory->createWith(NoteValidator::class, ['user' => $actor, 'acl' => $acl]);
        $validator->processImport($entity);
    }
}
