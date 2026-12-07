import type { Collection } from "./collection.ts";
import type { DeepMergeOptions } from "@std/collections/deep-merge";
import type { Document } from "./document.ts";
import type { Kvdex } from "./kvdex.ts";
import type { KVDEX_META_KEY } from "./constants.ts";

/*********************/
/*                   */
/*   UTILITY TYPES   */
/*                   */
/*********************/

const EMPTY_OBJECT = {};

/** Empty object type */
export type EmptyObject = typeof EMPTY_OBJECT;

/** Collection builder function */
export type BuilderFn<
  TInput,
  TOutput extends KvValue,
  TOptions extends BaseCollectionOptions<TInput, TOutput>,
> = (
  kv: DenoKv,
  key: KvKey,
  queueHandlers: QueueHandlers,
  idempotentListener: IdempotentListener,
  basePath: BaseKey,
) => Collection<TInput, TOutput, TOptions>;

/** Any collection builder function */
export type BuilderFnAny = (...args: any[]) => any;

/** An idempotent listener invoker */
export type IdempotentListener = () => Promise<void>;

/** Utility type for checking if K is a valid key of T */
export type CheckKeyOf<K, T> = K extends keyof T ? T[K] : never;

/** Utility type for selecting keys of object T1 that extend T2 */
export type KeysOfThatExtend<T1, T2> = keyof {
  [K in keyof T1 as T1[K] extends T2 ? K : never]: unknown;
};

/** Utility type for selecting keys of object T1 that do not extend T2 */
export type KeysOfThatDontExtend<T1, T2> = keyof {
  [K in keyof T1 as T1[K] extends T2 ? never : K]: unknown;
};

/** Successful commit result object */
export type CommitResult<T1 extends KvValue, T2 extends KvId> = {
  ok: true;
  versionstamp: Document<T1, T2>["versionstamp"];
  id: T2;
};

/** Many commit result object */
export type ManyCommitResult = {
  ok: true;
};

/** Pagination object containing last cursor */
export type Pagination = {
  cursor: string | undefined;
};

/** Pagination result object containing last cursor and result array */
export type PaginationResult<T> = Pagination & {
  result: T[];
};

/** Id generator function */
export type IdGenerator<T1 extends KvValue, T2 extends KvId> = (
  data: T1,
) => T2 | Promise<T2>;

/** Management of an active watcher. */
export type WatchManager = {
  /** The watcher promise, which is resolved either by closing the KV connection or by calling the watcher's `cancel()` function. */
  promise: Promise<void>;

  /** Stops the active watcher. */
  cancel: () => Promise<void>;
};

/** Index differences used for updating index entries */
export type IndexDiffs = {
  insertPrimaryKeys: KvKey[];
  insertSecondaryKeys: KvKey[];
  deleteKeys: KvKey[];
  checkKeys: KvKey[];
  id: KvId;
  idKey: KvKey;
  versionstamp: string | null | undefined;
};

/**********************/
/*                    */
/*   INTERVAL TYPES   */
/*                    */
/**********************/

/** Either static or dynamic interval value */
export type IntervalSetter =
  | number
  | ((msg: IntervalMessage) => number | Promise<number>);

/** Options for creating a new interval */
export type SetIntervalOptions = {
  /** Condition used to determine if the interval should continue running */
  while?: (msg: IntervalMessage) => boolean | Promise<boolean>;

  /** Task to be run when terminating the interval, executed after `while()` returns true. */
  onExit?: (msg: IntervalMessage) => unknown;

  /**
   * Delay before running the first task.
   *
   * If not set, will run the first task immediately.
   */
  startDelay?: number;

  /**
   * Number of retry attempts upon failed enqueue delivery.
   *
   * When all retry attempts are spent, the interval will terminate.
   *
   * @default 10
   */
  retry?: number;
};

/** Contents of interval megssage */
export type IntervalMessage = {
  /** Task number, starts at 0 for the first task. */
  count: number;

  /** Previously set interval. Equal to `startDelay` or 0 for the first task. */
  interval: number;

  /** Enqueue timestamp of current task. */
  timestamp: Date;

  /** True if the current task is the first callback, false if not. */
  first: boolean;
};

/******************/
/*                */
/*   LOOP TYPES   */
/*                */
/******************/

