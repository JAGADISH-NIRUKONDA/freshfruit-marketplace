export async function runOrderTransaction(mongooseInstance, workFn) {
  let session = null;
  try {
    session = await mongooseInstance.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    const isReplicaSetUnsupported =
      err?.code === 20 ||
      /Transaction numbers are only allowed on a replica set|startSession/i.test(msg);

    if (!isReplicaSetUnsupported) {
      throw err;
    }
    return workFn(null);
  } finally {
    if (session && typeof session.endSession === 'function') {
      await session.endSession().catch(() => {});
    }
  }
}
