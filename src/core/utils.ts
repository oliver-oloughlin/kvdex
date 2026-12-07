import { GET_MANY_KEY_LIMIT, KVDEX_META_KEY } from "./constants.ts";
import type { Collection } from "./collection.ts";
import type {
  BaseKey,
  DenoAtomicOperation,
  DenoKv,
  DenoKvEntryMaybe,
  DenoKvListSelector,
  DenoKvSetOptions,
  DenoKvStrictKey,
  DenoKvStrictKeyPart,
  EncodedEntry,
  Encoder,
  EnqueueOptions,
  FindManyOptions,
  IndexDataEntry,
  IndexDiffs,
  IndexOrderListOptions,
  KvId,
  KvKey,
  KvObject,
  KvValue,
  ListOptions,
  Model,
  ParsedQueueMessage,
  PreparedEnqueue,
  QueueMessage,
  StandardSchemaV1,
  WatchManager,
  WatchOptions,
} from "./types.ts";
import { ulid } from "@std/ulid";
import { jsonEncoder } from "../ext/encoding/mod.ts";
import { equals } from "@std/bytes";
import { concat } from "@std/bytes/concat";
import { jsonStringify } from "../common/json.ts";

/**
 * Generate a new document id.
 *
 * @returns A generated id of type KvId.
 */
export function generateId() {
  return ulid();
}

/**
 * Get a document id from a document key.
 *
 * @param key - A document key.
 * @returns A document id, or undefined if key is empty.
 */
export function getDocumentId(
  key: DenoKvStrictKey,
  keyPrefixLength: number,
): KvId | undefined {
  const id = key.slice(keyPrefixLength);
  if (id.length <= 0) {
    return undefined;
  }

  return id.length === 1 ? id.at(0) : id as KvId;
}

/**
 * Extend a kv key with key parts.
 *
 * @param key - The input key to be extended.
 * @param keyParts - Key parts to add to the input key.
 * @returns An extended kv key.
 */
export function extendKey(key: BaseKey, ...keyParts: KvId[]) {
  return [...key, ...keyParts].flat() as KvKey;
}

/**
 * Compare two kv keys for equality.
 *
 * @param k1 - First kv key.
 * @param k2 - Second kv key.
 * @returns true if keys are equal, false if not.
 */
export function keyEq(k1: KvKey, k2: KvKey): boolean {
  if (k1.length !== k2.length) {
    return false;
  }

  for (let i = 0; i < k1.length; i++) {
    const part1 = k1.at(i);
    const part2 = k2.at(i);

    if (part1 instanceof Uint8Array && part2 instanceof Uint8Array) {
      if (!equals(part1, part2)) {
        return false;
      } else {
        continue;
      }
    }

    if (part1 !== part2) {
      return false;
    }
  }

  return true;
}

export function containsDuplicate<T>(
  arr: T[],
  eqFn: (a: T, b: T) => boolean,
): boolean {
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      const a = arr.at(i);
      const b = arr.at(j);
      if (a === b) {
        return true;
      }

      if (a === undefined || b === undefined) {
        continue;
      }

      if (eqFn(a, b)) {
        return true;
      }
    }
  }

  return false;
}

export async function transform<TInput, TOutput extends KvValue>(
  model: Model<TInput, TOutput>,
  input: TInput,
): Promise<TOutput | undefined> {
  let result = model["~kvdex"]?.transform?.(input);
  if (result instanceof Promise) {
    result = await result;
  }

  return result;
}

export async function validate<TInput, TOutput extends KvValue>(
  schema: StandardSchemaV1<TInput, TOutput>,
  data: unknown,
): Promise<TOutput> {
  let result = schema["~standard"].validate(data);
  if (result instanceof Promise) {
    result = await result;
  }

  if (result.issues) {
    throw new Error(JSON.stringify(result.issues, null, 2));
  }

  return result.value;
}

