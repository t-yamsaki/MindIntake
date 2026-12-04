export const removeAllOptionalHostPermissions = async (): Promise<void> => {
  const grantedPermissions = await chrome.permissions.getAll();
  const requiredOrigins = new Set(chrome.runtime.getManifest().host_permissions ?? []);
  const optionalOrigins = (grantedPermissions.origins ?? []).filter(
    (origin) => !requiredOrigins.has(origin)
  );

  if (optionalOrigins.length === 0) {
    return;
  }

  const removed = await chrome.permissions.remove({ origins: optionalOrigins });

  if (!removed) {
    throw new Error("Optional site permissions could not be removed");
  }
};