/** Options for creating a new loop */
export type LoopOptions<T> = {
  /**
   * Static or dynamic delay in milliseconds.
   *
   * If not set, next callback is invoked immediately on task end.
   */
  delay?: number | ((msg: LoopMessage<T>) => number | Promise<number>);

  /** Condition used to determine if the loop should continue running */
  while?: (msg: LoopMessage<T>) => boolean | Promise<boolean>;

  /** Task to be run when terminating the loop, executed after `while()` returns true. */
  onExit?: (msg: LoopMessage<T>) => unknown;

  /**
   * Delay before running the first task.
   *
   * If not set, will run the first task immediately.
   */
  startDelay?: number;

  /**
   * Number of retry attempts upon failed enqueue delivery.
   *
   * When all retry attempts are spent, the loop will terminate.
   *
   * @default 10
   */
  retry?: number;
};

/** Contents of loop message */
export type LoopMessage<T> =
  & {
    /** Task number, starts at 0. */
    count: number;

    /** Previously set delay, is equal to `startDelay` or 0 for the first task. */
    delay: number;

    /** Enqueue timestamp of current task. */
    timestamp: Date;
  }
  & (
    | {
      /** Result of prevous task. Is null for the first task. */
      result: T;

      /** True if the current task is the first callback, false if not. */
      first: false;
    }
    | {
      /** Result of prevous task. Is null for the first task. */
      result: null;

      /** True if the current task is the first callback, false if not. */
      first: true;
    }
  );

/****************************/
/*                          */
/*   ATOMIC BUILDER TYPES   */
/*                          */
/****************************/

/** Collection selector function for an atomic builder */
export type CollectionSelector<
  TSchema extends Schema<SchemaDefinition>,
  TInput,
  TOutput extends KvValue,
  TOptions extends BaseCollectionOptions<TInput, TOutput>,
> = (
  schema: TSchema,
) => Collection<TInput, TOutput, TOptions>;

/** Atomic builder operations */
export type Operations = {
  atomic: DenoAtomicOperation;
  orderedMutationInitializers: Array<() => unknown>;
  lazyMutations: Map<string, () => unknown>;
  insertPrimaryKeys: KvKey[];
};

/** Kvdex atomic check */
export type AtomicCheck<T extends KvId> = {
  /** Id of document to check */
  id: T;

  /** Versionstamp of document to check */
  versionstamp: DenoAtomicCheck["versionstamp"];
};

/** Atomic mutation object */
export type AtomicMutation<T1, T2 extends KvId> =
  & {
    id: T2;
  }
  & (
    | {
      type: "set";
      value: T1;
      expireIn?: number;
    }
    | {
      type: "add";
      value: T1;
      expireIn?: number;
    }
    | {
      type: "sum";
      value: T1 extends DenoKvU64 ? bigint : never;
    }
    | {
      type: "min";
      value: T1 extends DenoKvU64 ? bigint : never;
    }
    | {
      type: "max";
      value: T1 extends DenoKvU64 ? bigint : never;
    }
    | {
      type: "delete";
    }
  );

/** Options for atomic set operation */
export type AtomicSetOptions = Pick<SetOptions, "overwrite" | "expireIn">;

/************************/
/*                      */
/*   COLLECTION TYPES   */
/*                      */
/************************/

export type BaseCollectionOptions<TInput, TOutput extends KvValue> = {
  model?: Model<TInput, TOutput>;
  idGenerator?: IdGenerator<TOutput, KvId>;
  encoder?: Encoder;
  history?: true;
};

export type ObjectCollectionOptions<TInput, TOutput extends KvObject> =
  & BaseCollectionOptions<TInput, TOutput>
  & {
    indices?: IndexRecord<TOutput>;
  };

export type ParseId<T extends BaseCollectionOptions<any, any>> =
  T["idGenerator"] extends IdGenerator<any, any>
    ? Awaited<ReturnType<T["idGenerator"]>>
    : string;

/** Record of all collection keys */
export type CollectionKeys = {
  base: KvKey;
  id: KvKey;
  primaryIndex: KvKey;
  secondaryIndex: KvKey;
  segment: KvKey;
  undelivered: KvKey;
  history: KvKey;
  historySegment: KvKey;
};

/** Historic write entry */
export type WriteHistoryEntry<T> = {
  type: "write";
  timestamp: Date;
  value: T;
};

/** Historic delete entry */
export type DeleteHistoryEntry = {
  type: "delete";
  timestamp: Date;
};

/** Historic document entry */
export type HistoryEntry<T> = WriteHistoryEntry<T> | DeleteHistoryEntry;

/*******************/
/*                 */
/*   INDEX TYPES   */
/*                 */
/*******************/

/** Type of index. "primary" is unique, while "secondary" is non-unique. */
export type IndexType = "primary" | "secondary";