export async function encodeData(
  value: unknown,
  encoder: Encoder = jsonEncoder(),
): Promise<Uint8Array> {
  const { serializer, compressor } = encoder;
  const serialized = await serializer.serialize(value);
  return compressor ? await compressor.compress(serialized) : serialized;
}

export async function decodeData<T>(
  value: Uint8Array,
  encoder: Encoder = jsonEncoder(),
): Promise<T> {
  const { serializer, compressor } = encoder;
  const decompressed = compressor ? await compressor.decompress(value) : value;
  return await serializer.deserialize<T>(decompressed);
}

export async function encodeIndexValue(
  value: unknown,
  encoder?: Encoder,
): Promise<DenoKvStrictKeyPart> {
  if (
    typeof value === "number" || typeof value === "boolean" ||
    typeof value === "string" || typeof value === "bigint"
  ) {
    return value;
  }

  // We prefix the encoded value with a distinguishing byte to avoid collisions with native types.
  return value instanceof Uint8Array
    ? concat([new Uint8Array([0]), value])
    : concat([new Uint8Array([1]), await encodeData(value, encoder)]);
}

function indexValueEq(
  first: DenoKvStrictKeyPart | undefined,
  second: DenoKvStrictKeyPart | undefined,
): boolean {
  return first instanceof Uint8Array && second instanceof Uint8Array
    ? equals(first, second)
    : Object.is(first, second);
}

/**
 * Create a secondary index key prefix.
 *
 * @param index - Index.
 * @param value - Index value.
 * @param collection - Collection.
 * @returns A key prefix from a secondary index.
 */
export async function createSecondaryIndexKeyPrefix(
  index: string | number | symbol,
  value: KvValue,
  collection: Collection<any, any, any>,
) {
  const encoded = await encodeIndexValue(value, collection["encoder"]);

  // Create prefix key
  return extendKey(
    collection["keys"].secondaryIndex,
    index as KvId,
    encoded,
  );
}

/**
 * Determine whether a kv value is an instance of KvObject.
 *
 * @param value - A value of type KvValue.
 * @returns true if the value is an instance of KvObject, false if not.
 */
export function isKvObject(value: unknown) {
  // If value is null or undefined, return false
  if (value === null || value === undefined) {
    return false;
  }

  // If value is not an object, return false
  if (typeof value !== "object") {
    return false;
  }

  // If value is an instance of other KvValue objects, return false
  if (
    value instanceof Array ||
    value instanceof Int8Array ||
    value instanceof Int16Array ||
    value instanceof Int32Array ||
    value instanceof BigInt64Array ||
    value instanceof Uint8Array ||
    value instanceof Uint16Array ||
    value instanceof Uint32Array ||
    value instanceof BigUint64Array ||
    value instanceof Uint8ClampedArray ||
    // TODO: value instanceof Float16Array ||
    value instanceof Float32Array ||
    value instanceof Float64Array ||
    value instanceof ArrayBuffer ||
    value instanceof Date ||
    value instanceof Set ||
    value instanceof Map ||
    value instanceof RegExp ||
    value instanceof DataView ||
    value instanceof Error
  ) {
    return false;
  }

  // Return true after performing all checks
  return true;
}

/**
 * Set document indices using an atomic operation.
 *
 * @param id - Document id.
 * @param data - Document value.
 * @param atomic - An initialized atomic operation.
 * @param collection - The collection context.
 * @param options - Set options or undefined.
 * @returns The atomic operation with added mutations.
 */
export async function setIndices(
  id: KvId,
  data: KvObject,
  value: KvObject,
  atomic: DenoAtomicOperation,
  collection: Collection<any, any, any>,
  options: DenoKvSetOptions | undefined,
) {
  await handleIndices(
    id,
    data,
    collection,
    (primaryIndexKey) => {
      const indexEntry: IndexDataEntry<KvObject> = {
        ...value,
        [KVDEX_META_KEY]: { id },
      };

      atomic.set(primaryIndexKey, indexEntry, options).check({
        key: primaryIndexKey,
        versionstamp: null,
      });
    },
    (secondaryIndexKey) => {
      atomic.set(secondaryIndexKey, value, options);
    },
  );
}

