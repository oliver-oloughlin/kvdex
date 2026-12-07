import { assert, assertEquals } from "@std/assert";
import { mockUser1, mockUser2, mockUserInvalid } from "../mocks.ts";
import { useDb } from "../utils.ts";
import { KVDEX_META_KEY } from "../../src/core/constants.ts";
import { encodeIndexValue, extendKey } from "../../src/core/utils.ts";

Deno.test("indexable_collection - set", async (t) => {
  await t.step("Should set new document entry in collection", async () => {
    await useDb(async (db) => {
      const cr = await db.i_users.set("id", mockUser1);
      assert(cr.ok);

      const doc = await db.i_users.find(cr.id);
      assert(doc !== null);
      assert(doc.value.username === mockUser1.username);
    });
  });

  await t.step(
    "Should not set new document entry in collection with colliding id",
    async () => {
      await useDb(async (db) => {
        const cr1 = await db.i_users.set("id", mockUser1);
        assert(cr1.ok);

        const cr2 = await db.i_users.set("id", mockUser2);
        assert(!cr2.ok);

        const doc = await db.i_users.find("id");
        assert(doc !== null);
        assert(doc.value.username === mockUser1.username);
      });
    },
  );

  await t.step(
    "Should not set new document entry in collection with primary index",
    async () => {
      await useDb(async (db) => {
        const cr1 = await db.i_users.set("id1", mockUser1);
        assert(cr1.ok);

        const cr2 = await db.i_users.set("id2", mockUser1);
        assert(!cr2.ok);

        const byPrimary = await db.i_users.findBy(
          "username",
          mockUser1.username,
        );

        const bySecondary = await db.i_users.getManyBy(
          "age",
          mockUser1.age,
        );

        assert(byPrimary?.id === cr1.id);
        assert(bySecondary.result.length === 1);
      });
    },
  );

  await t.step(
    "Should overwrite document in collection with colliding id",
    async () => {
      await useDb(async (db) => {
        const u1 = mockUser1;
        const u2 = { ...mockUser2, age: mockUser1.age + 1 };

        const cr1 = await db.i_users.set("id", u1);
        assert(cr1.ok);

        const cr2 = await db.i_users.set("id", u2, { overwrite: true });
        assert(cr2.ok);

        const docById = await db.i_users.find("id");

        const docByOldPrimaryIndex = await db.i_users.findBy(
          "username",
          u1.username,
        );

        const docByNewPrimaryIndex = await db.i_users.findBy(
          "username",
          u2.username,
        );

        const { result: [docByOldSecondaryIndex] } = await db.i_users
          .getManyBy("age", u1.age);

        const { result: [docByNewSecondaryIndex] } = await db.i_users
          .getManyBy("age", u2.age);

        assertEquals(docById?.value, u2);
        assertEquals(docByOldPrimaryIndex, null);
        assertEquals(docByNewPrimaryIndex?.value, u2);
        assertEquals(docByOldSecondaryIndex?.value, undefined);
        assertEquals(docByNewSecondaryIndex?.value, u2);
      });
    },
  );

  await t.step(
    "Should overwrite document in collection with colliding primary index",
    async () => {
      await useDb(async (db) => {
        const u1 = mockUser1;
        const u2 = {
          ...mockUser2,
          username: mockUser1.username,
          age: mockUser1.age + 1,
        };

        const cr1 = await db.i_users.set("id", u1);
        assert(cr1.ok);

        const cr2 = await db.i_users.set("id", u2, { overwrite: true });
        assert(cr2.ok);

        const docById = await db.i_users.find("id");

        const docByPrimaryIndex = await db.i_users.findBy(
          "username",
          u1.username,
        );

        const { result: [docByOldSecondaryIndex] } = await db.i_users
          .getManyBy("age", u1.age);

        const { result: [docByNewSecondaryIndex] } = await db.i_users
          .getManyBy("age", u2.age);

        assertEquals(docById?.value, u2);
        assertEquals(docByPrimaryIndex?.value, u2);
        assertEquals(docByOldSecondaryIndex?.value, undefined);
        assertEquals(docByNewSecondaryIndex?.value, u2);
      });
    },
  );

  await t.step(
    "Should reject overwrite with a primary index owned by another document",
    async () => {
      await useDb(async (db) => {
        const original = mockUser1;
        const conflicting = {
          ...mockUser2,
          username: original.username,
          age: original.age + 1,
        };

        const firstCommit = await db.i_users.set("id1", original);
        assert(firstCommit.ok);

        const secondCommit = await db.i_users.set("id2", conflicting, {
          overwrite: true,
        });
        assert(!secondCommit.ok);

        const byId = await db.i_users.find("id1");
        assert(byId !== null);
        assertEquals(byId.value, original);
        assertEquals(byId.versionstamp, firstCommit.versionstamp);
        assertEquals(await db.i_users.find("id2"), null);
        assertEquals(
          await db.i_users.findBy("username", original.username),
          byId,
        );
        assertEquals(
          (await db.i_users.getManyBy("age", original.age)).result,
          [byId],
        );
        assertEquals(
          (await db.i_users.getManyBy("age", conflicting.age)).result,
          [],
        );
      });
    },
  );

  await t.step("Should successfully parse and set document", async () => {
    await useDb(async (db) => {
      let assertion = true;
      await db.zi_users.set("id", mockUser1).catch(() => assertion = false);
      assert(assertion);
    });
  });

  await t.step("Should fail to parse and set document", async () => {
    await useDb(async (db) => {
      let assertion = false;
      await db.zi_users.set("id", mockUserInvalid).catch(() =>
        assertion = true
      );
      assert(assertion);
    });
  });

  await t.step("Should set document with multi-part id", async () => {
    await useDb(async (db) => {
      const id: [string, number] = ["id", 1];

      const cr = await db.i_multi_part_id_users.set(id, mockUser1);
      assert(cr.ok);

      const doc = await db.i_multi_part_id_users.find(id);
      assert(doc !== null);
      assert(doc.value.username === mockUser1.username);
    });
  });

  await t.step(
    "Should store primary index entry with __kvdex_meta__ metadata",
    async () => {
      await useDb(async (db) => {
        const kv = db.i_users["kv"];

        const cr = await db.i_users.set("id", mockUser1);
        assert(cr.ok);

        // Primary index entry stores the document value alongside kvdex metadata
        const primaryIndexKey = extendKey(
          db.i_users["keys"].primaryIndex,
          "username",
          await encodeIndexValue(mockUser1.username, undefined),
        );
        const primaryIndexEntry = await kv.get(primaryIndexKey);
        assertEquals(primaryIndexEntry.value, {
          ...mockUser1,
          [KVDEX_META_KEY]: { id: cr.id },
        });

        // Main entry stores the plain document value without metadata
        const mainEntry = await kv.get(
          extendKey(db.i_users["keys"].id, cr.id),
        );
        assertEquals(mainEntry.value, mockUser1);

        // Secondary index entry stores the plain document value without metadata
        const secondaryIndexKey = extendKey(
          db.i_users["keys"].secondaryIndex,
          "age",
          await encodeIndexValue(mockUser1.age, undefined),
          cr.id,
        );
        const secondaryIndexEntry = await kv.get(secondaryIndexKey);
        assertEquals(secondaryIndexEntry.value, mockUser1);
      });
    },
  );
});