/** Record of indices */
export type IndexRecord<T extends KvObject> = {
  [K in KeysOfThatExtend<T, KvValue | undefined>]?: IndexType;
};

/** Keys of primary indices */
export type PrimaryIndexKeys<
  TInput,
  TOutput extends KvValue,
  TOptions extends BaseCollectionOptions<TInput, TOutput>,
> = TOutput extends KvObject
  ? TOptions extends { indices?: infer I }
    ? NonNullable<I> extends IndexRecord<KvObject> ? KeysOfThatExtend<
        { [K in keyof NonNullable<I>]-?: NonNullable<NonNullable<I>[K]> },
        "primary"
      >
    : never
  : never
  : never;

/** Keys of secondary indices */
export type SecondaryIndexKeys<
  TInput,
  TOutput extends KvValue,
  TOptions extends BaseCollectionOptions<TInput, TOutput>,
> = TOutput extends KvObject
  ? TOptions extends { indices?: infer I }
    ? NonNullable<I> extends IndexRecord<KvObject> ? KeysOfThatExtend<
        { [K in keyof NonNullable<I>]-?: NonNullable<NonNullable<I>[K]> },
        "secondary"
      >
    : never
  : never
  : never;

/** Keys of primary and secondary indices */
export type IndexKeys<
  TInput,
  TOutput extends KvValue,
  TOptions extends BaseCollectionOptions<TInput, TOutput>,
> =
  | PrimaryIndexKeys<TInput, TOutput, TOptions>
  | SecondaryIndexKeys<TInput, TOutput, TOptions>;

/**
 * Internal metadata stored by kvdex alongside document data.
 *
 * Metadata is always located under the "__kvdex_meta__" key, keeping kvdex
 * internals separated from real document data.
 */
export type KvDexMeta = {
  /** Document id */
  id: KvId;
};

/** Indexed value entry */
export type IndexDataEntry<T extends KvObject> =
  & Omit<T, typeof KVDEX_META_KEY>
  & Record<typeof KVDEX_META_KEY, KvDexMeta>;

/**********************/
/*                    */
/*   ENCODING TYPES   */
/*                    */
/**********************/

/**
 * Object containing logic for serialization and compression of KvValues.
 *
 * Implements a serializer, and optionally a compressor.
 */
export type Encoder = {
  serializer: Serializer;
  compressor?: Compressor;
};

/** Object that implements a serilize and deserilaize method */
export type Serializer = {
  serialize: SerializeFn;
  deserialize: DeserializeFn;
};

/** Object that implements a compress and decompress method */
export type Compressor = {
  compress: CompressFn;
  decompress: CompressFn;
};

/** Function that serializes a KvValue as a Uint8Array */
export type SerializeFn = (data: unknown) => Uint8Array | Promise<Uint8Array>;

/** Function that deserializes a KvValue from a Uint8Array */
export type DeserializeFn = <T>(
  data: Uint8Array,
) => T | Promise<T>;

/** Function that compresses/decompresses data represented by a Uint8Array */
export type CompressFn = (data: Uint8Array) => Uint8Array | Promise<Uint8Array>;

/** Encoded value entry */
export type EncodedEntry = {
  isUint8Array: boolean;
  ids: KvId[];
};

/***************************/
/*                         */
/*   METHOD OPTION TYPES   */
/*                         */
/***************************/

/** Options for setting new document entry */
export type SetOptions = NonNullable<Parameters<DenoKv["set"]>["2"]> & {
  /** Number of retry attempts before returning failed operation */
  retry?: number;

  /**
   * Whether the operation should overwrite an existing document with the same id or not.
   *
   * @default false
   */
  overwrite?: boolean;

  /**
   * Enable or disable atomic operation batching.
   *
   * This allows for storing larger sized data by writing using batched operations
   * as opposed to pooling all mutations into a single atomic operation.
   *
   * @default false
   */
  batched?: boolean;
};

/** Options for deleting a document entry */
export type DeleteOptions = Pick<SetOptions, "batched"> & FindOptions;

/** Options for listing documents */
export type ListOptions<T1, T2 extends KvId> =
  & Omit<DenoKvListOptions, "limit">
  & {
    /**
     * Filter result based on predicate.
     *
     * @param value - Input value.
     * @returns true or false.
     */
    filter?: (value: T1) => boolean;

    /**
     * Number of documents to offset by.
     *
     * If set, the underlying limit for the KV.list operation is set equal to offset + limit.
     */
    offset?: number;

    /** Id of document to start from. */
    startId?: T2;

    /** Id of document to end at. */
    endId?: T2;

    /** Max number of documents that are read from the KV store. Applies before before filtering. */
    limit?: number;

    /** Max number of documents that are returned. Differs from "limit" by applying after documents are read from the KV store and filtered. */
    take?: number;
  };