/**
 * Delete document indices using an atomic operation.
 *
 * @param id - Document id.
 * @param data - Document value.
 * @param atomic - An initialized atomic operation.
 * @param collection - The collection context.
 * @returns The atomic operation with added mutations.
 */
export async function deleteIndices(
  id: KvId,
  versionstamp: string | null,
  data: KvObject,
  atomic: DenoAtomicOperation,
  collection: Collection<any, any, any>,
) {
  await handleIndices(
    id,
    data,
    collection,
    (primaryIndexKey) => atomic.delete(primaryIndexKey),
    (secondaryIndexKey) => atomic.delete(secondaryIndexKey),
  );

  if (versionstamp) {
    atomic.check({
      key: extendKey(collection["keys"].id, id),
      versionstamp,
    });
  }
}

/**
 * Perform kv.getMany with sliced executions to allow for more keys than internal limit.
 *
 * @param keys - List of keys.
 * @param kv - DenoKV instance.
 * @param options - Find many options.
 * @returns List of entries.
 */
export async function kvGetMany(
  keys: DenoKvStrictKey[],
  kv: DenoKv,
  options?: FindManyOptions,
) {
  // Initialize sliced keys list
  const slicedKeys: DenoKvStrictKey[][] = [];

  // Slice keys based on getMany keys limit
  for (let i = 0; i < keys.length; i += GET_MANY_KEY_LIMIT) {
    slicedKeys.push(keys.slice(i, i + GET_MANY_KEY_LIMIT));
  }

  // Execute getMany for each sliced keys entry
  const slicedEntries = await allFulfilled(slicedKeys.map((keys) => {
    return kv.getMany(keys, options);
  }));

  // Return accumulated result
  return slicedEntries.flat();
}

/**
 * Get a list of result values from a list of promises.
 * Only returns the values of fulfilled promises.
 *
 * @param promises - List of promises.
 * @returns Result values from fulfilled promises.
 */
export async function allFulfilled<const T>(
  values: T[],
) {
  // Get settled results
  const settled = await Promise.allSettled(values);

  // Return fulfilled values
  return settled.reduce(
    (acc, result) =>
      result.status === "fulfilled" ? [...acc, result.value] : acc,
    [] as Awaited<T>[],
  );
}

/**
 * Prepare the queue message and options for an enqueue operation.
 *
 * @param key - Collection key or null for database enqueue
 * @param data - Queue message data
 * @param options - Enqueue options
 * @returns Prepared enqueue
 */
export function prepareEnqueue<const T extends KvValue>(
  baseKey: BaseKey,
  undeliveredKey: KvKey,
  data: T,
  options: EnqueueOptions | undefined,
): PreparedEnqueue<T> {
  // Create queue message
  const msg: QueueMessage<T> = {
    __is_undefined__: data === undefined,
    __data__: data,
    __handlerId__: createHandlerId(baseKey, options?.topic),
  };

  // Create keys if undelivered
  const keysIfUndelivered = options?.idsIfUndelivered?.map((id) =>
    extendKey(undeliveredKey, id)
  );

  // Return prepared enqueue
  return {
    msg,
    options: {
      ...options,
      keysIfUndelivered,
    },
  };
}

/**
 * Create a handler id from a key and topic.
 *
 * @param key - Kv key.
 * @param topic - Queue topic.
 * @returns A handler id.
 */
export function createHandlerId(
  key: BaseKey,
  topic: string | undefined,
) {
  return `${jsonStringify(key)}${topic ?? ""}`;
}

/**
 * Parse incoming queue message.
 *
 * @param msg - Queue message.
 * @returns Parsed queue message.
 */
