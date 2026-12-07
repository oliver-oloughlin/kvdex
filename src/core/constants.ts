import type { UpdateStrategy } from "./types.ts";

// Keys
export const DEFAULT_BASE_KEY_PREFIX = "__kvdex__";

export const ID_KEY_PREFIX = "__id__";

export const PRIMARY_INDEX_KEY_PREFIX = "__index_primary__";

export const SECONDARY_INDEX_KEY_PREFIX = "__index_secondary__";

export const SEGMENT_KEY_PREFIX = "__segment__";

export const UNDELIVERED_KEY_PREFIX = "__undelivered__";

export const HISTORY_KEY_PREFIX = "__history__";

export const MAP_KV_QUEUE_KEY_PREFIX = "__kvdex_queue__";

export const KVDEX_META_KEY = "__kvdex_meta__";

// Fixed limits
export const ATOMIC_OPERATION_MUTATION_LIMIT = 1_000;

export const ATOMIC_OPERATION_SIZE_LIMIT = 800;

export const ATOMIC_OPERATION_KEY_SIZE_LIMIT = 80;

export const GET_MANY_KEY_LIMIT = 10;

export const UINT8ARRAY_LENGTH_LIMIT = 65_536;

// Defaults
export const DEFAULT_INTERVAL_RETRY = 10;

export const DEFAULT_LOOP_RETRY = 10;

export const DEFAULT_UPDATE_STRATEGY: UpdateStrategy = "merge";

export const DEFAULT_INDEXED_DB_NAME = "__kvdex_db__";

export const DEFAULT_INDEXED_DB_STORE_NAME = "__kvdex_store__";

// Misc
export const MIN_INTERVAL_START_DELAY = 1_000;

export const MIN_LOOP_START_DELAY = 1_000;