/** Options for handling one listed document */
export type HandleOneOptions<T1, T2 extends KvId> = Omit<
  ListOptions<T1, T2>,
  "take"
>;

/** Options for deleting many documents */
export type DeleteManyOptions<T1, T2 extends KvId> =
  & ListOptions<T1, T2>
  & DeleteOptions;

/** Options for finding a single document */
export type FindOptions = NonNullable<Parameters<DenoKv["get"]>[1]>;

/** Options for finding a single undelivered document */
export type FindUndeliveredOptions<TOutput extends KvValue> =
  & FindOptions
  & { model?: Model<unknown, TOutput> };

/** Options for finding many documents */
export type FindManyOptions = NonNullable<Parameters<DenoKv["getMany"]>[1]>;

/** Options for updating a single document */
export type UpdateOptions = Omit<SetOptions, "overwrite"> & {
  /**
   * Strategy to use when updating a value.
   *
   * For primtive types and built-in objects (Date, RegExp, etc.) "replace" strategy is always used.
   *
   * `merge-shallow` is only applicable for plain object types.
   *
   * @default "merge"
   */
  strategy?: UpdateStrategy;

  /** Options to apply when deep-merging objects. */
  mergeOptions?: DeepMergeOptions;
};

/**
 * Update strategy.
 *
 * "replace" overwrites the exisitng value with a new value,
 * "merge" deep-merges the existing value with a new value,
 * "merge-shallow" shallow-merges the existing value with a new value
 */
export type UpdateStrategy = "replace" | "merge" | "merge-shallow";

/** Options for updating many documents */
export type UpdateManyOptions<T1, T2 extends KvId> =
  & ListOptions<T1, T2>
  & UpdateOptions;

/** Options for updating one listed document */
export type UpdateOneOptions<T1, T2 extends KvId> =
  & HandleOneOptions<T1, T2>
  & UpdateOptions;

/**
 * Options for listing documents by an index order.
 *
 * Differs from `ListOptions` by replacing the `startId` and `endId` options
 * with `startValue` and `endValue`, which bound the result by the index value
 * that documents are ordered by.
 * Strings, numbers, bigints, booleans, and Uint8Arrays use native KV ordering,
 * independently of the collection encoder. Other values use encoded byte ordering.
 */
export type IndexOrderListOptions<T1, T2> =
  & Omit<ListOptions<T1, KvId>, "startId" | "endId">
  & {
    /** Inclusive index value to start from. */
    startValue?: T2;

    /** Exclusive index value to end at. */
    endValue?: T2;
  };

/** Options for handling one listed document by an index order */
export type IndexOrderHandleOneOptions<T1, T2> = Omit<
  IndexOrderListOptions<T1, T2>,
  "take"
>;

/** Options for deleting many documents by an index order */
export type IndexOrderDeleteManyOptions<T1, T2> =
  & IndexOrderListOptions<T1, T2>
  & DeleteOptions;

/** Options for updating many documents by an index order */
export type IndexOrderUpdateManyOptions<T1, T2> =
  & IndexOrderListOptions<T1, T2>
  & UpdateOptions;

/** Options for updating one listed document by an index order */
export type IndexOrderUpdateOneOptions<T1, T2> =
  & IndexOrderHandleOneOptions<T1, T2>
  & UpdateOptions;

/** Options for counting all documents */
export type CountAllOptions = Pick<ListOptions<any, KvId>, "consistency">;

/** Options for enqueing messages */
export type EnqueueOptions =
  & Omit<
    KvEnqueueOptions,
    "keysIfUndelivered"
  >
  & {
    /** List of ids to set the message value to if undelivered */
    idsIfUndelivered?: KvId[];

    /** Topic to queue the message in. Only listeners in the same topic will receive the message. */
    topic?: string;
  };

/** Options for listening to queue messages  */
export type QueueListenerOptions = {
  /** Topic to listen to. Only messages enqueued in the same topic will be received. */
  topic?: string;
};

/** Options for watching for live data updates */
export type WatchOptions = NonNullable<Parameters<DenoKv["watch"]>[1]>;

/********************/
/*                  */
/*   UPSERT TYPES   */
/*                  */
/********************/

/** Upsert by id */
export type IdUpsert<
  TInput,
  TOutput extends KvValue,
  TStrategy extends UpdateStrategy | undefined,
  TId extends KvId,