export function parseQueueMessage<T extends KvValue>(
  msg: unknown,
): ParsedQueueMessage<T> {
  // Check for no message
  if (!msg) {
    return {
      ok: false,
    };
  }

  // Cast message as QueueMessage
  const _msg = msg as QueueMessage<T>;

  // Check correctness of message parts
  if (
    !_msg.__handlerId__ ||
    (_msg.__data__ === undefined && !_msg.__is_undefined__)
  ) {
    return {
      ok: false,
    };
  }

  // Return parsed queue message
  return {
    ok: true,
    msg: _msg,
  };
}

/**
 * Create a list selector from a prefix key and list options.
 *
 * @param prefixKey - Key prefix.
 * @param options - List options.
 * @returns A list selector.
 */
export function createListSelector<T1, T2 extends KvId>(
  prefixKey: KvKey,
  options: ListOptions<T1, T2> | undefined,
): DenoKvListSelector {
  // Create start key
  const start = typeof options?.startId !== "undefined"
    ? extendKey(prefixKey, options.startId)
    : undefined;

  // Create end key
  const end = typeof options?.endId !== "undefined"
    ? extendKey(prefixKey, options.endId)
    : undefined;

  // Conditionally set prefix key
  const prefix = Array.isArray(start) && Array.isArray(end)
    ? undefined
    : prefixKey;

  const selector = { prefix, start, end };
  if (!selector.prefix) delete selector.prefix;
  if (!selector.end) delete selector.end;
  if (!selector.start) delete selector.start;
  return selector as DenoKvListSelector;
}

/**
 * Create kv list options from given options.
 *
 * @param options
 * @returns
 */
export function createListOptions<T1, T2 extends KvId>(
  options: ListOptions<T1, T2> | undefined,
) {
  const limit = options?.limit && options.limit + (options.offset ?? 0);
  return {
    ...options,
    limit,
  };
}

/**
 * Create a list selector for an index order operation.
 *
 * Maps the `startValue` and `endValue` options to the `start` and `end` list
 * selector keys, where the values are encoded to match the index value part of
 * the document key.
 *
 * @param prefixKey - Key prefix.
 * @param options - Index order list options.
 * @param encoder - Encoder used to encode the index values.
 * @returns A list selector.
 */
export async function createOrderListSelector<T1, T2>(
  prefixKey: KvKey,
  options: IndexOrderListOptions<T1, T2> | undefined,
  encoder: Encoder | undefined,
): Promise<DenoKvListSelector> {
  // Create start key from encoded start value
  const start = typeof options?.startValue !== "undefined"
    ? extendKey(prefixKey, await encodeIndexValue(options.startValue, encoder))
    : undefined;

  // Create end key from encoded end value
  const end = typeof options?.endValue !== "undefined"
    ? extendKey(prefixKey, await encodeIndexValue(options.endValue, encoder))
    : undefined;

  // Conditionally set prefix key
  const prefix = Array.isArray(start) && Array.isArray(end)
    ? undefined
    : prefixKey;

  const selector = { prefix, start, end };
  if (!selector.prefix) delete selector.prefix;
  if (!selector.end) delete selector.end;
  if (!selector.start) delete selector.start;
  return selector as DenoKvListSelector;
}

/**
 *  Checks whether the specified list options selects all entries or potentially limits the selection.
 *
 * @param options - List options.
 * @returns true if list options selects all entries, false if potentially not.
 */
export function selectsAll<T1, T2 extends KvId>(
  options: ListOptions<T1, T2> | undefined,
) {
  return (
    !options?.consistency &&
    !options?.cursor &&
    !options?.endId &&
    !options?.startId &&
    !options?.filter &&
    !options?.limit &&
    !options?.offset
  );
}

