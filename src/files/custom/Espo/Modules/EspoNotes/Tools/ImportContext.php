<?php
namespace Espo\Modules\EspoNotes\Tools;

use Espo\Entities\User;

/** The trusted importer for the native import currently running in this PHP process. */
final class ImportContext
{
    private static ?User $actor = null;

    public static function setActor(?User $actor): void { self::$actor = $actor; }
    public static function getActor(): ?User { return self::$actor; }
}