> = {
  /** Document id to upsert by */
  id: TId;

  /** New value */
  set: TInput;

  /** Update value */
  update: UpdateData<TOutput, TStrategy>;
};

/** Upsert by primary index */
export type PrimaryIndexUpsert<
  TInput,
  TOutput extends KvValue,
  TIndex,
  TStrategy extends UpdateStrategy | undefined,
  TId extends KvId,
> = {
  /** Id of document if new value is set */
  id?: TId;

  /** Document index to upsert by */
  index: [TIndex, CheckKeyOf<TIndex, TOutput>];

  /** New value */
  set: TInput;

  /** Update value */
  update: UpdateData<TOutput, TStrategy>;
};

/*******************/
/*                 */
/*   KVDEX TYPES   */
/*                 */
/*******************/

/**
 * Kvdex database object.
 * Contains configured collections and provides methods for database-level functionalitites.
 */
export type Database<TSchema extends SchemaDefinition> =
  & Kvdex<Schema<TSchema>>
  & Schema<TSchema>;

/** Schema definition, containing builder functions and nested schema definitions. */
export type SchemaDefinition = {
  [key: string]:
    | SchemaDefinition
    | BuilderFnAny;
};

/** Built schema from schema definition */
export type Schema<T extends SchemaDefinition | undefined> = T extends undefined
  ? EmptyObject
  : {
    [K in keyof T]: T[K] extends SchemaDefinition ? Schema<T[K]>
      : T[K] extends BuilderFnAny ? ReturnType<T[K]>
      : never;
  };

/** Database options */
export type KvdexOptions<T extends SchemaDefinition> = {
  /** The KV instance that will power the database. */
  kv: DenoKv;

  /** Schema definition containing the database collections */
  schema?: T;

  /** Optional outer key prefix. Defaults to []. The database namespace "__kvdex__" is appended, so an omitted or empty basePath uses ["__kvdex__"]. */
  basePath?: BaseKey;
};

/*******************/
/*                 */
/*   QUEUE TYPES   */
/*                 */
/*******************/

/** Queue message contents */
export type QueueMessage<T extends KvValue> = {
  __is_undefined__: boolean;
  __handlerId__: string;
  __data__: T;
};

/** Parsed queue message */
export type ParsedQueueMessage<T extends KvValue> = {
  ok: true;
  msg: QueueMessage<T>;
} | {
  ok: false;
};

/** Queue message handler function */
export type QueueMessageHandler<T extends KvValue> = (data: T) => unknown;

/** Prepared enqueue */
export type PreparedEnqueue<T extends KvValue> = {
  msg: QueueMessage<T>;
  options: KvEnqueueOptions;
};

/** Collection of queue handler functions */
export type QueueHandlers = Map<string, QueueMessageHandler<KvValue>[]>;

/******************/
/*                */
/*   DATA TYPES   */
/*                */
/******************/

/** Type of update data based on output type and update strategy */
export type UpdateData<
  TOutput extends KvValue,
  TStrategy extends UpdateStrategy | undefined,
> = TStrategy extends "replace" ? TOutput : Partial<TOutput>;

/** Flattened document data */
export type FlatDocumentData<T1 extends KvValue, T2 extends KvId> =
  & Omit<DocumentData<T1, T2>, "value">
  & (
    T1 extends KvObject ? T1 : {
      readonly value: T1;
    }
  );

/** Document data */
export type DocumentData<T1, T2 extends KvId> = {
  readonly id: T2;
  readonly versionstamp: string;
  readonly value: T1;
};

/****************/
/*              */
/*   KV TYPES   */
/*              */
/****************/

/** Kv enqueue options */
export type KvEnqueueOptions = NonNullable<
  Parameters<DenoKv["enqueue"]>[1]
>;

/** An entry or collection key */
export type KvKey = [DenoKvStrictKeyPart, ...DenoKvStrictKey];

/** An entry ID. Can be either a single KeyPart or a full key. */
export type KvId = DenoKvStrictKeyPart | KvKey;

/** A base path of KV key parts. May be empty. */
export type BaseKey = DenoKvStrictKeyPart[];

/** An object containing only KV values, and is itself a KV value. */
export type KvObject = {
  [K: string | number]: KvValue;
};

/** An array containing only KV values, and is itself a KV value. */
export type KvArray = KvValue[];