export function createWatcher(
  kv: DenoKv,
  options: WatchOptions | undefined,
  keys: KvKey[],
  fn: (entries: DenoKvEntryMaybe[]) => unknown,
): WatchManager {
  // Create watch stream
  const stream = kv.watch(keys, options);
  const reader = stream.getReader();

  // Receive incoming updates
  const promise = async () => {
    let isDone = false;
    while (!isDone) {
      try {
        const { value, done } = await reader.read();
        if (value) {
          await fn(value);
        }

        isDone = done;
      } catch (_) {
        isDone = true;
      }
    }
  };

  // Create cancel function
  async function cancel() {
    reader.releaseLock();
    await stream.cancel();
  }

  return { promise: promise(), cancel };
}

/**
 * Create an index order prefix key, dispatching between the primary and
 * secondary index key spaces based on the given index.
 *
 * @param index - Primary or secondary index name.
 * @param collection - The collection to create the prefix key for.
 * @returns The prefix key for iterating documents in index order.
 */
export function createIndexOrderPrefixKey(
  index: string,
  collection: Collection<any, any, any>,
): KvKey {
  const indexKeys = collection["primaryIndexList"].includes(index)
    ? collection["keys"].primaryIndex
    : collection["keys"].secondaryIndex;

  return extendKey(indexKeys, index);
}

async function handleIndices(
  id: KvId | null,
  data: KvObject,
  collection: Collection<any, any, any>,
  primary: (indexKey: KvKey) => void,
  secondary?: (indexKey: KvKey) => void,
): Promise<void> {
  // Handle primary indices
  for (const index of collection["primaryIndexList"]) {
    const indexValue = data[index] as KvId | undefined;
    if (typeof indexValue === "undefined") continue;

    const encoded = await encodeIndexValue(indexValue, collection["encoder"]);

    const indexKey = extendKey(
      collection["keys"].primaryIndex,
      index,
      encoded,
    );

    primary(indexKey);
  }

  if (!secondary || !id) {
    return;
  }

  // Handle secondary indices
  for (const index of collection["secondaryIndexList"]) {
    const indexValue = data[index] as KvId | undefined;
    if (typeof indexValue === "undefined") continue;

    const encoded = await encodeIndexValue(indexValue, collection["encoder"]);

    const indexKey = extendKey(
      collection["keys"].secondaryIndex,
      index,
      encoded,
      id,
    );

    secondary(indexKey);
  }
}

export function applyIndexDiffs(
  diffs: IndexDiffs,
  value: KvObject,
  atomic: DenoAtomicOperation,
  options: DenoKvSetOptions | undefined,
) {
  diffs.deleteKeys.forEach((key) => atomic.delete(key));
  diffs.insertSecondaryKeys.forEach((key) => atomic.set(key, value, options));

  diffs.insertPrimaryKeys.forEach((key) => {
    const indexEntry: IndexDataEntry<KvObject> = {
      ...value,
      [KVDEX_META_KEY]: { id: diffs.id },
    };
    atomic.set(key, indexEntry, options);
  });

  diffs.checkKeys.forEach((key) =>
    atomic.check({
      key,
      versionstamp: null,
    })
  );

  if (diffs.versionstamp !== undefined) {
    atomic.check({
      key: diffs.idKey,
      versionstamp: diffs.versionstamp,
    });
  }
}