/** Defines all valid KV value types */
export type KvValue =
  | undefined
  | null
  | string
  | number
  | boolean
  | bigint
  | DenoKvU64
  | KvObject
  | KvArray
  | Int8Array
  | Int16Array
  | Int32Array
  | BigInt64Array
  | Uint8Array
  | Uint16Array
  | Uint32Array
  | BigUint64Array
  | Uint8ClampedArray
  // TODO: | Float16Array
  | Float32Array
  | Float64Array
  | ArrayBuffer
  | Date
  | Set<KvValue>
  | Map<KvValue, KvValue>
  | RegExp
  | DataView
  | Error;

/********************/
/*                  */
/*   DenoKV TYPES   */
/*                  */
/********************/

/** Deno [KvKeyPart](https://deno.land/api?s=Deno.KvKeyPart&unstable=) (strict) substitute type */
export type DenoKvStrictKeyPart =
  | boolean
  | string
  | number
  | bigint
  | Uint8Array;

/** Deno [KvKeyPart](https://deno.land/api?s=Deno.KvKeyPart&unstable=) (relaxed) substitute type */
export type DenoKvLaxKeyPart = DenoKvStrictKeyPart | symbol;

/** Deno [KvKey](https://deno.land/api?s=Deno.KvKey&unstable=) (strict) substitute type */
export type DenoKvStrictKey = DenoKvStrictKeyPart[];

/** Deno [KvKey](https://deno.land/api?s=Deno.KvKey&unstable=) (relaxed) substitute type */
export type DenoKvLaxKey = DenoKvLaxKeyPart[];

/** Deno [KvU64](https://deno.land/api?s=Deno.KvU64&unstable=) substitute type */
export type DenoKvU64 = {
  /** The value of this unsigned 64-bit integer, represented as a bigint.  */
  value: bigint;
};

/** Deno [KvCommitError](https://deno.land/api?s=Deno.KvCommitError&unstable=) substitute type */
export type DenoKvCommitError = {
  ok: false;
};

/** Deno [KvCommitResult](https://deno.land/api?s=Deno.KvCommitResult&unstable=) substitute type */
export type DenoKvCommitResult = {
  ok: true;

  /** The versionstamp of the value committed to KV. */
  versionstamp: string;
};

/** Deno [AtomicCheck](https://deno.land/api?s=Deno.AtomicCheck&unstable=) substitute type */
export type DenoAtomicCheck = {
  key: DenoKvStrictKey;
  versionstamp: string | null;
};

/** Deno [KvEnqueueOptions](https://deno.land/api?s=Deno.Kv&unstable=&p=prototype.enqueue) substitute type */
export type DenoKvEnqueueOptions = {
  /**
   * The delay option can be used to specify the delay (in milliseconds) of the value delivery.
   * The default delay is 0, which means immediate delivery.
   *
   * @default 0
   */
  delay?: number;

  /**
   * Can be used to specify the keys to be set if the value is not successfully delivered to the queue listener after several attempts.
   * The values are set to the value of the queued message.
   */
  keysIfUndelivered?: DenoKvStrictKey[];

  /**
   * Can be used to specify the retry policy for failed message delivery.
   * Each element in the array represents the number of milliseconds to wait before retrying the delivery.
   * For example, [1000, 5000, 10000] means that a failed delivery will be retried at most 3 times, with 1 second, 5 seconds, and 10 seconds delay between each retry.
   */
  backoffSchedule?: number[];
};

/** Deno [KvEntry](https://deno.land/api?s=Deno.KvEntry&unstable=) substitute type */
export type DenoKvEntry = {
  key: Readonly<DenoKvLaxKey>;
  value: unknown;
  versionstamp: string;
};

/** Deno [KvEntryNull](https://deno.land/api?s=Deno.KvEntryMaybe&unstable=) substitute type */
export type DenoKvEntryNull = {
  key: Readonly<DenoKvLaxKey>;
  value: null;
  versionstamp: null;
};

/** Deno [KvEntryMaybe](https://deno.land/api?s=Deno.KvEntryMaybe&unstable=) substitute type */
export type DenoKvEntryMaybe = DenoKvEntry | DenoKvEntryNull;

/** Deno [KvConsistencyLevel](https://deno.land/api?s=Deno.KvConsistencyLevel&unstable=) substitute type */
export type DenoKvConsistencyLevel = "strong" | "eventual";

/** Deno [KvGetOptions](https://deno.land/api?s=Deno.Kv&unstable=&p=prototype.get) substitute type */
export type DenoKvGetOptions = {
  /**
   * The consistency option can be used to specify the consistency level for the read operation.
   * The default consistency level is "strong". Some use cases can benefit from using a weaker consistency level.
   * For more information on consistency levels, see the documentation for [Deno.KvConsistencyLevel](https://deno.land/api?s=Deno.KvConsistencyLevel&unstable=).
   *
   * @default "strong"
   */
  consistency?: DenoKvConsistencyLevel;
};

/** Deno [KvSetOptions](https://deno.land/api?s=Deno.Kv&unstable=&p=prototype.set) substitute type */
export type DenoKvSetOptions = {
  /**
   * Optionally set a time-to-live (TTL) for the key.
   * The TTL is specified in milliseconds, and the key will be deleted from the database at earliest after the specified number of milliseconds have elapsed.
   * Once the specified duration has passed, the key may still be visible for some additional time.
   * If the expireIn option is not specified, the key will not expire.
   */
  expireIn?: number;
};

/** Deno [KvWatchOptions](https://deno.land/api?s=Deno.Kv&unstable=&p=prototype.watch) substitute type */
export type DenoKvWatchOptions = {
  /**
   * Specify whether a new value should be emitted whenever a mutation occurs on any of the watched keys
   * (even if the value of the key does not change, such as deleting a deleted key),
   * or only when entries have observably changed in some way.
   * When `raw: true` is used, it is possible for the stream to occasionally emit values even if no mutations have occurred on any of the watched keys.
   * The default value for this option is `false`.
   *
   * @default false
   */
  raw?: boolean;
};

/** Deno [KvListSelector](https://deno.land/api?s=Deno.KvListSelector&unstable=) substitute type */
export type DenoKvListSelector =
  | { prefix: DenoKvStrictKey }
  | { prefix: DenoKvStrictKey; start: DenoKvStrictKey }
  | { prefix: DenoKvStrictKey; end: DenoKvStrictKey }
  | { start: DenoKvStrictKey; end: DenoKvStrictKey };

/** Deno [KvListOptions](https://deno.land/api?s=Deno.KvListOptions&unstable=) substitute type */
export type DenoKvListOptions = {
  /** The maximum number of values to return from the database. If not specified, all matching values will be returned. */
  limit?: number;

  /** The cursor to resume the iteration from. If not specified, the iteration will start from the beginning. */
  cursor?: string;

  /**
   * Whether to reverse the order of the returned values.
   * If not specified, the order will be ascending from the start of the range as per the lexicographical ordering of the keys.
   * If true, the order will be descending from the end of the range.
   *
   * @default false
   */
  reverse?: boolean;

  /**
   * The consistency level of the list operation.
   * The default consistency level is "strong".
   * Some use cases can benefit from using a weaker consistency level.
   * For more information on consistency levels, see the documentation for [Deno.KvConsistencyLevel](https://deno.land/api?s=Deno.KvConsistencyLevel&unstable=).
   *
   * List operations are performed in batches (in sizes specified by the `batchSize` option).
   * The consistency level of the list operation is applied to each batch individually.
   * This means that while each batch is guaranteed to be consistent within itself,
   * the entire list operation may not be consistent across batches because a mutation may be applied to a key-value pair between batches,
   * in a batch that has already been returned by the list operation.
   *
   * @default "strong"
   */
  consistency?: DenoKvConsistencyLevel;

  /**
   * The size of the batches in which the list operation is performed.
   * Larger or smaller batch sizes may positively or negatively affect the performance of a list operation depending on the specific use case and iteration behavior.
   * Slow iterating queries may benefit from using a smaller batch size for increased overall consistency,
   * while fast iterating queries may benefit from using a larger batch size for better performance.
   *
   * The default batch size is equal to the limit option, or 100 if this is unset.
   * The maximum value for this option is 500. Larger values will be clamped.
   */
  batchSize?: number;
};

/** Deno [KVListIterator](https://deno.land/api?s=Deno.KvListIterator&unstable=) substitute type */
export type DenoKvListIterator =
  & (
    | AsyncIterableIterator<DenoKvEntryMaybe>
    | IterableIterator<DenoKvEntryMaybe>
  )
  & {
    /**
     * Cursor of the current position in the iteration.
     * This cursor can be used to resume iteration from the current position in the future
     * by passing it to any of the list operations (e.g. `getMany()`, `map()`, `forEach()` etc).
     */
    cursor: string;
  };

/** Deno [AtomicOperation](deno.land/api?s=Deno.AtomicOperation&unstable=) substitute type */
export type DenoAtomicOperation = {
  set(
    key: DenoKvStrictKey,
    value: unknown,
    options?: DenoKvSetOptions,
  ): DenoAtomicOperation;

  delete(key: DenoKvStrictKey): DenoAtomicOperation;

  min(key: DenoKvStrictKey, n: bigint): DenoAtomicOperation;

  max(key: DenoKvStrictKey, n: bigint): DenoAtomicOperation;

  sum(key: DenoKvStrictKey, n: bigint): DenoAtomicOperation;

  check(...checks: DenoAtomicCheck[]): DenoAtomicOperation;

  enqueue(value: unknown, options?: DenoKvEnqueueOptions): DenoAtomicOperation;

  commit():
    | Promise<DenoKvCommitError | DenoKvCommitResult>
    | DenoKvCommitError
    | DenoKvCommitResult;
};