export async function createIndexDiffs(
  id: KvId,
  idKey: KvKey,
  versionstamp: string | null | undefined,
  dataOld: KvObject | null,
  dataNew: KvObject,
  collection: Collection<any, any, any>,
): Promise<IndexDiffs> {
  const insertPrimaryKeys: KvKey[] = [];
  const insertSecondaryKeys: KvKey[] = [];
  const deleteKeys: KvKey[] = [];
  const checkKeys: KvKey[] = [];

  // Handle primary indices
  for (const index of collection["primaryIndexList"]) {
    const indexValueOld = dataOld
      ? dataOld[index] as KvId | undefined
      : undefined;

    const indexValueNew = dataNew[index] as KvId | undefined;

    const encodedOld = typeof indexValueOld !== "undefined"
      ? await encodeIndexValue(indexValueOld, collection["encoder"])
      : undefined;

    const encodedNew = typeof indexValueNew !== "undefined"
      ? await encodeIndexValue(indexValueNew, collection["encoder"])
      : undefined;

    const indexKeyOld = typeof encodedOld !== "undefined"
      ? extendKey(
        collection["keys"].primaryIndex,
        index,
        encodedOld,
      )
      : undefined;

    const indexKeyNew = typeof encodedNew !== "undefined"
      ? extendKey(
        collection["keys"].primaryIndex,
        index,
        encodedNew,
      )
      : undefined;

    const areEqual = indexValueEq(encodedOld, encodedNew);

    if (typeof indexKeyOld !== "undefined" && !areEqual) {
      deleteKeys.push(indexKeyOld);
    }

    if (typeof indexKeyNew !== "undefined") {
      if (!areEqual) {
        checkKeys.push(indexKeyNew);
      }
      insertPrimaryKeys.push(indexKeyNew);
    }
  }

  // Handle secondary indices
  for (const index of collection["secondaryIndexList"]) {
    const indexValueOld = dataOld
      ? dataOld[index] as KvId | undefined
      : undefined;

    const indexValueNew = dataNew[index] as KvId | undefined;

    const encodedOld = typeof indexValueOld !== "undefined"
      ? await encodeIndexValue(indexValueOld, collection["encoder"])
      : undefined;

    const encodedNew = typeof indexValueNew !== "undefined"
      ? await encodeIndexValue(indexValueNew, collection["encoder"])
      : undefined;

    const indexKeyOld = typeof encodedOld !== "undefined"
      ? extendKey(
        collection["keys"].secondaryIndex,
        index,
        encodedOld,
        id,
      )
      : undefined;

    const indexKeyNew = typeof encodedNew !== "undefined"
      ? extendKey(
        collection["keys"].secondaryIndex,
        index,
        encodedNew,
        id,
      )
      : undefined;

    const areEqual = indexValueEq(encodedOld, encodedNew);

    if (typeof indexKeyOld !== "undefined" && !areEqual) {
      deleteKeys.push(indexKeyOld);
    }

    if (typeof indexKeyNew !== "undefined") {
      insertSecondaryKeys.push(indexKeyNew);
    }
  }

  return {
    insertPrimaryKeys,
    insertSecondaryKeys,
    deleteKeys,
    checkKeys,
    id,
    idKey,
    versionstamp,
  };
}

export async function parseSegmentedValue<
  TInput,
  TOutput extends KvValue,
>(
  { value, createKey, kv, encoder, model }: {
    value: unknown;
    createKey: (segId: KvId) => KvKey;
    kv: DenoKv;
    encoder: Encoder | undefined;
    model: StandardSchemaV1<TInput, TOutput>;
  },
) {
  const encodedEntry = parseEncodedEntry(value);
  if (!encodedEntry) {
    return null;
  }

  const { ids, isUint8Array } = encodedEntry;
  const keys = ids.map(createKey);
  const docEntries = await kvGetMany(keys, kv);

  if (
    keys.length !== docEntries.length ||
    docEntries.some((entry) =>
      !entry.versionstamp || !(entry.value instanceof Uint8Array)
    )
  ) {
    return null;
  }

  // Concatenate chunks
  const data = concat(docEntries.map((entry) => entry.value as Uint8Array));

  // Decompress and deserialize
  const decoded = isUint8Array
    ? (await encoder?.compressor?.decompress(data) ?? data) as TOutput
    : await decodeData<TOutput>(data, encoder);

  return await validate(model, decoded);
}

export function parseEncodedEntry(
  value: unknown,
): EncodedEntry | null {
  if (value === null || typeof value !== "object") {
    return null;
  }

  const ids = "ids" in value ? value.ids : undefined;
  const isUint8Array = "isUint8Array" in value ? value.isUint8Array : undefined;

  if (!Array.isArray(ids) || typeof isUint8Array !== "boolean") {
    return null;
  }

  return {
    ids,
    isUint8Array,
  };
}