/** Deno [KV](https://deno.land/api?s=Deno.Kv&unstable=) substitute type */
export type DenoKv = {
  atomic(): DenoAtomicOperation;

  close(): void | Promise<void>;

  delete(key: DenoKvStrictKey): Promise<void> | void;

  enqueue(
    value: unknown,
    options?: DenoKvEnqueueOptions,
  ): Promise<DenoKvCommitResult> | DenoKvCommitResult;

  get(
    key: DenoKvStrictKey,
    options?: DenoKvGetOptions,
  ): Promise<DenoKvEntryMaybe> | DenoKvEntryMaybe;

  getMany(
    keys: DenoKvStrictKey[],
    options?: DenoKvGetOptions,
  ): Promise<DenoKvEntryMaybe[]> | DenoKvEntryMaybe[];

  list(
    selector: DenoKvListSelector,
    options?: DenoKvListOptions,
  ): Promise<DenoKvListIterator> | DenoKvListIterator;

  listenQueue(handler: (value: unknown) => unknown): Promise<void>;

  set(
    key: DenoKvStrictKey,
    value: unknown,
    options?: DenoKvSetOptions,
  ):
    | Promise<DenoKvCommitError | DenoKvCommitResult>
    | DenoKvCommitError
    | DenoKvCommitResult;

  watch(
    keys: DenoKvStrictKey[],
    options?: DenoKvWatchOptions,
  ): ReadableStream<DenoKvEntryMaybe[]>;
};

/*****************************/
/*                           */
/*   STANDARD SCHEMA TYPES   */
/*                           */
/*****************************/

// REFERENCE: https://github.com/standard-schema/standard-schema

/**  */
export interface Model<
  TInput = unknown,
  TOutput extends KvValue = TInput extends KvValue ? TInput : never,
> extends StandardSchemaV1<TInput, TOutput> {
  "~kvdex"?: {
    transform?(input: TInput): TOutput | Promise<TOutput>;
  };
}

/** The Standard Schema interface. */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  /** The Standard Schema properties. */
  readonly "~standard": StandardSchemaV1.Props<Input, Output>;
}

export declare namespace StandardSchemaV1 {
  /** The Standard Schema properties interface. */
  export interface Props<Input = unknown, Output = Input> {
    /** The version number of the standard. */
    readonly version: 1;
    /** The vendor name of the schema library. */
    readonly vendor: string;
    /** Validates unknown input values. */
    readonly validate: (
      value: unknown,
    ) => Result<Output> | Promise<Result<Output>>;
    /** Inferred types associated with the schema. */
    readonly types?: Types<Input, Output> | undefined;
  }

  /** The result interface of the validate function. */
  export type Result<Output> = SuccessResult<Output> | FailureResult;

  /** The result interface if validation succeeds. */
  export interface SuccessResult<Output> {
    /** The typed output value. */
    readonly value: Output;
    /** The non-existent issues. */
    readonly issues?: undefined;
  }

  /** The result interface if validation fails. */
  export interface FailureResult {
    /** The issues of failed validation. */
    readonly issues: ReadonlyArray<Issue>;
  }

  /** The issue interface of the failure output. */
  export interface Issue {
    /** The error message of the issue. */
    readonly message: string;
    /** The path of the issue, if any. */
    readonly path?: ReadonlyArray<PropertyKey | PathSegment> | undefined;
  }

  /** The path segment interface of the issue. */
  export interface PathSegment {
    /** The key representing a path segment. */
    readonly key: PropertyKey;
  }

  /** The Standard Schema types interface. */
  export interface Types<Input = unknown, Output = Input> {
    /** The input type of the schema. */
    readonly input: Input;
    /** The output type of the schema. */
    readonly output: Output;
  }

  /** Infers the input type of a Standard Schema. */
  export type InferInput<Schema extends StandardSchemaV1> = NonNullable<
    Schema["~standard"]["types"]
  >["input"];

  /** Infers the output type of a Standard Schema. */
  export type InferOutput<Schema extends StandardSchemaV1> = NonNullable<
    Schema["~standard"]["types"]
  >["output"];
}
